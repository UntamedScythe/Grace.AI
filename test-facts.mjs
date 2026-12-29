import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {statements} from './statements.mjs'
import {originals,snapshot} from './peers.mjs'
const app=process.cwd()
process.chdir(fs.mkdtempSync(path.join(os.tmpdir(),'grace-facts-')))
const {metrics}=await import('./server.mjs')
const {qualityReport}=new Function(fs.readFileSync(path.join(app,'quality.js'),'utf8')+';return {qualityReport}')()
// All companies and amounts are fictional.
const contract='RevenueFromContractWithCustomerExcludingAssessedTax',total='Revenues'
const property='PaymentsToAcquirePropertyPlantAndEquipment',productive='PaymentsToAcquireProductiveAssets'
const ocf='NetCashProvidedByUsedInOperatingActivities'
const year=(y,val,filed=(y+1)+'-02-01',form='10-K')=>({start:y+'-01-01',end:y+'-12-31',val,filed,accn:filed+form,form})
const company=facts=>({cik:1,entityName:'Fictional Co',facts:{'us-gaap':Object.fromEntries(Object.entries(facts).map(([tag,list])=>[tag,{units:{USD:list}}]))}})
const last=doc=>statements(doc,'DEMO').annual.at(-1).d

// Consolidated revenue wins over a subset, and the reference still names its tag, unit and filing.
let doc=company({[total]:[year(2024,900,'2026-02-01'),year(2025,1000)],[contract]:[year(2024,700,'2026-02-01'),year(2025,800)],OperatingIncomeLoss:[year(2025,200)]})
let report=statements(doc,'DEMO'),cell=report.annual.at(-1).d.revenue
assert.equal(cell.v,1000)
const ref=report.refs[cell.ids[0]]
assert.deepEqual([ref.tag,ref.unit,ref.filed,ref.val],[total,'USD','2026-02-01',1000])
assert.equal(last(doc).operatingMargin.v,20)
assert.equal(metrics(doc).margin,20)

// A later partial amendment cannot replace the consolidated definition.
doc.facts['us-gaap'][contract].units.USD.push(year(2025,810,'2026-06-01','10-K/A'))
assert.equal(last(doc).revenue.v,1000)
assert.equal(metrics(doc).growth.toFixed(4),'11.1111')

// A company that changes tags keeps its history when the shared year agrees, and loses growth when it cannot be linked.
const moved=company({[total]:[year(2023,90),year(2024,100)],[contract]:[year(2024,100,'2026-02-01'),year(2025,110)]})
assert.deepEqual(statements(moved,'DEMO').annual.map(r=>r.d.revenue.v),[90,100,110])
assert.equal(new Set(statements(moved,'DEMO').annual.map(r=>r.d.revenue.basis)).size,1)
assert.equal(metrics(moved).growth.toFixed(6),'10.000000')
const broken=company({[total]:[year(2024,130)],[contract]:[year(2025,110)]})
assert.equal(metrics(broken).growth,null)
const rows=originals(broken,'DEMO')
assert.equal(snapshot(rows.at(-1),rows,null).growth,null)
const quality=qualityReport({annual:statements(broken,'DEMO').annual},'annual',statements(broken,'DEMO').annual.at(-1))
assert.equal(quality.groups[0].tests[0].grade,null)

// Productive assets fill free cash flow, say so, and never borrow an earlier year.
const capex=company({[total]:[year(2024,900),year(2025,1000)],[ocf]:[year(2024,300),year(2025,350)],[productive]:[year(2024,120)]})
assert.equal(last(capex).capex,undefined);assert.equal(last(capex).fcf,undefined);assert(!Number.isFinite(metrics(capex).fcf))
capex.facts['us-gaap'][productive].units.USD.push(year(2025,150))
assert.equal(last(capex).fcf.v,200);assert.match(last(capex).fcf.note,/productive assets/i)
assert.equal(metrics(capex).proxy,true);assert.equal(metrics(capex).fcf,20)
// Cash flow on different spending definitions is never compared.
const mixed=company({[total]:[year(2024,900),year(2025,1000)],[ocf]:[year(2024,300),year(2025,350)],[property]:[year(2024,20)],[productive]:[year(2025,150)]})
const [before,after]=statements(mixed,'DEMO').annual
assert.notEqual(before.d.fcf.basis,after.d.fcf.basis)
assert.notEqual(before.d.fcfMargin.basis,after.d.fcfMargin.basis)

// A derived fourth quarter needs one definition, while the unaffected income figure remains.
const q=(a,b,val,filed)=>({start:a,end:b,val,form:'10-Q',filed,accn:filed})
const third=company({NetIncomeLoss:[year(2025,40),q('2025-01-01','2025-09-30',30,'2025-11-01'),q('2025-07-01','2025-09-30',10,'2025-11-01')],[total]:[year(2025,1000)],[contract]:[q('2025-01-01','2025-09-30',600,'2025-11-01')]})
const fourth=statements(third,'DEMO').quarter.at(-1)
assert.equal(fourth.end,'2025-12-31');assert.equal(fourth.d.net.v,10);assert.equal(fourth.d.revenue,undefined)
console.log('Revenue definitions, tag changes, amendments, capital spending, missing years and derived quarters passed')
