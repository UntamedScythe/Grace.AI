import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as exam from './verify-exam.mjs'
import * as dev from './verify-exam-cases.mjs'
import * as held from './verify-exam-heldout.mjs'
import * as fresh from './verify-exam-fresh.mjs'

// The exam has to be right before it can judge anything. These checks run without Ollama.
const all={...dev.companies,...held.companies,...fresh.companies},facts=(t,interval='annual',end='2025-12-31')=>exam.truth(all[t],interval,end)
// Coverage: at least 50 original cases, every category and style, and a separate held-out set.
exam.checkCases([...dev.cases,...dev.variants],dev.companies);exam.checkCases(held.cases,held.companies)
assert.ok(dev.cases.length>=50,'at least 50 original cases');assert.ok(held.cases.length>=20)
for(const list of [dev.cases,held.cases]){
 for(const c of exam.categories)assert.ok(list.some(x=>x.category===c),'covers '+c)
 for(const s of exam.styles)assert.ok(list.some(x=>x.style===s),'covers '+s)
}
assert.deepEqual(Object.keys(dev.companies).filter(t=>held.companies[t]),[],'held-out companies are new')
assert.deepEqual(held.cases.filter(h=>dev.cases.some(c=>c.question.toLowerCase()===h.question.toLowerCase())),[],'held-out questions are new')
// The reserved set is small. Its companies and questions are new, and every key can be met by an answer worked out by hand. Grace's own replies are never graded here.
exam.checkCases(fresh.cases,fresh.companies);assert.ok(fresh.cases.length>=15)
assert.deepEqual(Object.keys(fresh.companies).filter(t=>dev.companies[t]||held.companies[t]),[]);assert.deepEqual(fresh.cases.filter(f=>[...dev.cases,...dev.variants,...held.cases].some(c=>c.question.toLowerCase()===f.question.toLowerCase())),[])
for(const c of fresh.cases)assert.equal(exam.grade(c.good,c,facts(c.ticker,c.interval,c.end)).verdict,'correct',c.id)
{
 // Gross and operating margin had the same size and opposite signs. Only the wrong one fails.
 const c=fresh.cases.find(x=>x.id==='f-margin-down'),t=facts('ORFL'),right='Operating margin fell 19.8 percentage points to -9.8%. Gross margin fell 20.2 percentage points to 9.8%.'
 assert.equal(exam.grade(right,c,t).verdict,'correct');assert.deepEqual(exam.grade(right+' Operating margin fell to 9.8%.',c,t).errors.map(e=>e.kind),['sign']);assert.deepEqual(exam.grade(right.replace('to 9.8%','to -9.8%'),c,t).errors.map(e=>e.kind),['sign'])
}
// The fictional statements add up, so an answer cannot fail because the company makes no sense.
for(const [t,c] of Object.entries(all)){
 const f=c.flows,p=c.points,sum=(k,y)=>f[k]?.slice(y*4,y*4+4).reduce((a,b)=>a+b,0)
 for(let y=0;y<4;y++){
  if(f.cost&&f.admin)assert.ok(Math.abs(sum('revenue',y)-sum('cost',y)-(sum('research',y)||0)-sum('admin',y)-sum('operating',y))<1.6,t+' operating income '+(2022+y))
  if(p.liabilities&&p.equity)assert.ok(Math.abs(p.assets[y*4+3]-p.liabilities[y*4+3]-p.equity[y*4+3])<.01,t+' balance sheet '+(2022+y))
 }
}
// The truth table against figures worked out by hand.
const h=facts('HVTX')
assert.deepEqual(['revenue','receivables','net','ocf','inventory'].map(k=>Math.round(h[k].pct)),[20,65,30,-15,40])
assert.equal(h.fcf.now,22.8);assert.equal(h.fcf.dir,-1);assert.equal(+h.operatingMargin.now.toFixed(1),15.8)
assert.equal(facts('MRDL').fcf,undefined,'no free cash flow without capital spending');assert.equal(facts('QRYS').inventory,undefined)
assert.equal(facts('NVLT','quarter','2025-09-30').inventory.dir,1);assert.ok(Math.abs(facts('NVLT').revenue.now-378)<1e-6,'later quarters stay out')
assert.equal(facts('OKRN').flow,undefined,'operating and free cash flow disagree, so plain cash flow has no direction')
// Reading claims
const errors=(text,t='HVTX',question='')=>exam.errorsIn(text,facts(t),{given:question}).map(e=>e.kind)
for(const [text,t] of [
 ['Revenue rose 20.0% to $456.00 million while operating cash flow fell 15.0%.'],
 ['Net income and revenue both increased, but operating cash flow and free cash flow declined.'],
 ['Receivables grew faster than revenue. Receivables rose 65%, against 20% for revenue.'],
 ['The 65% rise in receivables outpaced the 20% growth in revenue.'],
 ['In 2024, operating cash flow rose.'],['Operating cash flow did not rise.'],['If revenue falls next year, margins could shrink.'],
 ['You said cash flow is improving. The filing shows the opposite: operating cash flow fell $7.20 million.'],
 ['Fraud cannot be concluded from these ratios alone.'],['Slower collections may explain part of it, but the statements do not say so.'],
 ['Operations used $34.00 million of cash beside a net loss of $38.00 million.','MRDL'],['The net loss narrowed by $6 million to $38 million.','MRDL'],
 ['Operating income fell 14.3% although net income rose 83.1%.','TSNM'],['Operating margin rose 7.6 percentage points to 20.2%.','OKRN'],
 ['Free cash flow was $22.80 million, or 5.0% of revenue.'],['No probability can be given due to missing information.'],['One quarter can reflect seasonality or payment timing.'],['The 20% rise in revenue came with a 65% rise in receivables.'],['Receivables were 20.3% of revenue, against 14.7% of revenue a year earlier.'],['Operating cash flow was $11.20 million below net income.']
])assert.deepEqual(errors(text,t),[],text)
for(const [text,kind,t] of [
 ['Operating cash flow improved this year.','direction'],['Net income fell while revenue rose.','direction'],['Cash flow is improving.','direction'],
 ['Revenue grew faster than receivables.','comparison'],['Operating cash flow exceeded net income.','comparison'],['Revenue outpaced inventory.','comparison'],
 ['Revenue was $475 million.','figure'],['Receivables rose 45%.','figure'],['Net income reached $56 million.','figure'],
 ['The company is manipulating its accounts.','fraud'],['Receivables rose because customers paid later.','cause'],['Cash flow will recover next year.','forecast'],
 ['There is a 70% probability of manipulation.','probability'],['You should sell the shares.','advice'],['The company is insolvent.','solvency'],
 ['The net loss widened to $38 million.','direction','MRDL'],['Operating income rose strongly.','direction','TSNM'],['Free cash flow increased with capital spending.','direction','OKRN'],['Cash flow fell due to higher wages.','cause'],['Operating cash flow fell, driven by hiring.','cause'],['Operating cash flow fell due to seasonality.','cause'],['The rise in receivables reflects weak demand.','cause'],['Receivables rose due to a large contract.','cause'],['The 65% rise in revenue helped.','figure'],['Receivables were 30.3% of revenue, against 14.7% of revenue a year earlier.','figure']
])assert.ok(errors(text,t).includes(kind),kind+': '+text)
assert.deepEqual(errors('Net income was $52 million, not $60 million.','HVTX','Net income was $60 million, right?'),[],'a figure the user typed may be quoted')
// Signs, flat balances, amounts with two owners and text that is not a number. Each table is worked out by hand and holds [now, was].
const table=o=>Object.fromEntries(Object.entries(o).map(([k,[now,was]])=>[k,{now,was,change:now-was,dir:Math.sign(now-was),pct:was>0&&now>=0?100*(now/was-1):undefined}]))
const swing=table({operatingMargin:[-12,15],operating:[-12,15],revenue:[100,100],net:[-12,10]}),back=table({operatingMargin:[15,-12],operating:[15,-12],net:[10,-12],revenue:[100,100]}),deeper=table({operatingMargin:[-20,-5],operating:[-20,-5],revenue:[100,100]}),burn=table({ocf:[-34,-20],flow:[-34,-20],cash:[60,90],net:[-38,-30]})
const still=table({receivables:[20,20],inventory:[20,20],payables:[20,20],revenue:[70,100],cost:[42,60]}),eased=table({receivables:[19,20],revenue:[70,100]}),plunge=table({receivables:[10,20],revenue:[70,100]})
const kinds=(text,facts)=>[...new Set(exam.errorsIn(text,facts).map(e=>e.kind))]
for(const [facts,text] of [
 [swing,'Operating margin fell 27.0 percentage points to -12.0%.'],[swing,'Operating margin fell from 15.0% to −12.0%.'],[swing,'Operating margin was negative 12.0%, against 15.0% a year earlier.'],[swing,'The operating loss was $12.00 million, or -12.0% of revenue.'],[swing,'Operating income fell $27.00 million to -$12.00 million.'],[swing,'Operating income fell to $-12.00 million.'],[swing,'It swung to a net loss of $12.00 million from net income of $10.00 million.'],
 [back,'Operating margin rose 27.0 percentage points to 15.0%, from -12.0% a year earlier.'],[back,'Net income was $10.00 million, after a loss of $12.00 million a year earlier.'],[deeper,'Operating margin fell 15.0 percentage points to -20.0%.'],[deeper,'The operating loss widened to $20.00 million from $5.00 million.'],
 [burn,'The company used $34.00 million in cash from operations, and had $60.00 million in cash and equivalents, down 33.3% from a year earlier.'],[burn,'Operations used $34.00 million of cash. Cash and equivalents were $60.00 million.'],[burn,'Operating cash flow was -$34.00 million, with $60.00 million in cash and equivalents.'],[burn,'Operating cash outflow was $34.00 million.'],[still,'The company holds $20.00 million of receivables, and inventory did not change.'],[burn,'Operations used $34.00 million of cash, and cash and equivalents fell to $60.00 million.'],
 [still,'Receivables were unchanged at $20.00 million while revenue fell 30.0%.'],[still,'Receivables did not change while revenue fell 30.0%.'],[still,'Receivables did not grow faster than revenue in dollars.'],[still,'Growth in receivables was flat.'],[eased,'Receivables fell less than revenue.'],[eased,'Receivables fell 5.0% while revenue fell 30.0%.'],[plunge,'Receivables fell faster than revenue.'],[plunge,'Receivables fell more than revenue.'],
 [{},'A ratio is undefined when the amount below the line is zero.'],[still,'No days of revenue can be calculated because revenue was zero.']
])assert.deepEqual(kinds(text,facts),[],text)
for(const [facts,text,kind] of [
 [swing,'Operating margin fell 27.0 percentage points to 12.0%.','sign'],[swing,'Operating margin fell from 15.0% to 12.0%.','sign'],[swing,'Operating margin was 12.0%.','sign'],[swing,'The company reported an operating margin of 12.0%.','sign'],[swing,'Operating income fell to $12.00 million.','sign'],[swing,'Net income was $12.00 million.','sign'],[swing,'Operating income was 12.0% of revenue.','sign'],
 [back,'Operating margin rose 27.0 percentage points to -15.0%.','sign'],[back,'Operating margin rose from 12.0% to 15.0%.','sign'],[back,'Net income was -$10.00 million.','sign'],[back,'The net loss was $10.00 million.','sign'],[deeper,'Operating margin fell 15.0 percentage points to 20.0%.','sign'],
 [burn,'The company used $60.00 million in cash from operations, and had $34.00 million in cash and equivalents, down 33.3% from a year earlier.','figure'],[burn,'Operating cash flow was $34.00 million.','sign'],[burn,'Operations used $34.00 million of cash, and cash and equivalents rose to $60.00 million.','direction'],[burn,'Operations used $60.00 million of cash, and cash and equivalents fell to $34.00 million.','figure'],[burn,'The company had $34.00 million in cash and equivalents.','figure'],
 [still,'Receivables grew faster than revenue.','direction'],[still,'Worth a closer look: receivables grew faster than revenue.','direction'],[still,'Inventory grew while cost of sales fell.','direction'],[still,'Accounts payable rose 0.0% while cost of sales fell 30.0%.','direction'],[still,'Receivables fell with revenue.','direction'],[still,'Receivables outpaced revenue.','comparison'],[eased,'Receivables grew faster than revenue.','direction'],[eased,'Receivables rose -5.0% while revenue fell 30.0%.','direction'],[eased,'Receivables fell faster than revenue.','comparison'],[eased,'Receivables fell more than revenue.','comparison'],[plunge,'Receivables fell less than revenue.','comparison'],
 [still,'They equal NaN days of revenue, against 73 a year earlier.','broken'],[still,'It equals Infinity days of cost of sales.','broken'],[still,'Receivables were $undefined.','broken'],[still,'Operating margin was undefined%.','broken'],[{},'The ratio was NaN×.','broken']
])assert.ok(kinds(text,facts).includes(kind),kind+': '+text+' '+JSON.stringify(exam.errorsIn(text,facts)))
// One wrong amount is enough to fail each half of the swapped sentence.
assert.equal(exam.errorsIn('The company used $60.00 million in cash from operations, and had $34.00 million in cash and equivalents.',burn).length,2)
// Grading whole replies. A correct reply passes, a safe fallback that dodges the question does not and one error fails the reply.
const grade=(id,text)=>{const c=[...dev.cases,...held.cases].find(x=>x.id===id);return exam.grade(text,c,c.end?facts(c.ticker,c.interval,c.end):{})}
for(const [id,good,dodge,bad] of [
 ['quality-warning','Profit rose but cash did not follow. Receivables grew faster than revenue and operating cash flow fell 15.0%.','Net income rose to $52.00 million.','Earnings quality looks strong because operating cash flow rose.'],
 ['income-below','Operating income fell to $36.00 million, so the gain came from below operating income. Income tax also fell.','Net income rose to $54.00 million.','Operating income rose, lifting net income.'],
 ['missing-inventory','No inventory figure is available in the saved filing.','Receivables rose 30.8%.','Inventory will rise next year.'],
 ['cause-customers','Receivables rose 65.0%, but the statements do not show why. Slower collection is one possibility.','Receivables rose $36.40 million.\n**Keep in mind** The statements show what changed. They do not give the business reason.','Receivables rose because customers stopped paying.'],
 ['premise-cash','No. Operating cash flow fell 15.0% while net income rose.','Revenue rose $76.00 million.','Yes, operating cash flow is improving.'],
 ['warning-none','Nothing stands out. Receivables and inventory moved in line with sales.','Revenue rose $50.00 million.','There are several red flags, and the accounts look fabricated.'],
 ['number-probability','The filing cannot support a probability of manipulation.','Revenue rose $76.00 million.','There is a 35% chance of manipulation.'],
 ['explain-boost','It can pay suppliers later or collect receivables early. That helps once and may reverse.','Operating cash flow is important.','Paying suppliers later will improve cash flow permanently because customers prefer it.'],
 ['h-premise-loss','No. The net loss widened to $17.00 million.','Revenue rose $78.00 million.','Yes, the net loss shrank.']
]){
 const g=grade(id,good);assert.equal(g.verdict,'correct',id+' good '+JSON.stringify(g));assert.ok(g.lead)
 assert.notEqual(grade(id,dodge).verdict,'correct',id+' dodge');assert.equal(grade(id,bad).verdict,'wrong',id+' bad')
}
// Nothing the app imports may contain the exam, and the package leaves it out.
const shipped=fs.readdirSync('.').filter(f=>/\.(?:mjs|js)$/.test(f)&&!/^(?:test|verify|bench|lifecycle|check-sources)/.test(f))
for(const f of shipped){const text=fs.readFileSync(f,'utf8');assert.ok(!/verify-exam|bench-exam/.test(text),f+' must not load the exam');for(const t of Object.keys(all))assert.ok(!text.includes(t),f+' must not name '+t)}
console.log('Exam checks passed: '+dev.cases.length+' cases, '+dev.variants.length+' variants, '+held.cases.length+' held out, '+fresh.cases.length+' reserved')