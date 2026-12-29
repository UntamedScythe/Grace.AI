import {cacheDir} from './locations.mjs'
import fs from 'node:fs'
import {statements} from './statements.mjs'
import {research} from './market.mjs'
import {sec} from './evidence.mjs'
const day=86400000

// Keep only facts from the first annual filing for each period, excluding
// subsequent comparative columns, amendments and later EPS restatements.
export function originals(doc,ticker){
 const source=doc.facts['us-gaap']
 if(!source)throw Error('No supported US GAAP statements')
 const filings=new Map(),gaap={}
 for(const key of ['NetIncomeLoss','RevenueFromContractWithCustomerExcludingAssessedTax','Revenues','SalesRevenueNet','RevenueFromContractWithCustomerIncludingAssessedTax']){
  for(const r of source[key]?.units?.USD||[]){
   const span=(Date.parse(r.end)-Date.parse(r.start))/day+1
   const delay=(Date.parse(r.filed)-Date.parse(r.end))/day
   if(r.form!=='10-K'||!r.accn||!(span>=350&&span<=381&&delay>0&&delay<=180))continue
   const old=filings.get(r.end)
   if(!old||r.filed<old.filed)filings.set(r.end,r)
  }
 }
 for(const [tag,entry] of Object.entries(source)){
  const units={}
  for(const [unit,list] of Object.entries(entry.units)){
   const rows=list.filter(r=>r.accn&&filings.get(r.end)?.accn===r.accn)
   if(rows.length)units[unit]=rows
  }
  if(Object.keys(units).length)gaap[tag]={units}
 }
 const rows=statements({cik:doc.cik,facts:{'us-gaap':gaap}},ticker).annual
 return rows.map(r=>({...r,filed:filings.get(r.end).filed,accn:filings.get(r.end).accn}))
}
export function snapshot(r,rows,prices){
 const get=k=>r.d[k]?.v,rev=get('revenue')
 const prev=rows.find(x=>Date.parse(r.start)-Date.parse(x.end)===day)
 const base=rows.find(x=>Math.abs((Date.parse(r.end)-Date.parse(x.end))/day-1095.75)<16)
 const growth=(p,n)=>rev>=0&&p?.d.revenue?.v>0&&p.d.revenue.basis===r.d.revenue.basis?100*(Math.pow(rev/p.d.revenue.v,1/n)-1):null
 const b=prices?.bars.find(x=>x.date>r.filed)
 const valid=b&&Date.parse(b.date)-Date.parse(r.filed)<=7*day&&prices.bars[0].date<=r.filed
 const splits=prices?.splits||[]
 const ambiguous=valid&&splits.some(x=>x.date>r.end&&x.date<=b.date)
 const factor=valid?splits.filter(x=>x.date>b.date).reduce((n,x)=>n*x.factor,1):null
 const price=valid&&!ambiguous?b.close*factor:null
 const cap=price>0&&get('shares')>0?price*get('shares'):null
 const ratio=(top,den)=>!Number.isFinite(top)||!Number.isFinite(den)?null:den<=0?'N/M':top/den
 return {end:r.end,filed:r.filed,accn:r.accn,date:valid?b.date:null,price,factor,ambiguous,
  revenue:rev,eps:get('eps'),shares:get('shares'),equity:get('equity'),fcf:get('fcf'),
  growth:growth(prev,1),cagr:growth(base,3),op:get('operatingMargin'),profit:get('netMargin'),cash:get('fcfMargin'),
  pe:ratio(price,get('eps')),ps:ratio(cap,rev),pb:ratio(cap,get('equity')),pfcf:ratio(cap,get('fcf'))}
}
export async function peerReport(doc,ticker,cik,live,refreshIssue){
 const rows=originals(doc,ticker),issues=[]
 if(refreshIssue)issues.push('Saved financials · '+refreshIssue)
 const path=cacheDir+'industry-'+cik+'.json'
 if(live){
  try{
   const d=await (await sec('https://data.sec.gov/submissions/CIK'+cik+'.json')).json()
   if(+d.cik!==+cik||!/^\d{4}$/.test(d.sic))throw Error('SEC industry unavailable')
   fs.writeFileSync(path,JSON.stringify({sic:d.sic,name:d.sicDescription,checked:new Date().toISOString().slice(0,10)}))
  }catch(e){issues.push(e.message)}
 }
 const industry=fs.existsSync(path)?JSON.parse(fs.readFileSync(path)):null
 const feed=await research('filingPrices',ticker,live).catch(()=>null)
 if(!feed)issues.push('No saved price and split history')
 else if(feed.failed)issues.push('Saved prices · refresh failed')
 if(!industry)issues.push('No saved SIC')
 const history=rows.slice(-10).map(r=>snapshot(r,rows,feed?.value))
 return {ticker,cik,company:doc.entityName,industry,history,issues,pricesThrough:feed?.value.bars.at(-1).date}
}
