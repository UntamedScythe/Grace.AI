import assert from 'node:assert/strict'
import fs from 'node:fs'
import {statements} from './statements.mjs'
const row=(start,end,val,form='10-Q')=>({start,end,val,form,filed:end})
const series=[row('2024-01-01','2024-03-31',20),row('2024-04-01','2024-06-30',30),row('2024-07-01','2024-09-30',40),row('2024-01-01','2024-09-30',90),row('2024-01-01','2024-12-31',150,'10-K')]
const units=USD=>({units:{USD}})
const facts={Revenues:units(series),NetCashProvidedByUsedInOperatingActivities:units([series[0],row('2024-01-01','2024-06-30',50),...series.slice(3)]),Assets:units([row(undefined,'2024-12-31',456,'10-K')])}
const run=()=>statements({facts:{'us-gaap':facts}},'TEST')
const r=run()
assert.deepEqual(r.quarter.map(b=>b.d.ocf.v),[20,30,40,60])
assert.equal(r.ttm[0].d.assets.v,456)
assert.equal(r.quarter.at(-1).d.revenue.v,60)
assert.equal(r.quarter.at(-1).d.revenue.ids.length,2)
assert.equal(r.annual[0].d.fcf,undefined)
series.splice(1,1)
assert.equal(run().ttm.length,0)
let count=0
for(const file of fs.readdirSync('cache').filter(s=>/^\d{10}\.json$/.test(s))){
 let d
 try{d=statements(JSON.parse(fs.readFileSync('cache/'+file)),'test')}catch(e){if(!/No comparable|No US GAAP/.test(e.message))throw e;continue}
 for(const list of [d.annual,d.quarter,d.ttm])for(const p of list){
  for(const x of Object.values(p.d))if(x)assert(x.ids.length&&x.ids.every(i=>d.refs[i]?.accn))
  if(p.d.fcf)assert.equal(p.d.fcf.v,p.d.ocf.v-p.d.capex.v)
 }
 if(d.cik==='320193'||d.cik==='1801368'){
  if(d.cik==='1801368'){const z=d.quarter.find(r=>r.end==='2026-09-30');if(z)assert.equal(z.d.securities.v,1077575000)}
  const y=d.annual.at(-1),q=d.quarter.filter(p=>p.start>=y.start&&p.end<=y.end)
  assert.equal(q.length,4)
  for(const k of ['revenue','ocf','net'])assert.equal(q.reduce((n,p)=>n+p.d[k].v,0),y.d[k].v)
 }
 count++
}
console.log('SEC period matching, cumulative flows, gaps, traceability and cached issuer checks passed',count)
