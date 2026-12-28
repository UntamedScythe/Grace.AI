import {cacheDir} from './locations.mjs'
import fs from 'node:fs'
const keys=['growth','cagr','eps','gross','margin','net','fcf']
const finite=Number.isFinite
const pct=(a,b)=>finite(a)&&b>0?100*a/b:null
const change=(a,b)=>finite(a)&&b>0?100*(a/b-1):null
export function yahooAnnual(feed,ticker){
 const all={}
 for(const entry of feed.timeseries?.result||[]){
  const type=entry.meta.type[0]
  if(entry.meta.symbol[0]!==ticker)continue
  for(const v of entry[type]||[]){
   if(v?.currencyCode!=='USD'||v.periodType!=='12M'||!finite(v.reportedValue?.raw))continue
   ;(all[v.asOfDate]??={})[type.slice(6)]=v.reportedValue.raw
  }
 }
 return all
}
export function nasdaqAnnual(feed,ticker){
 const table=feed.data?.incomeStatementTable,all={}
 if(feed.data?.symbol!==ticker||!table)return all
 const names={'Total Revenue':'TotalRevenue','Gross Profit':'GrossProfit','Operating Income':'OperatingIncome','Net Income':'NetIncome'}
 for(const [key,date] of Object.entries(table.headers)){
  const m=date?.match(/^(\d\d)\/(\d\d)\/(\d{4})$/)
  if(!m)continue
  const rec=all[m[3]+'-'+m[1]+'-'+m[2]]={}
  for(const r of table.rows){
   const name=names[r.value1],raw=r[key]?.replace(/[$,]/g,'').replace(/^\((.+)\)$/,'-$1')
   if(name&&raw&&finite(Number(raw)))rec[name]=Number(raw)
  }
 }
 return all
}
export function fillAnnual(row,all,source){
 const dates=Object.keys(all).sort().reverse()
 const end=row.end||dates.find(d=>all[d].TotalRevenue>0)
 if(!end||!all[end])return row
 const cur=all[end],rev=cur.TotalRevenue
 if(!(rev>0))return row
 const prev=n=>all[dates.find(d=>Math.abs((Date.parse(end)-Date.parse(d))/86400000-365.25*n)<12)]||{}
 const prior=prev(1),base=prev(3)
 const values={growth:change(rev,prior.TotalRevenue),cagr:base.TotalRevenue>0?100*(Math.cbrt(rev/base.TotalRevenue)-1):null,
  eps:change(cur.DilutedEPS,prior.DilutedEPS),gross:pct(cur.GrossProfit,rev),margin:pct(cur.OperatingIncome,rev),net:pct(cur.NetIncome,rev),fcf:pct(cur.FreeCashFlow,rev)}
 for(const k of keys)if(!finite(row[k])&&finite(values[k])){row[k]=values[k];row.sources[k]=source;row.end=end}
 return row
}
export async function supplement(row,ticker,refresh){
 row.sources={}
 for(const k of keys)if(finite(row[k]))row.sources[k]='SEC'
 const types=['TotalRevenue','DilutedEPS','GrossProfit','FreeCashFlow','OperatingIncome','NetIncome'].map(t=>'annual'+t).join(',')
 for(const [source,url,parse] of [
  ['Yahoo','https://query1.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries/'+ticker+'?symbol='+ticker+'&type='+types+'&period1='+Math.floor(Date.now()/1000-10*366*86400)+'&period2='+Math.ceil(Date.now()/1000),yahooAnnual],
  ['Nasdaq','https://api.nasdaq.com/api/company/'+ticker+'/financials?frequency=1',nasdaqAnnual]
 ]){
  if(keys.every(k=>finite(row[k])))break
  const path=cacheDir+source+'-'+ticker+'.json'
  if(refresh){
   try{
    const res=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(9500)})
    if(res.ok){
     const all=parse(await res.json(),ticker)
     if(Object.keys(all).length){
      const saved=fs.existsSync(path)?JSON.parse(fs.readFileSync(path)):{}
      for(const [date,values] of Object.entries(all))saved[date]={...saved[date],...values}
      fs.writeFileSync(path,JSON.stringify(saved))
     }
    }
   }catch{}
  }
  if(fs.existsSync(path)){
   const date=fs.statSync(path).mtime.toISOString().slice(0,10)
   fillAnnual(row,JSON.parse(fs.readFileSync(path)),source+' · '+date)
  }
 }
 return row
}
export function warnings(row,doc){
 const facts=doc?.facts?.['us-gaap']||{},notes=[]
 function growth(tag){
  const list=(facts[tag]?.units?.USD||[]).filter(f=>['10-K','10-K/A'].includes(f.form)&&!f.start).sort((a,b)=>b.filed.localeCompare(a.filed))
  const current=list.find(f=>f.end===row.end),previous=list.find(f=>Math.abs((Date.parse(row.end)-Date.parse(f.end))/86400000-365)<10)
  return change(current?.val,previous?.val)
 }
 for(const [tag,label] of [['InventoryNet','Inventory'],['AccountsReceivableNetCurrent','Receivables']]){
  const g=growth(tag)
  if(finite(g)&&finite(row.growth)&&g>row.growth+10)notes.push(label+' growth '+g.toFixed(1)+'% exceeded sales growth by over 10 percentage points. Check working capital.')
 }
 if(row.fcf<0)notes.push('Negative free cash flow margin. Review capital spending and cash generation.')
 if(row.growth>0&&row.eps<0)notes.push('Sales rose while diluted EPS fell. Check margins, taxes and dilution.')
 if(finite(row.net)&&finite(row.fcf)&&row.net-row.fcf>10)notes.push('Net margin exceeds FCF margin by over 10 points. Review cash conversion and investment.')
 return notes
}
