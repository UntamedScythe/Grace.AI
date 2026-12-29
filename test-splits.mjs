import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import finance from './fundamentals.js'
import {epsLookup} from './inference.mjs'
const app=process.cwd(),load=(file,names)=>new Function(fs.readFileSync(path.join(app,file),'utf8')+';return {'+names+'}')()
const {dcfInputs}=load('dcf.js','dcfInputs'),{qualityReport}=load('quality.js','qualityReport')
const {reviewResult,priceBasis,decisionContext}=load('workspace.js','reviewResult,priceBasis,decisionContext')
process.chdir(fs.mkdtempSync(path.join(os.tmpdir(),'grace-splits-')))
const {coverSplits}=await import('./server.mjs')
// Fictional prices. History is current through 23 November, while the split check may be older.
const dates=Array.from({length:30},(_,i)=>new Date(Date.UTC(2026,9,25+i)).toISOString().slice(0,10))
const history=close=>dates.map(date=>({date,c:close})),feed=(close,updated)=>({updated:updated+'T12:00:00Z',value:{bars:dates.filter(d=>d<=updated).map(date=>({date,close})),splits:[]}})

// Unknown, verified and inferred coverage stay distinct and dated.
assert.deepEqual(coverSplits(null,null,history(60)),{status:'unknown'})
assert.deepEqual(coverSplits(feed(60,'2026-11-23'),null,history(60)),{status:'verified',checked:'2026-11-23',through:'2026-11-23'})
assert.deepEqual(coverSplits(feed(60,'2026-11-10'),null,history(60)),{status:'inferred',checked:'2026-11-10',through:'2026-11-23'})
assert.deepEqual(coverSplits(feed(60,'2026-11-10'),null,history(6)),{status:'unknown',checked:'2026-11-10',reason:'Saved prices changed basis after the last split check.'})
assert.deepEqual(coverSplits(null,{updated:'2026-11-12T00:00:00Z',value:[]},history(60)),{status:'verified',checked:'2026-11-12',through:'2026-11-12'})
// Two shared dates are too few to extend the check.
const short=feed(60,'2026-11-10');short.value.bars=short.value.bars.slice(-3)
assert.equal(coverSplits(short,null,history(60)).through,'2026-11-10')

const clock=Date.parse('2026-11-24'),end='2026-09-30',date='2026-11-23'
const d={shares:{v:100},net:{v:300},revenue:{v:2000},fcf:{v:500},equity:{v:600},eps:{v:3}}
const base={bar:{date,c:60},ttm:[{end,d}],annual:[]},verified={status:'verified',checked:date,through:date}
const pe=extra=>finance.valuation({...base,...extra},clock).metrics
assert.equal(pe({splitCoverage:verified})[0].label,'20.00×')
for(const splitCoverage of [undefined,{status:'unknown'},{...verified,through:'2026-11-20'}]){
 const metrics=pe({splitCoverage})
 assert(metrics.slice(0,4).every(m=>m.status==='Unavailable'))
 assert.match(metrics[0].why,/Split history/i);assert.match(metrics[1].why,/Split history/i)
 assert.equal(dcfInputs({...base,splitCoverage},{date,price:60},clock).cash,null)
}
assert.equal(dcfInputs({...base,splitCoverage:verified},{date,price:60},clock).cash,5)
// A provider market cap already carries its own share basis.
assert.equal(pe({ttm:[{end,d:{...d,eps:undefined}}],capSnapshot:{cap:6000,date}})[0].label,'≈ 20.00×')
// A provider quote supplies EPS only while it is recent.
const listing={price:60,date,cap:6000,eps:4}
const at=now=>finance.valuation({...base,listing},now).metrics[0]
assert.equal(at(clock).label,'15.00×');assert.equal(at(Date.parse('2026-11-30')).label,'15.00×')
assert.equal(at(Date.parse('2026-12-02')).status,'Unavailable');assert.equal(at(Date.parse('2026-11-22')).status,'Unavailable')

// Share counts from one filing share a basis. Counts from separate filings need a split check.
const year=(y,shares,id)=>({start:y+'-01-01',end:y+'-12-31',d:{shares:{v:shares,ids:[id]}}})
const share=(second,extra={})=>qualityReport({annual:[year(2024,100,0),year(2025,102,second)],refs:[{accn:'a'},{accn:'b'}],...extra},'annual',year(2025,102,second)).groups[4].tests[0]
assert.equal(share(0).grade,1);assert.equal(share(1).grade,null);assert.equal(share(1).value,'Verify split')
assert.equal(share(1,{splitCoverage:{through:'2026-01-05'}}).grade,1)
// Per-share growth never crosses a known split between filings.
const eps=(v,id)=>({eps:{v,ids:[id]}}),report={annual:[{start:'2024-01-01',end:'2024-12-31',d:eps(10,0)},{start:'2025-01-01',end:'2025-12-31',d:eps(1.2,1)}],quarter:[],ttm:[],refs:[{form:'10-K',filed:'2025-02-01'},{form:'10-K',filed:'2026-02-01'}]}
assert.match(epsLookup('EPS growth','DEMO',report),/-88\.00%/)
assert.match(epsLookup('EPS growth','DEMO',{...report,qualitySplits:['2025-06-01']}),/growth unavailable/)

// Decisions: a changed basis is unscored or disputed. Real losses and intraday prices still count.
const bar=(date,c)=>({date,c,h:c*1.02,l:c*.98}),decision={date:'2026-01-05',due:'2026-02-05',price:100,direction:'up',note:'n'}
const score=(then,later)=>reviewResult(decision,[bar('2026-01-05',then),bar('2026-02-05',later)],'2026-02-10')
assert.equal(score(10,12),null);assert.equal(score(1000,1200),null)
assert.equal(score(101.5,120).change.toFixed(6),'20.000000');assert.equal(score(100,12).verdict,'Missed')
assert.equal(priceBasis(decision,[bar('2026-01-05',10)]),false);assert.equal(priceBasis(decision,[]),null);assert.equal(priceBasis(decision,[bar('2026-01-05',100)]),true)
const wrong={...decision,result:{date:'2026-02-05',price:12,change:-88,verdict:'Missed',disputed:'Price basis changed.'}}
assert.equal(decisionContext(wrong).result,undefined);assert.match(decisionContext(wrong).resultStatus,/disputed/i)
assert.equal(wrong.result.change,-88)
assert.equal(decisionContext({...decision,result:{change:20}}).result.change,20)
// Without a saved result, the old price still carries a warning. An unmarked result on a changed basis is withheld.
assert.match(decisionContext(decision,[bar('2026-01-05',10)]).resultStatus,/not scored.*split/i)
const unmarked=decisionContext({...decision,result:{change:-88}},[bar('2026-01-05',10)])
assert.equal(unmarked.result,undefined);assert.match(unmarked.resultStatus,/disputed/i)
assert.equal(decisionContext(decision,[bar('2026-01-05',100)]).resultStatus,undefined);assert.equal(decisionContext(decision,[]).resultStatus,undefined)
console.log('Split coverage, dated inference, share basis, quote age, per-share growth and decision checks passed')
