import assert from 'node:assert/strict'
import fs from 'node:fs'
import {congress,transactions,holdings,disclosures} from './disclosures.mjs'
const d={chamber:'senate',filing_date:'2026-01-02',doc_url:'https://efdsearch.senate.gov/search/view/ptr/example',transaction_type:'Stock',owner:'SP'}
const c=congress([d,{...d,doc_url:'https://example.com'},{...d,transaction_type:'Purchase',amount_range_low:1001,amount_range_high:15000,amount_range_label:'$1,001 – $15,000'}])
assert.equal(c.rows.length,2)
assert.equal(c.rows[0].owner,'Spouse')
assert.equal(c.rows[0].type,'Direction unknown')
assert.equal(c.rows[0].low,null)
assert.equal(c.rows[1].low,1001)
assert.equal(c.rows[1].side,'Buy')
const row='<n:infoTable><n:cusip>ABC</n:cusip><value>40</value><sshPrnamt>5</sshPrnamt></n:infoTable>'
const h=holdings(row+row+row.replace('<value>','<putCall>Put</putCall><value>'))
assert.equal(h.size,2)
assert.equal([...h.values()][0].shares,10)
const f='<reportingOwner><rptOwnerName>A</rptOwnerName></reportingOwner><nonDerivativeTransaction><transactionCode>P</transactionCode><transactionShares><value>3</value></transactionShares></nonDerivativeTransaction>'
assert.equal(transactions(f,{})[0].low,null)
assert.equal(transactions(f.replace('>P<','>A<'),{}).length,0)
await assert.rejects(disclosures('../bad',true))
const engine=new Function(fs.readFileSync('signals.js','utf8')+';return alertEngine()')()
const state={items:[],settings:engine.defaults,rules:[]},date='2026-01-02'
const hits=engine.evaluate(state,{focus:[],discover:[{ticker:'XYZ',date,ratio:2.47}],samples:[{ticker:'XYZ',news:{value:[{date,title:'XYZ report',url:'https://example.org/'},{date,title:'Other'},{date:'2025-12-02',title:'XYZ old'}]}}]},new Date(date+'T12:00Z'))
assert.equal(hits.find(h=>h.kind==='Discovery').context.length,1)
console.log('Disclosure parsing, missing values, source restrictions and alert evidence passed')

const {disclosureSymbols}=await import('./disclosures.mjs')
const names=['GOOG','GOOGL','AAPL'].map(ticker=>({ticker,title:ticker==='AAPL'?'Apple Inc.':'Alphabet Inc.'}))
const resolved=disclosureSymbols({rows:[{detail:'02079K107 · CL C'},{detail:'02079K305 · CL A'},{detail:'ST',asset:'Alphabet Inc.'},{detail:'ST',asset:'Apple Inc.'},{detail:'Bond',asset:'Apple Inc.'},{ticker:'BRK.B'}]},names)
assert.deepEqual(resolved.rows.map(r=>r.ticker),['GOOG','GOOGL','','AAPL','','BRK-B'])

