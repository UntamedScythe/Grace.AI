import assert from 'node:assert/strict'
import fs from 'node:fs'
const {cashValue,impliedGrowth,dcfInputs,dcfDefaults}=new Function(fs.readFileSync('dcf.js','utf8')+';return {cashValue,impliedGrowth,dcfInputs,dcfDefaults}')()
const close=(a,b)=>assert(Number.isFinite(a)&&Math.abs(a-b)<1e-7)
for(const years of [5,10]){
 const set={...dcfDefaults,years,terminal:0}
 close(cashValue(3,0,set).value,30)
 const constant={...set,terminal:2}
 close(cashValue(4,2,constant).value,4*1.02/.08)
 for(const g of [-80,-20,0,7,25,100]){
  const d=cashValue(7,g,constant)
  assert.equal(d.path.length,years)
  close(d.value,d.pv+d.tail)
  close(impliedGrowth(7,d.value,constant),g)
  close(d.value/cashValue(1,g,constant).value,7)
 }
}
for(const cash of [null,0,-3,undefined,NaN]){
 assert.equal(cashValue(cash,4,dcfDefaults),null)
 assert.equal(impliedGrowth(cash,10,dcfDefaults),null)
}
assert.equal(cashValue(1,2,{...dcfDefaults,terminal:10}),null)
assert.equal(impliedGrowth(2,1e12,dcfDefaults),null)
const now=Date.parse('2026-04-15'),quote={date:'2026-04-14',price:120}
const data={splitCoverage:{status:'verified',checked:'2026-04-14',through:'2026-04-14'},annual:[],ttm:[{end:'2026-03-31',d:{fcf:{v:300},shares:{v:100}}}]}
assert.equal(dcfInputs(data,quote,now).cash,3)
assert.equal(dcfInputs(data,{...quote,date:'2026-04-01'},now).price,null)
assert.equal(dcfInputs(data,quote,now+365*86400000).cash,null)
assert.equal(dcfInputs({...data,qualitySplits:['2026-04-01']},quote,now).cash,null)
data.ttm[0].d.fcf.v=-3
assert.equal(dcfInputs(data,quote,now).cash,null)
delete data.ttm[0].d.shares
assert.equal(dcfInputs(data,quote,now).reported,null)
console.log('DCF and reverse DCF, terminal value, split, staleness and missing data checks passed')
