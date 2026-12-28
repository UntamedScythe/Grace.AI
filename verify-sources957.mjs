import {handle} from './server.mjs'
import {segmentReport} from './segments.mjs'
for(const ticker of ['AAPL','MP']){
 const d=await handle({kind:'statements',ticker})
 const r=await segmentReport(d.cik.padStart(10,'0'),d.annual,true)
 console.log(ticker,r.rows.map(x=>[x.kind,x.end,x.parts.length]),r.rows.filter(x=>x.end===r.end).map(x=>x.parts))
 for(const url of ['https://api.nasdaq.com/api/quote/'+ticker+'/summary?assetclass=stocks','https://query1.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries/'+ticker+'?symbol='+ticker+'&type=quarterlyDilutedEPS,trailingDilutedEPS,trailingPE,trailingMarketCap&period1=1700000000&period2=1900000000']){
  const response=await fetch(url,{signal:AbortSignal.timeout(9000)})
  if(!response.ok){console.log(response.status);continue}
  const feed=await response.json()
  if(feed.data?.summaryData)console.log(Object.keys(feed.data.summaryData),feed.data.summaryData.PERatio)
  for(const o of feed.timeseries?.result||[])console.log(o.meta.type,o[o.meta.type[0]]?.at(-1))
 }
}
