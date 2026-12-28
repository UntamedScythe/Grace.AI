import assert from 'node:assert/strict'
import fs from 'node:fs'
import {snapshot,originals} from './peers.mjs'
import {handle} from './server.mjs'
const {peerMedian,peerBench}=new Function(fs.readFileSync('peers.js','utf8')+';return {peerMedian,peerBench}')()
const fact=(year,val,filed,accn)=>({form:'10-K',start:year+'-01-01',end:year+'-12-31',val,filed,accn})
const initial=fact(2021,200,'2022-02-01','one'),later=fact(2021,100,'2023-02-01','two')
const rows=originals({cik:1,facts:{'us-gaap':{Revenues:{units:{USD:[later,initial,fact(2020,100,'2021-02-01','prior')]}},EarningsPerShareDiluted:{units:{'USD/shares':[{...initial,val:4},{...later,val:1}]}},CommonStockSharesOutstanding:{units:{shares:[{...initial,start:undefined,val:20}]}}}}},'TEST')
const r=rows.at(-1)
assert.equal(r.d.revenue.v,200)
const prices={bars:[{date:'2022-02-01',close:15},{date:'2022-02-02',close:20}],splits:[{date:'2022-06-02',factor:4}]}
const snap=snapshot(r,rows,prices)
assert.equal(snap.pe,20)
assert.equal(snap.ps,8)
assert.equal(snap.growth,100)
assert.equal(snap.date,'2022-02-02')
assert.equal(snapshot(r,rows,{...prices,splits:[{date:'2022-01-02',factor:4}]}).pe,null)
assert.equal(snapshot(r,rows,{...prices,bars:prices.bars.slice(1)}).pe,null)
assert.equal(snapshot(r,rows,null).growth,100)
assert.deepEqual(peerMedian(['N/M',10,null,30]),{n:2,value:20})
const row=(cik,pe,sic='1234',end='2024-01-01')=>({cik,industry:{sic},history:[{pe,end}]})
const g=[row(1,200),row(2,5),row(3,15),row(4,89,'1212'),row(5,99,'1234','2020-03-01')]
assert.deepEqual(peerBench(g,g[0],true).pe,{n:2,value:10})
assert.deepEqual(peerBench(g,g[0]).pe,{n:3,value:15})
assert.deepEqual(peerBench(g.slice(0,2),g[0]).pe,{n:1,value:null})
if(fs.existsSync('cache/filingPrices-NVDA.json')&&fs.existsSync('cache/0001045810.json')){
 const data=await handle({kind:'peer',ticker:'NVDA'})
 assert(data.history.length&&data.history.every(r=>!r.date||r.date>r.filed))
}
console.log('As-filed peer data, price dates, split handling, growth, sample minimum and benchmark exclusions passed')
