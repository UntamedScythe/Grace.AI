import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {finalReply} from './inference.mjs'
// End to end chat checks with fictional companies, a stubbed model and a temporary cache.
process.chdir(fs.mkdtempSync(path.join(os.tmpdir(),'grace-accuracy-')))
fs.mkdirSync('cache')
const {handle}=await import('./server.mjs')
const day=86400000,now=Date.now(),iso=t=>new Date(t).toISOString().slice(0,10),put=(name,value)=>fs.writeFileSync('cache/'+name+'.json',JSON.stringify(value))
const quarters=[];let last=now-60*day
for(let i=0;i<4;i++){quarters.unshift({start:iso(last-90*day),end:iso(last)});last-=91*day}
const usd=(val,form='10-Q')=>({units:{USD:quarters.map(q=>({...q,val,form,filed:iso(now-30*day),accn:'q'}))}}),point=(val,unit)=>({units:{[unit]:[{end:quarters[3].end,val,form:'10-Q',filed:iso(now-30*day),accn:'b'}]}})
const company=(cik,net)=>({cik,entityName:'Fictional',facts:{'us-gaap':{Revenues:usd(1e9),NetIncomeLoss:usd(net),CommonStockSharesOutstanding:point(100e6,'shares')}}})
put('tickers',{0:{cik_str:1,ticker:'DEMO',title:'Demo Robotics Inc'},1:{cik_str:2,ticker:'OTHR',title:'Other Widgets Corp'},2:{cik_str:3,ticker:'DECX',title:'Decemfic Inc'},3:{cik_str:4,ticker:'SEPX',title:'Septemfic Inc'},4:{cik_str:5,ticker:'JANX',title:'Januarfic Inc'}})
put('0000000001',company(1,100e6));put('0000000002',company(2,10e6))
// Quarterly reporters with December, September and January fiscal year ends. Each just closed its first fiscal quarter.
// That quarter: revenue $75M, operating margin 20%, free cash flow $15M, diluted EPS $3.00, equity $250M. The year before: revenue $60M.
const reporter=(cik,ends)=>{
 const next=d=>iso(Date.parse(d)+day),spans=ends.slice(1).map((end,i)=>({start:next(ends[i]),end})),years=[0,4].map(i=>({start:next(ends[i]),end:ends[i+4]}))
 const flows=(quarter,annual,unit='USD')=>({units:{[unit]:[...spans.map((p,i)=>({...p,val:quarter[i],form:'10-Q',filed:iso(Date.parse(p.end)+30*day),accn:'q'+i})),...years.map((p,i)=>({...p,val:annual[i],form:'10-K',filed:iso(Date.parse(p.end)+50*day),accn:'k'+i}))]}})
 return {cik,entityName:'Fictional',facts:{'us-gaap':{Revenues:flows([50e6,52e6,53e6,55e6,60e6,70e6,72e6,78e6,75e6],[210e6,280e6]),OperatingIncomeLoss:flows([5e6,5e6,5e6,6e6,9e6,10e6,10e6,13e6,15e6],[21e6,42e6]),
  NetCashProvidedByUsedInOperatingActivities:flows([9e6,9e6,9e6,9e6,16e6,17e6,18e6,19e6,20e6],[36e6,70e6]),PaymentsToAcquirePropertyPlantAndEquipment:flows([4e6,4e6,4e6,4e6,5e6,5e6,5e6,5e6,5e6],[16e6,20e6]),
  EarningsPerShareDiluted:flows([1,1.1,1.2,1.3,2,2.4,2.6,2.8,3],[4.6,9.8],'USD/shares'),StockholdersEquity:{units:{USD:[[ends[8],230e6,'10-K'],[ends[9],250e6,'10-Q']].map(([end,val,form])=>({end,val,form,filed:iso(Date.parse(end)+30*day),accn:'e'+form}))}}}}}
}
put('0000000003',reporter(3,['2023-12-31','2024-03-31','2024-06-30','2024-09-30','2024-12-31','2025-03-31','2025-06-30','2025-09-30','2025-12-31','2026-03-31']))
put('0000000004',reporter(4,['2023-09-30','2023-12-31','2024-03-31','2024-06-30','2024-09-30','2024-12-31','2025-03-31','2025-06-30','2025-09-30','2025-12-31']))
put('0000000005',reporter(5,['2024-01-31','2024-04-30','2024-07-31','2024-10-31','2025-01-31','2025-04-30','2025-07-31','2025-10-31','2026-01-31','2026-04-30']))
const bars=Array.from({length:60},(_,i)=>({date:iso(now-(60-i)*day),o:80,h:81,l:79,c:80,v:1e6})),stamp=new Date(now).toISOString()
for(const t of ['DEMO','OTHR']){
 put('history-'+t,{updated:stamp,checked:stamp,value:bars})
 put('filingPrices-'+t,{updated:stamp,value:{bars:bars.map(b=>({date:b.date,close:b.c})),splits:[]}})
}
// DEMO is worth 20× its trailing income and OTHR 200×.
const rows=()=>({selected:'DEMO',companies:[{ticker:'DEMO',growth:5},{ticker:'OTHR',growth:50}],latestDaily:{date:bars.at(-1).date,c:80},thesis:'DEMO private thesis',portfolio:{cash:4321,positions:[{ticker:'DEMO',avg:61.23}]}})
let calls=[],replies=[],hook
const direct=globalThis.fetch
globalThis.fetch=async(url,o)=>{
 if(String(url).endsWith('/ps'))return Response.json({models:[]})
 assert(String(url).endsWith('/chat'),'Unexpected network request')
 const body=JSON.parse(o.body);calls.push(body)
 await hook?.(calls.length,o.signal)
 const r=replies[Math.min(calls.length,replies.length)-1],reply={done_reason:r.done||'stop',done:true,message:{content:r.text??(body.format?JSON.stringify({answer:r[0],points:r.slice(1)}):r.join('\n'))}}
 return body.stream?new Response(JSON.stringify(reply)+'\n'):Response.json(reply)
}
const ask=async(question,list=[['No figure is needed.']],extra={},flow)=>{calls=[];replies=list;const {answer,context}=await handle({question,rows:rows(),statements:false,...extra},flow);return {answer,context,sent:calls.at(-1)?.messages.at(-1).content.split('\nMy question:')[0]||'',calls:calls.length}}
try{
 // The named company replaces the open one, including its context.
 let r=await ask('Why is Other Widgets valued like this?')
 assert(r.sent.includes('200.00×')&&!/DEMO|private thesis|61\.23/.test(r.sent),r.sent.slice(0,300))
 r=await ask('How risky is DEMO?');assert(r.sent.includes('private thesis')&&/reportedFigures.*20\.00×/.test(r.sent))
 r=await ask('ZZZQ P/E?');assert(r.answer.includes('ZZZQ')&&!r.answer.includes('20.00×')&&r.calls===0)
 r=await ask('Compare the P/E of OTHR and ZZZQ',[['OTHR trades at a P/E of 200.00×.']]);assert.match(r.answer,/^I could not match ZZZQ\. This covers OTHR\./)
 // A follow-up stays with the company the user just named.
 const history=[{role:'user',content:'[DEMO] Tell me about OTHR'},{role:'assistant',content:'[DEMO] OTHR has a P/E of 987.65×.'}]
 r=await ask('What is its P/E?',undefined,{history});assert(r.answer.startsWith('**OTHR Trailing P/E**')&&r.calls===0)
 r=await ask('Why does it look that way?',undefined,{history});assert(!JSON.stringify(calls).includes('987.65'))
 // Wrong company, wrong label and invented values never reach the user. One retry at most.
 for(const bad of ['OTHR trades at a P/E of 20.00×.','DEMO revenue is $8.0 billion.','Peers trade at a P/E of 15-20.']){
  r=await ask('Compare DEMO and OTHR',[[bad]])
  assert.equal(r.calls,2);assert(!r.answer.includes(bad)&&r.answer.includes('**DEMO**')&&r.answer.includes('200.00×'),r.answer)
 }
 r=await ask('Compare DEMO and OTHR',[['OTHR trades at 20.00×.'],['OTHR trades at 200.00×, while DEMO trades at 20.00×.']])
 assert.equal(r.answer,'OTHR trades at 200.00×, while DEMO trades at 20.00×.')
 r=await ask('Is DEMO expensive?',[['It trades at a P/E of 20.00×.','Enterprise value is $123 billion.','Read the next 10-Q.']])
 assert.deepEqual([r.calls,r.answer],[1,'It trades at a P/E of 20.00×.\n\n• Read the next 10-Q.'])
 r=await ask('Give me a detailed analysis of DEMO',[['**Value**\nThe P/E is 20.00×.\nDebt is $77 billion.']]);assert(r.answer.includes('20.00×')&&!r.answer.includes('$77')&&/removed lines/.test(r.answer))
 // An unfinished first draft gets the same single retry, as a short answer.
 r=await ask('Give me a detailed analysis of DEMO',[{text:'Okay, the user wants',done:'length'},['The P/E is 20.00×.']]);assert.deepEqual([r.calls,r.answer],[2,'The P/E is 20.00×.'])
 r=await ask('Give me a detailed analysis of DEMO',[{text:'Okay, the user wants',done:'length'}]);assert(r.calls===2&&/did not finish/.test(r.answer)&&r.answer.includes('20.00×'))
 // An assumption in the question is not evidence. Arithmetic on the user's own numbers is allowed.
 r=await ask('I think the DEMO P/E is 5. Is that cheap?',[['DEMO has a P/E of 5.']]);assert(!r.answer.includes('P/E of 5.')&&r.answer.includes('20.00×'))
 r=await ask('Suppose sales go from 100 million to 120 million. What is the increase?',[['Sales increase by 20%.']]);assert.deepEqual([r.calls,r.answer],[1,'Sales increase by 20%.'])
 // The same question, padded past 240 characters, gets the same protection.
 const long=(q,size)=>q+' '+'Please explain the reasoning in plain language. '.repeat(20).slice(0,size-q.length-1)
 for(const size of [240,241,900]){
  r=await ask(long('DEMO has an enterprise value of $123 billion. Is that high?',size),[['DEMO has an enterprise value of $123 billion.']]);assert(r.calls===2&&/^I left out my draft/.test(r.answer)&&r.answer.includes('could not verify $123 billion from your question')&&r.answer.includes('20.00×'),r.answer)
  r=await ask(long('Is ZZZQ undervalued?',size));assert(r.calls===0&&r.answer.includes('ZZZQ')&&!r.answer.includes('20.00×'),r.answer)
 }
 r=await ask('is othr undervalued today?');assert(r.sent.includes('200.00×')&&!r.sent.includes('private thesis'))
 r=await ask('Is DEMO expensive?',[['The P/E was 20.00× in 2020.'],['The P/E is 20.00×.']]);assert.deepEqual([r.calls,r.answer],[2,'The P/E is 20.00×.'])
 r=await ask('What is the P/E of ZZZQ and is othr cheap?',[['OTHR trades at a P/E of 200.00×.']]);assert.match(r.answer,/^I could not match ZZZQ\. This covers OTHR\./)
 r=await ask('Is the market cap $123 billion?',[['The market cap is $123 billion.']]);assert(r.calls===2&&/^I left out my draft/.test(r.answer)&&r.answer.includes('could not verify $123 billion from your question'),r.answer)
 r=await ask('If earnings fall 20%, what happens to the P/E?',[['The P/E is 99.00×.']]);assert(/^I left out my draft/.test(r.answer)&&!r.answer.includes('could not verify'),r.answer)
 r=await ask('is othr or zzzq cheaper?',[['OTHR trades at a P/E of 200.00×.']]);assert.match(r.answer,/^I could not match zzzq\. This covers OTHR\./)
 r=await ask('is zzzcorp cheaper than yyycorp?');assert(r.calls===0&&!r.answer.includes('20.00×')&&/zzzcorp/.test(r.answer),r.answer)
 // A figure belongs to one fiscal quarter and year, whether the reply names it or only the question does.
 const period=async(ticker,question,list,wanted,extra={})=>{
  const {answer}=await ask(question,[Array.isArray(list)?list:[list]],{rows:{selected:ticker,companies:[]},...extra}),kept=answer.replace(/\n+(?:• )?/g,'\n')===[list].flat().join('\n')
  assert(kept||answer.startsWith('I left out my draft'),question+' => '+answer.slice(0,160))
  assert.equal(kept,wanted,ticker+' | '+question+' | '+list+' => '+answer.slice(0,160))
  // The route a user takes. A question about a filed figure gets the checked statement reply, and the wrong sentence never comes through there either.
  const real=await ask(question,[Array.isArray(list)?list:[list]],{rows:{selected:ticker,companies:[]},statements:true,...extra})
  if(real.context?.kind==='financial')routed++
  if(!wanted)assert(!real.answer.replace(/\n+(?:• )?/g,'\n').includes([list].flat().join('\n')),question+' => '+real.answer)
 }
 let routed=0
 const flows=['Revenue was $75 million','Free cash flow was $15 million','Diluted EPS was $3.00','Operating margin was 20%','Revenue grew 25%','Operating income was $15 million','Equity was $250 million']
 for(const amount of ['€75 million','£75 million','75 million EUR','GBP 75 million','CAD$75 million','¥75 million','USD 75 million','75 million USD','$75 million']){
  await period('DECX','What was revenue in Q1 2026?', 'Revenue was '+amount+'.',amount.includes('USD')||amount.startsWith('$'))
 }
 await period('DECX','What was diluted EPS in Q1 2026?','Diluted EPS was €3.00.',false)
 await period('OTHR','What was OTHR P/E in Q1 2020?', 'OTHR P/E was 200×.',false)
 await period('OTHR','What is OTHR P/E today?', 'OTHR P/E is 200×.',true)
 for(const said of flows){
  await period('DECX','How did the company do?',said+' in Q1 2026.',true);await period('DECX','What happened in Q1 2026?',said+'.',true)
  for(const wrong of ['Q3 2026','Q1 2027','Q1 2025','Q2 2026']){await period('DECX','How did the company do?',said+' in '+wrong+'.',false);await period('DECX','What happened in '+wrong+'?',said+'.',false)}
 }
 for(const [ticker,question,said,wanted] of [
  ['DECX','What was diluted EPS in Q3 2026?','Diluted EPS was $3.00.',false],['DECX','What was diluted EPS in Q1 2026?','Diluted EPS was $3.00.',true],
  // Other ways to write a quarter, in the reply or the question.
  ['DECX','How is it doing?','In its third fiscal quarter of 2026, revenue was $75 million.',false],['DECX','How is it doing?','In its first fiscal quarter of 2026, revenue was $75 million.',true],
  ['DECX','How is it doing?','In the third quarter of 2026, revenue was $75 million.',false],['DECX','How is it doing?','Revenue was $75 million in the first quarter of 2026.',true],['DECX','How is it doing?','Q3 revenue was $75 million.',false],['DECX','How is it doing?','Q1 revenue was $75 million.',true],
  ['DECX','What was Q3 revenue?','Revenue was $75 million.',false],['DECX','What was Q1 revenue?','Revenue was $75 million.',true],['DECX','What was revenue in Q1 2027?','Q1 revenue was $75 million.',false],['DECX','What was revenue in Q3 2026?','Quarterly revenue in 2026 was $75 million.',false],
  ['DECX','so um what was free cash flow in the third quarter of 2026','Free cash flow was $15 million.',false],['DECX','What was revenue for the quarter ended September 30, 2026?','Revenue was $75 million.',false],['DECX','What was revenue for the quarter ended March 31, 2026?','Revenue was $75 million.',true],
  ['DECX','How is it doing?','Revenue was $75 million for the quarter ended September 2026.',false],['DECX','How is it doing?','Revenue was $75 million for the quarter ended March 2026.',true],['DECX','What was revenue in Q3 2026?','Yes, revenue was $75 million.',false],
  // A period named once covers the figures that follow it.
  ['DECX','How is it doing?','In Q1 2026, revenue was $75 million and free cash flow was $15 million.',true],['DECX','How is it doing?','Revenue was $75 million in Q1 2026 and free cash flow was $15 million.',true],['DECX','How is it doing?','Revenue was $75 million in Q1 2026 and Q3 2026.',false],
  ['DECX','How is it doing?',['Here are the Q3 2026 results.','Revenue: $75 million','Free cash flow: $15 million'],false],['DECX','How is it doing?',['Here are the Q1 2026 results.','Revenue: $75 million','Free cash flow: $15 million'],true],
  ['DECX','How is it doing?',['**Q3 2026**','Revenue: $75 million'],false],['DECX','How is it doing?',['**Q1 2026**','Revenue: $75 million','TTM revenue: $295 million'],true],['DECX','How is it doing?','Revenue in 1Q26 was $75 million.',true],['DECX','How is it doing?','Revenue in 1Q27 was $75 million.',false],
  // The latest quarter may be offered instead, when the reply says so.
  ['DECX','What was revenue in Q3 2026?','Q3 2026 is not in the saved filings. The latest quarterly revenue was $75 million in Q1 2026.',true],['DECX','What was revenue in Q3 2026?','The latest reported quarterly revenue was $75 million.',true],
  // Comparisons between quarters, years and trailing periods.
  ['DECX','Compare Q1 2026 with Q1 2025','Revenue rose from $60 million in Q1 2025 to $75 million in Q1 2026.',true],['DECX','Compare Q1 2026 with Q1 2025','Revenue rose from $60 million to $75 million.',true],['DECX','How is it doing?','Revenue rose from $60 million to $75 million in Q1 2026.',true],['DECX','How is it doing?','Revenue rose from $72 million to $75 million in Q1 2026.',false],['DECX','How is it doing?','From Q1 2025 to Q1 2026, quarterly revenue rose from $60 million to $75 million.',true],['DECX','Compare Q1 2026 with Q1 2025','Revenue rose from $75 million in Q1 2025 to $60 million in Q1 2026.',false],
  ['DECX','How is it doing?','Revenue was $75 million in Q1 2026, up 25% from Q1 2025.',true],['DECX','How is it doing?','Revenue was $75 million in Q1 2026, up from $60 million a year earlier.',true],['DECX','How did Q1 2026 compare?','Revenue was $75 million, up 25% from a year earlier.',true],
  ['DECX','What was revenue in 2025?','Revenue was $280 million.',true],['DECX','What was revenue in 2024?','Revenue was $280 million.',false],['DECX','What was revenue in 2024?','Revenue was $210 million.',true],['DECX','How has revenue changed since 2024?','Revenue is $280 million.',true],['DECX','How is it doing?','Revenue was $280 million in fiscal 2025, up from $210 million in 2024.',true],
  ['DECX','What was revenue in Q1 2026?','Annual revenue was $280 million in 2025.',true],['DECX','What was revenue in Q1 2026?','Revenue was $280 million.',false],['DECX','How is it doing?','TTM revenue was $295 million.',true],['DECX','What was revenue in Q1 2026?','TTM revenue was $295 million as of Q1 2026.',true],['DECX','How is it doing?','TTM revenue was $295 million as of Q3 2026.',false],['DECX','How is it doing?','Revenue was $280 million in Q4 2025.',false],['DECX','How is it doing?','Revenue was $78 million in Q4 2025.',true],
  // A September year end. The quarter to December 2025 is fiscal Q1 2026 and calendar Q4 2025.
  ['SEPX','How is it doing?','Revenue was $75 million in Q1 2026.',true],['SEPX','How is it doing?','Revenue was $75 million in fiscal Q1 2026.',true],['SEPX','How is it doing?','Revenue was $75 million in calendar Q4 2025.',true],['SEPX','How is it doing?','Revenue was $75 million in Q4 2025.',false],['SEPX','How is it doing?','Revenue was $75 million in calendar Q1 2026.',false],['SEPX','How is it doing?','Revenue was $75 million in Q1 2025.',false],
  ['SEPX','What was revenue in calendar Q4 2025?','Revenue was $75 million.',true],['SEPX','What was revenue in Q4 2025?','Revenue was $75 million.',false],['SEPX','What was revenue in Q4 2025?','Revenue was $78 million.',true],['SEPX','How is it doing?','Quarterly revenue was $75 million in fiscal 2026.',true],['SEPX','How is it doing?','Quarterly revenue was $75 million in fiscal 2025.',false],
  // A January year end can be named after either year. Nothing else matches.
  ['JANX','How is it doing?','Diluted EPS was $3.00 in Q1 FY2027.',true],['JANX','How is it doing?','Diluted EPS was $3.00 in Q1 2026.',true],['JANX','How is it doing?','Diluted EPS was $3.00 in Q2 2026.',false],['JANX','How is it doing?','Diluted EPS was $3.00 in Q1 2025.',false],['JANX','How is it doing?','Diluted EPS was $3.00 in Q1 2028.',false]
 ])await period(ticker,question,said,wanted)
 // A short follow-up keeps the period the user just asked about.
 for(const [quarter,wanted] of [['Q3 2026',false],['Q1 2026',true]])await period('DECX','And free cash flow?','Free cash flow was $15 million.',wanted,{history:[{role:'user',content:'[DECX] What was revenue in '+quarter+'?'},{role:'assistant',content:'[DECX] It is not in the saved filings.'}]})
 // Text the dashboard drafted is not a request for one period.
 {const draft='Explain Revenue for DECX at 2025-12-31 (annual). Compare Q3 2025.';await period('DECX',draft,'Revenue was $280 million.',true,{supplied:draft})}
 assert(routed>10,'Questions about one filed figure take the statement route. '+routed)
 // The dashboard says which text it drafted. A mismatch is treated as the user's own words.
 const supplied='Review DEMO records. {"enterpriseValue":"$123 billion"}'
 r=await ask(supplied,[['The supplied data shows an enterprise value of $123 billion.']],{supplied});assert(r.calls===1&&/supplied data/i.test(calls[0].messages[0].content))
 r=await ask(supplied,[['The supplied data shows an enterprise value of $123 billion.']],{supplied:supplied+' edited'});assert(!r.answer.includes('$123'))
 // A failed or unfinished retry falls back to saved figures. Cancelling during the retry still cancels.
 hook=n=>{if(n===2)throw Error('model runner stopped')}
 r=await ask('Is DEMO expensive?',[['The P/E is 5.00×.']]);assert(/left out my draft/.test(r.answer)&&r.answer.includes('20.00×'))
 hook=null
 r=await ask('Is DEMO expensive?',[['The P/E is 5.00×.'],{text:'{"answer":"Cut',done:'length'}]);assert(/left out my draft/.test(r.answer))
 const stop=new AbortController();hook=n=>{if(n===2){stop.abort();throw stop.signal.reason}}
 await assert.rejects(ask('Is DEMO expensive?',[['The P/E is 5.00×.']],{},{signal:stop.signal,emit(){}}),/abort/i);assert.equal(calls.length,2)
 hook=null
 // Review material keeps its own figures.
 r=await ask('What changed?',[['The note recorded $61.50.']],{rows:{review:{scope:'DEMO',items:[{date:'2026-01-05',text:'Bought at $61.50'}]}}});assert.equal(r.calls,1)
 r=await ask('What changed?',[['Revenue reached $44 billion.']],{rows:{review:{scope:'DEMO',items:[]}}});assert(!r.answer.includes('$44'))
 // Every written result needs a finished answer.
 put('news-DEMO',{updated:stamp,checked:stamp,value:[{title:'Demo opens a plant',publisher:'Example',date:iso(now),url:'https://example.com/a'}]})
 for(const list of [[{text:'The plant',done:'length'}],[{text:''}],[{text:'<think>drafting'}]]){
  await assert.rejects(ask('',list,{question:undefined,kind:'brief',ticker:'DEMO'}),/did not finish/)
  await assert.rejects(ask('',list,{question:undefined,kind:'lesson',rows:{}}),/did not finish/)
 }
 assert.equal((await ask('',[{text:'A plant opened [1].'}],{question:undefined,kind:'brief',ticker:'DEMO'})).answer,'A plant opened [1].')
 assert.throws(()=>finalReply({message:{content:'Half a report'},done_reason:'length'}))
 console.log('Company scope, follow-ups, figure checks, one retry, saved-figure fallback, cancellation and finished replies passed')
}finally{globalThis.fetch=direct}
