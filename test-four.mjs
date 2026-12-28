import assert from 'node:assert/strict'
import fs from 'node:fs'
import {fourHour} from './market.mjs'
const {bandVote,completedIndex,technicals}=new Function(['discovery','pattern-view','technicals'].map(n=>fs.readFileSync(n+'.js','utf8')).join('\n')+';return {bandVote,completedIndex,technicals}')()
const p={h:14,l:9,c:11,upper:20,lower:10,ma20:15}
const b={o:13,c:16,upper:21,lower:11,ma20:16}
assert.equal(bandVote(p,b)[0],1)
assert.equal(bandVote({...p,l:12},{...b,c:14,l:10})[0],0)
assert.equal(bandVote(p,{...b,c:23,rvol:1.5})[0],1)
assert.equal(bandVote(p,{...b,c:8,rvol:2})[0],-1)
assert.equal(bandVote({...p,h:21,c:18},{...b,o:15,c:12,ma20:14})[0],-1)
assert.equal(bandVote({},b)[0],null)
const hour=3600000
function fixture(start,coin=false){
 const times=Array.from({length:coin?8:7},(_,i)=>(start+hour*i)/1000)
 const q={open:[],high:[],low:[],close:[],volume:[]}
 times.forEach((_,i)=>{q.open.push(i+1);q.high.push(i+3);q.low.push(i+.5);q.close.push(i+2);q.volume.push(10)})
 return {timestamp:times,meta:{symbol:coin?'BTC-USD':'ABC',currency:'USD',exchangeTimezoneName:'America/New_York'},indicators:{quote:[q]}}
}
for(const stamp of ['2025-01-02T14:30Z','2025-07-02T13:30Z']){
 const t=Date.parse(stamp),chart=fixture(t)
 const bars=fourHour(chart,'ABC',t+7*hour)
 assert.deepEqual(bars.map(b=>[b.date.slice(11),b.o,b.h,b.l,b.c,b.v,b.complete]),[['09:30',1,6,.5,5,40,true],['13:30',5,9,4.5,8,30,true]])
 const partial=technicals(fourHour(chart,'ABC',t+5.1*hour),'fourHour')
 assert.equal(completedIndex(partial,'fourHour'),0)
 chart.indicators.quote[0].open[1]=null
 assert.equal(fourHour(chart,'ABC',t+7*hour).length,1)
}
const t=Date.parse('2025-03-30T00:00Z')
assert.deepEqual(fourHour(fixture(t,true),'BTC-USD',t+9*hour).map(b=>b.date.slice(11)),['00:00','04:00'])
console.log('Four-hour DST, crypto, incomplete and missing bars, OHLCV and band votes passed')
