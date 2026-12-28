import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {createStore} from './storage.mjs'
const source=fs.readFileSync('workspace.js','utf8')
const {reviewResult,relevantDecisions}=new Function('initialPrefs','selected',source+';return {reviewResult,relevantDecisions}')({'grace.decisions.AAPL':'[{"note":"test","date":"2026-01-01"}]','grace.decisions.MSFT':'[{"note":"cloud margin","date":"2026-01-02"}]'},'AAPL')
assert.equal(relevantDecisions('').length,1)
assert.equal(relevantDecisions('compare MSFT')[0].ticker,'MSFT')
const d={direction:'up',price:100,due:'2026-01-03'}
const bars=[{date:'2026-01-02',c:85},{date:'2026-01-05',c:125},{date:'2026-01-06',c:75}]
assert.equal(reviewResult(d,bars,'2026-01-05'),null)
assert.equal(reviewResult(d,bars.slice(1),'2026-01-07'),null)
assert.equal(reviewResult(d,bars,'2026-01-07').change,25)
assert.equal(reviewResult({...d,direction:'down'},bars,'2026-01-07').verdict,'Missed')
assert.equal(reviewResult({...d,direction:'note'},bars,'2026-01-07').verdict,'Reviewed')
const root=fs.mkdtempSync(path.join(os.tmpdir(),'grace-views-')),db=createStore(root)
try{
 const {epoch}=db.dispatch({action:'boot'})
 const visit=topic=>db.dispatch({action:'visit',epoch,topic})
 for(let n=0;n<43;n++)visit('S'+n)
 const v=visit('S20')
 assert.equal(v.length,40);assert.equal(v[0].ticker,'S20')
 assert.equal(new Set(v.map(r=>r.ticker)).size,40)
 assert.throws(()=>visit('bad!'))
 const snapshot=db.dispatch({action:'export',epoch})
 db.dispatch({action:'clearVisits',epoch})
 assert.equal(db.dispatch({action:'boot'}).settings['grace.recent'],'[]')
 db.dispatch({action:'restore',epoch,snapshot})
 assert.deepEqual(JSON.parse(db.dispatch({action:'boot'}).settings['grace.recent']),v)
}finally{db.close()}
console.log('Review dates, incomplete bars, directions, recall, recent limits, clear and restore passed')
