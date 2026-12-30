import {metrics} from './server.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
new Function(fs.readFileSync('index.html','utf8').split('<script>')[1].split('</script>')[0])
const fact=(val,y=2025)=>({val,start:y+'-01-01',end:y+'-12-31',form:'10-K',filed:'2026-02-01'})
const usd=(...USD)=>({units:{USD}})
const tags={Revenues:usd(fact(100,2024),fact(125)),OperatingIncomeLoss:usd(fact(25)),NetCashProvidedByUsedInOperatingActivities:usd(fact(20)),PaymentsToAcquirePropertyPlantAndEquipment:usd(fact(10))}
const run=()=>metrics({facts:{'us-gaap':tags}})
assert.deepEqual([run().growth,run().margin,run().fcf],[25,20,8])
delete tags.PaymentsToAcquirePropertyPlantAndEquipment
assert(Number.isNaN(run().fcf))
tags.Revenues=usd(fact(125))
assert.equal(run().growth,null)
console.log('Passed')
const ui=fs.readFileSync('index.html','utf8').split('<script>')[1].split('</script>')[0]
const score=new Function(ui.slice(ui.indexOf('const defaults'),ui.indexOf('const lists'))+'const limits=defaults;'+ui.slice(ui.indexOf('function score'),ui.indexOf('function draw'))+'return score')()
const sample={end:new Date().toISOString(),growth:15,cagr:12,eps:15,margin:10,net:5,fcf:5}
assert.equal(score(sample),100)
assert.equal(score({...sample,eps:14}),83)
assert.equal(score({...sample,eps:null}),'Incomplete')
assert.equal(score({...sample,end:'2015-01-01'}),'Dated')
const {spawn}=await import('node:child_process')
const child=spawn(process.execPath,['server.mjs','serve','test'])
try{
 const origin='http://127.0.0.1:4792'
 await new Promise((resolve,reject)=>{child.stdout.once('data',resolve);child.once('exit',()=>reject(Error('Close the dashboard before testing.')))})
 assert.match(await (await fetch(origin)).text(),/Earnings calendar/)
 assert.equal((await fetch(origin+'/desk.js')).status,200)
 const post=(ticker,source=origin)=>fetch(origin,{method:'POST',headers:{origin:source},body:JSON.stringify({ticker})})
 assert.equal((await post('AAPL','https://example.org')).status,403)
 if(fs.existsSync('cache/tickers.json')){
 for(const ticker of 'AAPL MSFT NVDA GOOGL AMZN META COST AMD'.split(' ')){
 const row=await (await post(ticker)).json()
 assert.equal(row.ticker,ticker)
 console.log(ticker,score(row))
 }
 }
}finally{child.kill()}
const {pressure}=await import('./market.mjs')
const values=pressure({timestamp:[1,2],indicators:{quote:[{volume:[100,21],high:[10,5],low:[6,5],close:[9,5]}]}})
assert.deepEqual([values.buyProxy,values.sellProxy,values.unclassified],[75,25,21])
const md=new Function('document',ui.slice(ui.indexOf('function markdown'),ui.indexOf('let quotes='))+'return markdown')({createElement:tag=>({tag})})
const parts=[]
md({replaceChildren(){},append(v){parts.push(v)}},'**Revenue** and **EPS** <img>')
assert.deepEqual(parts.filter(x=>x.tag==='strong').map(x=>x.textContent),['Revenue','EPS'])
assert.equal(parts.at(-1),' <img>')
console.log('Quote math and safe bold rendering passed')
const clean=new Function(ui.slice(ui.indexOf('function mismatch'),ui.indexOf('function renderMarket'))+'return chatQuote')()
assert.equal(clean({buyProxy:80,sellProxy:50,unclassified:0,shares:100}).buyProxy,undefined)
assert.equal(clean({buyProxy:50,sellProxy:50,unclassified:0,shares:100}).buyProxy,50)
const {studies}=await import('./market.mjs')
const rising=studies(Array.from({length:220},(_,i)=>({c:i+1,v:i===219?200:100})))
assert.equal(rising[13].rsi,null)
assert.equal(rising[14].rsi,100)
assert.equal(rising.at(-1).rvol,2)
assert.equal(rising.at(-1).ma200,120.5)
assert.equal(rising.at(-1).macd,7)
assert.equal(rising.at(-1).signal,7)
assert.equal(studies(Array(16).fill({c:1,v:0})).at(-1).rsi,50)
console.log('Indicator checks passed')
const {handle}=await import('./server.mjs')
if(fs.existsSync('cache/tickers.json')){
 for(const ticker of ['AAPL','apple'])assert.equal((await handle({kind:'lookup',ticker}))[0].ticker,'AAPL')
}
const js=fs.readFileSync('grace.js','utf8')
const drawingTest=new Function('prefs','$',`let selected='AAA',symbols=[]
const paint=()=>{}, initialPrefs={}
let chartPick=null
const showPick=()=>{},showSettings=()=>{},followMarks=()=>{},followAsk=()=>{},setPick=()=>{}
`+['patterns','chart-levels'].map(n=>fs.readFileSync(n+'.js','utf8')).join('\n')+'\nlet chartPrefs=chartTools()\n'+js+fs.readFileSync('workspace.js','utf8')+`
switchGrace()
addMark({type:'Buy-in',a:{p:25}})
selected='BBB';switchGrace()
if(board.length||past.length)throw Error('Mixed drawings')
selected='AAA';switchGrace()
return contextGrace().entryPrice`)
const storage=new Map()
assert.equal(drawingTest({getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},()=>({})),25)
console.log('Company search and isolated chart storage passed')
const {fillAnnual,yahooAnnual,nasdaqAnnual,warnings}=await import('./coverage.mjs')
const annual={'2025-12-31':{TotalRevenue:120,GrossProfit:60,FreeCashFlow:12,OperatingIncome:20},'2024-12-31':{TotalRevenue:100}}
const fallback=fillAnnual({end:'2025-12-31',margin:31,sources:{}},annual,'test')
assert.equal(fallback.margin,31)
assert.equal(fallback.fcf,10)
assert.equal(fallback.gross,50)
assert.equal(fallback.sources.gross,'test')
assert.equal(fillAnnual({end:'2025-12-30',sources:{}},annual,'test').gross,undefined)
assert.equal(warnings({...fallback,net:26}).length,1)
assert.deepEqual(yahooAnnual({timeseries:{result:[{meta:{symbol:['X'],type:['annualGrossProfit']},annualGrossProfit:[{periodType:'12M',currencyCode:'EUR',asOfDate:'2025-12-31',reportedValue:{raw:2}}]}]}},'X'),{})
assert.deepEqual(nasdaqAnnual({data:{symbol:'Y'}},'X'),{})
const {readable}=await import('./evidence.mjs')
assert.equal(readable('<p>no article</p>'),'')
const panelJS=fs.readFileSync('panel.js','utf8')
const readChart=new Function(fs.readFileSync('patterns.js','utf8')+`const shownMarks=()=>board.map((m,index)=>({m,index})),linesContext=()=>({}),focusContext=()=>null,seenMarks=shownMarks,askedBars=()=>geometry.bars; const $=()=>({querySelectorAll:()=>[]}); const geometry={bars:[{date:'a',c:1,h:2,l:1},{date:'b',c:2,h:3,l:2}]},series=geometry.bars,peer=null,board=[{type:'Fibonacci',a:{p:10},b:{p:20}}],visible=new Set(['ma20']),selected='ABC',savedJSON=()=>[],activeReport=null; `+panelJS.slice(panelJS.indexOf('function contextPanel'),panelJS.indexOf('function syncPanel'))+'return contextPanel()')
const viewData=readChart()
assert.equal(viewData.chart.changePct,100)
assert.equal(viewData.marks[0].levels[3][1],15)
console.log('Coverage, period, currency and chart context checks passed')
