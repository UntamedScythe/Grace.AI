import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
// Which evidence each question receives and what may leave the chat. Fictional companies, a stubbed model and a temporary cache.
process.chdir(fs.mkdtempSync(path.join(os.tmpdir(),'grace-context-')))
fs.mkdirSync('cache')
const {handle}=await import('./server.mjs')
const day=86400000,now=Date.now(),iso=t=>new Date(t).toISOString().slice(0,10),stamp=new Date(now).toISOString()
const put=(name,value)=>fs.writeFileSync('cache/'+name+'.json',JSON.stringify(value)),next=d=>iso(Date.parse(d)+day)
const ends=['2023-12-31','2024-03-31','2024-06-30','2024-09-30','2024-12-31','2025-03-31','2025-06-30','2025-09-30','2025-12-31','2026-03-31']
// Both report calendar quarters. The latest is Q1 2026. OTHR is three times the size of DEMO.
function filed(cik,name,k){
 const spans=ends.slice(1).map((end,i)=>({start:next(ends[i]),end})),years=[0,4].map(i=>({start:next(ends[i]),end:ends[i+4]})),accn=n=>'000000000'+cik+'-26-'+String(n).padStart(6,'0')
 const flows=(quarter,annual,unit='USD',m=k*1e6)=>({units:{[unit]:[...spans.map((p,i)=>({...p,val:quarter[i]*m,form:'10-Q',filed:iso(Date.parse(p.end)+30*day),accn:accn(i)})),...years.map((p,i)=>({...p,val:annual[i]*m,form:'10-K',filed:iso(Date.parse(p.end)+50*day),accn:accn(100+i)}))]}})
 const points=list=>({units:{USD:[4,8,9].map((e,i)=>({end:ends[e],val:list[i]*k*1e6,form:e===9?'10-Q':'10-K',filed:iso(Date.parse(ends[e])+30*day),accn:accn(200+i)}))}})
 return {cik,entityName:name,facts:{'us-gaap':{
  Revenues:flows([50,52,53,55,60,70,72,78,75],[210,280]),NetIncomeLoss:flows([4,4,4,5,7,8,8,10,12],[17,33]),
  NetCashProvidedByUsedInOperatingActivities:flows([9,9,9,9,16,17,18,19,20],[36,70]),PaymentsToAcquirePropertyPlantAndEquipment:flows([4,4,4,4,5,5,5,5,5],[16,20]),
  PaymentsForRepurchaseOfCommonStock:flows([0,0,0,0,1,1,1,1,2],[0,4]),EarningsPerShareDiluted:flows([.4,.4,.4,.5,.7,.8,.8,1,1.2],[1.7,3.3],'USD/shares',1),
  StockholdersEquity:points([200,230,240]),Liabilities:points([90,100,104]),Assets:points([290,330,344]),InventoryNet:points([30,40,46]),CashAndCashEquivalentsAtCarryingValue:points([50,61,66])
 }}}
}
put('tickers',{0:{cik_str:1,ticker:'DEMO',title:'Demo Robotics Inc'},1:{cik_str:2,ticker:'OTHR',title:'Other Widgets Corp'},2:{cik_str:3,ticker:'NEWS',title:'Newsless Corp'},3:{cik_str:4,ticker:'JUNE',title:'June Close Corp'},4:{cik_str:5,ticker:'JANU',title:'January Close Corp'},5:{ticker:'BLSH',title:'Bullish',cik_str:6}})
put('0000000001',filed(1,'Demo Robotics Inc',1));put('0000000002',filed(2,'Other Widgets Corp',3))
const bars=Array.from({length:80},(_,i)=>({date:iso(now-(80-i)*day),o:80,h:81,l:79,c:80,v:1e6})),last=bars.at(-1).date
for(const t of ['DEMO','OTHR']){
 put('history-'+t,{updated:stamp,checked:stamp,value:bars});put('filingPrices-'+t,{updated:stamp,value:{bars:bars.map(b=>({date:b.date,close:b.c})),splits:[]}})
}
const event={name:'Hidden bearish divergence',family:'RSI',dir:-1,hidden:true,developing:true,atDate:bars[78].date,knownDate:null,why:'Highs 88.10 → 86.40, RSI 55.10 → 63.20. Possible trend continuation. Check the wider trend.'}
const fib={source:'auto',label:'Auto',from:{date:bars[20].date,p:62},to:{date:bars[60].date,p:88.1},price:78.13,ratio:'38.2%',kind:'Retracement',near:false,touch:true,dir:1,check:'Tested and closed above',distance:2.4}
// Everything the dashboard sends while the DEMO chart is open.
function rows(selected='DEMO',{rvol=2.6,changePct=4.2,interval='day'}={}){
 const bar={...bars.at(-1),rsi:58.4,macd:.82,ma50:77.4,rvol}
 return {selected,mode:'Analyst',profile:'Be straightforward.',thesis:selected+' private thesis',entryPrice:61.23,pastDecisions:[{ticker:selected,date:bars[10].date,note:'Private decision about '+selected}],
  observations:[{ticker:selected,date:last,text:'Volume '+rvol+'× vs 20 days'}],alerts:{signals:[]},portfolio:{cash:4321.09,total:9876.54,positions:[{ticker:'DEMO',qty:77,avg:61.23}]},simulation:{type:'Grace simulation only',cash:13579.24,positions:[{ticker:'OTHR',qty:12,avg:70.11}],total:15100.5},
  chart:{interval,start:bars[17].date,end:last,sessions:63,high:88.1,low:62,changePct,indicators:['rsi','ma50'],endBar:bar,sampledCloses:[[last,80]]},marks:[{type:'Horizontal',a:{date:last,p:89.25},b:{date:last,p:89.25}}],
  patterns:{ticker:selected,frame:interval,asOf:last,lastCompleted:last,focus:event,note:'Hidden bearish divergence · Developing. A close above $86.40 would challenge this reading.',autoAtSignal:[fib],events:[event],nearestAuto:[fib],nearestDrawn:[]},
  headlines:['[1] Example Wire · '+last+'Unrelated headline about '+selected],latestDaily:bar,limits:{growth:15},companies:['DEMO','OTHR'].map(ticker=>({ticker,end:'2025-12-31',growth:33.3,margin:15})),quotes:['DEMO','OTHR'].map(ticker=>({ticker,price:80,asOf:last}))}
}
let calls=[],replies=[],network=[],hook
const direct=globalThis.fetch
globalThis.fetch=async(url,o)=>{
 url=String(url)
 if(url.endsWith('/ps'))return Response.json({models:[]})
 if(!url.startsWith('http://127.0.0.1:11434/')){network.push(url);throw Error('Offline test')}
 const body=JSON.parse(o.body);calls.push(body);await hook?.(calls.length)
 const r=replies[Math.min(calls.length,replies.length)-1],keys=Object.keys(body.format?.properties||{})
 const text=!body.format?r.join('\n'):keys.includes('points')?JSON.stringify({answer:r[0],points:r.slice(1)}):JSON.stringify(Object.fromEntries(keys.map((k,i)=>[k,keys.length===1?r.join(' '):r[i]??'Nothing further is supplied.'])))
 return Response.json({done:true,done_reason:'stop',message:{content:text}})
}
const ask=async(question,list=[['No figure is needed.']],extra={})=>{
 calls=[];network=[];replies=list
 const result=await handle({question,rows:rows(),history:[],statements:false,...extra}),content=calls.at(-1)?.messages.at(-1).content||''
 return {...result,calls:calls.length,sent:content.split('\nMy question:')[0],system:calls.at(-1)?.messages[0].content||'',all:JSON.stringify(calls.at(-1)?.messages||[])}
}
const chartData=/sampledCloses|"patterns"|"marks"|89\.25|Hidden bearish|"rsi"/,personal=/4321\.09|"portfolio"|61\.23/,paper=/13579\.24|"simulation"|70\.11/
const income=/Revenue ·|Diluted EPS ·|Net income ·|P\/E|Market cap/
const depths=['quick','analyst','deep']
try{
 // Scenario 1, server half. The conversation's company stands in for the open chart, and nothing from that chart crosses over.
 let r=await ask('How risky does it look now?',undefined,{rows:rows('OTHR'),subjects:['DEMO']})
 assert(/"DEMO"/.test(r.sent)&&!/OTHR/.test(r.all)&&!chartData.test(r.sent)&&!/private thesis/.test(r.sent),r.sent.slice(0,400))
 assert.deepEqual(r.context.symbols,['DEMO'])
 r=await ask('Is this setup confirmed? Where is resistance?',undefined,{rows:rows('OTHR'),subjects:['DEMO']})
 assert(r.calls===0&&/DEMO chart/.test(r.answer)&&/OTHR/.test(r.answer)&&!/bearish|86\.40|58\.4/.test(r.answer),r.answer)
 assert.deepEqual(r.context.openChart,{ticker:'DEMO',frame:'day'})
 // A broad company question keeps the position in that company, not cash, other holdings or the paper account.
 r=await ask('What is the main risk for OTHR?',undefined,{rows:{...rows('OTHR'),entryPrice:undefined}});assert(!personal.test(r.sent)&&!paper.test(r.sent)&&!/portfolio|paper/i.test(r.context.label),r.context.label)
 r=await ask('What is the main risk for DEMO?');assert(/"qty":77/.test(r.sent)&&!/4321\.09|9876\.54/.test(r.sent)&&!paper.test(r.sent),r.sent.slice(0,400))
 // Wording seen from local models. Correct chart figures stay, and an unsupplied level still fails.
 // Bar positions stay out of the request, and joined sentences keep their full stops.
 r=await ask('Is the divergence confirmed?',undefined,{rows:{...rows(),patterns:{...rows().patterns,events:[{...event,start:280,at:298,known:300}]}}});assert(!/"known":300|"at":298/.test(r.sent)&&/Hidden bearish divergence/.test(r.sent))
 r=await ask('What is the main risk for DEMO?',[['Risk is moderate\n• Demand could slow']],{depth:'quick'});assert(/moderate\. Demand could slow\./.test(r.answer),r.answer)
 // A mixed question that fails its checks falls back to the setup and the figures it asked about, not a list of prices.
 r=await ask('How does cash flow affect the chart thesis?',[['Operating cash flow was $999 million.']]);assert(r.calls===2&&/Hidden bearish divergence/.test(r.answer)&&/Operating cash flow · /.test(r.answer)&&!/Daily high|MACD|Revenue ·|P\/E/.test(r.answer),r.answer)
 r=await ask('What do you think of DEMO?',[['Revenue was $999 million.']],{depth:'quick'});assert(r.calls===2&&(r.answer.match(/^•/gm)||[]).length<=3,r.answer)
 const about='Where is resistance and is the divergence confirmed?'
for(const fine of ['Resistance is 88.10, the highest price on the chart.','The RSI divergence is developing (88.10 → 86.40, RSI 55.10 → 63.20).','A break below $77.40 (MA50) would add risk.','The close is above SMA 50, and RSI (14) is 58.4.']){
  r=await ask(about,[[fine]]);assert(r.calls===1&&r.answer.includes(fine),fine+' '+r.answer)
 }
 for(const wrong of ['Resistance is 93.55, the highest price on the chart.','A break below $71.40 (MA50) would add risk.','The RSI divergence is developing (99.10 → 96.40).']){
  r=await ask(about,[[wrong]]);assert(r.calls===2&&!r.answer.includes(wrong),wrong)
 }
 const pattern='Assess this day setup for DEMO. Bullish Engulfing.'
 r=await ask('What is this company and can you explain this to me\n\n'+pattern,undefined,{supplied:pattern})
 assert(!r.context.openChart&&r.sent.includes('Demo Robotics Inc')&&r.all.includes(new Date().toISOString().slice(0,10)),r.answer)
 const draft='Assess this day setup for DEMO. RSI was 58.4 on the last bar.'
 r=await ask(draft,[['The supplied data shows an RSI of 58.4.']],{rows:rows('OTHR'),supplied:draft});assert(r.calls===1&&/^The DEMO chart is not open/.test(r.answer)&&!/OTHR/.test(r.all)&&r.context.openChart.ticker==='DEMO',r.answer)
 r=await ask('How risky is OTHR?',undefined,{rows:rows('OTHR'),subjects:['DEMO']});assert(/OTHR private thesis/.test(r.sent)&&!/DEMO/.test(r.sent.replace(/"portfolio".*/,'')))
 r=await ask('Which one grows faster?',undefined,{rows:rows('OTHR'),subjects:['DEMO','OTHR']});assert(/"screenBelongsTo":"OTHR"/.test(r.sent)||!chartData.test(r.sent));assert.deepEqual(r.context.symbols,['DEMO','OTHR'])
 r=await ask('Is the weekly chart still in an uptrend?');assert(r.calls===0&&/weekly/i.test(r.answer)&&/daily/i.test(r.answer)&&r.context.openChart.frame==='week',r.answer)
 // Another company's earlier turn never follows the chart into a new question.
 r=await ask('Is it stretched?',undefined,{rows:rows('OTHR'),history:[{role:'user',content:'[DEMO] Is this setup confirmed?'},{role:'assistant',content:'[DEMO] The hidden bearish divergence is developing.'}]})
 assert(!/hidden bearish divergence is developing/.test(r.all.replace(r.sent,'')),r.all.slice(-500))
 const scope=await handle({kind:'chatScope',question:'How risky is Other Widgets?',selected:'DEMO'});assert.deepEqual([scope.targets,scope.technical],[['OTHR'],false])
 assert.equal((await handle({kind:'chatScope',question:'Is this setup confirmed?',selected:'DEMO'})).targets.length,0)

 // The generated segment has one chart owner even if the labels match other issuers.
 const indicator='Explain SMA 20 on the DEMO daily chart. Other Widgets · Above price.'
 const source={supplied:indicator,chartOrigin:{ticker:'DEMO',frame:'day'}}
 for(const extra of ['', ' Compare with OTHR.']){
  const question=indicator+extra
  const scope=await handle({kind:'chatScope',question,selected:'DEMO',...source})
  assert.deepEqual(scope.targets,extra?['DEMO','OTHR']:['DEMO'])
 }
 r=await ask(indicator,undefined,{...source,history:[{role:'user',content:'[DEMO] Compare with OTHR private history.'}]})
 assert(!r.context.openChart&&chartData.test(r.sent)&&!/OTHR|private history|private thesis/.test(r.sent)&&!personal.test(r.sent),r.sent)
 for(const changed of [rows('OTHR'),rows('DEMO',{interval:'week'})]){
  r=await ask(indicator,undefined,{...source,rows:changed})
  assert.deepEqual(r.context.openChart,{ticker:'DEMO',frame:'day'})
  assert(!chartData.test(r.sent),r.sent)
 }
 // Scenario 2. A conflicted, unconfirmed setup is explained once and a rejected figure does not bring up revenue.
 const setup='Assess this day setup for DEMO. Explain the Fibonacci evidence, conflicting signals and invalidation.'
 r=await ask(setup,[['The hidden bearish divergence is still developing, so it is only a warning.','Price tested the 38.2% retracement at $78.13 and closed above it, which conflicts with the bearish signal.','Volume was 2.6× its 20-session average.','A close above $86.40 would challenge it.']])
 assert(r.calls===1&&/78\.13/.test(r.answer)&&/86\.40/.test(r.answer)&&/still developing/.test(r.answer),r.answer)
 assert(chartData.test(r.sent)&&!income.test(r.sent)&&!personal.test(r.sent.replace('"entryPrice":61.23','')),'Technical evidence only')
 r=await ask(setup,[['The hidden bearish divergence is developing.','The hidden bearish divergence is still developing.','Volume was 2.6× its average.','Relative volume of 2.6× shows heavy trading.']])
 assert.equal(r.answer,'The hidden bearish divergence is developing.\n\n• Volume was 2.6× its average.')
 r=await ask(setup,[['RSI is 58.4 and volume is 2.6×.','RSI is 58.4 and volume is 2.6×, as noted.','A close above $86.40 would challenge the signal.']]);assert.equal(r.answer.match(/58\.4/g).length,1,r.answer)
 r=await ask(setup,[['Resistance sits at $91.50.']])
 assert(r.calls===2&&!/91\.50/.test(r.answer)&&!income.test(r.answer),r.answer)
 assert(/Hidden bearish divergence/.test(r.answer)&&/developing/i.test(r.answer)&&/86\.40/.test(r.answer)&&/conflict/i.test(r.answer)&&/2\.60×/.test(r.answer),r.answer)
 r=await ask(setup,[['DEMO trades at $78.13.']]);assert(!/trades at \$78\.13/.test(r.answer),'A Fibonacci level is not the share price')
 const untouched=rows()
 untouched.patterns.autoAtSignal=[{...fib,ratio:'78.6%',price:24.18,touch:false,dir:0,check:'Above price'}]
 r=await ask(setup,[['Resistance sits at $91.50.']],{rows:untouched,supplied:setup})
 assert(r.calls===2&&r.answer.includes('$24.18')&&r.answer.includes('Above price')&&r.answer.includes('No directional confirmation')&&!r.answer.includes('$78.13'),r.answer)

 // Custom lines, zones and the selected drawing. The reply may use those values under their own names only.
 const drawn=rows(),older=bars[10].date;Object.assign(drawn.chart,{indicators:['SMA 34','EMA 50','Bollinger 20'],lines:[{name:'SMA 34',price:76.55,closeVsLinePct:4.5},{name:'EMA 50',price:78.9,closeVsLinePct:1.4},{name:'SMA 150',price:73.4,closeVsLinePct:9},{name:'BB 20 upper',price:84.2,closeVsLinePct:-5},{name:'SMA 200',price:null,missing:'needs 200 candles, 80 loaded'}],zones:[{side:'support',low:76.55,high:77.4,closeVsZonePct:3.9,levels:['SMA 34 76.55','Swing support 77.4']}],
  selected:{kind:'drawing',by:'user annotation',number:1,type:'Fibonacci',interval:'day',date:last,close:80,candle:'completed',from:{date:older,price:63.2},to:{date:bars[50].date,price:81.8},levels:[{level:'61.8%',price:70.31},{level:'38.2%',price:74.69}],nearest:{level:'38.2%',price:74.69,closeVsLevelPct:7.1}}})
 const mine='Explain my selected Fibonacci drawing on the DEMO daily chart. What would weaken that reading?'
 for(const depth of depths){
  const right='The 38.2% retracement at $74.69 is below the close ($80.00).'
  for(const wrong of ['The 38.2% retracement at $74.69 is above the close ($80.00).','The 38.2% Fib retracement at $74.69 is above price ($80.00).','The SEC filings and headlines are from hypothetical scenarios.']){
   const reply=await ask(mine,[[wrong],[right]],{rows:drawn,depth})
   assert(reply.calls===2&&reply.answer.includes(right)&&!reply.answer.includes(wrong),reply.answer)
  }
 }
 // Same comparison as the IONQ report. Both prices are legitimate.
 const sampleChart=structuredClone(drawn)
 Object.assign(sampleChart.chart.selected,{close:42.54,levels:[{level:'23.6%',price:51.3}],nearest:{level:'23.6%',price:51.3,closeVsLevelPct:-17.1}})
 const corrected='The 23.6% Fib retracement at $51.30 is above price ($42.54).'
 const reversed=await ask(mine,[[corrected.replace('above','below')],[corrected]],{rows:sampleChart})
 assert(reversed.calls===2&&reversed.answer.includes(corrected),reversed.answer)
 // Missing series data cannot establish a zero or arbitrary moving average.
 for(const depth of depths)for(const price of [null,undefined,12.5,0]){
  const sample=structuredClone(drawn),line=sample.chart.lines.find(l=>l.name==='SMA 200')
  line.price=price
  if(Number.isFinite(price))delete line.missing
  for(const value of [0,12.5]){
   const draft='SMA 200 is $'+value.toFixed(2)+'.'
   const reply=await ask(mine,[[draft]],{rows:sample,depth})
   assert.equal(reply.answer.includes(draft),price===value,depth+' '+price+' '+draft)
  }
 }
 for(const fine of ['SMA 34 is $76.55, below the close.','EMA 50 is $78.90.','SMA 150 is $73.40.','The 34-day average is $76.55.','The 61.8% level of your drawing is $70.31.','The support zone runs from $76.55 to $77.40.','The upper Bollinger band is at $84.20.']){r=await ask(mine,[[fine]],{rows:drawn});assert(r.calls===1&&r.answer.includes(fine),fine+' '+r.answer)}
 for(const wrong of ['SMA 34 is $71.20.','SMA 50 is $78.90.','EMA 50 is $77.40.','SMA 200 is $75.00.','SMA 150.25 is support.','The 61.8% level of your drawing is $72.31.','DEMO trades at $76.55.','DEMO is trading at $70.31.']){r=await ask(mine,[[wrong]],{rows:drawn});assert(r.calls===2&&!r.answer.includes(wrong),wrong+' '+r.answer)}
 assert(/"number":1/.test(r.sent)&&/annotations/.test(r.system)&&/not independent confirmation/.test(r.system))
 const seen=r.context.evidence.map(e=>e.text+' | '+e.source);assert(seen.some(t=>t.includes('Selected fibonacci · $63.20 on '+older))&&seen.some(t=>/38\.2% level · \$74\.69 \| Your drawing/.test(t))&&seen.some(t=>/^SMA 34 · \$76\.55 · /.test(t)),seen.join('\n'))
 r=await ask('How fast is DEMO revenue growing?',undefined,{rows:drawn});assert(!/"lines"|"selected":\{|70\.31|76\.55/.test(r.sent),'Chart levels stay out of a revenue question')

 // Codex review of v1.1.2.5, part 1. A chart figure needs evidence for the very item it is given to, at every depth and for typed and prepared questions.
 const ready='Explain my selected Fibonacci drawing on the DEMO daily chart from $63.20 on '+older+' to $81.80 on '+bars[50].date+'. The nearest level is 38.2% at $74.69. On '+last+' the close was $80.00. What does the drawing suggest, and what would weaken that reading?'
 const rich=structuredClone(drawn);rich.chart.lines.push({name:'BB 20 lower',price:68.4,closeVsLinePct:17},{name:'BB 20 middle',price:76.3,closeVsLinePct:4.8},{name:'VWAP 20',price:77.9,closeVsLinePct:2.7})
 rich.chart.zones.push({side:'resistance',low:84.2,high:84.6,closeVsZonePct:-5.2,levels:['BB 20 upper 84.2','Drawing 2 50% 84.6']})
 rich.marks=[{type:'Horizontal',number:3,a:{date:last,p:89.25},b:{date:last,p:89.25}},{type:'Fibonacci',number:2,a:{date:bars[30].date,p:95.2},b:{date:bars[40].date,p:74},levels:[[.382,82.1],[.5,84.6],[.618,87.1]],text:'Fair value is $66.66'}]
 const wrongs=[[drawn,['The current price of DEMO is $70.31 at that support level.','The 38.2% level of your drawing is $70.31.','The 61.8% level of your drawing is $74.69.','The lower Bollinger band is $84.20.','The upper Bollinger band is $76.55.','The support zone is $70.31 to $84.20.',
   // The same mistakes in other words.
   'The 61.8% level is well supported at $74.69.','Support is at $70.31 (the 38.2% level).','The $74.69 level is the 61.8% retracement.','Your 38.2% and 61.8% levels are $70.31 and $74.69.','The nearest level of your drawing is $70.31.','DEMO is at $70.31, a support level.','DEMO fell to $70.31, near support.','The share price at support is $74.69.',
   'The support zone runs from $76.55 to $84.20.','The top of the support zone is $76.55.','The resistance zone runs from $76.55 to $77.40.','The support zone is $70.31.','Bollinger 20 lower sits at $84.20.','The 34-day EMA is $76.55.','VWAP is $78.90.','The 38.2% level matters here. It is $70.31.',
   'Your drawing runs from $81.80 to $63.20.','Your drawing starts at $81.80.','The close is 7.1% above the 61.8% level.','The close is 7.1% below the 38.2% level.','The 61.8% level is $70.31, while the 38.2% level is $70.31.','The 38.2% retracement of your drawing is $78.13.','SMA 34 was $76.55 on '+older+'.','Your horizontal line is at $70.31.']],
  [rich,['The 61.8% level of drawing 2 is $70.31.','The 61.8% level of your selected drawing is $87.10.','The 61.8% level is $87.10.','The upper and lower Bollinger bands are $68.40 and $84.20.','The middle Bollinger band is $84.20.','The support zone runs from $84.20 to $84.60.','The support zone runs from $76.55 to $84.60.','The automatic 38.2% level is $74.69.','Fair value is $66.66.','Your horizontal line is at $84.60.','EMA 50 is $77.90.']]]
 const rights=[[drawn,['The current price of DEMO is $80.00, above that support level.','The 38.2% level of your drawing is $74.69 and the 61.8% level is $70.31.','Your 38.2% and 61.8% levels are $74.69 and $70.31.','Support is at $70.31 (the 61.8% level).','The $74.69 level is the 38.2% retracement.','Price sits between the levels at $70.31 and $81.80.','The support zone is $76.55 to $77.40.','The bottom of the support zone is $76.55.','A close below the 38.2% level at $74.69 would open $70.31.','A close below the 38.2% level would open a move to $70.31.',
   'The close is 7.1% above the 38.2% level.','The nearest level of your drawing is $74.69.','Your drawing runs from $63.20 on '+older+' to $81.80 on '+bars[50].date+'.','The 38.2% level matters here. It is $74.69.','SMA 34 at $76.55 and EMA 50 at $78.90 sit below the close, while the upper Bollinger band is at $84.20.','On '+last+' the close was $80.00, above the 61.8% level at $70.31.','The automatic 38.2% retracement is $78.13, while your drawing puts it at $74.69.','DEMO trades at $80.00, close to EMA 50 at $78.90.','Your horizontal line is at $89.25.','A drop to $70.31 would test the 61.8% level.']],
  [rich,['The 61.8% level of drawing 2 is $87.10.','The upper and lower Bollinger bands are $84.20 and $68.40.','The middle Bollinger band is $76.30.','The resistance zone runs from $84.20 to $84.60.','VWAP is $77.90.','The automatic 38.2% level is $78.13.']]]
 for(const depth of depths)for(const [q,more] of [[mine,{}],[ready,{supplied:ready}]]){
  for(const [rows,list] of wrongs)for(const wrong of list){const said=wrong.split('. ').at(-1);r=await ask(q,[[wrong]],{rows,depth,...more});assert((said!==wrong||r.calls===2)&&!r.answer.includes(said),depth+(more.supplied?' prepared ':' typed ')+wrong+' => '+r.answer)}
  for(const [rows,list] of rights)for(const right of list){r=await ask(q,[[right]],{rows,depth,...more});assert(r.calls===1&&r.answer.includes(right),depth+(more.supplied?' prepared ':' typed ')+right+' => '+r.answer)}
  // The retry is checked the same way, and a correct retry is used.
  r=await ask(q,[['The 38.2% level of your drawing is $70.31.'],['The lower Bollinger band is $84.20.']],{rows:drawn,depth,...more});assert(r.calls===2&&!/70\.31|84\.20/.test(r.answer)&&/left out my draft/.test(r.answer),r.answer)
  r=await ask(q,[['The 38.2% level of your drawing is $70.31.'],['The 38.2% level of your drawing is $74.69.']],{rows:drawn,depth,...more});assert(r.calls===2&&/38\.2% level of your drawing is \$74\.69/.test(r.answer),r.answer)
  // One wrong point is removed and the rest stays.
  if(depth==='analyst'){r=await ask(q,[['The 61.8% level of your drawing is $70.31.','The support zone is $76.55 to $77.40.','The upper Bollinger band is $76.55.']],{rows:drawn,depth,...more});assert(/\$70\.31/.test(r.answer)&&/\$77\.40/.test(r.answer)&&!/upper Bollinger/.test(r.answer),r.answer)}
  // Dashboard words keep their own labels when a draft credits them.
  if(more.supplied)for(const wrong of ['The supplied data shows the 61.8% level at $74.69.','The supplied data shows a current price of $74.69.']){r=await ask(q,[[wrong]],{rows:drawn,depth,...more});assert(!r.answer.includes(wrong),wrong+' => '+r.answer)}
 }
 // The user's own number needs credit, and keeps the name the user gave it.
 const claimed='I put the 61.8% level of my Fibonacci drawing at $72.31. Is that right on this chart?'
 for(const depth of depths){
  for(const right of ['You said the 61.8% level is $72.31, but the drawing shows $70.31.','You put it at $72.31, but the 61.8% level is $70.31.'.replace('You put it at','You stated')]){r=await ask(claimed,[[right]],{rows:drawn,depth});assert(r.calls===1&&r.answer.includes(right),right+' => '+r.answer)}
  for(const wrong of ['The 61.8% level of your drawing is $72.31.','You said the 38.2% level is $72.31.']){r=await ask(claimed,[[wrong]],{rows:drawn,depth});assert(!r.answer.includes(wrong),wrong+' => '+r.answer)}
 }

 // Part 2. A chart scrolled back to an older candle sends nothing that was drawn, signalled or priced later.
 const then=bars[45].date,later=bars[60].date,past=structuredClone(drawn),fibAt=(a,b,p,q,number)=>({type:'Fibonacci',number,a:{date:a,p},b:{date:b,p:q},levels:[[.5,(p+q)/2]]})
 Object.assign(past.chart,{end:then,historical:true,latestCandle:last,endBar:{...bars[45],o:78,h:79.2,l:77.9,c:78.4,rsi:44.4},sampledCloses:[[then,78.4]],lines:[{name:'SMA 34',price:75.15,closeVsLinePct:4.3}],zones:[]})
 Object.assign(past.chart.selected,{date:then,close:78.4,historical:true,latestCandle:last,to:{date:bars[40].date,price:81.8}})
 past.marks=[fibAt(bars[10].date,bars[20].date,60,71,2),fibAt(later,bars[61].date,150,203,3),fibAt(bars[12].date,later,51,59,4),{type:'Horizontal',number:5,a:{date:later,p:91.35},b:{date:later,p:91.35}},{type:'Freehand',number:6,a:{date:bars[12].date,p:55},b:{date:bars[14].date,p:55.5},path:[{date:bars[12].date,p:55},{date:later,p:96.45}]}]
 past.entryDate=later
 const kept=JSON.stringify(past),leaks=/176\.5|\b150\b|\b203\b|\b59\b|91\.35|96\.45|61\.23|Hidden bearish|58\.4|78\.13/,asThen='Explain my selected Fibonacci drawing on the DEMO daily chart from $63.20 on '+older+' to $81.80 on '+bars[40].date+'. The nearest level is 38.2% at $74.69. On '+then+' the close was $78.40. What would weaken that reading?'
 for(const depth of depths)for(const [q,more] of [[mine,{}],['Where is support on this chart?',{}],[asThen,{supplied:asThen}]]){
  r=await ask(q,[['The 61.8% level of your drawing is $70.31.']],{rows:past,depth,...more})
  assert(r.calls===1&&/"p":60/.test(r.sent)&&/\b65\.5\b/.test(r.sent)&&/"price":70\.31/.test(r.sent),'Earlier drawings stay. '+r.sent);assert(!leaks.test(r.sent),q+' '+(r.sent.match(leaks)||[])[0]+' '+r.sent)
  const list=r.context.evidence.map(e=>e.text).join('\n');assert(!leaks.test(list)&&!list.includes(last)&&list.includes('$60.00')&&list.includes('Close · '+then+' · $78.40'),list)
  assert(!r.context.label.includes(last)&&r.context.label.includes(then),r.context.label);assert.equal(/as it stood on/.test(r.answer),!more.supplied,r.answer)
  // Values belong to the candle on screen, and today's do not stand in for them.
  for(const wrong of ['The current price of DEMO is $78.40.','The close is $80.00.','SMA 34 is now $75.15.','SMA 34 is $76.55.','Your drawing has a midpoint of $176.50.','RSI is 58.4.']){r=await ask(q,[[wrong]],{rows:past,depth,...more});assert(r.calls===2&&!r.answer.includes(wrong)&&!leaks.test(r.answer),wrong+' => '+r.answer)}
  for(const right of ['The close was $78.40 on '+then+'.','SMA 34 was $75.15.','RSI was 44.4.']){r=await ask(q,[[right]],{rows:past,depth,...more});assert(r.calls===1&&r.answer.includes(right),right+' => '+r.answer)}
 }
 assert.equal(JSON.stringify(past),kept,'The dashboard copy is not changed')
 // A question about now keeps today's figures under their own date, without later drawings on the older chart.
 r=await ask('Where is support on this chart, and what is the RSI now?',[['RSI is now 58.4.']],{rows:past});assert(r.calls===1&&/"rsi":58\.4/.test(r.sent)&&!/\b203\b|176\.5/.test(r.sent)&&/RSI is now 58\.4/.test(r.answer),r.answer)
 r=await ask('Where is support on this chart, and what is the RSI now?',[['RSI is 58.4.']],{rows:past});assert(!/RSI is 58\.4/.test(r.answer),r.answer)
 // A selected drawing that ends later is left out. So is one that a four-hour candle on the same date had not reached.
 const ahead=structuredClone(past);ahead.chart.selected.to.date=later;r=await ask(mine,undefined,{rows:ahead});assert(!/"selected":\{/.test(r.sent)&&!/81\.8/.test(r.sent),r.sent)
 const four=structuredClone(past);Object.assign(four.chart,{interval:'fourHour',end:then+' 09:30',latestCandle:last+' 13:30'});delete four.chart.selected
 four.marks=[fibAt(then+' 09:30',then+' 09:30',60,71,1),fibAt(then+' 09:30',then+' 13:30',150,203,2)]
 r=await ask('Where is support on this chart?',undefined,{rows:four});assert(/65\.5/.test(r.sent)&&!/\b203\b|176\.5/.test(r.sent),r.sent)
 four.chart.end=then+' 13:30';r=await ask('Where is support on this chart?',undefined,{rows:four});assert(/176\.5/.test(r.sent),'The later candle of that date knows it')

 // Scenario 3. An unnamed bill is a question for the user, not a forecast.
 const talk=[{role:'user',content:'[DEMO] '+setup},{role:'assistant',content:'[DEMO] The hidden bearish divergence is developing.'}],bill='If the China bill falls through, will this stock go up or down?'
 r=await ask(bill,[['It will fall because RSI is bearish.']],{history:talk})
 assert(r.calls===0&&/which bill/i.test(r.answer)&&/name or a link/i.test(r.answer)&&/China bill/.test(r.answer),r.answer)
 assert(!/\bRSI\b|bearish|bullish|\bAct\b|I (?:searched|checked the news)/.test(r.answer)&&!network.length,r.answer)
 for(const q of ['Would the new China legislation hurt DEMO?','What happens if that bill passes?'])assert((r=await ask(q,undefined,{history:talk})).calls===0&&/which/i.test(r.answer),q+' '+r.answer)
 for(const q of ['How does the RSI act near 70?','Is the utility billing business growing?'])assert(!/^Which/.test((await ask(q)).answer),q)
 // The answer to that question, or a named bill, is enough to go on.
 r=await ask('I mean the Fictional Robotics Trade Act',[['If it fails, DEMO would keep its current access. The effect is unclear without a source.']],{history:[...talk,{role:'user',content:'[DEMO] '+bill},{role:'assistant',content:'[DEMO] Which bill do you mean by “the China bill”?'}]})
 assert(r.calls===1&&/Fictional Robotics Trade Act/.test(r.all)&&!chartData.test(r.sent)&&!/divergence is developing/.test(r.all),r.sent.slice(0,300))

 // Scenario 4. Dated exposure supports scenarios. A matching percentage does not prove a cause.
 put('evidence-0000000001',[{date:'2026-05-02',form:'10-Q',url:'https://www.sec.gov/Archives/edgar/data/1/demo.htm',items:'',parts:['We sell warehouse robots in China. Customers there were 30% of revenue in fiscal 2025. The proposed Fictional Robotics Trade Act could restrict export licenses for these products.']}])
 const act='If the Fictional Robotics Trade Act falls through, will DEMO go up or down?',fell={rows:rows('DEMO',{changePct:-41})}
 r=await ask(act,[['The bill caused the 41% decline.'],['If the bill fails, export licenses could stay as they are, which would support sales in China.','The filing says customers in China were 30% of revenue in fiscal 2025.','If it passes, licenses could tighten and sales there could fall.']],fell)
 assert(r.calls===2&&!/caused/.test(r.answer)&&/If it passes/.test(r.answer)&&/30%/.test(r.answer),r.answer)
 assert(/warehouse robots in China/.test(r.sent)&&/2026-05-02/.test(r.sent)&&!/"patterns"|"marks"|"rsi"/.test(r.sent),r.sent.slice(0,600))
 for(const claim of ['The decline likely reflects short-term market panic over potential regulatory hurdles.','The 41% drop aligns with market sensitivity to the bill.','Sudden volume (2.60× average) likely reflects recent news of the bill.','The volume spike comes from the bill.','The stock fell 41% because of the bill.','The bill drove shares down 41%.','DEMO’s 41% decline was due to the proposed bill.','After the bill was introduced, the stock dropped 41%.','The 41% drop reflects the legislation.','Shares slid as the bill advanced.','The bill is behind the sell-off.','The bill was responsible for the 41% slump.','Heavy volume was triggered by news of the bill.','The market reacted to the bill, sending shares down 41%.','The bill has weighed on the shares.','The sell-off is linked to the bill.']){
  r=await ask(act,[[claim]],fell);assert(!r.answer.includes(claim)&&r.calls===2,claim+' => '+r.answer)
  assert(!income.test(r.answer)&&/cause/i.test(r.answer),r.answer)
  r=await ask(act,[['The effect depends on the final text.',claim]],fell);assert(!r.answer.includes(claim),'Point: '+claim)
 }
 for(const fine of ['The saved evidence does not show that the bill caused the 41% decline.','The bill may have contributed to the decline, but no source confirms it.','If the bill fails, the shares could rise because licenses would stay in place.','Shares are likely to recover if the bill fails.'])assert((await ask(act,[[fine]],fell)).answer.includes(fine),fine)
 for(const bold of ['The stock will go up if RSI holds.','DEMO will rise.','Shares will likely fall.','I expect the stock to fall.'])assert(!(await ask(act,[[bold]],fell)).answer.includes(bold),bold)
 assert(!(await ask(act,[['I searched the latest news and found nothing.']],fell)).answer.includes('I searched'))
 r=await ask(act,[['The effect depends on the final text.']],fell);assert(r.context.evidence.some(e=>e.url?.includes('sec.gov')&&/10-Q/.test(e.source)&&/2026-05-02/.test(e.source)),JSON.stringify(r.context))
 // One matching name in a saved filing is used, and the reply says so.
 r=await ask(bill,[['If it fails, current access would continue.']],{history:talk});assert(r.calls===1&&/^I read this as “(?:the )?(?:proposed )?Fictional Robotics Trade Act”/i.test(r.answer),r.answer)
 // A passage about legislation in general does not say which bill the user means.
 put('evidence-0000000001',[{date:'2026-05-02',form:'10-Q',url:'https://www.sec.gov/Archives/edgar/data/1/demo.htm',items:'',parts:['Sales to customers in China were 18% of revenue. New export restrictions or licensing legislation could limit the products we may ship there and could reduce demand for our industrial robots across several regions.']}])
 r=await ask(bill,undefined,{history:talk});assert(r.calls===0&&/^Which bill do you mean/.test(r.answer),r.answer)
 fs.rmSync('cache/evidence-0000000001.json')
 // Analyzing a filing keeps passages about exposure, so a later policy question can use them.
 const {filings,secContact}=await import('./evidence.mjs'),stub=globalThis.fetch
 secContact('test@example.invalid')
 globalThis.fetch=async url=>String(url).includes('/submissions/')?Response.json({filings:{recent:{form:['10-Q'],accessionNumber:['0000000001-26-000004'],items:[''],filingDate:['2026-04-30'],primaryDocument:['q.htm']}}}):new Response('<p>Liquidity and capital resources are adequate.</p><p>'+'Other text. '.repeat(60)+'Customers in China were 30% of revenue. Export controls could limit those sales.</p>',{headers:{'content-type':'text/html'}})
 try{const saved=await filings('0000000001');assert(saved[0].parts.some(p=>/30% of revenue/.test(p)),JSON.stringify(saved))}finally{globalThis.fetch=stub}
 r=await ask('How would export controls affect DEMO?',[['The filing says customers in China were 30% of revenue, so tighter controls could reduce those sales.']]);assert(r.calls===1&&/30% of revenue/.test(r.sent)&&/30% of revenue/.test(r.answer)&&/1 filing excerpt/.test(r.context.label),r.answer)
 fs.rmSync('cache/evidence-0000000001.json')
// Revenue and margin reasoning is not a price claim.
 r=await ask('Why did DEMO revenue growth slow?',[['Revenue growth slowed because the prior year included a large order.']]);assert(/prior year/.test(r.answer),r.answer)

 // Scenario 5. Check the reading before explaining it.
 const why='Why the sudden volume? Check news and recent filings'
 r=await ask(why,[['A big contract caused the spike.']],{rows:rows('DEMO',{rvol:.33})})
 assert(r.calls===0&&/0\.33×/.test(r.answer)&&/below/i.test(r.answer)&&/20[- ]session/.test(r.answer)&&r.answer.includes(last)&&!/contract/.test(r.answer),r.answer)
 r=await ask(why,[['A supply contract caused the volume spike.'],['Volume was 2.6× its 20-session average. The cause is not verified.','A headline reports a supply contract, which is a possible catalyst.']])
 assert(/no saved news|not? saved headlines/i.test(r.answer)&&/filings/i.test(r.answer),r.answer)
 put('news-DEMO',{updated:stamp,checked:stamp,value:[{title:'DEMO wins a supply contract',publisher:'Example Wire',date:last,published:stamp,related:['DEMO'],url:'https://example.com/contract'}]})
 r=await ask('What headlines are out about this company right now whether it be public or hidden away in their financial gains?',[['DEMO is a robotics company.']])
 assert(r.answer.includes('DEMO wins a supply contract')&&r.answer.includes(last)&&r.answer.includes('Example Wire')&&r.context.evidence.some(e=>e.url==='https://example.com/contract'),r.answer)
 for(const claim of ['A supply contract caused the volume spike.','The volume surge was driven by the supply contract.','The headline explains the surge in volume.']){
  r=await ask(why,[[claim],['Volume was 2.6× its 20-session average. The cause is not verified.','A headline reports a supply contract, which is a possible catalyst.']])
  assert(r.calls===2&&/not verified/.test(r.answer)&&/possible catalyst/.test(r.answer)&&!r.answer.includes(claim),r.answer)
 }
 assert(/DEMO wins a supply contract/.test(r.sent)&&/"rvol":2\.6/.test(r.sent)&&!network.length&&!/"patterns"/.test(r.sent))
 assert(r.context.evidence.some(e=>e.url==='https://example.com/contract'))
 r=await ask(why,[['A supply contract caused the volume spike.']]);assert(/2\.60×/.test(r.answer)&&/possible catalyst/i.test(r.answer)&&/not a verified cause/i.test(r.answer)&&!income.test(r.answer),r.answer)
 // Online research follows the user's switch. A failed check is reported and is never called a search.
 r=await ask(why,[['The cause is not verified.']],{online:true});assert(network.length>0&&/could not/i.test(r.answer),r.answer)
 r=await ask('How is DEMO doing?',undefined,{online:true});assert.equal(network.length,0)

 // Scenario 6. Another company's quarter, with a DEMO chart and drawings open.
 r=await ask('What was OTHR operating cash flow in Q1?',[['Operating cash flow was $60 million in Q1 2026.']])
 assert(/Operating cash flow · quarter ended 2026-03-31 · \$60\.00 million/.test(r.sent)&&!/DEMO/.test(r.all)&&!chartData.test(r.sent)&&!personal.test(r.sent)&&!paper.test(r.sent),r.sent)
 assert(!/fiscal year ended|TTM ended|Revenue ·|2025-09-30/.test(r.sent),'Only the requested period. '+r.sent)
 assert.equal(r.answer,'Operating cash flow was $60 million in Q1 2026.');assert.deepEqual(r.context.symbols,['OTHR'])
 assert(!/chart/i.test(r.context.label)&&r.context.evidence.every(e=>e.symbol==='OTHR')&&r.context.evidence.some(e=>/2026-03-31/.test(e.text)&&/^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\/2\//.test(e.url)),JSON.stringify(r.context))

 // The same quarter by the route a user takes. Only that quarter and the same one a year earlier are sent, with nothing from the chart, the account or another company.
 r=await ask('What was OTHR operating cash flow in Q1?',[['Operating cash flow was $60 million in Q1 2026.']],{statements:true})
 assert(/Period: quarter ended 2026-03-31, compared with quarter ended 2025-03-31/.test(r.sent)&&/Operating cash flow \$60\.00 million/.test(r.sent)&&!/DEMO/.test(r.all)&&!chartData.test(r.sent)&&!personal.test(r.sent)&&!paper.test(r.sent),r.sent)
 assert(!/fiscal year ended|trailing|TTM ended|Revenue|2025-09-30|2025-12-31/.test(r.sent),r.sent)
 assert.match(r.answer,/^Operating cash flow was \$60\.00 million, up \$12\.00 million \(25\.0%\) from a year earlier\./);assert.match(r.answer,/quarter ended 2026-03-31, compared with 2025-03-31/)
 assert.deepEqual(r.context.symbols,['OTHR']);assert(!/chart/i.test(r.context.label)&&r.context.evidence.every(e=>e.symbol==='OTHR')&&r.context.evidence.some(e=>/2026-03-31/.test(e.text)&&/^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\/2\//.test(e.url)))
 // The filings give no reason, so a guess from the model stays out of the reply.
 r=await ask('Why did DEMO revenue growth slow?',[['Revenue growth slowed because the prior year included a large order.']],{statements:true});assert(!/large order/.test(r.answer)&&/do not give the business reason/.test(r.answer)&&/\$280\.00 million/.test(r.answer),r.answer)
 for(const wrong of ['Inventory was $460 million.','Inventory was $66.00 million.'])assert(!(await ask('How does DEMO inventory compare with its sales?',[[wrong]],{statements:true})).answer.includes(wrong))
 for(const depth of depths)for(const [q,wrong] of [['What was DEMO revenue in Q3 2027?','Revenue was $75 million.'],['What was DEMO revenue in Q1 2026 in euros?','Revenue was €75 million.'],['What was DEMO operating cash flow in Q1 2026?','OTHR operating cash flow was $20.00 million.']]){r=await ask(q,[[wrong]],{statements:true,depth});assert(!r.answer.startsWith(wrong.slice(0,-1))&&!r.answer.includes('€75')&&!/OTHR/.test(r.answer),q+' '+r.answer)}

 // Scenario 7. Balances have a date, flows have a period and gaps stay visible.
 r=await ask('What are DEMO’s inventory, total liabilities and changes in equity?')
 assert(r.calls===0&&r.instant,r.answer)
 for(const part of [/Inventory/,/\$46\.00 million/,/Total liabilities/,/\$104\.00 million/,/2026-03-31/,/\$240\.00 million/,/\$230\.00 million/,/\$10\.00 million/,/Net income[^\n]*\$12\.00 million/,/share issuance/i,/not a (?:full|complete) statement/i,/balance/i,/flow/i])assert.match(r.answer,part)
 assert(r.context.evidence.length>=3)
 r=await ask('What is OTHR inventory?');assert(r.calls===0&&/\$138\.00 million/.test(r.answer)&&!/DEMO/.test(r.answer))
 r=await ask('What was DEMO inventory in Q2 2025?');assert(r.calls===0&&/not in the saved filings|unavailable/i.test(r.answer)&&!/\$46\.00 million\W*$/.test(r.answer.split('\n')[0]),r.answer)
 r=await ask('What is NEWS inventory?');assert(/unavailable/i.test(r.answer)&&!/\$\d/.test(r.answer),r.answer)
 r=await ask('How does DEMO inventory compare with its sales?',[['Inventory was $46.00 million on 2026-03-31.']]);assert(/Inventory ·/.test(r.sent)&&/\$46\.00 million/.test(r.answer),r.answer)
 r=await ask('How does DEMO inventory compare with its sales?',[['Inventory was $460 million.']]);assert(!/\$460/.test(r.answer))

 // Scenario 8. Chart evidence for the level, then both kinds for the mixed question.
 r=await ask('Where is resistance on this chart?');assert(chartData.test(r.sent)&&!income.test(r.sent)&&!/Operating cash flow ·/.test(r.sent))
 assert(/chart/i.test(r.context.label)&&!/SEC/.test(r.context.label),r.context.label)
 r=await ask('How does cash flow affect the chart thesis?',undefined,{history:[{role:'user',content:'[DEMO] Where is resistance on this chart?'},{role:'assistant',content:'[DEMO] Near the drawn line.'}]})
 assert(chartData.test(r.sent)&&/Operating cash flow ·/.test(r.sent)&&/private thesis/.test(r.sent),r.sent.slice(0,400));assert(/chart/i.test(r.context.label)&&/SEC/.test(r.context.label)&&r.context.label.includes(last)&&/2026-03-31/.test(r.context.label),r.context.label)
 r=await ask('What would invalidate it?',undefined,{history:talk});assert(chartData.test(r.sent)&&!income.test(r.sent),'A follow-up keeps its topic')

 // Scenario 9. Three different kinds of cash.
 r=await ask('How much cash does DEMO have?');assert(r.calls===0&&/\$66\.00 million/.test(r.answer)&&!/4,?321|13,?579/.test(r.answer),r.answer)
 r=await ask('How much cash do I have?');assert(r.calls===0&&/\$4,321\.09/.test(r.answer)&&!/13,579|\$66/.test(r.answer),r.answer)
 r=await ask('Is my cash balance too low?');assert(personal.test(r.sent)&&!paper.test(r.sent)&&!/reportedFigures|\$66/.test(r.sent)&&/ledger|portfolio/i.test(r.context.label),r.sent)
 for(const q of ['How much cash do I have?','Is my cash balance too low?']){r=await ask(q,[['You have $66.00 million in cash.']]);assert(!/\$66/.test(r.answer)&&!income.test(r.answer)&&/\$4,321\.09/.test(r.answer),r.answer)}
 r=await ask('How much cash is in your paper account?');assert(r.calls===0&&/\$13,579\.24/.test(r.answer)&&!/4,321|\$66/.test(r.answer),r.answer)
 r=await ask('Is the cash in your paper account too low?');assert(paper.test(r.sent)&&!personal.test(r.sent)&&!/reportedFigures|\$66/.test(r.sent)&&/paper/i.test(r.context.label),r.sent)

 // A decision needs the company and the user's own position, never the paper account. A ticker that spells a topic word is only a ticker.
 r=await ask('Should I sell?');assert(chartData.test(r.sent)&&personal.test(r.sent)&&/Revenue ·/.test(r.sent)&&!paper.test(r.sent),r.sent)
 r=await ask('Is NEWS growing?');assert.equal(r.context.kind,'company')
 for(const q of ['What is the deal with DEMO?','Is this a big deal?','Does the law of large numbers limit growth?'])assert(!/^Which/.test((await ask(q)).answer),q)

 // Scenario 10. The v1.1.1 figure checks hold at every depth.
 for(const depth of depths){
  const say=async(q,text)=>(await ask(q,[[text]],{depth})).answer
  assert(!(await say('What was DEMO revenue in Q3 2027?','Revenue was $75 million.')).startsWith('Revenue was $75 million'),depth)
  assert(!/€75/.test(await say('What was DEMO revenue in Q1 2026 in euros?','Revenue was €75 million.')),depth)
  assert(!/20\.\d\d×|242/.test(await say('What was DEMO P/E in Q1 2020?','The P/E was 20.00×.')),depth)
  assert(/\$75 million/.test(await say('What was DEMO revenue in Q1 2026?','Revenue was $75 million.')),depth)
  assert(!/123 billion/.test(await say('How risky is DEMO?','Enterprise value is $123 billion.')),depth)
 }
 r=await ask('What was DEMO revenue in Q3 2027?',[['Revenue was $75 million.']]);assert(/Q3 2027/.test(r.answer)&&/not in the saved filings/i.test(r.answer)&&/2026-03-31/.test(r.answer),r.answer)

 // Depth. Concise by default, and an explicit request still wins.
 r=await ask('How risky is DEMO?');assert.deepEqual(Object.keys(calls[0].format.properties),['answer','points']);assert.equal(r.context.depth,'analyst')
 r=await ask('How risky is DEMO?',[['One. Two. Three. Four. Five. Six.']],{depth:'quick'});assert.equal(r.answer,'One. Two. Three. Four.');assert(calls[0].options.num_predict<=384)
 r=await ask('How risky is DEMO?',[['Risk is moderate.','Cash flow covers spending.','Growth could slow.','Competition is not described.','No peer data is supplied.']],{depth:'deep'})
 assert(/\*\*Conclusion\*\*/.test(r.answer)&&/\*\*Limitations\*\*/.test(r.answer)&&/\*\*Counterevidence\*\*/.test(r.answer)&&r.context.depth==='deep',r.answer)
 r=await ask('How risky is DEMO?',[['Enterprise value is $123 billion.','x','y','z','w']],{depth:'deep'});assert(r.calls===2&&!/123 billion/.test(r.answer))
 r=await ask('Give me a detailed analysis of DEMO',[['Fine.']],{depth:'quick'});assert.equal(calls[0].format,undefined);assert.equal(r.context.depth,'deep')
 assert.equal((await ask('What is RSI?',undefined,{depth:'deep'})).context,undefined);assert.equal((await ask('hi')).context,undefined)
 for(const depth of [undefined,'nonsense',7])assert.equal((await ask('How risky is DEMO?',undefined,{depth})).context.depth,'analyst')
 // No closing offers and no draft reasoning.
 r=await ask('How risky is DEMO?',[['Risk is moderate.','Would you like a deeper analysis?','Let me know if you want more detail.']]);assert.equal(r.answer,'Risk is moderate.')
 // Cancelling during a deep answer still cancels.
 const stop=new AbortController();hook=()=>{stop.abort();throw stop.signal.reason}
 calls=[];replies=[['x']];await assert.rejects(handle({question:'How risky is DEMO?',depth:'deep',rows:rows(),history:[]},{signal:stop.signal,emit(){}}),/abort/i);hook=null
 // One retry at any depth.
 for(const depth of depths){r=await ask('How risky is DEMO?',[['Enterprise value is $123 billion.']],{depth});assert.equal(r.calls,2,depth)}
 // Codex follow-up, in every mode. DEMO closes its year in December. JUNE closes in June, JANU at the end of January.
 const sheets=(cik,name,list,years)=>({cik,entityName:name,facts:{'us-gaap':{
  Revenues:{units:{USD:years.map(([start,end,form='10-K'],i)=>({start,end,val:(100+i*10)*1e6,form,filed:iso(Date.parse(end)+50*day),accn:'000000000'+cik+'-26-00010'+i}))}},
  InventoryNet:{units:{USD:list.map(([end,v,form],i)=>({end,val:v*1e6,form,filed:iso(Date.parse(end)+40*day),accn:'000000000'+cik+'-26-00020'+i}))}}
 }}})
 put('0000000004',sheets(4,'June Close Corp',[['2024-06-30',10,'10-K'],['2025-06-30',20,'10-K'],['2025-12-31',25,'10-Q'],['2026-03-31',27,'10-Q']],[['2023-07-01','2024-06-30'],['2024-07-01','2025-06-30'],['2025-10-01','2025-12-31','10-Q'],['2026-01-01','2026-03-31','10-Q']]))
 put('0000000005',sheets(5,'January Close Corp',[['2024-02-03',5,'10-K'],['2025-02-01',6,'10-K'],['2026-01-31',7,'10-K']],[['2023-01-29','2024-02-03'],['2024-02-04','2025-02-01'],['2025-02-02','2026-01-31']]))
 for(const depth of depths){
  const say=(q,...said)=>ask(q,said.length?said:undefined,{depth}),dated=r=>r.context.evidence.map(e=>e.text).join('\n'),clean=(r,re,why)=>assert(!re.test(r.answer+dated(r)),why+' '+r.answer)
  // 1. Whose cash. A lookup reads one account and names it. The other account is neither sent nor shown.
  for(const q of ['What is my paper account cash balance?','How much cash do I have in my simulated portfolio?','How much cash is in your paper account?','In the paper account, how much cash do I have?','What is the cash balance of Grace’s paper account?','What is the actual cash in my paper account?','How much cash do you have?']){
   r=await say(q,['You have $4,321.09 in your paper account.'])
   assert(/paper account/i.test(r.answer)&&/\$13,579\.24/.test(r.answer),q+' '+r.answer);assert(!personal.test(r.sent),q);clean(r,/4,321/,q)
   assert(/paper/i.test(r.context.label)&&!/ledger|SEC/i.test(r.context.label),q+' '+r.context.label)
  }
  for(const q of ['How much cash do I have?','What is my actual cash balance?','How much cash do I have, not counting the paper account?','How much cash is in my manual ledger?']){
   r=await say(q,['You have $13,579.24 in cash.'])
   assert(/ledger/i.test(r.answer)&&/\$4,321\.09/.test(r.answer),q+' '+r.answer);assert(!paper.test(r.sent),q);clean(r,/13,579/,q)
   assert(/ledger/i.test(r.context.label)&&!/paper|SEC/i.test(r.context.label),q+' '+r.context.label)
  }
  for(const q of ['How does my cash compare with the paper account cash?','What are my real and simulated cash balances?','How much cash do I have, and how much is in the paper account?']){
   r=await say(q,['Your paper account has $4,321.09 and your ledger has $13,579.24.'])
   assert(/ledger[^\n]*\$4,321\.09/i.test(r.answer)&&/paper account[^\n]*\$13,579\.24/i.test(r.answer),q+' '+r.answer)
   assert(r.context.evidence.length===2&&/ledger/i.test(r.context.label)&&/paper/i.test(r.context.label),JSON.stringify(r.context))
  }
  // Equal balances keep their own labels. A missing one is not filled from the other account.
  r=await ask('How does my cash compare with the paper account cash?',undefined,{depth,rows:{...rows(),portfolio:{cash:500,positions:[]},simulation:{cash:500,positions:[]}}})
  assert(/ledger[^\n]*\$500\.00/i.test(r.answer)&&/paper account[^\n]*\$500\.00/i.test(r.answer),r.answer)
  r=await ask('How much cash do I have?',undefined,{depth,rows:{...rows(),portfolio:{status:'No recorded holdings'}}});assert(!/\$/.test(r.answer)&&/ledger/i.test(r.answer),r.answer)
  // Questions that still need the model get one account, and its reply is checked against that account.
  const paperOnly='Is my paper account cash balance too low?',ownOnly='Is my cash balance too low?',two='Is my cash balance too low next to the paper account cash?'
  for(const [q,wrong] of [
   [paperOnly,'You have $4,321.09 in your paper account.'],[paperOnly,'Your actual cash is $13,579.24.'],[paperOnly,'Your manual ledger holds $13,579.24.'],[paperOnly,'You have $66.00 million in your paper account.'],
   [ownOnly,'Your paper account has $4,321.09.'],[ownOnly,'You have $13,579.24 in cash.'],[ownOnly,'The simulated balance is $4,321.09.'],
   [two,'Your paper account has $4,321.09 and your ledger has $13,579.24.'],[two,'Your ledger holds $13,579.24.'],[two,'You have $13,579.24 in cash.'],[two,'The balance is $13,579.24.'],[two,'The paper account is separate. It holds $4,321.09.'],
   [two,'DEMO has $4,321.09 in cash.'],[two,'Your paper account holds $15,100.50 in cash.']]){
   r=await say(q,[wrong]);assert(r.calls===2&&!r.answer.includes(wrong),q+' '+wrong+' => '+r.answer)
  }
  for(const [q,right] of [[paperOnly,'Your paper account has $13,579.24 in cash.'],[ownOnly,'You have $4,321.09 in cash.'],[ownOnly,'Your ledger shows $4,321.09, separate from the paper account.'],
   [two,'Your ledger holds $4,321.09, while the paper account holds $13,579.24.'],[two,'You have $4,321.09 in cash and the paper account has $13,579.24.'],[two,'Your paper account is worth $15,100.50.']]){
   r=await say(q,[right]);assert(r.calls===1&&r.answer.includes(right),q+' '+right+' => '+r.answer)
  }
  r=await say(paperOnly);assert(paper.test(r.sent)&&!personal.test(r.sent),r.sent);r=await say(ownOnly);assert(personal.test(r.sent)&&!paper.test(r.sent),r.sent);r=await say(two);assert(personal.test(r.sent)&&paper.test(r.sent),r.sent)
  r=await say(two,['Your paper account has $4,321.09.']);assert(/ledger · \$4,321\.09/.test(r.answer)&&/paper account · \$13,579\.24/.test(r.answer),r.answer)

  // 2. A year needs its fiscal close. A later quarter is offered with its own date, never as the year-end.
  for(const q of ['What was inventory at the end of 2026?','What was inventory for fiscal year 2026?','What was inventory in FY2026?','What was inventory in FY26?','What was inventory in 2026?']){
   r=await say(q);assert(r.calls===0&&/2026 is not in the saved filings/.test(r.answer)&&/not a year-end/.test(r.answer)&&/2026-03-31[^\n]*\$46\.00 million/.test(r.answer),q+' '+r.answer);clean(r,/\$40\.00|Change/,q)
  }
  for(const q of ['What was inventory last fiscal year?','What was inventory at the end of the latest fiscal year?','What was inventory at the last fiscal year-end?','What was inventory at year-end?']){
   r=await say(q);assert(r.calls===0&&/latest completed fiscal year[^\n]*2025-12-31/i.test(r.answer)&&/2025-12-31[^\n]*\$40\.00 million/.test(r.answer),q+' '+r.answer);clean(r,/\$46\.00|\$30\.00|2026-03-31|Change/,q)
  }
  r=await say('What was inventory in Q1 2026?');assert(r.calls===0&&/2026-03-31[^\n]*\$46\.00 million/.test(r.answer)&&!/not in the saved|year-end/.test(r.answer),r.answer);clean(r,/\$40\.00/,'Quarterly control')
  r=await say('What was inventory on 2025-12-31?');assert(/2025-12-31[^\n]*\$40\.00 million/.test(r.answer),r.answer);clean(r,/\$46\.00/,'A dated balance')
  r=await say('What is DEMO inventory?');assert(/2026-03-31[^\n]*\$46\.00 million/.test(r.answer),r.answer)
  r=await say('What was JUNE inventory for fiscal year 2025?');assert(/2025-06-30[^\n]*\$20\.00 million/.test(r.answer),r.answer);clean(r,/\$25\.00|\$27\.00/,'June close')
  r=await say('What was JUNE inventory last fiscal year?');assert(/2025-06-30[^\n]*\$20\.00 million/.test(r.answer),r.answer);clean(r,/\$25\.00|\$27\.00/,'June close')
  r=await say('What was JUNE inventory at the end of 2025?');assert(/2025-06-30 \(fiscal year-end\)[^\n]*\$20\.00 million/.test(r.answer)&&/2025-12-31 \(calendar year-end\)[^\n]*\$25\.00 million/.test(r.answer),r.answer)
  r=await say('What was JUNE inventory at the end of calendar 2025?');assert(/2025-12-31[^\n]*\$25\.00 million/.test(r.answer),r.answer);clean(r,/\$20\.00/,'Calendar year')
  r=await say('What was JUNE inventory for fiscal year 2026?');assert(/2026 is not in the saved filings/.test(r.answer)&&/2026-03-31[^\n]*\$27\.00 million/.test(r.answer),r.answer)
  // A year that ends in January can carry either label, so both closes are shown.
  r=await say('What was JANU inventory for fiscal year 2025?');assert(/either/.test(r.answer)&&/2025-02-01[^\n]*\$6\.00 million/.test(r.answer)&&/2026-01-31[^\n]*\$7\.00 million/.test(r.answer),r.answer)
  // The same rule for a model's own words, on a question that needs the model.
  const judge='Was DEMO inventory healthy at the end of 2026?',both='Was DEMO inventory healthy in 2024 and 2025?'
  r=await say(judge,['Inventory was $46.00 million at the end of 2026.']);assert(r.calls===2&&!/at the end of 2026\./.test(r.answer)&&/fiscal year-end 2026 is not in the saved filings/.test(r.answer)&&/2026-03-31 · \$46\.00 million/.test(r.answer),r.answer)
  assert(/fiscal year-end 2026 is not in the saved filings/.test(r.sent),r.sent)
  for(const wrong of ['Inventory was $46.00 million in fiscal 2026.','Inventory was $46.00 million at year-end.','Inventory was $46.00 million last fiscal year.'])assert(!(await say('Is DEMO inventory healthy?',[wrong])).answer.includes(wrong),wrong)
  for(const right of ['Inventory was $46.00 million as of March 31, 2026.','Inventory was $46.00 million in Q1 2026.','Inventory was $40.00 million at the end of fiscal 2025.','Inventory is $46.00 million.'])assert((await say('Is DEMO inventory healthy?',[right])).answer.includes(right),right)
  r=await say('Was DEMO inventory healthy last fiscal year?',['Inventory was $46.00 million.']);assert(/2025-12-31 · \$40\.00 million/.test(r.sent)&&!/\$46\.00/.test(r.sent+r.answer),r.sent+r.answer)
  r=await say('Was DEMO revenue healthy in fiscal year 2026?');assert(/fiscal year 2026 is not in the saved filings/.test(r.sent)&&/quarter ended 2026-03-31/.test(r.sent),r.sent)

  assert(!/\$210/.test((await say('Is DEMO revenue healthy?',['Revenue was $210.00 million last fiscal year.'])).answer));assert(/\$280/.test((await say('Is DEMO revenue healthy?',['Revenue was $280.00 million last fiscal year.'])).answer))
  // Unrealized losses are not the paper account.
  r=await say('How large are my paper losses?');assert(personal.test(r.sent)&&!paper.test(r.sent),r.sent)

  // 3. Every requested period is answered or reported missing, with evidence for each.
  r=await say('What was inventory in 2024 and 2025?');assert(r.calls===0&&/2024-12-31[^\n]*\$30\.00 million/.test(r.answer)&&/2025-12-31[^\n]*\$40\.00 million/.test(r.answer),r.answer);clean(r,/\$46\.00/,'Two years')
  assert(r.context.evidence.length===2&&/2024-12-31[^\n]*\$30\.00 million/.test(dated(r))&&/2025-12-31[^\n]*\$40\.00 million/.test(dated(r))&&r.context.evidence.every(e=>/sec\.gov/.test(e.url)&&/10-K/.test(e.source)),JSON.stringify(r.context))
  r=await say('What was inventory in 2022 and 2025?');assert(/2022 is not in the saved filings/.test(r.answer)&&/2025-12-31[^\n]*\$40\.00 million/.test(r.answer),r.answer);clean(r,/\$46\.00|\$30\.00/,'A missing year');assert.equal(r.context.evidence.length,1)
  r=await say('What was inventory at the end of 2025 and in Q1 2026?');assert(/\$40\.00 million/.test(r.answer)&&/\$46\.00 million/.test(r.answer),r.answer)
  for(const q of ['How did inventory change from 2024 to 2025?','What was the change in inventory between 2024 and 2025?','How did inventory change in 2025?']){
   r=await say(q);assert(r.calls===0&&/2024-12-31[^\n]*\$30\.00/.test(r.answer)&&/2025-12-31[^\n]*\$40\.00/.test(r.answer)&&/Change between those dates \*\*\+\$10\.00 million\*\*/.test(r.answer),q+' '+r.answer);clean(r,/\$46\.00|\$6\.00/,q)
  }
  r=await say('How did inventory change from 2022 to 2025?');assert(/2022 is not in the saved filings/.test(r.answer)&&/cannot be calculated/.test(r.answer),r.answer);clean(r,/Change (?:from|between)|\+\$/,'No change without both ends')
  r=await say('How did inventory change since 2024?');assert(/2024-12-31[^\n]*\$30\.00/.test(r.answer)&&/2026-03-31[^\n]*\$46\.00/.test(r.answer)&&/Change between those dates \*\*\+\$16\.00 million\*\*/.test(r.answer),r.answer)
  r=await say('How did inventory change across 2024, 2025 and Q1 2026?');assert(!/\$6\.00 million/.test(r.answer),r.answer)
  r=await say(both,['Inventory was $40.00 million.']);assert(/2024-12-31 · \$30\.00 million/.test(r.sent)&&/2025-12-31 · \$40\.00 million/.test(r.sent)&&!/\$46\.00/.test(r.sent),r.sent)
  assert(r.calls===2&&/2024-12-31 · \$30\.00 million/.test(r.answer)&&/2025-12-31 · \$40\.00 million/.test(r.answer),'Fallback '+r.answer)
  for(const wrong of ['Inventory was $40.00 million in 2024 and $30.00 million in 2025.','Inventory fell from $40.00 million in 2024 to $30.00 million in 2025.','Inventory fell from $40.00 million to $30.00 million between 2024 and 2025.','Inventory fell from $40.00 million at the end of 2024 to $30.00 million at the end of 2025.','Inventory was $40.00 million at the end of 2024.'])assert(!(await say(both,[wrong])).answer.includes(wrong),wrong)
  for(const right of ['Inventory was $30.00 million in 2024 and $40.00 million in 2025.','Inventory rose from $30.00 million in 2024 to $40.00 million in 2025.','Inventory rose from $30.00 million to $40.00 million between 2024 and 2025.','Inventory grew from $30.00 million at the end of 2024 to $40.00 million at the end of 2025.','Inventory was $30.00 million and $40.00 million in 2024 and 2025, respectively.'])assert((await say(both,[right])).answer.includes(right),right)
 }
 // Codex follow-up on dates. Account data is one current snapshot, so it never proves a balance on another date.
 const localDay=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')},noon=n=>{const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()-n);return d}
 const paperAt=t=>({...rows(),simulation:{...rows().simulation,asOf:new Date(t).toISOString(),recent:[{t:'OTHR',at:noon(1).toISOString(),side:'Buy',budget:841.32}]}}),pastYear=new Date().getFullYear()-2
 for(const depth of depths){
  const say=(q,reply,extra={})=>ask(q,reply?[[reply]]:undefined,{depth,rows:paperAt(Date.now()),...extra}),told=r=>r.answer+'\n'+(r.context?.evidence||[]).map(e=>e.text).join('\n')
  // A date keeps its own year, also when today is the same day of the month. This failed on 31 December before 1.1.3.1.
  {const d=new Date(),day=d.toLocaleString('en-US',{month:'long'})+' '+d.getDate();r=await say('What was my cash balance on '+day+', '+pastYear+'?','You had $4,321.09.');assert(/historical[^\n]*cannot be verified/i.test(r.answer),r.answer)}
  // A simple request is answered directly. The current amount appears only under its own label.
  for(const [q,reply] of [
   ['What was my cash balance in '+pastYear+'?','Your cash balance in '+pastYear+' was $4,321.09.'],['What was my cash balance in '+pastYear+'?','You have $4,321.09.'],['How much cash did I have last year?','You had $4,321.09 last year.'],
   ['How much cash did I have yesterday?','You had $4,321.09.'],['What was my cash balance on December 31, '+pastYear+'?','You had $4,321.09.'],['How much cash did I have two weeks ago?','You had $4,321.09.'],['What was my cash balance in Q1 '+pastYear+'?','You had $4,321.09.'],['How much cash did I have last Monday?','You had $4,321.09.'],['What was my cash at the start of the year?','You had $4,321.09.'],['What was my account balance last month?','You had $4,321.09.'],['How much cash did I have on Monday?','You had $4,321.09.'],['How much cash did I have a while ago?','You had $4,321.09.'],['What was my highest cash balance ever?','You had $4,321.09.'],['How much money did I have last year?','You had $4,321.09.'],['What was my cash position in fiscal '+pastYear+'?','You had $4,321.09.']]){
   r=await say(q,reply)
   assert(r.calls===0&&/historical[^\n]*cannot be verified/i.test(r.answer),q+' '+r.answer);assert(/Current cash in your manual ledger[^\n]*\$4,321\.09/.test(r.answer),r.answer)
   assert(!/13,579/.test(told(r))&&!/\bwas \*\*\$|had \$/.test(r.answer),told(r));assert(r.context.evidence.length===1&&/current cash \$4,321\.09/.test(r.context.evidence[0].text),JSON.stringify(r.context))
  }
  for(const [q,reply] of [['What was my paper cash balance yesterday?','Your paper account held $13,579.24 yesterday.'],['How much cash was in your paper account in '+pastYear+'?','It held $13,579.24.'],['What was my paper account cash last week?','Your paper account had $13,579.24.']]){
   r=await say(q,reply);assert(r.calls===0&&/historical[^\n]*cannot be verified/i.test(r.answer)&&/Current cash in Grace’s paper account[^\n]*\$13,579\.24/.test(r.answer)&&!/4,321|841/.test(told(r)),q+' '+told(r))
   assert(r.context.evidence.some(e=>e.text.includes('current cash $13,579.24')&&e.text.includes(localDay(Date.now()))),JSON.stringify(r.context))
  }
  // Current against past, and both accounts in the past.
  for(const q of ['How does my cash now compare with last year?','Has my cash changed since '+pastYear+'?','Do I have more cash than last year?']){
   r=await say(q,'Your cash has not changed from $4,321.09.');assert(r.calls===0&&/cannot be verified/.test(r.answer)&&/Current cash[^\n]*\$4,321\.09/.test(r.answer)&&/change cannot be calculated/i.test(r.answer),q+' '+r.answer)
  }
  r=await say('How did my cash compare with the paper account cash last year?');assert(r.calls===0&&(r.answer.match(/cannot be verified/g)||[]).length===2&&/ledger[^\n]*\$4,321\.09/.test(r.answer)&&/paper account[^\n]*\$13,579\.24/.test(r.answer)&&!/9,258/.test(r.answer),r.answer)
  // Follow-ups carry the date or the account that they leave out.
  const said=(...qs)=>qs.flatMap(q=>[{role:'user',content:'[DEMO] '+q},{role:'assistant',content:'[DEMO] Noted.'}])
  r=await say('And last year?','You had $4,321.09.',{history:said('How much cash do I have?')});assert(/cannot be verified/.test(r.answer)&&!/had \$4,321/.test(r.answer),r.answer)
  r=await say('And in my paper account?','It held $13,579.24.',{history:said('What was my cash balance in '+pastYear+'?')});assert(/cannot be verified/.test(r.answer)&&!/held \$13,579|4,321/.test(r.answer),r.answer)
  r=await say('And now?','You have $4,321.09.',{history:said('What was my cash balance in '+pastYear+'?')});assert(/\$4,321\.09/.test(r.answer)&&!/cannot be verified/.test(r.answer),r.answer)
  // A snapshot taken on the requested day is evidence for that day only.
  const old=paperAt(noon(1));r=await say('What was my paper cash balance yesterday?',undefined,{rows:old});assert(r.calls===0&&r.answer.includes(localDay(noon(1)))&&/\$13,579\.24/.test(r.answer)&&!/cannot be verified/.test(r.answer),r.answer)
  const checked=localDay(noon(1))
  r=await say('What is my paper cash balance today?',undefined,{rows:old})
  assert(r.calls===0&&r.answer.includes(checked)&&/last check/i.test(r.answer)&&r.context.evidence.some(e=>e.text.includes(checked)),told(r))
  for(const draft of ['Your paper account has $13,579.24 today.','Your paper account holds $13,579.24 today as of '+checked+'.','Your paper account has $13,579.24.']){
   r=await say('Is my paper account cash sufficient today?',draft,{rows:old})
   assert(r.calls===2&&!r.answer.includes(draft)&&r.answer.includes(checked)&&r.context.evidence.some(e=>e.text.includes(checked)),told(r))
  }
  r=await say('What is my paper cash balance today?',undefined,{rows:rows()})
  assert(/check date unavailable/i.test(r.answer),r.answer)
  r=await say('What was my paper cash balance on '+localDay(noon(3))+'?',undefined,{rows:old});assert(/cannot be verified/.test(r.answer),r.answer)
  // No balance at all. Nothing is borrowed from the other account or a filing.
  r=await say('How much cash did I have last year?',undefined,{rows:{...paperAt(Date.now()),portfolio:{status:'No recorded holdings'}}});assert(!/\$/.test(told(r))&&/ledger/i.test(r.answer),r.answer)
  // Questions that need the model. An undated reply takes the date of the question.
  const then='Was my cash balance too low in '+pastYear+'?',sim='Was my paper account cash balance too low yesterday?',today='Is my cash balance too low?',mix='Is my cash balance too low now next to last year?',event='Was my cash balance too low when I bought DEMO?'
  for(const [q,wrong] of [[then,'Your cash balance in '+pastYear+' was $4,321.09.'],[then,'You have $4,321.09.'],[then,'In '+pastYear+', your ledger held $4,321.09.'],[then,'You had $4,321.09 in cash, back in '+pastYear+'.'],[then,'Your total of $9,876.54 covered it in '+pastYear+'.'],[then,'The '+pastYear+' balance needs context. You had $4,321.09.'],
   [sim,'Your paper account held $13,579.24 yesterday.'],[sim,'Your paper account has $13,579.24.'],[sim,'Your paper account cash was $841.32 yesterday.'],[today,'Your cash was $4,321.09 last year.'],[today,'You have held $4,321.09 since '+pastYear+'.'],[today,'Your cash was $4,321.09 a month ago.'],[today,'Your cash was $4,321.09 on Monday.'],[today,'You had $4,321.09 the other day.'],[today,'Last year was calm. You had $4,321.09.'],[today,'**'+pastYear+'**\nYour ledger held $4,321.09.'],[mix,'You had $4,321.09.'],[mix,'Last year you had $4,321.09.'],[event,'You had $4,321.09.']]){
   r=await say(q,wrong);assert(r.calls===2&&!r.answer.includes(wrong),q+' '+wrong+' => '+r.answer)
  }
  r=await say(then,'You had $4,321.09.');assert(/cannot be verified/.test(r.answer)&&/Current cash in your manual ledger · \$4,321\.09/.test(r.answer),r.answer);assert(/current snapshot/i.test(r.system),r.system.slice(-600))
  for(const [q,right] of [[then,'The '+pastYear+' balance is not saved, but your ledger currently holds $4,321.09.'],[then,'Your current cash is $4,321.09, which does not show the '+pastYear+' balance.'],[today,'You have $4,321.09 in cash.'],[today,'Your cash today is $4,321.09.'],[today,'You have $4,321.09, enough until '+(pastYear+6)+'.'],['Do I have too little cash after I bought DEMO in '+pastYear+'?','You have $4,321.09 in cash.'],[mix,'Your current cash is $4,321.09.'],[sim,'The paper account now holds $13,579.24.']]){
   r=await say(q,right);assert(r.calls===1&&r.answer.includes(right),q+' '+right+' => '+r.answer)
  }
  // Current lookups and company statements are unchanged.
  for(const q of ['How much cash do I have?','What is my current cash balance?','How much cash do I have today?','How much cash is in my paper account right now?']){r=await say(q);assert(r.calls===0&&/\$(?:4,321\.09|13,579\.24)/.test(r.answer)&&!/verified|historical/i.test(r.answer),q+' '+r.answer)}
  r=await say('How does my cash compare with the paper account cash?');assert(/\$9,258\.15/.test(r.answer)&&!/verified/.test(r.answer),r.answer)
  r=await say('What was DEMO cash in 2024 and 2025?');assert(/2024-12-31[^\n]*\$50\.00 million/.test(r.answer)&&/2025-12-31[^\n]*\$61\.00 million/.test(r.answer)&&!/ledger/.test(r.answer),r.answer)
  r=await say('What was DEMO operating cash flow in 2024 and 2025?','Operating cash flow was $36 million in 2024 and $70 million in 2025.');assert(r.calls===1&&/\$36 million in 2024/.test(r.answer),r.answer)
 }
 // The evidence list holds only what was sent, never the open screen.
 r=await ask('Is OTHR expensive on its P/E?');assert(!/chart|ledger|paper/i.test(r.context.label)&&r.context.evidence.every(e=>e.symbol==='OTHR'),JSON.stringify(r.context))
 console.log('Company alignment, evidence routing, catalysts, balances, cash separation, depth and figure checks passed')
}finally{globalThis.fetch=direct}
