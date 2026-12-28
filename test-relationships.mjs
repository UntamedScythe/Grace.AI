import assert from 'node:assert/strict'
import {nameIndex,extract,relationships} from './relationships.mjs'
const issuer={ticker:'XYZ',title:'Test Issuer',cik_str:1}
const names=nameIndex([issuer,{ticker:'ABC',title:'Blue Sand Corp',cik_str:2},{ticker:'AMD',title:'Advanced Micro Devices Inc',cik_str:3}])
const run=s=>extract(s,names,issuer,true)
assert.equal(run('Our suppliers include Blue Sand Corp.')[0].role,'Supplier')
assert.equal(run('Our current competitors include suppliers such as AMD.')[0].role,'Competitor')
assert.equal(run('A supply agreement with Blue Sand Corp was signed.')[0].role,'Agreement')
assert.equal(run('Our major customers include Blue Sand Corp.')[0].other,'ABC')
assert.equal(run('We may sell to Blue Sand Corp.')[0].caution,true)
assert.equal(run('Our single supplier accounted for 80% of goods.')[0].other,'')
assert.equal(run('Test Issuer announced its supplier list.').length,0)
assert.equal(run('Blue Sand Corp has offices nearby.').length,0)
assert.equal(run('Blue Sand Corp and our customers compete for space.')[0].role,'Unclear')
await assert.rejects(relationships({ticker:'../XYZ'}))
console.log('Relationship cues, uncertainty, identity, direction and validation passed')
