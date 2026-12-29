import fs from 'node:fs'
import assert from 'node:assert/strict'
import {handle} from './server.mjs'
const {qualityReport,recentSales}=new Function(fs.readFileSync('quality.js','utf8')+';return {qualityReport,recentSales}')()
const annual=[2021,2022,2023,2024].map((year,i)=>{
 const values={revenue:100+25*i,net:20+i,netMargin:14,operatingMargin:15,ocf:32,fcf:22,fcfMargin:12,assets:200,debt:60,due:30,current:60,shares:100,comp:2,inventory:25,receivables:20}
 return {start:year+'-01-01',end:year+'-12-31',d:Object.fromEntries(Object.entries(values).map(([k,v])=>[k,{v}]))}
})
const data={ticker:'SIM',annual,splitCoverage:{status:'verified',checked:'2025-01-02',through:'2025-01-02'}}
const run=()=>qualityReport(data,'annual',annual.at(-1))
assert.equal(run().score,100)
assert.equal(run().covered,12)
assert.equal(run().reviews.length,0)
const d=annual.at(-1).d
delete d.comp
assert.equal(run().score,100)
assert.equal(run().covered,11)
data.qualitySplits=['2024-05-02']
d.shares.v=200
assert.equal(run().groups[4].score,null)
assert.equal(run().covered,10)
d.shares.v=110
data.qualitySplits=[]
assert.equal(run().groups[4].score,0)
d.receivables.v=42;d.inventory.v=55;d.ocf.v=-30;d.debt.v=130;d.netMargin.v=7;d.fcf.v=-32;d.fcfMargin.v=-18
const weak=run()
assert(weak.score<60)
assert.equal(weak.reviews.length,6)
assert.deepEqual(weak.declining,['ocf','netMargin'])
d.net.v=-10
assert.equal(run().groups[2].tests[0].grade,null)
data.annual=[annual[0],annual[1],annual[3]]
assert.equal(run().score,null)
assert.equal(run().groups[0].count,0)
const sell={ticker:'SIM',side:'Sell',form:'4',filed:'2025-01-11',date:'2025-01-10',url:'https://www.sec.gov/Archives/a'}
data.insiderSample={rows:[sell,{...sell,side:'Buy'},{...sell,ticker:'OTHER'},{...sell,date:'2024-01-10'},{...sell,url:'https://example.com'},{...sell,filed:'2025-01-25'}]}
assert.deepEqual(recentSales(data,Date.parse('2025-01-15')),[sell])
if(fs.existsSync('cache/0001801368.json')&&fs.existsSync('cache/tickers.json')){
 const sample=await handle({kind:'statements',ticker:'MP'})
 for(const interval of ['annual','ttm'])for(const row of sample[interval]){
  const report=qualityReport(sample,interval,row)
  assert(report.score===null||report.score>=0&&report.score<=100)
  for(const t of report.groups.flatMap(g=>g.tests))if(t.grade!==null)assert(t.inputs.every(({row:r,k})=>r.end<=row.end&&r.d[k].ids.every(id=>sample.refs[id]?.accn)))
 }
}
console.log('Quality scoring, missing periods, split exclusions, negative earnings, warnings, Form 4 filters and SEC evidence passed')
