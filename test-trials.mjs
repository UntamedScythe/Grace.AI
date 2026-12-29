import assert from 'node:assert/strict'
import {newPaper,runTrials,paperView,paper,validatePaper,step} from './paper.mjs'
import {createStore} from './storage.mjs'
import fs from 'node:fs'
const dates=[]
for(let day=1;dates.length<35;day++){
 const date=new Date(Date.UTC(2026,0,day))
 if(date.getUTCDay()%6)dates.push(date.toISOString().slice(0,10))
}
function scan(s,i,m,missing=false){
 const date=dates[i],at=date+'T16:0'+m+':00.000Z'
 const bar={date,asOf:at,received:at,c:100,ma50:95,ma200:80,v:1e6,rsi:65,turnover:1e8}
 const sell=i%2===1
 const feeds={SPY:bar,QQQ:bar,ABC:missing?null:{...bar,c:sell?90:100},DEF:{...bar,rsi:50,ma200:90,c:sell?107:100,ma50:sell?110:95}}
 runTrials(s,feeds,['ABC','DEF'],at)
}
const s=newPaper()
s.last={complete:true,issues:[],ranking:[]}
scan(s,0,0)
assert.deepEqual(paperView(s).comparison.rows.map(r=>r.pending),[['ABC'],['DEF'],['ABC']])
scan(s,0,1,true)
assert.equal(s.trials.books[1].orders[0].status,'Waiting')
scan(s,0,2)
assert.equal(paperView(s).comparison.count,1)
for(let d=1;d<29;d++){scan(s,d,0);scan(s,d,1)}
assert.equal(s.versions.length,1)
const held=structuredClone(s)
held.trials.locked=true
scan(held,29,0);scan(held,29,1)
assert.equal(held.versions.length,1)
const risk=structuredClone(s)
risk.trials.books[1].drawdown=11
scan(risk,29,0);scan(risk,29,1)
assert.equal(risk.versions.length,1)
scan(s,29,0);scan(s,29,1)
// The lead is visible, but only the user can change the strategy.
assert.equal(s.trials.current,'Trend 1.0')
assert.equal(s.versions.length,1)
assert.match(paperView(s).comparison.reason,/Pullback 1\.0 leads.*chance.*No change/)
assert.equal(paperView(held).comparison.promote,null)
assert.equal(paperView(risk).comparison.promote,null)
assert.equal(s.orders.length,0)
assert.equal(paperView(s).total,15000)
assert.equal(paperView(s).comparison.promote,'Pullback 1.0')
validatePaper(s)
const bad=structuredClone(s)
bad.trials.books[1].points.pop()
assert.throws(()=>validatePaper(bad))
const store=createStore(fs.mkdtempSync('cache/paper-test-'))
store.savePaper(s)
const {epoch}=store.dispatch({action:'boot'})
const snap=store.dispatch({action:'export',epoch})
store.dispatch({action:'restore',snapshot:snap,epoch})
assert.deepEqual(store.paper(),s)
const base=paper({operation:'baseline',revision:s.revision,epoch:store.dispatch({action:'boot'}).epoch},store)
assert.equal(base.comparison.current,'Trend 1.0')
assert.equal(base.comparison.locked,true)
assert.equal(base.versions.length,1)
// An account that an earlier version already switched keeps its strategy and history until the user restores Trend.
const switched=store.paper(),orders=structuredClone(switched.orders)
switched.trials.current='Pullback 1.0';switched.trials.locked=false;switched.versions.push({version:'Pullback 1.0',previous:'Trend 1.0',at:dates[5]+'T16:00:00.000Z',reason:'Automatic',sessions:5,evidence:[],rules:''})
validatePaper(switched);store.savePaper(switched)
assert.equal(paperView(store.paper()).comparison.current,'Pullback 1.0')
const restored=paper({operation:'baseline',revision:switched.revision,epoch:store.dispatch({action:'boot'}).epoch},store)
assert.equal(restored.comparison.current,'Trend 1.0')
assert.deepEqual(restored.versions.map(v=>v.version),['Trend 1.0','Pullback 1.0','Trend 1.0'])
assert.deepEqual(store.paper().orders,orders)
store.close()
console.log('Trial isolation, alignment, stale data, risk gate, leader without switching, earlier switches, rollback and restore passed')
