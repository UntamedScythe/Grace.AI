import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
// Chat in a real browser, in the side panel and the expanded draft. Fictional companies, a stubbed model, a temporary store and no network.
// node verify-chat.mjs [folder for screenshots]
const shots=process.argv[2]&&path.resolve(process.argv[2])
if(shots)fs.mkdirSync(shots,{recursive:true})
const work=fs.mkdtempSync(path.join(os.tmpdir(),'grace-chat-'))
process.chdir(work);fs.mkdirSync('cache')
process.argv[2]='';process.argv[3]='test'
const {studies}=await import('./market.mjs')
const day=86400000,now=Date.now(),iso=t=>new Date(t).toISOString().slice(0,10),stamp=new Date(now).toISOString()
const put=(name,value)=>fs.writeFileSync('cache/'+name+'.json',JSON.stringify(value))
put('tickers',{0:{cik_str:1,ticker:'DEMO',title:'Demo Robotics Inc'},1:{cik_str:2,ticker:'OTHR',title:'Other Widgets Corp'}})
const ends=['2024-12-31','2025-03-31','2025-06-30','2025-09-30','2025-12-31','2026-03-31'],next=d=>iso(Date.parse(d)+day)
for(const [cik,name,k] of [[1,'Demo Robotics Inc',1],[2,'Other Widgets Corp',3]]){
 const flow=list=>({units:{USD:[...ends.slice(1).map((end,i)=>({start:next(ends[i]),end,val:list[i]*k*1e6,form:'10-Q',filed:iso(Date.parse(end)+30*day),accn:'000000000'+cik+'-26-00000'+i})),{start:'2025-01-01',end:'2025-12-31',val:list.slice(0,4).reduce((a,b)=>a+b)*k*1e6,form:'10-K',filed:'2026-02-20',accn:'000000000'+cik+'-26-000009'},{start:'2024-01-01',end:'2024-12-31',val:list[0]*3*k*1e6,form:'10-K',filed:'2025-02-20',accn:'000000000'+cik+'-25-000009'}]}})
 const point=(a,b)=>({units:{USD:[{end:'2025-12-31',val:a*k*1e6,form:'10-K',filed:'2026-02-20',accn:'000000000'+cik+'-26-000009'},{end:'2026-03-31',val:b*k*1e6,form:'10-Q',filed:'2026-04-30',accn:'000000000'+cik+'-26-000004'}]}})
 put('000000000'+cik,{cik,entityName:name,facts:{'us-gaap':{Revenues:flow([60,70,72,78,75]),NetIncomeLoss:flow([7,8,8,10,12]),NetCashProvidedByUsedInOperatingActivities:flow([16,17,18,19,20]),InventoryNet:point(40,46),Liabilities:point(100,104),StockholdersEquity:point(230,240)}}})
}
for(const [t,base] of [['DEMO',70],['OTHR',140]]){
 const bars=Array.from({length:320},(_,i)=>{const c=+(base+i*.05+6*Math.sin(i/9)).toFixed(2);return {date:iso(now-(320-i)*day),asOf:new Date(now-(320-i)*day).toISOString(),o:c-.3,h:c+1,l:c-1,c,v:1e6+(i===319?1.6e6:0)}})
 put('history-'+t,{updated:stamp,checked:stamp,value:studies(bars)})
 put('news-'+t,{updated:stamp,checked:stamp,value:[{title:t+' opens a fictional plant',publisher:'Example Wire',date:iso(now-day),published:stamp,related:[t],url:'https://example.com/'+t}]})
}
let sent=[],answers=[],gate=null,outside=0
const direct=globalThis.fetch
globalThis.fetch=async(url,o)=>{
 url=String(url)
 if(url.startsWith('http://127.0.0.1:11434/')){
  if(url.endsWith('/ps'))return Response.json({models:[]})
  if(url.endsWith('/tags'))return Response.json({models:[{name:'qwen3:8b'}]})
  const body=JSON.parse(o.body);sent.push(body)
  if(gate)await Promise.race([gate,new Promise((_,no)=>o.signal.addEventListener('abort',()=>no(o.signal.reason)))])
  const r=answers.length>1?answers.shift():answers[0]||['No figure is needed.'],keys=Object.keys(body.format?.properties||{})
  // Filed statements are answered with one conclusion and the numbers of checked lines.
  const content=!body.format?r.join('\n'):keys.includes('observations')?JSON.stringify({conclusion:r[0],observations:['F1','F2']}):keys.includes('points')?JSON.stringify({answer:r[0],points:r.slice(1)}):JSON.stringify(Object.fromEntries(keys.map((k,i)=>[k,keys.length===1?r.join(' '):r[i]??'Nothing further is supplied for the '+k+' field.'])))
  return new Response(JSON.stringify({done:true,done_reason:'stop',message:{content}})+'\n')
 }
 if(!url.startsWith('http://127.0.0.1:')){outside++;throw Error('Offline test')}
 return direct(url,o)
}
const app=await import('./server.mjs')
app.startDashboard();await once(app.dashboard,'listening')
const browser=['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>fs.existsSync(p))
assert(browser,'Install Chrome or Edge to run this check.')
const chrome=spawn(browser,['--headless=new','--disable-gpu','--no-first-run','--disable-background-networking','--disable-sync','--remote-debugging-port=0','--user-data-dir='+work+'/browser','--window-size=1440,1000','http://127.0.0.1:4792/'],{windowsHide:true,stdio:'ignore'})
async function until(fn,why='Timed out'){let error;for(let i=0;i<120;i++){try{const r=await fn();if(r)return r}catch(e){error=e}await delay(100)}throw Error(why+(error?' · '+error.message:''))}
let failed
try{
 const page=await until(async()=>{const port=fs.readFileSync(work+'/browser/DevToolsActivePort','utf8').split(/\s/)[0];return (await (await direct('http://127.0.0.1:'+port+'/json/list')).json()).find(p=>p.url.startsWith('http://127.0.0.1:4792'))},'Browser did not open')
 const socket=new WebSocket(page.webSocketDebuggerUrl);await once(socket,'open')
 let id=0;const waiting=new Map(),errors=[]
 socket.addEventListener('message',m=>{const d=JSON.parse(m.data);if(d.method==='Runtime.exceptionThrown')errors.push(d.params.exceptionDetails.exception?.description||d.params.exceptionDetails.text);waiting.get(d.id)?.(d);waiting.delete(d.id)})
 const command=(method,params={})=>new Promise((yes,no)=>{const n=++id;waiting.set(n,d=>d.error?no(Error(d.error.message)):yes(d.result));socket.send(JSON.stringify({id:n,method,params}))})
 const run=async expression=>{const r=await command('Runtime.evaluate',{expression:'(async()=>{'+expression+'})()',awaitPromise:true,returnByValue:true,userGesture:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description);return r.result.value}
 const get=expression=>run('return '+expression)
 const shot=async name=>{if(shots)fs.writeFileSync(shots+'/'+name+'.png',Buffer.from((await command('Page.captureScreenshot',{format:'png'})).data,'base64'))}
 const press=async(key,text)=>{await command('Input.dispatchKeyEvent',{type:'keyDown',key,code:key==='Enter'?'Enter':key,windowsVirtualKeyCode:key==='Enter'?13:9,...(text&&{text})});await command('Input.dispatchKeyEvent',{type:'keyUp',key})}
 await command('Runtime.enable');await command('Page.enable')
 const ready=()=>until(()=>get("!!vaultEpoch&&$('dbError').hidden&&series.length>0"),'Dashboard did not load')
 await until(()=>get("!!vaultEpoch"))
 // A clean profile is concise by default and writes nothing until it changes.
 assert.deepEqual(await get("[$('depth').value,prefs.graceDepth??null,$('mode').value]"),['analyst',null,'Analyst'])
 await run("if($('welcomeBox').open)$('welcomeBox').close();$('online').checked=false;prefs.research='no';lists[0][1]='DEMO OTHR';selectList(0);await scan()")
 await ready()
 const idle=()=>until(()=>get("!chatBusy"),'Reply did not finish')
 const show=async t=>{await run("if(selected!=='"+t+"')choose('"+t+"');location.hash='desk'");await until(()=>get("selected==='"+t+"'&&series.length>0"))}
 const type=text=>run("$('q').value="+JSON.stringify(text)+";$('q').dispatchEvent(new Event('input'))")
 const send=async text=>{if(text)await type(text);await run("$('chat').requestSubmit()");await idle()}
 const click=label=>run("const b=[...document.querySelectorAll('#chatNotice button,#messages button')].filter(b=>b.textContent==="+JSON.stringify(label)+"&&!b.disabled).at(-1);if(!b)throw Error('No button "+label+"');b.click()")
 const last=()=>get("$('messages').lastElementChild.innerText"),notice=()=>get("$('chatNotice').hidden?'':$('chatNotice').innerText.replace(/\\s+/g,' ').trim()")
 const stored=()=>get("currentThread?(await vault('open',{id:currentThread})).messages.map(m=>[m.role,m.topic,m.content]):[]")
 const layout=async name=>{const open=await get("$('draftDialog').open");if(name==='expanded'&&!open)await run("$('expandDraft').click()");if(name==='panel'&&open)await run("$('collapseDraft').click()")}
 const payload=()=>sent.at(-1).messages.at(-1).content.split('\nMy question:')[0]
 const fresh=async()=>{await layout('panel');await run("draftedText='';draftedTicker='';$('q').value='';displayThread();panel('Chat')")}
 const wide=()=>get("document.querySelector('#chat').scrollWidth<=document.querySelector('#chat').clientWidth+1&&document.querySelector('#messages').scrollWidth<=document.querySelector('#messages').clientWidth+1")

 // Scenario 1. A DEMO conversation, an OTHR chart and an unsent draft, in both layouts.
 for(const place of ['panel','expanded'])for(const drafted of [false,true]){
  const name=place+(drafted?' with a drafted setup':'')
  const begin=async()=>{
   await fresh();await show('DEMO');answers=[['Risk is moderate.']]
   await send('How risky does it look?');assert.equal(await notice(),'',name)
   if(drafted)await run("researchDraft('DEMO','Assess this day setup for DEMO. Explain the signals and invalidation.')")
   else await type('How risky does it look now?')
   await layout(place);const draft=await get("$('q').value"),before=(await stored()).length
   await run("choose('OTHR')");await until(()=>get("selected==='OTHR'&&series.length>0"))
   sent=[]
   assert.match(await notice(),drafted?/^You’re viewing OTHR while your draft is about DEMO\./:/^You’re viewing OTHR while discussing DEMO\./,name)
   assert.equal(await get("$('q').value"),draft);assert(await get("$('chatNotice').offsetWidth>0"),name+' shows the notice')
   // Sending first asks. It saves nothing and calls nothing.
   await send();assert.equal(sent.length,0,name);assert.equal((await stored()).length,before);assert.equal(await get("$('q').value"),draft)
   assert.match(await notice(),/before sending/);assert.equal(await get("document.activeElement.textContent"),'Switch conversation',name+' keyboard focus')
   assert(await wide(),name+' overflow')
   return {draft,before}
  }
  let {draft,before}=await begin();await shot('1-'+place+(drafted?'-draft':''))
  await press('Tab');assert.equal(await get("document.activeElement.textContent"),'Continue with DEMO');await press('Enter','\r')
  assert.equal(await notice(),'');assert.equal(await get("$('q').value"),draft)
  await send();assert.equal(sent.length,1,name);assert.deepEqual((await stored()).at(-1).slice(0,2),['assistant','DEMO'])
  assert(!/OTHR|sampledCloses/.test(payload()),name+' '+payload().slice(0,300))
  assert.equal(await notice(),'','No second prompt after a choice');await send('Is it growing?');assert(sent.length>1&&sent.length<4&&sent.slice(1).every(b=>!/OTHR/.test(JSON.stringify(b.messages))),name+' '+sent.length)
   // The filed statements answer it, and the unrelated stub sentence is not shown.
   assert.match(await last(),/\$280\.00 million/);assert(!/Risk is moderate/.test(await last()))
  await show('DEMO');await show('OTHR')
  await begin();const old=await get('currentThread');await click('Switch conversation');await until(()=>get("!chatBusy&&currentThread!=="+JSON.stringify(old)))
  assert.equal(await get("$('q').value"),draft,name);assert.equal(await notice(),'')
  assert.equal((await get("(await vault('open',{id:"+JSON.stringify(old)+"})).messages.length")),before,'The earlier conversation is unchanged')
  await send();assert.equal(sent.length,1);assert.deepEqual((await stored()).at(-2).slice(0,2),['user',drafted?'DEMO':'OTHR'])
  if(drafted){assert.match(await last(),/DEMO chart is not open/);assert(!/OTHR/.test(payload()))}else assert(!/DEMO/.test(payload()),payload().slice(0,400))
  await begin();await click('Compare both');assert.equal(sent.length,0);assert.equal(await get("$('q').value"),'Compare DEMO and OTHR. '+draft)
  await send();assert.equal(sent.length,1);assert(/"DEMO":\[/.test(payload())&&/"OTHR":\[/.test(payload())||drafted,payload().slice(-600))
 }
 console.log('Company notice, three choices, both layouts and drafted setups passed')
 await fresh();await show('DEMO');await send('How risky does it look?');await show('OTHR');sent=[]
 // An explicit ticker, a greeting, a definition and an account question need no choice.
 for(const [q,topic] of [['How risky is OTHR?','OTHR'],['What is RSI?','OTHR']]){await send(q);assert.equal((await stored()).at(-1)[1],topic,q)}
 await fresh();await show('DEMO');await send('How risky does it look?');await show('OTHR');sent=[]
 await send('How much cash do I have?');assert.equal(sent.length,0);assert.match(await last(),/manual ledger/i);assert(!/paper account|balance sheet/i.test(await last()));assert.match(await notice(),/discussing DEMO/)
 sent=[];await send('How much cash did I have last year?');assert.equal(sent.length,0);assert.match(await last(),/cannot be verified/);assert.match(await last(),/no recorded cash balance/);assert(!/\$\d/.test(await last()))
 sent=[];await send('Is my cash balance too low?');assert.equal(sent.length,1);assert(!/sampledCloses|reportedFigures|"simulation"/.test(payload()));assert.match(await notice(),/discussing DEMO/)
 // The chart changes while the draft is being checked.
 await type('How risky does it look now?');sent=[]
 await run("const real=api;api=async(d,s)=>{const r=await real(d,s);if(d.kind==='chatScope'){api=real;choose('DEMO')}return r};$('chat').requestSubmit()")
 await until(()=>get("selected==='DEMO'&&!chatBusy&&series.length>0"));assert.equal(sent.length,0);assert.match(await get("$('chatState').textContent"),/changed/);assert.equal(await get("$('q').value"),'How risky does it look now?')
 // The chart changes after sending. The request keeps the screen it was asked on.
 let open;gate=new Promise(r=>open=r);await run("$('chat').requestSubmit();choose('OTHR')");await until(()=>sent.length);assert(/"selected":"DEMO"/.test(payload())&&!/OTHR/.test(payload().replace(/"companies".*/,'')));open();gate=null;await idle()
 assert.deepEqual((await stored()).slice(-2).map(m=>m[1]),['DEMO','DEMO'])

 // Scenario 11. Actions on a reply keep its company, evidence and question after the chart changes.
 await fresh();await show('DEMO');answers=[['Revenue was $75 million in Q1 2026.','The margin is not described.']];sent=[]
 await send('What was revenue in Q1 2026?');await shot('2-reply');const original=payload(),label=await get("$('messages').querySelector('.given').textContent")
 assert.match(label,/^Context supplied · DEMO quarter ended 2026-03-31 against 2025-03-31 · SEC figures/);assert(!/chart/i.test(label))
 await show('OTHR');sent=[]
 await click('Show evidence');assert.equal(sent.length,0);assert.match(await get("$('messages').querySelector('.evidence').innerText"),/Revenue · quarter ended 2026-03-31 · \$75\.00 million.*SEC 10-Q/)
 assert(await get("$('messages').querySelector('.evidence a').href.startsWith('https://www.sec.gov/')"));await shot('3-evidence')
 answers=[['Revenue rose 25.0% to $75.00 million, while net income rose 71.4% to $12.00 million.']]
 const turns=(await stored()).length
 await click('Deeper analysis');await idle();assert.equal(sent.length,1);assert.equal(payload(),original,'The original evidence is reused');assert.match(await last(),/Deeper analysis[\s\S]*rose 25\.0% to \$75\.00 million[\s\S]*DEMO, quarter ended 2026-03-31/);await shot('4-deeper')
 const after=await stored();assert.equal(after.length,turns+1);assert.deepEqual(after.at(-1).slice(0,2),['assistant','DEMO']);assert.equal(after.filter(m=>m[0]==='user').length,1)
 assert.equal(await get("$('depth').value"),'analyst');assert.equal(await get("[...$('messages').querySelectorAll('button')].filter(b=>b.textContent==='Deeper analysis'&&!b.disabled).length"),0,'It expands once')
 answers=[['Revenue rose 25.0% to $75.00 million.']];sent=[];await click('Challenge this');await idle();assert.equal(sent.length,1);assert(/strongest evidence against the earlier answer/.test(sent[0].messages[0].content));assert.match(await last(),/DEMO, quarter ended 2026-03-31/);assert.equal(await get("$('mode').value"),'Analyst')
 sent=[];await click('Compare peers');assert.equal(sent.length,0);assert.match(await get("$('q').value"),/^Compare DEMO with/);await run("$('q').value=''")
 // A question the statements do not settle keeps the ordinary format, with its own deeper and challenging replies.
 await fresh();await show('DEMO');answers=[['Risk is moderate.','Revenue is dated.','Growth is not described.','Demand could slow.','No peer data is supplied.']];sent=[]
 await send('How risky does it look?');sent=[];await click('Deeper analysis');await idle();assert.equal(sent.length,1);assert.match(await last(),/Deeper analysis[\s\S]*Counterevidence/)
 answers=[['The case against it is that growth may not last.']];sent=[];await click('Challenge this');await idle();assert.equal(sent.length,1);assert(/Devil’s advocate/.test(sent[0].messages.at(-1).content)&&/Challenge the earlier answer/.test(sent[0].messages[0].content));assert.equal(await get("$('mode').value"),'Analyst')
 // Balances answer from filings, so there is nothing for a model to expand.
 await show('DEMO');sent=[];await send('What is inventory?');assert.equal(sent.length,0);assert.match(await last(),/\$46\.00 million/);assert(!/Deeper analysis|Challenge this/.test(await last()))
 // A chart that is not open is offered, not assumed.
 await send('Is the OTHR RSI overbought?');assert.equal(sent.length,0);assert.match(await last(),/OTHR chart is not open/);await click('Open OTHR chart');await until(()=>get("selected==='OTHR'"))
 console.log('Reply actions, original evidence, balances and missing-chart offer passed')

 // Scenario 12. Depth, cancel, retry, reload and reopened history.
 await fresh();await show('DEMO');answers=[['Risk is moderate.']]
 await run("$('depth').value='quick';$('depth').onchange()");sent=[];await send('How risky does it look?');assert.deepEqual(Object.keys(sent[0].format.properties),['answer'])
 await run("$('depth').value='deep';$('depth').onchange();$('mode').selectedIndex=1")
 gate=new Promise(r=>open=r);sent=[];await run("$('q').value='How volatile is it?';$('chat').requestSubmit()");await until(()=>sent.length)
 assert.equal(await get("$('cancelChat').hidden"),false);await run("$('cancelChat').click()");await idle();gate=null
 assert.match(await last(),/^Cancelled\s*Try again$/);assert.equal((await stored()).filter(m=>m[2]==='How volatile is it?').length,1);assert.equal((await stored()).at(-1)[0],'user','No partial draft is saved');await shot('5-cancelled')
 answers=[['Volatility is moderate.','Dated bars support it.','The sample is short.','A gap could widen it.','No options data is supplied.']];sent=[]
 await click('Try again');await idle();assert.equal(sent.length,1);const kept=await stored();assert.equal(kept.filter(m=>m[2]==='How volatile is it?').length,1);assert.match(kept.at(-1)[2],/\*\*Conclusion\*\*/)
 await until(()=>get("!pendingChanges().length"));await run("await flushPrefs()")
 await command('Page.reload');await delay(400);await ready();await until(()=>get("!!currentThread&&!chatBusy"))
 assert.deepEqual(await get("[$('depth').value,$('mode').value,prefs.graceDepth]"),['deep','Analyst','deep'],'Depth persists apart from the persona')
 assert.equal((await stored()).length,kept.length);assert.equal(await get("$('messages').querySelectorAll('.given,.evidence').length"),0,'Reopened replies claim no evidence');assert.match(await get("$('chatState').textContent"),/Evidence lists last until/)
 // Reopening an old conversation on another chart shows the notice, not new evidence.
 await show('OTHR');assert.match(await notice(),/viewing OTHR while discussing DEMO/)
 // Narrow window.
 await command('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});await delay(300);await run("$('chat').scrollIntoView({block:'end'})");assert(await wide(),'Narrow overflow');await shot('6-narrow');await run("$('expandDraft').click()");assert(await wide());await shot('7-narrow-expanded');await run("$('collapseDraft').click()")
 console.log('Depth, cancel, retry, reload, reopened history and narrow layout passed')
 assert.deepEqual(errors,[],'Page errors');assert.equal(outside,0,'No outside requests')
}catch(e){failed=e}finally{
 chrome.kill();app.dashboard.close();app.dashboard.closeAllConnections()
}
if(failed){console.error(failed);process.exit(1)}
console.log('Chat browser check passed · simulated model');process.exit(0)
