import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createStore} from './storage.mjs'
import {recentFilings} from './server.mjs'
const engine=new Function(fs.readFileSync('signals.js','utf8')+';return alertEngine()')()
const now=new Date(2026,3,22,10,30),stamp=now.toISOString(),date=engine.dateKey(now)
const state={settings:{...engine.defaults,filings:true},rules:[{id:'one',ticker:'ABC',enabled:true,metric:'price',side:'above',level:90}],items:[]}
assert.equal(engine.quiet(state.settings,new Date(2026,3,22,22,0)),true)
assert.equal(engine.quiet(state.settings,new Date(2026,3,22,6,59)),true)
assert.equal(engine.quiet(state.settings,new Date(2026,3,22,7,0)),false)
assert.equal(engine.quiet({...state.settings,quietFrom:'07:00'},now),false)
const bars=[{c:90},{date,asOf:stamp,c:100,rvol:3,rsi:75,macd:2,signal:1,ma20:80}]
const filings=recentFilings({form:['8-K','4'],filingDate:[date,date],accessionNumber:['0000000001-26-000001','0000000001-26-000002']},'0000000001')
assert.equal(filings.length,1)
assert.equal(engine.values(bars[1],bars[0]).ma20,25)
const sample={ticker:'ABC',hist:{value:bars},filings,news:{value:[{title:'Potential merger',url:'https://example.org/',publisher:'Test',published:stamp}]},event:{updated:stamp,value:{date}}}
const input={focus:['ABC'],samples:[sample],portfolio:{holdings:[{ticker:'ABC',date,avg:120,price:100,qty:2,weight:30}]},discover:[{ticker:'XYZ',date,ratio:3}]}
const hits=engine.evaluate(state,input,now)
assert.deepEqual(hits.map(i=>i.kind).sort(),['Briefing','Discovery','Earnings','Filing','Move','Portfolio','Possible deal','Rule','Volume'])
assert.equal(engine.evaluate(state,input,now).length,0)
bars[1].c=80
sample.hist.cached=true
engine.evaluate(state,input,now)
assert.equal(state.rules[0].active,true)
sample.hist.cached=false
bars[1].asOf='2020-01-01'
engine.evaluate(state,input,now)
assert.equal(state.last.checked,0)
bars[1].asOf=stamp
engine.evaluate(state,input,now)
assert.equal(state.rules[0].active,false)
bars[1].c=90
assert.equal(engine.evaluate(state,input,now)[0].kind,'Rule')
const s=createStore(fs.mkdtempSync('cache/check-alerts-'))
const {epoch}=s.dispatch({action:'boot'})
const value=JSON.stringify(state)
s.dispatch({action:'sync',epoch,patch:[{key:'alerts',before:null,value}]})
assert.equal(s.dispatch({action:'alertState',epoch}).value,value)
const snapshot=s.dispatch({action:'export',epoch})
s.dispatch({action:'restore',epoch,snapshot})
assert.equal(s.dispatch({action:'boot'}).settings.alerts,value)
s.close()
const page=fs.readFileSync('index.html','utf8')
new Function([page.split('<script>')[1].split('</script>')[0],...['history','grace','panel','wallet','signals','alerts','desk'].map(n=>fs.readFileSync(n+'.js','utf8'))].join('\n'))
console.log('All 9 signal categories, quiet hours, stale price suppression, rearming, deduplication, SQLite restore and script checks passed')

const fresh={...input,samples:[{...sample,news:{value:[
 {published:stamp,title:'Company update',url:'https://example.org/new',related:['ABC']},
 {published:stamp,title:'Duplicate',url:'https://example.org/new'},
 {published:stamp,title:'Unrelated',related:['DEF'],url:'https://example.org/unrelated'},
 {published:stamp,title:'Unsafe',url:'javascript:void(0)'},
 {published:'2020-03-01',title:'Old',url:'https://example.org/old'}
]},setups:[{date,dir:1,frame:'day',text:'Daily Hammer'},{date,dir:1,frame:'minute',text:'Intraday'}]},
 {ticker:'DEF',hist:{cached:true,value:bars},news:{cached:true,value:sample.news.value}}],focus:['ABC','DEF']}
const daily={settings:{...engine.defaults,filings:true},items:[],rules:[]}
engine.evaluate(daily,fresh,new Date(2026,3,22,7))
assert.equal(daily.brief,undefined)
engine.evaluate(daily,fresh,now)
const {rows,outside}=daily.brief.report
assert.equal(rows[0].held,true)
assert.equal(rows[0].risk,true)
assert.equal(rows[0].earnings,date)
assert.equal(rows[0].technical.length,1)
assert.deepEqual(rows[0].stories.map(s=>s.title),['8-K filed '+date,'Company update'])
assert.equal(rows[1].price,undefined)
assert.equal(rows[1].held,false)
assert.equal(rows[1].newsMissing,true)
assert.equal(rows[1].stories.length,0)
assert.equal(outside[0].t,'XYZ')
bars[1].c=81
engine.evaluate(daily,fresh,new Date(+now+60000))
assert.equal(daily.brief.report.rows[0].price,81)
assert.equal(daily.items.filter(i=>i.kind==='Briefing').length,1)
console.log('Briefing schedule, refresh, privacy of holdings, volume, setups, gaps and dated sources passed')

