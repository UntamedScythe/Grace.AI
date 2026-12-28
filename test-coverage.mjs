import assert from 'node:assert/strict'
import {combineBars,historyHealth} from './market.mjs'
import {retainFacts,statements} from './statements.mjs'
const bar=(d,c=25)=>({date:'2025-01-'+String(d).padStart(2,'0'),c})
const old=[bar(2),bar(3),bar(6),bar(8)]
const merged=combineBars(old,[bar(6),bar(7),bar(8,27),bar(9)])
assert.deepEqual(merged,[bar(2),bar(3),bar(6),bar(7),bar(8,27),bar(9)])
assert.throws(()=>combineBars(old,[bar(6,10),bar(8,10)]),/Incompatible/)
assert.throws(()=>combineBars(old,[bar(2)]),/Older/)
const now=Date.parse(bar(10).date)
assert.equal(historyHealth(merged,bar(2).date,false,now).short,false)
assert.equal(historyHealth(merged,undefined,false,now).short,true)
assert.equal(historyHealth(merged,undefined,true,now).gaps.length,1)
assert.equal(historyHealth([bar(2),bar(9)],undefined,false,now).gaps.length,1)
assert.equal(historyHealth([bar(2)],undefined,false,now).stale,true)
const year=(y,val)=>({start:y+'-01-01',end:y+'-12-31',filed:(y+1)+'-02-01',form:'10-K',val,accn:String(y)})
const facts=(...rows)=>({cik:5,facts:{'us-gaap':{NetIncomeLoss:{units:{USD:rows}}}}})
const combined=retainFacts(facts(year(2024,-7)),facts(year(2023,-10),year(2024,-8)),'0000000005')
const report=statements(combined,'TEST')
assert.deepEqual(report.annual.map(r=>r.d.net.v),[-10,-7])
assert.equal(report.annual[0].d.revenue,undefined)
assert.throws(()=>retainFacts(combined,null,'0000000006'))
console.log('Price merging, conflicts, gaps, listing age, SEC retention and pre-revenue periods passed')
