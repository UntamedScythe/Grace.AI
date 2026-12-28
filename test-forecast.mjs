import assert from 'node:assert/strict'
import fs from 'node:fs'
import {forecast,paperPrediction,validPrediction} from './forecast.mjs'
import {createStore} from './storage.mjs'
const prefs={}
const {reviewResult,syncPredictions}=new Function('savedJSON','storeJSON','showOutcomes',fs.readFileSync('workspace.js','utf8')+';showOutcomes=()=>{};return {reviewResult,syncPredictions}')((k,v)=>prefs[k]||v,(k,v)=>prefs[k]=v,()=>{})
const now=()=> '2026-02-01T20:00:00.000Z'
const value=Array.from({length:31},(_,i)=>({date:'2026-01-'+String(i+1).padStart(2,'0'),c:100,rsi:61,ma50:95}))
const data={value,updated:now()}
const call=async()=>({message:{content:JSON.stringify({direction:'flat',reason:'Consolidation',invalidate:'Breakout'})}})
const d=await forecast('ABC',7,data,'test',call,now)
assert(validPrediction(d))
assert.equal(d.due,'2026-02-08')
assert(!validPrediction({...d,days:90}))
await assert.rejects(forecast('ABC',7,data,'test',async()=>({message:{content:'{}'}}),now))
await assert.rejects(forecast('ABC',7,{value,updated:'2026-01-31'},'test',call,now))
const review=(c,updated='2026-02-10',bars=value)=>reviewResult(d,[...bars,{date:'2026-02-09',c}],'2026-02-10',updated)
assert.equal(review(102).verdict,'Matched')
assert.equal(review(98).verdict,'Matched')
assert.equal(review(102.01).verdict,'Missed')
assert.equal(review(97.99).actual,'down')
assert.equal(review(100,'2026-02-09'),null)
assert.equal(review(101,'2026-02-10',value.map(b=>({...b,c:50}))),null)
const o={t:'ABC',fill:{at:now(),asOf:now(),raw:108},version:'Trend',reason:'test',status:'Filled',side:'Buy'}
o.prediction=paperPrediction(o,value)
assert(validPrediction(o.prediction))
syncPredictions([o]);syncPredictions([o])
assert.equal(prefs['decisions.ABC'].length,1)
const store=createStore(fs.mkdtempSync('cache/store-forecast-'))
const {epoch}=store.dispatch({action:'boot'})
const snap=store.dispatch({action:'export',epoch})
snap.settings['grace.decisions.ABC']=JSON.stringify([o.prediction,{...d,result:review(105)}])
store.dispatch({action:'restore',snapshot:snap,epoch})
assert.equal(store.dispatch({action:'boot'}).settings['grace.decisions.ABC'],snap.settings['grace.decisions.ABC'])
store.close()
console.log('Forecast boundaries, incomplete bars, revised prices, malformed replies, paper deduplication and restore passed')
