// Relationships between statements. Every number is checked against hand-worked figures or the exam's own truth table, which shares no code with forensic.mjs.
import assert from 'node:assert/strict'
import {relationships,layers,overview,formulas,ownRange,minimumHistory} from './forensic.mjs'
import {statements} from './statements.mjs'
import {company,truth,errorsIn} from './verify-exam.mjs'
import {companies} from './verify-exam-cases.mjs'
import {financialReply} from './financial-answer.mjs'
import finance from './financial-facts.js'
let checks=0
const equal=(a,b,why)=>{assert.deepEqual(a,b,why);checks++},match=(a,b,why)=>{assert.match(a,b,why);checks++},never=(a,b,why)=>{assert.doesNotMatch(a,b,why);checks++}
const reportOf=c=>statements(c.facts,c.ticker),look=(c,interval='annual',end='2025-12-31',report=reportOf(c))=>{const row=report[interval].find(r=>r.end===end);assert(row,c.ticker+' '+interval+' '+end);return relationships(report,interval,row)}
const item=(r,id)=>r.items.find(i=>i.id===id),tones=r=>Object.fromEntries(r.items.map(i=>[i.id,i.tone]))

// ---- Formulas, worked by hand
equal(formulas.daysSales(50,365,365),50);equal(formulas.daysInventory(30,90,90),30);equal(formulas.daysPayable(20,100,365),73)
equal(formulas.excess(92.4,56,20).toFixed(1),'25.2');equal(formulas.cashConversion(40,50),.8);equal(formulas.cashConversion(40,-5),undefined);equal(formulas.freeCash(40.8,18),40.8-18)
// Net income up 10 while operating income falls 6 and tax falls 3 leaves 13 from elsewhere.
equal(formulas.belowOperating({net:10,operating:-6,tax:-3}),13)

// ---- The warning pattern. Sales +20%, receivables +65%, inventory +40%, net income +30%, operating cash -15%.
const hv=look(companies.HVTX)
equal(hv.items.filter(i=>i.tone==='watch').map(i=>i.id).sort(),['accruals','inventory','receivables'])
// 92.4 of 456 over 365 days is 74. 56 of 380 over 366 days is 54.
match(item(hv,'receivables').text,/^Receivables rose 65\.0%, faster than revenue at 20\.0%\. They equal 74 days of revenue, against 54 a year earlier\.$/)
match(item(hv,'inventory').text,/^Inventory rose 40\.0%, faster than cost of sales at 18\.0%\. Revenue rose 20\.0%\. Inventory equals 87 days/)
match(item(hv,'accruals').text,/Net income rose 30\.0% while operating cash flow fell 15\.0%\. Operating cash flow was 0\.78× net income, against 1\.20× a year earlier/)
equal(item(hv,'receivables').calculated.excess,25200000)
match(overview(hv).text,/^Worth a closer look: .*receivables grew faster than revenue.*net income rose while operating cash flow fell.*\. This does not prove that anything is wrong\.$/)
{
 // The five layers stay apart. Facts carry dates, signs carry no cause and explanations carry no claim about this company.
 const l=layers(item(hv,'receivables'))
 match(l.verified[0],/Receivables \$92\.40 million, against \$56\.00 million at 2024-12-31/);match(l.sign,/closer look.*wider than in any of the 2 earlier fiscal years/);never(l.sign,/because|fraud|customer/i)
 assert(l.explanations.length>=2&&l.needs.length>=1&&l.explanations.every(e=>!/\d/.test(e)));checks++
}
// ---- Companies that would be misread by one fixed limit
equal(look(companies.LNDG).items.filter(i=>i.tone==='watch'),[],'a steady grocer');match(overview(look(companies.LNDG)).text,/^Nothing unusual stands out in the relationships these figures allow\./)
equal(item(look(companies.QRYS),'receivables').tone,'steady','115 days is normal for a company that bills in December')
{const r=look(companies.QRYS);equal(item(r,'inventory'),undefined);assert(r.skipped.some(s=>s.id==='inventory'&&s.missing.includes('Inventory')));checks++}
// A season is compared with the same season. September inventory is far above June and still ordinary.
equal(item(look(companies.NVLT,'quarter','2025-09-30'),'inventory').tone,'steady')
// ---- Other patterns
equal(tones(look(companies.TSNM)).below,'watch');match(item(look(companies.TSNM),'below').text,/Income tax expense fell \$3\.50 million\. Another \$27\.00 million was added by other items/)
equal(tones(look(companies.OKRN)).capitalized,'watch');match(item(look(companies.OKRN),'capital').text,/free cash flow fell \$20\.00 million to \$6\.00 million/)
match(item(look(companies.OKRN),'costs').text,/^Selling, general and admin was 18\.4% of revenue, against 24\.8% of revenue a year earlier/)
equal(tones(look(companies.PLMF)).payables,'watch');match(item(look(companies.PLMF),'payables').text,/76 days of cost of sales, against 49/)
match(item(look(companies.SLTM),'deals').text,/\$140\.00 million, and capital spending was \$9\.00 million.*may include acquisitions/);equal(tones(look(companies.SLTM)).debt,'watch')
match(item(look(companies.MRDL),'burn').text,/^Operations used \$34\.00 million of cash\. Cash and equivalents were \$60\.00 million, or 1\.8× that amount\.$/)
equal(look(companies.MRDL).items.some(i=>i.id==='accruals'),false,'cash conversion has no meaning beside a loss')

// ---- The company's own record decides what is unusual
const own=(receivables,revenue=[100,110,121,133.1])=>company({cik:9301,ticker:'OWNR',name:'Own Record Corp',revenue,net:[10,11,12.1,13.3],ocf:[12,13,14,15],receivables})
equal(item(look(own([10,14,19.6,27.4])),'receivables').tone,'context','a gap it shows every year');match(item(look(own([10,14,19.6,27.4])),'receivables').history.text,/has shown a gap of this size before/)
equal(item(look(own([10,11,12.1,17])),'receivables').tone,'watch','a gap it never showed')
{
 const short=reportOf(own([10,11,12.1,17]));const row=short.annual[1],r=relationships(short,'annual',row);match(item(r,'receivables').history.text,/Too few earlier/);equal(item(r,'receivables').history.unusual,undefined)
 assert(ownRange(short,'annual',short.annual.at(-1),()=>1).length>=minimumHistory);checks++
}
// ---- Missing and unusual inputs never become a number
for(const [data,id] of [[{revenue:[100,110,120,130]},'receivables'],[{revenue:[100,110,120,130],receivables:[0,0,0,9]},'receivables'],[{receivables:[1,2,3,4]},'receivables']]){
 const r=look(company({cik:9302,ticker:'GAPS',name:'Gaps Corp',net:[1,1,1,1],...data}));equal(item(r,id),undefined,JSON.stringify(data));never(JSON.stringify(r),/NaN|Infinity|undefined/)
}
{
 // The first saved year has nothing to compare with.
 const c=companies.HVTX,report=reportOf(c),r=relationships(report,'annual',report.annual[0]);equal(r.items.filter(i=>['receivables','inventory','payables','below','debt'].includes(i.id)),[])
}
// Later filings never change an earlier reading.
{
 const c=companies.NVLT,report=reportOf(c),cut={...report,quarter:report.quarter.filter(r=>r.end<='2025-09-30'),annual:report.annual.filter(r=>r.end<='2025-09-30'),ttm:report.ttm.filter(r=>r.end<='2025-09-30')},row=report.quarter.find(r=>r.end==='2025-09-30')
 assert(report.quarter.at(-1).end>'2025-12-31','the fixture needs later quarters');equal(relationships(report,'quarter',row).items.map(i=>i.text),relationships(cut,'quarter',row).items.map(i=>i.text))
}

// ---- Signs, zero denominators and balances that did not move. Three flat years, then one change, all worked out by hand.
const step=(a,b)=>[a,a,a,b],firm=data=>company({cik:9310,ticker:'STEP',name:'Step Change Corp',revenue:step(100,100),net:step(10,10),...data}),broken=/NaN|Infinity|undefined|null/
// The whole reply as a reader sees it, with the model switched off or with one drafted conclusion.
const answer=async(data,question,draft)=>{
 const c=firm(data),report={...reportOf(c),qualitySplits:[],splitCoverage:{through:'2030-01-01'}}
 let prompt='';const chat=async body=>{prompt=body.messages.map(m=>m.content).join('\n');if(!draft)throw Error('fetch failed');return {message:{content:JSON.stringify({conclusion:draft,observations:['F1','F2']})},done_reason:'stop'}}
 return {text:(await financialReply({question,financial:{ticker:'STEP',interval:'annual',end:'2025-12-31',focus:'overview'}},report,{directory:{0:{cik_str:9310,ticker:'STEP',title:c.name}},chat})).answer,prompt}
}
// Operating margin before and after, with the cost of sales that produces it on revenue of 100.
for(const [from,to,ending] of [[15,-12,'fell 27.0 percentage points to -12.0%'],[-12,15,'rose 27.0 percentage points to 15.0%'],[-20,-5,'rose 15.0 percentage points to -5.0%'],[-5,-20,'fell 15.0 percentage points to -20.0%'],[10,16,'rose 6.0 percentage points to 16.0%'],[4,0,'fell 4.0 percentage points to 0.0%']]){
 const data={operating:step(from,to),cost:step(100-from,100-to),net:step(from,to)},line=item(look(firm(data)),'costs').text
 assert(line.endsWith('Operating margin '+ending+'.'),line);checks++
 for(const interval of ['quarter','ttm'])assert(item(look(firm(data),interval),'costs').text.endsWith(ending+'.'));checks+=2
 const {text,prompt}=await answer(data,'Why did operating margin change?'),size=Math.abs(to).toFixed(1)
 assert(text.includes(ending),text);checks++
 // The wrong sign appears nowhere, neither in the reply nor in what the model is given.
 equal(text.split(ending).length-1,1,'said once: '+text);match(text,/Cost of sales was \d+\.0% of revenue, against \d+\.0% of revenue a year earlier\./)
 if(to<0)for(const t of [text,prompt])never(t,new RegExp('(?:to|was|of) '+size.replace('.','\\.')+'%'))
 never(text,broken)
}
equal(item(look(firm({operating:step(15,15),cost:step(60,60)})),'costs'),undefined,'an unchanged margin has nothing to explain');match((await answer({operating:step(-8,-8),cost:step(108,108),net:step(-8,-8)},'What was operating margin?')).text,/^Operating margin was unchanged at -8\.0%\./)
// A cost line can turn negative through a refund. Its share keeps the sign as well.
match(item(look(firm({operating:step(20,45),cost:step(60,60),admin:step(20,-5)})),'costs').text,/admin was -5\.0% of revenue, against 20\.0% of revenue/)
// A model that drops the sign is refused. The same sentence with the sign stays.
{
 const data={operating:step(15,-12),cost:step(60,87),net:step(10,-12)},q='How did operating margin change?'
 never((await answer(data,q,'Operating margin fell 27.0 percentage points to 12.0%.')).text,/to 12\.0%/);match((await answer(data,q,'Operating margin fell 27.0 percentage points to -12.0%.')).text,/^Operating margin fell 27\.0 percentage points to -12\.0%\./)
}
// Zero sales or cost of sales leaves no days to calculate. The balance and the valid changes stay.
for(const [data,id,question,shown,why] of [
 [{revenue:step(100,0),receivables:step(20,20)},'receivables','Any warning signs in receivables?',/Receivables were unchanged at \$20\.00 million while revenue fell 100\.0%/,/Days of revenue cannot be calculated because revenue was zero\./],
 [{revenue:step(100,0),receivables:step(20,12)},'receivables','What changed in receivables?',/Receivables fell \$8\.00 million \(40\.0%\) to \$12\.00 million while revenue fell 100\.0%/,/Days of revenue cannot be calculated because revenue was zero\./],
 [{cost:step(60,0),inventory:step(15,20)},'inventory','What changed in inventory?',/Inventory rose \$5\.00 million \(33\.3%\) to \$20\.00 million while cost of sales fell 100\.0%/,/Days of cost of sales cannot be calculated because cost of sales was zero\./],
 [{cost:step(60,0),payables:step(15,20)},'payables','What changed in accounts payable?',/Accounts payable rose \$5\.00 million \(33\.3%\) to \$20\.00 million while cost of sales fell 100\.0%/,/Days of cost of sales cannot be calculated because cost of sales was zero\./]
]){
 const r=look(firm(data)),x=item(r,id);match(x.text,shown);match(x.text,why);never(JSON.stringify(r),broken);equal([Object.hasOwn(x.calculated,'days'),Number.isFinite(x.calculated.gap)],[false,true])
 const {text,prompt}=await answer(data,question);match(text,why,question);never(text+prompt,broken);never(text,/Nothing unusual/)
}
// The same balances with something to divide by. 20 of 80 over 365 days is 91 days, and 20 of 100 over 366 days was 73.
match(item(look(firm({revenue:step(100,80),receivables:step(20,20)})),'receivables').text,/They equal 91 days of revenue, against 73 a year earlier\.$/)
equal([formulas.daysSales(20,0,365),formulas.daysInventory(20,0,365),formulas.daysPayable(20,-5,365),formulas.daysSales(20,100,undefined),formulas.daysSales(20,100,NaN),formulas.daysSales(20,100,0)],Array(6).fill(undefined))
{
 // A period without dates still has balances and changes, and no days. The year before can lack them as well.
 const report=reportOf(firm({revenue:step(100,150),receivables:step(20,40)})),row=report.annual.at(-1),before=report.annual.at(-2),lost={...report,annual:report.annual.map(r=>r===row?{...r,start:''}:r)}
 const cut=relationships({...report,annual:[before,row]},'annual',row);match(item(cut,'receivables').text,/equal 97 days of revenue, against 73/)
 never(JSON.stringify(relationships(lost,'annual',lost.annual.at(-1))),broken)
}
// Flat and falling balances keep their own words in the line, in the summary and in the older observations.
for(const [key,flow,other] of [['receivables','revenue',{}],['inventory','cost',{}],['payables','cost',{}]])for(const [now,part,short] of [
 [20,/did not change while/,/did not change while .* fell/],[19,/fell 5\.0% while/,/fell less than/],[24,/rose 20\.0% while/,/grew while .* fell/]
]){
 const data={revenue:step(100,70),cost:step(60,42),[key]:step(20,now),...other},r=look(firm(data)),x=item(r,key),name=key==='payables'?'accounts payable':key,said=overview(r).text
 match(x.text,part,key+' '+now);match(x.short,short);assert(x.short.startsWith(name));checks++
 if(now<=20){never(said,new RegExp(name+' (?:grew|rose)','i'));never(x.text+x.short,/faster/);never((await answer(data,'Any red flags?')).text,new RegExp(name+' (?:grew|rose)','i'))}
 else match(said,new RegExp(name+' grew while','i'))
 const report=reportOf(firm(data)),seen=finance.finObservations(report,'annual',report.annual.at(-1),'downside').filter(t=>new RegExp('^'+key,'i').test(t));for(const t of seen)if(now<=20)never(t,/ rose /);for(const t of seen)never(t,/-\d/)
}
// Growing sales keep the old wording, and a balance that grows beside flat sales is not "faster than 0.0%".
match(item(look(firm({revenue:step(100,110),receivables:step(20,30)})),'receivables').short,/^receivables grew faster than revenue$/)
match(item(look(firm({receivables:step(20,30)})),'receivables').text,/^Receivables rose 50\.0% while revenue did not change\./);match(item(look(firm({receivables:step(20,30)})),'receivables').short,/^receivables grew while revenue did not change$/)
// "Outpaced" says that something moved. A flat balance beside falling sales did not.
{const data={revenue:step(100,70),receivables:step(20,20)};never((await answer(data,'How do receivables compare with revenue?','Receivables outpaced revenue.')).text,/outpaced/);match((await answer(data,'How do receivables compare with revenue?','Receivables were unchanged while revenue fell 30.0%.')).text,/^Receivables were unchanged while revenue fell 30\.0%\./)}
// A comparison that could not be made is not good news.
{
 const r=look(company({cik:9311,ticker:'BARE',name:'Bare Books Corp',revenue:step(0,0),net:step(-5,-5),ocf:step(4,4),receivables:step(3,3),inventory:step(2,2)}));never(overview(r).text,/Nothing unusual/);match(overview(r).text,/Receivables, inventory and payables could not be compared\./)
 // Too small to stand out, and still no evidence that all is well.
 const small=look(firm({revenue:step(100,0),receivables:step(.5,.5)}));equal(item(small,'receivables').tone,'context');never(overview(small).text,/Nothing unusual/)
 // Positive control: with sales to divide by, the same small balance leaves an ordinary result.
 match(overview(look(firm({revenue:step(100,101),receivables:step(.5,.5)}))).text,/Nothing unusual stands out/)
}

// ---- 400 random companies. Each sentence is read back by the exam's claim reader and compared with its own arithmetic.
{
 let seed=20251231;const rand=()=>(seed=(seed*1103515245+12345)%2147483648)/2147483648,between=(a,b)=>a+(b-a)*rand(),walk=(start,low,high)=>{let v=start;return Array.from({length:4},()=>+(v*=1+between(low,high)/100).toFixed(2))}
 const counts={},banned=/\b(?:fraud|manipulat|fake|cook|illegal|insolven|bankrupt|will (?:rise|fall)|probab|confidence|buy|sell now)\w*/i
 for(let i=0;i<400;i++){
  const revenue=walk(between(20,2000),-15,40),share=(a,b)=>{const s=between(a,b);return revenue.map(v=>+(v*s*between(.7,1.3)).toFixed(2))}
  const cost=share(.3,.7),admin=share(.1,.2),operating=revenue.map((v,k)=>+(v-cost[k]-admin[k]).toFixed(2)),tax=operating.map(v=>+(Math.max(0,v)*.2).toFixed(2)),gain=revenue.map(v=>rand()<.2?v*between(-.05,.08):0),net=operating.map((v,k)=>+(v-tax[k]+gain[k]).toFixed(2))
  const all={revenue,cost,admin,operating,tax,net,ocf:share(.02,.25).map(v=>rand()<.1?-v:v),capex:share(.01,.12),invest:share(.05,.3).map(v=>-v),receivables:share(.05,.3),inventory:share(.05,.3),payables:share(.05,.2),cash:share(.05,.4),debtCurrent:share(.01,.03),debtNon:share(.05,.5)}
  for(const k of ['inventory','invest','tax','capex','cost','admin'])if(rand()<.12)delete all[k]
  const c=company({cik:9400+i,ticker:'RND'+i,name:'Random '+i+' Corp',...all}),report=reportOf(c)
  for(const interval of ['annual','quarter','ttm']){
   const row=report[interval].at(-1),facts=truth(c,interval,row.end),r=relationships(report,interval,row)
   for(const x of r.items){
    counts[x.id]=(counts[x.id]||0)+1
    const wrong=errorsIn(x.text,facts);assert.deepEqual(wrong,[],c.ticker+' '+interval+' '+x.id+': '+x.text+'\n'+JSON.stringify(wrong));assert(!banned.test(x.text+x.explanations.join()+x.needs.join()),x.text);assert(!/NaN|Infinity|undefined/.test(JSON.stringify(x)));checks+=3
    const [bal,flow]={receivables:['receivables','revenue'],inventory:['inventory',facts.cost?'cost':'revenue'],payables:['payables',facts.cost?'cost':'revenue']}[x.id]||[]
    if(bal){const length=Math.round((Date.parse(row.end)-Date.parse(row.start))/86400000)+1;assert.equal(x.text.match(/equals? (\d+) days/)[1],String(Math.round(facts[bal].now/facts[flow].now*length)),x.text);checks++}
    if(x.id==='below'){const other=facts.net.change-facts.operating.change+(facts.tax?.change||0);assert(Math.abs(x.calculated.other/1e6-other)<.02,x.text+' '+other);checks++}
    if(x.id==='deals'){assert(Math.abs(x.calculated.other/1e6-(-facts.invest.now-facts.capex.now))<.02);checks++}
   }
   never(overview(r).text,banned)
  }
 }
 for(const id of ['receivables','inventory','payables','accruals','capital','costs','below','deals','debt','working'])assert(counts[id]>20,id+' appeared '+(counts[id]||0)+' times')
}
console.log('PASS forensic relationships · '+checks+' checks · fictional companies, no model')
