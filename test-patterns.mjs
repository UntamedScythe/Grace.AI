import assert from 'node:assert/strict'
import fs from 'node:fs'
const code=['technicals','patterns','pattern-view','signals'].map(n=>fs.readFileSync(n+'.js','utf8')).join('\n')
const {patternMath:p,technicals,completedIndex,alertEngine}=new Function(code+';return {patternMath,technicals,completedIndex,alertEngine}')()
const bars=(n=10)=>Array.from({length:n},(_,i)=>({date:'2026-01-'+String(i+1).padStart(2,'0'),o:110-i,c:109-i,h:111-i,l:108-i,v:100,rsi:50}))
const b=bars()
b[9]={...b[9],h:102.1,l:95,o:100,c:102}
assert(p.shapes(b,9).some(x=>x.name==='Hammer'))
b[9]={...b[9],h:104,l:98,o:99,c:103}
assert(p.shapes(b,9).some(x=>x.name==='Bullish Engulfing'))
const rev=b.map(x=>({...x,o:210-x.o,c:210-x.c,h:210-x.l,l:210-x.h}))
assert(p.shapes(rev,9).some(x=>x.name==='Bearish Engulfing'))
for(const [field,hidden,dir] of [['l',false,1],['l',true,1],['h',false,-1],['h',true,-1]]){
 const a=bars(11)
 const shift=hidden?dir:-dir
 a[3][field]=dir===1?89:120;a[3].rsi=50
 a[8][field]=a[3][field]+shift;a[8].rsi=50-shift*6
 const find=(a,n)=>p.analyze(a,n).events.find(x=>x.family==='RSI'&&x.at===8)
 assert(find(a.slice(0,9),8).developing)
 assert(find(a,9).developing)
 const e=find(a,10)
 assert.equal(e.dir,dir);assert.equal(e.hidden,hidden);assert.equal(e.knownDate,a[10].date)
 a[10][field]=a[8][field]-dir
 assert.equal(find(a,10),undefined)
}
const c=bars(6).map((x,i)=>({...x,ma50:[95,99,101,101,99,98][i],ma200:100}))
assert(p.averageEvents(c,1).some(x=>x.name==='Approaching golden cross'))
assert(p.averageEvents(c,2).some(x=>x.name==='Golden cross'))
assert(p.averageEvents(c,4).some(x=>x.name==='Death cross'))
assert(p.averageEvents(c,4).some(x=>x.name==='Failed golden cross'))
assert(p.notices(c,2,'day').some(x=>x.dir===1))
assert(!p.notices(c,1,'day').length)
const a=bars(),low={date:a[2].date,p:100,field:'l',i:2},high={date:a[6].date,p:120,field:'h',i:6}
const levels=p.fib(a,9,[low,high],[{type:'Extension',a:high,b:low}])
const check=(source,ratio,expected)=>assert(Math.abs(levels.find(f=>f.source===source&&f.ratio===ratio).price-expected)<1e-7)
check('auto','61.8%',107.64);check('auto','161.8%',132.36);check('manual','161.8%',87.64)
assert.equal(p.fib(a,9,[{...high,i:2},{...low,i:6}]).find(f=>f.ratio==='61.8%').price,112.36)
assert(!p.fib(a,3,[],[{type:'Fibonacci',a:low,b:high}]).length)
const now=new Date('2026-01-03T22:00Z')
const engine=alertEngine(),state={settings:{...engine.defaults},items:[],rules:[]}
const sample={ticker:'ABC',hist:{value:c.slice(0,3)},setups:p.notices(c,2,'day')},input={focus:['ABC'],samples:[sample]}
assert(engine.evaluate(state,input,now).some(h=>h.frame==='day'))
assert(!engine.evaluate(state,input,now).length)
sample.hist.cached=true;state.items=[]
assert(!engine.evaluate(state,input,now).some(h=>h.frame))
const weekly=technicals(bars(9),'week')
assert.equal(completedIndex(weekly,'week',false,new Date('2026-01-08T18:00Z')),weekly.length-2)
console.log('Hammer, engulfing, all divergence types, delayed confirmation, cancellation, SMA events, Fibonacci, weekly cutoff and alert deduplication passed')

const {replayPattern,signalTypes,patternEvidence}=new Function(code+';return {replayPattern,signalTypes,patternEvidence}')()
const fixture=bars(18).map(b=>({...b,o:100,c:110,l:90,h:115}))
const event={name:'Regular bullish divergence',dir:1,at:0,known:2}
const data={closed:16,events:[2,3,7,12].map(known=>({...event,known})),pivots:[]}
fixture[1].o=50
const test=replayPattern(fixture,data,event,5,new Map(fixture.map(b=>[b.date,b])))
assert.equal(test.results.length,2)
assert.equal(test.overlap,1)
assert.equal(test.pending,1)
assert.equal(test.results[0].edge,0)
assert(Math.abs(test.results[0].net-9.8)<1e-6)
assert.equal(replayPattern(fixture,data,event,5,new Map(),true).results.length,0)
assert.equal(new Set(Object.values(signalTypes).flat()).size,35)
for(const t of ['AAPL','MSFT','MP']){
 const file='cache/history-'+t+'.json'
 if(!fs.existsSync(file))continue
 const a=technicals(JSON.parse(fs.readFileSync(file)).value),d=p.analyze(a,a.length-1)
 for(const e of d.events){
  assert(signalTypes[e.family].includes(e.name),e.name)
  if(!e.developing&&e.family==='RSI'){
   const past=a.slice(0,e.known+1)
   assert.deepEqual(patternEvidence(a,d,e),patternEvidence(past,p.analyze(past,e.known),e))
  }
 }
}
console.log('Pattern coverage, entry timing, overlap, incomplete periods and evidence passed')
