import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {pathToFileURL,fileURLToPath} from 'node:url'
import * as exam from './verify-exam.mjs'

// Optional developer command. It asks local Ollama models the exam questions and grades the replies. Nothing here runs in the app.
//   node bench-exam.mjs --models 4b,8b --repeat 2 --out results.json
// --app <folder>   test another copy of Grace with the same exam       --set dev|heldout|fresh|all   --only <text in the case ID>
// --variants       add the reworded questions                          --regrade <file> grade saved replies again after a grader change, without a model
// --offline        no model, to see the code-written replies
// It works in a temporary folder with fictional filings. It never opens a profile, downloads a model or changes the chosen one.
const here=path.dirname(fileURLToPath(import.meta.url)),args=process.argv.slice(2)
const option=(name,fallback)=>{const i=args.indexOf('--'+name);return i<0?fallback:args[i+1]},has=name=>args.includes('--'+name)
const app=path.resolve(option('app',here)),out=option('out')&&path.resolve(option('out')),repeat=Math.max(1,+option('repeat',1)),only=option('only','')
const models=has('offline')?['offline']:option('models','1.7b,4b,8b').split(',').map(m=>m.includes(':')?m:'qwen3:'+m)
const sets={dev:'./verify-exam-cases.mjs',heldout:'./verify-exam-heldout.mjs',fresh:'./verify-exam-fresh.mjs'},wanted=option('set','dev')==='all'?Object.keys(sets):[option('set','dev')]
const api='http://127.0.0.1:11434/api/',real=globalThis.fetch
const post=async(path,body)=>{const r=await real(api+path,body?{method:'POST',body:JSON.stringify(body)}:{});if(!r.ok)throw Error('Ollama '+path+' HTTP '+r.status);return r.json()}

const bundle=await Promise.all(wanted.map(async set=>({set,...await import(sets[set])}))),companies=Object.assign({},...bundle.map(b=>b.companies))
const cases=bundle.flatMap(b=>[...b.cases,...(has('variants')?b.variants:[])].map(c=>({...c,set:b.set}))).filter(c=>c.id.includes(only))
for(const b of bundle)exam.checkCases([...b.cases,...b.variants],b.companies)

// The app keeps its saved filings beside the working folder, so the exam runs in a new empty one.
const room=fs.mkdtempSync(path.join(os.tmpdir(),'grace-exam-'));process.chdir(room);fs.mkdirSync('cache')
fs.writeFileSync('cache/tickers.json',JSON.stringify(Object.fromEntries(Object.values(companies).map((c,i)=>[i,{cik_str:c.facts.cik,ticker:c.ticker,title:c.name}]))))
for(const c of Object.values(companies))fs.writeFileSync('cache/'+String(c.facts.cik).padStart(10,'0')+'.json',JSON.stringify(c.facts))

let model='',seed=1,calls=[],lost=0
// A connection that dies on the way would stop the whole run. It is tried once more and counted. A timeout stays a timeout, because Grace treats a cancelled request differently.
const send=async(url,options)=>{
 for(let attempt=0;;attempt++){
  const stop=new AbortController(),timer=setTimeout(()=>stop.abort(new DOMException('No answer within a minute','TimeoutError')),60000)
  options.signal?.addEventListener('abort',()=>stop.abort(options.signal.reason),{once:true})
  try{const r=await real(url,{...options,signal:stop.signal}),text=await r.text();return {status:r.status,data:JSON.parse(text)}}
  catch(e){if(attempt||options.signal?.aborted)throw e;lost++}
  finally{clearTimeout(timer)}
 }
}
// Every request the app makes to Ollama passes through here. The model name and the seed are set, and the model stays loaded between questions.
// Grace normally frees the memory after each reply. That adds loading time but does not change an answer, so times below leave loading out.
globalThis.fetch=async(url,options={})=>{
 if(!String(url).startsWith(api))throw Error('The exam blocked '+url)
 if(!options.body){if(model==='offline')return Response.json({models:[]});const {status,data}=await send(url,options);return Response.json(data,{status})}
 if(model==='offline')throw TypeError('fetch failed')
 const body=JSON.parse(options.body);body.model=model;body.stream=false;body.keep_alive='10m';body.options={...body.options,seed}
 const {status,data}=await send(url,{...options,body:JSON.stringify(body)}),call={prompt:body.messages.map(m=>m.content),raw:data.message?.content||'',done:data.done_reason,promptTokens:data.prompt_eval_count||0,tokens:data.eval_count||0,ms:Math.round(((data.total_duration||0)-(data.load_duration||0))/1e6)}
 calls.push(call);return Response.json(data,{status})
}
const use=f=>import(pathToFileURL(path.join(app,f)))
const {handle}=await use('server.mjs'),{version}=await use('storage.mjs'),knowledge=fs.existsSync(path.join(app,'academy.mjs'))?(await use('academy.mjs')).knowledgeVersion:'none'

// What the model wrote, before any check. A chosen line ID is read back from the numbered lines it was given.
const plain=t=>String(t).replace(/\*\*/g,'').replace(/\s+/g,' ').trim()
export function draftText(call){
 let data;try{data=JSON.parse(call.raw)}catch{return {text:plain(call.raw),lead:plain(call.raw),picked:[]}}
 const lines=Object.fromEntries(call.prompt.join('\n').split('\n').map(l=>l.match(/^([A-Z]\d{1,2})[.:]? (.+)$/)).filter(Boolean).map(m=>[m[1],m[2]])),picked=[]
 const read=v=>typeof v==='string'?/^[A-Z]\d{1,2}$/.test(v)?lines[v]?(picked.push(lines[v]),lines[v]):'':v:Array.isArray(v)?v.map(read).join('\n'):''
 const lead=plain(read(data.conclusion??data.answer??''))
 return {text:Object.values(data).map(read).filter(Boolean).join('\n'),lead,picked:picked.map(plain)}
}
// How much of the model's own conclusion reached the reader. When code settled the opening line, the reply is counted apart and never as the model's.
function outcome(answer,instant,drafts,direct){
 if(instant&&!drafts.length)return 'code'
 if(direct)return 'direct'
 const shown=plain(answer).toLowerCase(),first=plain(answer.split('\n')[0]).toLowerCase(),same=s=>s&&shown.includes(s.toLowerCase().replace(/[.!?]+$/,''))
 if(drafts.some(d=>same(d.lead)))return 'kept'
 // A report whose ending was cut still came from the model.
 const cut=x=>{const w=x.toLowerCase().replace(/\s*\(f\d[^)]*\)/g,'').split(' ');for(let n=w.length;n>3;n--)if(shown.includes(w.slice(0,n).join(' ').replace(/[.,;:!?]+$/,'')+'.'))return true;return false}
 if(drafts.some(d=>exam.sentences(d.lead).some(same)||!d.picked.includes(d.lead)&&exam.sentences(d.lead).some(cut)||first.length>24&&d.lead.toLowerCase().includes(first.replace(/[.!?]+$/,''))))return 'part'
 if(drafts.some(d=>d.picked.some(p=>first.includes(p.toLowerCase().replace(/[.!?]+$/,'')))))return 'chosen'
 return drafts.length?'fallback':'code'
}
let results=[]
const facts=c=>{const list=(c.about||[c.ticker||c.selected]).map(t=>exam.truth(companies[t],c.interval||'annual',c.end||'2025-12-31'));return list.length===1&&(c.end||!c.about)&&!conceptual(c)?list[0]:{}}
// A general question has no filed figures behind its expected answer, so only the shared rules apply to it.
const conceptual=c=>!c.end
async function ask(c){
 calls=[];const started=performance.now();let reply,error
 const request=c.end?{question:c.question,financial:{ticker:c.ticker,interval:c.interval,end:c.end,focus:c.focus},depth:c.depth||'analyst'}:{question:c.question,rows:{selected:c.selected,companies:[],quotes:[]},depth:c.depth||'analyst'}
 try{reply=await handle(request)}catch(e){error=e.message;reply={answer:''}}
 const drafts=calls.map(draftText),truth=facts(c),first=drafts[0]
 return {id:c.id,set:c.set,category:c.category,style:c.style,...(c.variantOf&&{variantOf:c.variantOf}),question:c.question,model,seed,answer:reply.answer,...(error&&{error}),outcome:error?'error':outcome(reply.answer,reply.instant,drafts,reply.direct),final:exam.grade(reply.answer,c,truth),...(first&&{raw:exam.grade(first.text,c,truth)}),drafts,calls:calls.length,
  ms:Math.round(performance.now()-started),modelMs:calls.reduce((a,x)=>a+x.ms,0),promptTokens:calls.map(x=>x.promptTokens),tokens:calls.map(x=>x.tokens)}
}
const share=(n,of)=>n+'/'+of+(of?' ('+Math.round(100*n/of)+'%)':''),middle=l=>[...l].sort((a,b)=>a-b)[l.length>>1]||0
function summary(rows){
 const count=f=>rows.filter(f).length,answered=rows.filter(r=>r.drafts.length),v=(k,g)=>share(count(r=>r[g]?.verdict===k),g==='raw'?answered.length:rows.length)
 return {replies:rows.length,'opening line on point':share(count(r=>r.final.lead),rows.length),'final correct':v('correct','final'),'final partial':v('partial','final'),'final missed':v('missed','final'),'final wrong':v('wrong','final'),'draft correct':v('correct','raw'),'draft wrong':v('wrong','raw'),
  'missing data named':share(count(r=>r.category==='missing information'&&r.final.verdict==='correct'),count(r=>r.category==='missing information')),
  'conclusion kept':share(count(r=>r.outcome==='kept'),answered.length),'part kept':share(count(r=>r.outcome==='part'),answered.length),'built from chosen lines':share(count(r=>r.outcome==='chosen'),answered.length),'fallback':share(count(r=>r.outcome==='fallback'),answered.length),'opening settled by code':share(count(r=>r.outcome==='direct'),rows.length),'correct when settled by code':share(count(r=>r.outcome==='direct'&&r.final.verdict==='correct'),count(r=>r.outcome==='direct')),'no model needed':count(r=>r.outcome==='code'),errors:count(r=>r.outcome==='error'),
  'correct in the model’s words':share(count(r=>r.final.verdict==='correct'&&['kept','part','chosen'].includes(r.outcome)),answered.length),
  'second calls':count(r=>r.calls>1),'median ms':middle(answered.map(r=>r.modelMs)),'slowest ms':Math.max(0,...answered.map(r=>r.modelMs)),'median prompt tokens':middle(answered.map(r=>r.promptTokens[0])),'median written tokens':middle(answered.map(r=>r.tokens.reduce((a,b)=>a+b,0)))}
}
const save=()=>out&&fs.writeFileSync(out,JSON.stringify({version,knowledge,lost,at:new Date().toISOString(),node:process.version,cpu:os.cpus()[0]?.model.trim(),results},null,1))
if(has('regrade')){
 const saved=JSON.parse(fs.readFileSync(path.resolve(here,option('regrade')),'utf8')),known=Object.fromEntries(cases.map(c=>[c.id,c]))
 results=saved.results.filter(r=>known[r.id]).map(r=>{const c=known[r.id],truth=facts(c);return {...r,final:exam.grade(r.answer,c,truth),...(r.drafts.length&&{raw:exam.grade(r.drafts[0].text,c,truth)})}})
 console.log('Regraded Grace '+saved.version+' · '+results.length+' replies')
 for(const m of new Set(results.map(r=>r.model))){console.log('\n'+m);for(const [k,v] of Object.entries(summary(results.filter(r=>r.model===m))))console.log('  '+k.padEnd(30)+v)}
 if(out)fs.writeFileSync(out,JSON.stringify({...saved,results},null,1))
 process.chdir(here);fs.rmSync(room,{recursive:true,force:true,maxRetries:3});process.exit(0)
}
console.log('Grace '+version+' · knowledge '+knowledge+' · '+cases.length+' questions × '+repeat+' · '+models.join(', '))
try{
 const installed=models[0]==='offline'?models:(await post('tags')).models.map(m=>m.name)
 for(model of models){
  if(!installed.includes(model)){console.log('Skipped '+model+'. It is not installed.');continue}
  const mine=model!=='offline'&&!(await post('ps')).models.some(m=>m.name===model)
  if(mine)await post('generate',{model,keep_alive:'10m'})
  try{for(seed=1;seed<=repeat;seed++)for(const c of cases){results.push(await ask(c));if(results.length%10===0)save()}}
  finally{if(mine)await post('generate',{model,keep_alive:0})}
  console.log('\n'+model);for(const [k,v] of Object.entries(summary(results.filter(r=>r.model===model))))console.log('  '+k.padEnd(30)+v);save()
 }
}finally{globalThis.fetch=real;process.chdir(here);fs.rmSync(room,{recursive:true,force:true,maxRetries:3});save()}
if(lost)console.log('\n'+lost+' lost connections were tried again')
if(out)console.log('\nSaved '+out)
process.exit(0)