import assert from 'node:assert/strict'
import finance from './fundamentals.js'
import {financeSkills,multipleLookup} from './finance-skills.mjs'
import {epsLookup} from './inference.mjs'
import {statements} from './statements.mjs'
let checks=0
function check(actual,expected){assert.deepEqual(actual,expected);checks++}
const date='2026-11-23',end='2026-09-30',bar={date,c:60}
const d={shares:{v:100},common:{v:300},net:{v:400},revenue:{v:2000},fcf:{v:500},equity:{v:600}}
const base={bar,ttm:[{end,d}],splitCoverage:{status:'verified',checked:'2027-08-01',through:'2027-08-01'}}
const listing={price:60,date,cap:6000,eps:3,forwardEPS:4,peg:1.4,pe:22}
const snapshot={cap:9000,date}
const clock=Date.parse('2026-11-24')
const value=(override={})=>finance.valuation({...base,...override},clock)
const labels=o=>value(o).metrics.map(m=>m.label)
const first=o=>value(o).metrics[0]
check(labels(),['≈ 20.00×','≈ 3.00×','≈ 10.00×','≈ 12.00×','—','—'])
check(labels({listing}),['20.00×','3.00×','10.00×','12.00×','≈ 15.00×','≈ 1.40×'])
check(first({listing}).status,'Calculated')
check(first({listing:{...listing,eps:null}}).status,'Reported')
check(first({listing:{...listing,eps:null}}).label,'22.00×')
check(first({capSnapshot:snapshot}).label,'≈ 30.00×')
check(first({capSnapshot:snapshot}).status,'Estimated')
check(value({capSnapshot:snapshot}).cap,9000)
check(value({capSnapshot:{cap:9000,date:'2026-10-01'}}).cap,6000)
check(first({ttm:[]}).status,'Unavailable')
check(first({qualitySplits:['2026-11-01']}).status,'Unavailable')
check(first({qualitySplits:['2026-08-01']}).label,'≈ 20.00×')
check(first({qualitySplits:['2026-11-01'],capSnapshot:snapshot}).label,'≈ 30.00×')
check(first({ttm:[{end,d:{net:d.net,shares:d.shares}}]}).label,'≈ 15.00×')
check(first({ttm:[{end,d:{eps:{v:5}}}]}).label,'12.00×')
check(first({ttm:[{end,d:{eps:{v:0}}}]}).label,'N/M')
check(first({bar:null}).status,'Unavailable')
check(first({bar:{date:'2027-08-01',c:60}}).status,'Unavailable')
check(first({bar:{date:'2026-09-01',c:60}}).status,'Unavailable')
check(first({listing:{...listing,date:'2026-11-01',eps:6}}).label,'≈ 20.00×')
for(const [eps,answer] of [[0,'N/M'],[-2,'N/M'],[1,'60.00×'],[0.25,'240.00×'],[5,'12.00×']]){
 check(first({listing:{...listing,eps}}).label,answer)
 check(labels({listing:{...listing,forwardEPS:eps}})[4],eps<=0?'N/M':'≈ '+answer)
}
for(const bad of [null,undefined,NaN,Infinity,'20']){
 check(first({ttm:[],listing:{price:60,date,eps:bad}}).label,'—')
 check(labels({listing:{...listing,peg:bad}})[5],'—')
}
for(const [q,id] of [['EPS','accounting'],['PEG','valuation'],['revenue','fundamentals'],['RSI','technical'],['risk','risk'],['news','research']])check(Object.keys(financeSkills(q)),[id])
check(Object.keys(financeSkills('EPS, valuation, research, FCF, chart, risk')).length,3)
check(financeSkills('Hello'),{})
for(const q of ['GME PE ratio','What is the P/E for GME?','price to earnings ratio'])check(multipleLookup(q,'GME',value()).includes('≈ 20.00×'),true)
for(const q of ['MSFT PE','compare GME PE','is GME cheap?','GME PE and PEG'])check(multipleLookup(q,'GME',value()),undefined)
check(multipleLookup('forward PE','GME',value({listing})).includes('15.00×'),true)
check(multipleLookup('PEG','GME',value({listing})).includes('1.40×'),true)
const fact=val=>[{val,start:'2025-01-01',end:'2025-12-31',form:'10-K',filed:'2026-02-01'}]
const report=statements({facts:{'us-gaap':{Revenues:{units:{USD:fact(100)}},EarningsPerShareBasic:{units:{'USD/shares':fact(3)}},EarningsPerShareDiluted:{units:{'USD/shares':fact(2)}}}}},'DEMO')
check(epsLookup('basic EPS','DEMO',report).includes('$3.00'),true)
check(epsLookup('diluted EPS','DEMO',report).includes('$2.00'),true)
check(epsLookup('TTM EPS','DEMO',report).includes('No directly reported'),true)
check(epsLookup('basic and diluted EPS','DEMO',report).match(/\$[23]\.00/g),['$3.00','$2.00'])
check(epsLookup('EPS for MSFT','DEMO',report),undefined)
console.log(checks,'finance regression checks passed')
