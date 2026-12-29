import fs from 'node:fs'
import assert from 'node:assert/strict'
import {handle} from './server.mjs'
import {readSegments} from './segments.mjs'
const {technicalRank,rankOrder,valuation,ratioValue}=new Function(['technicals','patterns','pattern-view','discovery','fundamentals'].map(n=>fs.readFileSync(n+'.js','utf8')).join('\n')+';return {technicalRank,rankOrder,valuation,ratioValue}')()
const bars=Array.from({length:252},(_,i)=>({date:new Date(Date.UTC(2024,0,i+1)).toISOString().slice(0,10),o:10+i,h:11+i,l:9+i,c:10+i,v:i===251?300:100}))
const spy=bars.map(r=>({...r,c:10}))
const score=technicalRank(bars,spy)
assert.equal(score.evidence.length,9)
assert.equal(score.evidence[0].dir,1)
assert.equal(score.evidence[3].dir,1)
assert.equal(score.evidence[4].dir,1)
assert.equal(technicalRank(bars,[]).evidence[4].dir,null)
assert(technicalRank([],[]).issue)
const stocks=[[1,2],[3,4],[3,0],[2,0]].map(([bull,bear])=>({score:{bull,bear}})).sort(rankOrder)
assert.deepEqual(stocks.map(r=>[r.score.bull,r.score.bear]),[[3,0],[3,4],[2,0],[1,2]])
const v={listing:{eps:5,price:100,date:'2025-04-01'},ttm:[{end:'2024-12-31',d:{}}]},clock=Date.parse('2025-04-02')
assert.equal(valuation(v,clock).metrics[0].label,'20.00×')
v.listing.eps=-1
assert.equal(valuation(v,clock).metrics[0].label,'N/M')
assert.equal(ratioValue({}, {d:{current:{v:40},due:{v:20}}},['x','current','due']),'2.00×')
for(const [ticker,id] of [['AAPL','0000320193'],['MP','0001801368']]){
 const file='cache/annual-'+id+'.htm'
 if(!fs.existsSync(file))continue
 const data=await handle({kind:'statements',ticker})
 const groups=readSegments(fs.readFileSync(file,'utf8'),data.annual)
 assert(groups.length>=3)
 assert(groups.every(g=>Math.abs(g.parts.reduce((a,x)=>a+x.v,0)-g.total)<=.002*g.total))
 if(ticker==='MP')assert(groups[0].external)
 if(ticker==='AAPL')assert.equal(new Set(groups.map(g=>g.kind)).size,3)
}
console.log('Signal groups, ranking, missing bars, P/E, ratios and annual revenue reconciliation passed')

const {patternMath,fibMatches}=new Function(['patterns','discovery'].map(n=>fs.readFileSync(n+'.js','utf8')).join('\n')+';return {patternMath,fibMatches}')()
const pivots=[[100,'l',1],[200,'h',50],[220,'l',10],[235,'h',14],[240,'l',11],[249,'h',90]].map(([i,field,p])=>({i,field,p,date:bars[i].date}))
assert.deepEqual(patternMath.major(bars,251,pivots,60).map(p=>p.p),[50,10])
assert.deepEqual(patternMath.major(bars,251,pivots,30).map(p=>p.p),[14,11])
assert.equal(patternMath.major(bars,251,pivots,7).length,0)
assert.equal(fibMatches([{levels:[{price:10}]},{levels:[{price:10.04},{price:11}]}]).length,1)
assert.equal(fibMatches([{levels:[{price:10}]},{stale:true,levels:[{price:10.04}]}]).length,0)
const wave=bars.map((b,i)=>{const c=30+Math.sin(i/5)*4+Math.cos(i/2);return {...b,o:c-.3,h:c+.5,l:c-.6,c}})
const trail=technicalRank(wave,spy).history
assert.equal(trail.length,10)
for(const r of trail){
 const point=technicalRank(wave.filter(b=>b.date<=r.date),spy)
 assert.deepEqual([point.bull,point.bear,point.missing],[r.bull,r.bear,r.missing])
}
console.log('Swing windows, pivot confirmation, cross-frame matches and historical score replay passed')
