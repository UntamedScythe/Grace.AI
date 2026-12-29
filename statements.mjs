import {selectSeries,revenueTags,capexTags} from './series.mjs'
const flows={
 revenue:revenueTags.join(' '),
 cost:'CostOfRevenue CostOfGoodsAndServicesSold',gross:'GrossProfit',research:'ResearchAndDevelopmentExpense',admin:'SellingGeneralAndAdministrativeExpense',
 operating:'OperatingIncomeLoss',interest:'InterestExpenseNonOperating InterestExpense',tax:'IncomeTaxExpenseBenefit',net:'NetIncomeLoss',common:'NetIncomeLossAvailableToCommonStockholdersBasic',eps:'EarningsPerShareDiluted',basicEPS:'EarningsPerShareBasic',
 ocf:'NetCashProvidedByUsedInOperatingActivities',capex:capexTags.join(' '),invest:'NetCashProvidedByUsedInInvestingActivities',finance:'NetCashProvidedByUsedInFinancingActivities',comp:'ShareBasedCompensation',buybacks:'PaymentsForRepurchaseOfCommonStock',dividends:'PaymentsOfDividends PaymentsOfDividendsCommonStock'
}
const points={
 cash:'CashAndCashEquivalentsAtCarryingValue',liquid:'CashCashEquivalentsAndShortTermInvestments',securities:'ShortTermInvestments MarketableSecuritiesCurrent',receivables:'AccountsReceivableNetCurrent',inventory:'InventoryNet',current:'AssetsCurrent',ppe:'PropertyPlantAndEquipmentNet',assets:'Assets',payables:'AccountsPayableCurrent',due:'LiabilitiesCurrent',short:'ShortTermBorrowings',paper:'CommercialPaper',debtCurrent:'LongTermDebtCurrent',debtNon:'LongTermDebtNoncurrent',debt:'LongTermDebt',liabilities:'Liabilities',equity:'StockholdersEquity',shares:'CommonStockSharesOutstanding'
}
const day=s=>Date.parse(s)/86400000
const span=(a,b)=>day(b)-day(a)+1
const year=n=>n>=350&&n<=381
const quarter=n=>n>=78&&n<=105
// Retain older filings when a Company Facts response omits historical facts.
// A new observation for the same filing and period takes precedence.
export function retainFacts(doc,previous,cik){
 if(Number(doc.cik)!==Number(cik)||!doc.facts||!Object.keys(doc.facts).length)throw Error('Invalid SEC company facts')
 if(!previous||Number(previous.cik)!==Number(cik))return doc
 const facts=doc.facts['us-gaap']??={}
 for(const [tag,old] of Object.entries(previous.facts?.['us-gaap']||{})){
  if(!Object.hasOwn(facts,tag)){facts[tag]=old;continue}
  for(const [unit,list] of Object.entries(old.units)){
   const fresh=facts[tag].units[unit]??=[]
   const key=f=>[f.accn,f.start,f.end,f.form].join('|')
   const seen=new Set(fresh.map(key))
   for(const f of list)if(!seen.has(key(f)))fresh.push(f)
  }
 }
 return doc
}
export function statements(doc,ticker){
 const gaap=doc.facts?.['us-gaap']
 if(!gaap)throw Error('No US GAAP statements in this filing.')
 const refs=[],index={}
 for(const [k,tags] of Object.entries({...flows,...points})){
  if(k==='revenue'||k==='capex'){index[k]=selectSeries(gaap,tags.split(' '));continue}
  const map=index[k]=new Map(),unit=['eps','basicEPS'].includes(k)?'USD/shares':k==='shares'?'shares':'USD'
  for(const tag of tags.split(' '))for(const f of gaap[tag]?.units?.[unit]||[]){
   if(!/^10-[KQ](?:\/A)?$/.test(f.form)||!Number.isFinite(f.val)||!f.end||!!f.start!==!!flows[k])continue
   const key=(f.start||'')+'|'+f.end
   if(map.has(key)&&map.get(key).filed>=f.filed)continue
   map.set(key,{tag,unit,start:f.start,end:f.end,filed:f.filed,accn:f.accn,form:f.form,val:f.val})
  }
 }
 const sourceIds=new Map()
 function single(f){
  if(!f)return
  if(!sourceIds.has(f)){sourceIds.set(f,refs.length);refs.push(f)}
  return {v:f.val,ids:[sourceIds.get(f)],...(f.basis&&{basis:f.basis})}
 }
 function calc(note,fn,...inputs){
  if(inputs.some(x=>!x))return
  const v=fn(...inputs.map(x=>x.v))
  if(!Number.isFinite(v))return
  // A result inherits every definition used, so later comparisons can check it.
  const basis=[...new Set(inputs.map(x=>x.basis).filter(Boolean))].join(' + ')
  return {v,note,ids:[...new Set(inputs.flatMap(x=>x.ids))],...(basis&&{basis})}
 }
 const subtract=(a,b)=>a-b,sum=(...n)=>n.reduce((a,b)=>a+b,0)
 function finish(row){
  const {end,d}=row
  for(const k of Object.keys(points))d[k]=single(index[k].get('|'+end))
  d.debt??=calc('Current + noncurrent long-term debt',sum,d.debtCurrent,d.debtNon)
  d.securities??=calc('Cash and short-term investments less cash and equivalents',subtract,d.liquid,d.cash)
  d.liquid??=calc('Cash + short-term investments',sum,d.cash,d.securities)
  d.cover=calc('Cash and short-term investments minus long-term debt only',subtract,d.liquid,d.debt)
  d.gross??=calc('Revenue minus cost of sales',subtract,d.revenue,d.cost)
  d.fcf=calc(d.capex?.basis==='PaymentsToAcquireProductiveAssets'?'Operating cash flow minus productive assets purchased. May include intangible or rental assets':'Operating cash flow minus purchases of property and equipment',subtract,d.ocf,d.capex)
  for(const k of ['gross','operating','net','fcf'])if(d.revenue?.v>0)d[k+'Margin']=calc(k+' divided by revenue × 100',(a,b)=>100*a/b,d[k],d.revenue)
  return row
 }
 const sales=[...index.revenue.values()].sort((a,b)=>a.end.localeCompare(b.end))
 const earnings=[...index.net.values()]
 const periods=annual=>{
  const dates=new Map()
  for(const f of sales)if((annual?year:quarter)(span(f.start,f.end))&&(!annual||f.form.startsWith('10-K')))dates.set(f.end,f)
  // Pre-revenue companies can report losses and assets without sales.
  for(const f of earnings)if(!dates.has(f.end)&&(annual?year:quarter)(span(f.start,f.end))&&(!annual||f.form.startsWith('10-K')))dates.set(f.end,f)
  return new Map([...dates].sort(([a],[b])=>a.localeCompare(b)))
 }
 const years=periods(true),quarters=periods(false)
 for(const f of years.values()){
  if(quarters.has(f.end))continue
  const prev=[...earnings,...sales].findLast(r=>r.start===f.start&&quarter(day(f.end)-day(r.end)))
  if(prev)quarters.set(f.end,{start:new Date((day(prev.end)+1)*86400000).toISOString().slice(0,10),end:f.end})
 }
 function make({start,end},annual){
  const d={}
  for(const k of Object.keys(flows)){
   const map=index[k]
   d[k]=single(map.get(start+'|'+end))
   if(d[k]||annual||k==='eps'||k==='basicEPS')continue
   const total=[...map.values()].findLast(r=>r.end===end&&span(r.start,end)>150&&span(r.start,end)<=381&&map.has(r.start+'|'+new Date((day(start)-1)*86400000).toISOString().slice(0,10)))
   if(total){
    const prior=map.get(total.start+'|'+new Date((day(start)-1)*86400000).toISOString().slice(0,10))
    if((prior.basis||prior.tag)===(total.basis||total.tag))d[k]=calc('Cumulative amount minus earlier cumulative amount for the same fiscal year',subtract,single(total),single(prior))
   }
  }
  return finish({start,end,d})
 }
 const annual=[...years.values()].map(f=>make(f,true))
 const q=[...quarters.values()].sort((a,b)=>a.end.localeCompare(b.end)).map(f=>make(f,false))
 const ttm=[]
 for(let i=3;i<q.length;i++){
  const four=q.slice(i-3,i+1),start=four[0].start,end=q[i].end
  if(!year(span(start,end))||four.some((p,j)=>j&&day(p.start)-day(four[j-1].end)!==1))continue
  const d={}
  for(const k of Object.keys(flows)){
   d[k]=single(index[k].get(start+'|'+end))
   if(!d[k]&&k!=='eps'&&k!=='basicEPS'&&new Set(four.map(p=>p.d[k]?.basis)).size===1)d[k]=calc('Sum of four consecutive fiscal quarters',sum,...four.map(p=>p.d[k]))
  }
  ttm.push(finish({start,end,d}))
 }
 if(!annual.length&&!q.length)throw Error('No comparable SEC reporting periods. Coverage is limited to supported US GAAP issuers.')
 // Never merge another registrant automatically. A successor's earlier history sits under a different SEC number.
 const coverageNote=annual.length?undefined:'No annual report under SEC registrant '+doc.cik+'. This can be a recent listing or a successor company. Earlier results filed by a predecessor are not included.'
 return {ticker,company:doc.entityName,cik:String(doc.cik),annual,quarter:q,ttm,refs,...(coverageNote&&{coverageNote})}
}
