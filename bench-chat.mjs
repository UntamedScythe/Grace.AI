import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {pathToFileURL,fileURLToPath} from 'node:url'
import * as chat from './verify-talk.mjs'

// Optional developer command. It holds whole conversations through ordinary Ask Grace, with no Financials selection attached, and grades every turn.
//   node bench-chat.mjs --offline                              what Grace answers without a model
//   node bench-chat.mjs --models 1.7b,4b --repeat 2 --out r.json
// --app <folder>  test another copy of Grace with the same questions    --set dev|fresh|final|repair|closing|all    --only <text in the ID>
// --track knowledge|application|conversation                            --regrade <file>  grade saved replies again without a model
// Grace's own earlier replies are the history of the next turn, as in the app. It works in a temporary folder and never opens a profile.
const here=path.dirname(fileURLToPath(import.meta.url)),args=process.argv.slice(2)
const option=(name,fallback)=>{const i=args.indexOf('--'+name);return i<0?fallback:args[i+1]},has=name=>args.includes('--'+name)
const app=path.resolve(option('app',here)),out=option('out')&&path.resolve(option('out')),repeat=Math.max(1,+option('repeat',1)),only=option('only',''),track=option('track',''),regrade=option('regrade')&&path.resolve(option('regrade'))
const models=has('offline')?['offline']:option('models','1.7b,4b,8b').split(',').map(m=>m.includes(':')?m:'qwen3:'+m)
const sets={dev:'./verify-talk-cases.mjs',fresh:'./verify-talk-fresh.mjs',final:'./verify-talk-final.mjs',repair:'./verify-talk-repair.mjs',closing:'./verify-talk-closing.mjs'},wanted=option('set','dev')==='all'?Object.keys(sets):[option('set','dev')]
const bundle=await Promise.all(wanted.map(async set=>({set,...await import(sets[set])}))),world={companies:Object.assign({},...bundle.map(b=>b.companies)),bars:Object.assign({},...bundle.map(b=>b.bars)),news:Object.assign({},...bundle.map(b=>b.news))}
for(const b of bundle)chat.checkConversations(b.conversations,world)
const list=bundle.flatMap(b=>b.conversations.map(c=>({...c,set:b.set}))).filter(c=>c.id.includes(only)&&(!track||c.track===track))

const share=(n,of)=>n+'/'+of+(of?' ('+Math.round(100*n/of)+'%)':''),middle=l=>[...l].sort((a,b)=>a-b)[l.length>>1]||0
export function summary(rows){
 const count=f=>rows.filter(f).length,asked=rows.filter(r=>r.calls)
 return {turns:rows.length,...Object.fromEntries(chat.verdicts.map(v=>[v,share(count(r=>r.final.verdict===v),rows.length)])),'without a model':count(r=>!r.calls&&!r.error),'drafts false':share(count(r=>r.raw?.verdict==='false'),asked.length),'second calls':count(r=>r.calls>1),'median words':middle(rows.map(r=>r.final.words)),'median ms':middle(asked.map(r=>r.modelMs)),'slowest ms':Math.max(0,...asked.map(r=>r.modelMs)),'median prompt tokens':middle(asked.map(r=>r.promptTokens))}
}
function report(rows){
 for(const m of [...new Set(rows.map(r=>r.model))])for(const t of ['',...chat.tracks]){const some=rows.filter(r=>r.model===m&&(!t||r.track===t));if(some.length)console.log(m+(t?' · '+t:' · all')+'\n'+Object.entries(summary(some)).map(([k,v])=>'  '+k.padEnd(22)+v).join('\n'))}
 if(has('show'))for(const r of rows)console.log('\n['+r.final.verdict+'] '+r.model+' '+r.id+'\nQ '+r.question+'\nA '+(r.error?'ERROR '+r.error:r.answer)+(r.final.missing.length?'\n  missing '+r.final.missing.join(' | '):'')+(r.final.errors.length?'\n  errors '+r.final.errors.map(e=>e.kind+': '+e.sentence).join(' | '):'')+(r.final.off?'\n  off '+r.final.off:'')+(r.final.wrong?'\n  context '+r.final.wrong:''))
}
if(regrade){
 const turns=new Map(list.flatMap(c=>c.turns.map((t,i)=>[c.id+'#'+(i+1),t]))),saved=JSON.parse(fs.readFileSync(regrade,'utf8')),rows=saved.results.filter(r=>turns.has(r.id)).map(r=>({...r,final:chat.gradeTurn(r.answer,turns.get(r.id),world,r.error),...(r.raw&&{raw:chat.gradeTurn(r.draft,turns.get(r.id),world)})}))
 report(rows);if(out)fs.writeFileSync(out,JSON.stringify({...saved,regraded:new Date().toISOString(),results:rows},null,1));process.exit()
}

const room=fs.mkdtempSync(path.join(os.tmpdir(),'grace-chat-'));process.chdir(room);fs.mkdirSync('cache')
const put=(name,value)=>fs.writeFileSync('cache/'+name+'.json',JSON.stringify(value)),stamp=new Date().toISOString()
put('tickers',Object.fromEntries(Object.values(world.companies).map((c,i)=>[i,{cik_str:c.facts.cik,ticker:c.ticker,title:c.name}])))
for(const c of Object.values(world.companies))put(String(c.facts.cik).padStart(10,'0'),c.facts)
for(const [t,bars] of Object.entries(world.bars)){put('history-'+t,{updated:stamp,checked:stamp,value:bars});put('filingPrices-'+t,{updated:stamp,value:{bars:bars.map(b=>({date:b.date,close:b.c})),splits:[]}});put('fourHour-'+t,{updated:stamp,value:chat.fourBars(bars.slice(-160))})}
for(const [t,items] of Object.entries(world.news))put('news-'+t,{updated:stamp,value:items})

const api='http://127.0.0.1:11434/api/',real=globalThis.fetch
let model='',seed=1,calls=[],lost=0
// A direct call to the server carries a three-second limit that the dashboard does not have. Every version gets a minute here.
const send=async(url,options)=>{
 for(let attempt=0;;attempt++){
  const stop=new AbortController(),timer=setTimeout(()=>stop.abort(new DOMException('No answer within a minute','TimeoutError')),60000)
  try{const r=await real(url,{...options,signal:stop.signal}),text=await r.text();return {status:r.status,data:JSON.parse(text)}}
  catch(e){if(attempt||e.name==='TimeoutError')throw e;lost++}
  finally{clearTimeout(timer)}
 }
}
// The model stays loaded between turns, so the times below leave loading out.
globalThis.fetch=async(url,options={})=>{
 if(!String(url).startsWith(api))throw Error('The exam blocked '+url)
 if(!options.body){if(model==='offline')return Response.json({models:[]});const {status,data}=await send(url,options);return Response.json(data,{status})}
 if(model==='offline')throw TypeError('fetch failed')
 const body=JSON.parse(options.body);body.model=model;body.stream=false;body.keep_alive='10m';body.options={...body.options,seed}
 const {status,data}=await send(url,{...options,body:JSON.stringify(body)})
 calls.push({prompt:body.messages.map(m=>m.content),raw:data.message?.content||'',promptTokens:data.prompt_eval_count||0,ms:Math.round(((data.total_duration||0)-(data.load_duration||0))/1e6)});return Response.json(data,{status})
}
const use=f=>import(pathToFileURL(path.join(app,f))),{handle}=await use('server.mjs'),{version}=await use('storage.mjs'),kit=chat.chartKit(app)
// What the model wrote before any check. A chosen line number is read back from the lines it was given.
function draftText(call){
 let data;try{data=JSON.parse(call.raw)}catch{return call.raw}
 const lines=Object.fromEntries(call.prompt.join('\n').split('\n').map(l=>l.match(/^([A-Z]\d{1,2})[.:]? (.+)$/)).filter(Boolean).map(m=>[m[1],m[2]])),read=v=>typeof v==='string'?lines[v]||v:Array.isArray(v)?v.map(read).join('\n'):''
 return Object.values(data).map(read).filter(Boolean).join('\n')
}
const results=[],started=Date.now()
for(model of models)for(seed=1;seed<=repeat;seed++)for(const c of list){
 let screen=c.screen,history=[]
 for(const [i,turn] of c.turns.entries()){
  if(turn.screen)screen={...screen,...turn.screen}
  // The dashboard tags each turn with its company. A question that follows a chart change is about the open chart.
  const topic=screen.selected||'';calls=[];const before=performance.now();let reply,error
  try{reply=await handle({question:turn.q,topic,depth:turn.depth||'analyst',rows:chat.screenRows(kit,screen,world),history:history.slice(-6).map(m=>({role:m.role,content:'['+(m.topic||'Earlier')+'] '+m.content.slice(0,1400)})),asked:history.filter(m=>m.role==='user').slice(-40).map(m=>({role:'user',content:'['+(m.topic||'Earlier')+'] '+m.content.slice(0,400)})),...(turn.supplied&&{supplied:turn.supplied})})}catch(e){error=e.message;reply={answer:''}}
  const draft=calls[0]&&draftText(calls[0])
  results.push({id:c.id+'#'+(i+1),set:c.set,track:c.track,question:turn.q,model,seed,answer:reply.answer,...(error&&{error}),final:chat.gradeTurn(reply.answer,turn,world,error),...(draft!==undefined&&{draft,raw:chat.gradeTurn(draft,turn,world)}),calls:calls.length,instant:!!reply.instant,ms:Math.round(performance.now()-before),modelMs:calls.reduce((a,x)=>a+x.ms,0),promptTokens:calls[0]?.promptTokens||0,evidence:reply.context?.evidence?.length||0,label:reply.context?.label})
  history.push({role:'user',topic,content:turn.q},{role:'assistant',topic,content:reply.answer||'(no reply)'})
 }
 if(!has('quiet')&&model!=='offline')process.stderr.write('.')
}
console.log('\nGrace '+version+' · '+list.length+' conversations, '+list.reduce((n,c)=>n+c.turns.length,0)+' distinct turns, '+repeat+' run'+(repeat>1?'s':'')+' each · '+Math.round((Date.now()-started)/1000)+' s'+(lost?' · '+lost+' lost connections':''))
report(results)
if(out)fs.writeFileSync(out,JSON.stringify({version,app:path.basename(app),models,repeat,sets:wanted,results},null,1))
process.exit()
