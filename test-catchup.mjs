import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createStore} from './storage.mjs'
const now=new Date(2026,4,20,12),iso=now.toISOString()
const rule={on:true,challenge:'project delay, dilution',support:'contract award'}
const state={items:[],settings:{filings:true},rules:[],last:{at:iso,gaps:[],errors:[]}}
const prefs={'grace.thesis.MP':JSON.stringify(rule),'grace.note.MP':JSON.stringify('Demand grows')}
const src=['signals','catchup'].map(n=>fs.readFileSync(n+'.js','utf8')).join('\n')
const env=new Function('initialPrefs','alertBook',src+`
const savedJSON=(k,v)=>JSON.parse(initialPrefs['grace.'+k]||JSON.stringify(v)),monitor=alertEngine(),symbols=['MP','AMD'],selected='AMD',wallet={holdings:[{ticker:'MP',qty:2}]},allDecisions=()=>[]
return {archiveScan,collectReview,reviewSummary,thesisMatches,reviewForQuestion,monitoredTheses}`)(prefs,state)
const story={title:'MP reports project delay after contract award',published:iso,publisher:'Wire',url:'https://example.org/mp'}
const input={focus:['MP'],samples:[{ticker:'MP',hist:{value:[{date:'2026-05-13',c:100},{date:'2026-05-19',c:90}]},news:{value:[story,story,{...story,published:'2026-03-01',url:'https://example.org/old'},{...story,url:'javascript:alert(1)'},{...story,related:['AMD'],title:'Another project delay',url:'https://example.org/amd'}]}}]}
assert.deepEqual(env.monitoredTheses(),['MP'])
assert.equal(env.archiveScan(state,input,now).length,1)
assert.equal(env.archiveScan(state,input,now).length,0)
assert.equal(state.archive.length,1)
assert.equal(env.thesisMatches('project delayed',rule).length,0)
const report=env.collectReview('held',7,now)
assert.equal(report.entries.length,1)
assert.equal(report.entries[0].events[0].flags.length,2)
assert(Math.abs(report.entries[0].price.change+10)<1e-8)
assert.equal(env.collectReview('notes',7,now).entries[0].thesis,'Demand grows')
assert.equal(env.collectReview('all',1,now).entries[0].price,null)
assert.match(env.reviewSummary(report),/down 10/)
assert.equal(env.reviewForQuestion('what did I miss this week?').scope,'all')
assert.equal(env.reviewForQuestion('Catch me up on mp').scope,'MP')
assert.equal(env.reviewForQuestion('What about my thesis?').scope,'AMD')
assert.equal(env.reviewForQuestion('What is RSI?'),null)
assert.equal(env.reviewForQuestion('[Review held 30] Catch me up').scope,'held')
const store=createStore(fs.mkdtempSync('cache/check-review-'))
const {epoch}=store.dispatch({action:'boot'})
const engine=new Function(src+';return alertEngine()')()
state.settings={...engine.defaults,...state.settings}
store.dispatch({action:'sync',epoch,patch:Object.entries({...prefs,alerts:JSON.stringify(state)}).map(([key,value])=>({key,value,before:null}))})
store.dispatch({action:'restore',epoch,snapshot:store.dispatch({action:'export',epoch})})
const saved=store.dispatch({action:'boot'}).settings
assert.equal(saved['grace.thesis.MP'],prefs['grace.thesis.MP'])
assert.equal(JSON.parse(saved.alerts).archive.length,1)
store.close()
env.archiveScan(state,{focus:[],samples:[]},new Date(2026,6,1))
assert.equal(state.archive.length,0)
console.log('Catch-up windows, scope, alerts, deduplication, pruning, source filtering and SQLite restore passed')
