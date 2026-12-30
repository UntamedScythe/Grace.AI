import assert from 'node:assert/strict'
import fs from 'node:fs'
import {secContact} from './evidence.mjs'
import {combineBars} from './market.mjs'
import {priceWarnings} from './portfolio.mjs'
import {createStore} from './storage.mjs'
import {DatabaseSync} from 'node:sqlite'

const root=fs.mkdtempSync('cache/release-test-'),contact=root+'/sec-contact.txt'
assert.equal(secContact(undefined,contact).configured,false)
assert.throws(()=>secContact('example@example.invalid\nTest: invalid',contact))
assert.equal(secContact('test@example.invalid',contact).configured,true)
const entries=[{ticker:'XYZ',type:'Buy',date:'2026-01-02'}]
const warnings=priceWarnings('XYZ',entries,'2026-01-08',['2026-01-01','2026-01-06','2026-01-06','2026-03-01'],Date.parse('2026-01-16'))
assert.equal(warnings.length,2)
assert.match(warnings[0],/stale/)
assert.match(warnings[1],/2026-01-06\./)
assert.equal(priceWarnings('XYZ',entries,'2026-01-16',['2026-01-01'],Date.parse('2026-01-16')).length,0)
const bar=(day,price,hour=20)=>({date:'2026-01-0'+day,c:price,asOf:'2026-01-0'+day+'T'+hour+':00:00Z'})
const old=[bar(2,200),bar(5,202),bar(6,204)]
assert.throws(()=>combineBars(old,[bar(5,101),bar(6,102)]),/Incompatible/)
assert.equal(combineBars(old,[bar(2,100),bar(5,101),bar(6,102)])[0].c,100)
assert.throws(()=>combineBars(old,[bar(5,202),bar(6,203,19)]),/Older/)
assert.throws(()=>combineBars(old,[bar(6,0)]),/Invalid/)
let db=createStore(root)
const snap=db.dispatch({action:'export',epoch:db.dispatch({action:'boot'}).epoch})
assert(!JSON.stringify(snap).includes('example.invalid'))
db.close()
const raw=new DatabaseSync(root+'/Grace.sqlite')
raw.prepare("UPDATE meta SET value=? WHERE key='version'").run('0.9.9')
raw.close()
db=createStore(root)
const restored=db.dispatch({action:'export',epoch:db.dispatch({action:'boot'}).epoch})
assert.equal(restored.version,'1.1.2.5')
assert.deepEqual(restored.paper,snap.paper)
assert.deepEqual(restored.book,snap.book)
assert(fs.readdirSync(root+'/backups').some(name=>name.startsWith('before-update-')))
db.close()
console.log('SEC contact isolation, stale prices, split warnings, adjusted history and upgrade backup passed')
