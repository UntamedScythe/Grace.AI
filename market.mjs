import {cacheDir} from './locations.mjs'
const cache=new Map()
function number(x){
 const n=parseFloat(String(x).replace(/[$,%]/g,''))
 return Number.isFinite(n)?n:null
}
async function read(url,ttl=55000){
 const hit=cache.get(url)
 if(hit?.expires>Date.now())return hit.task
 const task=fetch(url,{signal:AbortSignal.timeout(9000),redirect:'error'}).then(r=>{
  if(!r.ok)throw Error(String(r.status))
  return r.json()
 })
 cache.set(url,{task,expires:Date.now()+ttl})
 if(cache.size>600)cache.delete(cache.keys().next().value)
 return task
}
export function pressure(chart){
 const bars=chart?.indicators?.quote?.[0]
 if(!bars)return null
 let buy=0,sell=0,flat=0
 for(const [i,v] of bars.volume.entries()){
  if(!(v>0))continue
  const h=bars.high[i],l=bars.low[i],c=bars.close[i]
  if(![h,l,c].every(Number.isFinite)||h<=l||c<l||c>h){flat+=v;continue}
  const b=v*(c-l)/(h-l)
  buy+=b;sell+=v-b
 }
 if(!buy&&!sell&&!flat)return null
 return {buyProxy:Math.round(buy),sellProxy:Math.round(sell),unclassified:flat,barEnd:new Date(chart.timestamp.at(-1)*1000).toISOString()}
}
export async function market(ticker){
 if(!/^[A-Z][A-Z0-9-]{0,12}$/.test(ticker))throw Error('Unsupported ticker')
 if(['BTC-USD','ETH-USD'].includes(ticker)){
  const chart=(await read('https://query1.finance.yahoo.com/v8/finance/chart/'+ticker+'?interval=1d&range=5d')).chart.result[0]
  const m=chart.meta
  return {ticker,source:'Yahoo',price:m.regularMarketPrice,changePct:m.regularMarketChangePercent,session:'Crypto · 24/7',asOf:new Date(m.regularMarketTime*1000).toISOString(),sector:'Crypto'}
 }
 const base='https://api.nasdaq.com/api/quote/'+ticker+'/'
 const [info,summary,chart]=await Promise.allSettled([
  read(base+'info?assetclass=stocks'),
  read(base+'summary?assetclass=stocks',1800000),
  read('https://query1.finance.yahoo.com/v8/finance/chart/'+ticker+'?interval=1m&range=1d')
 ])
 const data=info.value?.data,p=data?.primaryData,s=summary.value?.data?.summaryData
 const bars=chart.value?.chart?.result?.[0],meta=bars?.meta
 const useNasdaq=number(p?.lastSalePrice)>0
 if(!useNasdaq&&!meta?.regularMarketPrice)throw Error('No quote available')
 const price=useNasdaq?number(p.lastSalePrice):meta.regularMarketPrice
 const prev=meta?.chartPreviousClose
 return {ticker,price,source:useNasdaq?'Nasdaq':'Yahoo',session:data?.marketStatus||'Unknown',
 asOf:useNasdaq?p.lastTradeTimestamp:new Date(meta.regularMarketTime*1000).toISOString(),
 realtime:useNasdaq&&p.isRealTime===true,changePct:useNasdaq?number(p.percentageChange):prev?100*(price/prev-1):null,
 shares:useNasdaq?number(p.volume):meta.regularMarketVolume,
 bid:number(p?.bidPrice),bidSize:number(p?.bidSize),ask:number(p?.askPrice),askSize:number(p?.askSize),
 marketCap:number(s?.MarketCap?.value),sector:s?.Sector?.value,range52:s?.FiftTwoWeekHighLow?.value,
 ...pressure(bars)}
}

import fs from 'node:fs'
export function studies(bars){
 let gain=0,loss=0,fast,slow,signal
 const avg=(i,n,key)=>bars.slice(i-n+1,i+1).reduce((sum,b)=>sum+b[key],0)/n
 return bars.map((bar,i)=>{
  const c=bar.c
  if(i){
   const delta=c-bars[i-1].c
   gain=((i<=14?gain*14:gain*13)+Math.max(delta,0))/14
   loss=((i<=14?loss*14:loss*13)+Math.max(-delta,0))/14
  }
  if(i===11)fast=avg(i,12,'c')
  if(i>11)fast+=(c-fast)*2/13
  if(i===25)slow=avg(i,26,'c')
  if(i>25)slow+=(c-slow)*2/27
  const macd=i>=25?fast-slow:null
  if(i>=25)signal=i===25?macd:i<=33?(signal*(i-25)+macd)/(i-24):signal+(macd-signal)*0.2
  const vol=i>=20?avg(i-1,20,'v'):0
  return {...bar,rsi:i<14?null:gain+loss?100*gain/(gain+loss):50,macd,signal:i>=33?signal:null,
   ma20:i>=19?avg(i,20,'c'):null,ma50:i>=49?avg(i,50,'c'):null,ma200:i>=199?avg(i,200,'c'):null,
   rvol:vol&&bar.v!=null?bar.v/vol:null}
 })
}
const yahoo='https://query1.finance.yahoo.com/'
export async function dayCalendar(date){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error('Choose a date')
 const feed=await read('https://api.nasdaq.com/api/calendar/earnings?date='+date,1800000)
 if(!feed.data)throw Error('Nasdaq calendar unavailable')
 return (feed.data.rows||[]).map(r=>({ticker:r.symbol,name:r.name,forecast:r.epsForecast,time:r.time}))
}
// Hourly rows are stamped at their opening time. Ignore trailing quote snapshots.
export function fourHour(chart,ticker,now=Date.now(),dailyBar){
 const m=chart.meta,q=chart.indicators.quote[0],coin=['BTC-USD','ETH-USD'].includes(ticker)
 if(m.symbol!==ticker||m.currency!=='USD'||!coin&&m.exchangeTimezoneName!=='America/New_York')throw Error('Unsupported four-hour market')
 const clock=new Intl.DateTimeFormat('en-GB',{timeZone:coin?'UTC':'America/New_York',hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit'})
 const groups=new Map()
 for(const [i,ts] of chart.timestamp.entries()){
  const ms=ts*1000,[hour,minute,second]=clock.format(ms).split(':').map(Number)
  const slot=hour-(coin?0:9)
  if(second||minute!==(coin?0:30)||slot<0||slot>=(coin?24:7)||ms>now)continue
  const [o,h,l,c,v]=[q.open,q.high,q.low,q.close,q.volume].map(x=>x?.[i])
  if(![o,h,l,c].every(Number.isFinite))continue
  const start=ms-(slot%4)*3600000
  if(!groups.has(start))groups.set(start,new Map())
  groups.get(start).set(slot%4,{o,h,l,c,v})
 }
 const value=[]
 for(const [start,parts] of groups){
  const list=[...parts].sort(([a],[b])=>a-b).map(([,b])=>b)
  const time=clock.format(start).slice(0,5),date=new Date(start).toISOString().slice(0,10)+' '+time
  const length=!coin&&time==='13:30'?2.5:4
  const end=start+length*3600000
  // When the provider omits the final half-hour of an early close,
  // the entire short session is one bar. Require independent daily OHLC.
  if(!coin&&time==='09:30'&&now>start+6.5*3600000&&dailyBar?.date===date.slice(0,10)&&
    clock.format(m.regularMarketTime*1000).startsWith('13:00')&&
    chart.timestamp.at(-1)*1000===start+3.5*3600000&&clock.format(Date.parse(dailyBar.asOf)).startsWith('13:00')){
   const {o,h,l,c,v,asOf}=dailyBar
   value.push({date,o,h,l,c,v,asOf,complete:true,shortSession:true})
   continue
  }
  const through=now>end+86400000?now:Math.min(now,(m.regularMarketTime||now/1000)*1000)
  if(!parts.has(0)||!parts.has(list.length-1)||list.length<Math.min(Math.ceil(length),Math.ceil((through-start)/3600000)))continue
  value.push({date,asOf:new Date(Math.min(end,through)).toISOString(),complete:through>=end||(!coin&&now>=end&&clock.format(through)==='13:00:00'&&time==='09:30'),
   o:list[0].o,h:Math.max(...list.map(b=>b.h)),l:Math.min(...list.map(b=>b.l)),c:list.at(-1).c,
   v:list.every(b=>Number.isFinite(b.v))?list.reduce((n,b)=>n+b.v,0):null})
 }
 if(!value.length)throw Error('No usable hourly history')
 return value
}
async function researchData(kind,ticker){
 if(kind==='fourHour'){
  const feed=await read(yahoo+'v8/finance/chart/'+ticker+'?interval=60m&range=1y&includePrePost=false',120000)
  const path=cacheDir+'history-'+ticker+'.json'
  const bar=fs.existsSync(path)?JSON.parse(fs.readFileSync(path)).value.at(-1):null
  return fourHour(feed.chart.result[0],ticker,Date.now(),bar)
 }
 if(kind==='capitalization'){
  const feed=await read('https://api.nasdaq.com/api/quote/'+ticker+'/summary?assetclass=stocks',300000)
  const cap=number(feed.data?.summaryData?.MarketCap?.value||'')
  if(feed.data?.symbol!==ticker||!(cap>0))throw Error('Missing Nasdaq capitalization')
  return {cap,date:new Date().toISOString().slice(0,10)}
 }
 if(kind==='discover'){
  const feed=await read(yahoo+'v1/finance/screener/predefined/saved?scrIds=most_actives&count=40',900000)
  return feed.finance.result[0].quotes.filter(q=>/^[A-Z][A-Z0-9-]{0,9}$/.test(q.symbol)&&q.quoteType==='EQUITY'&&q.currency==='USD').map(q=>({
   ticker:q.symbol,name:q.shortName,pe:q.trailingPE,forwardEPS:q.epsForward,forwardPE:q.forwardPE,peg:q.pegRatio,cap:q.marketCap,eps:q.epsTrailingTwelveMonths,year:q.fiftyTwoWeekChangePercent,price:q.regularMarketPrice,day:q.regularMarketChangePercent,
   ratio:q.averageDailyVolume3Month>0?q.regularMarketVolume/q.averageDailyVolume3Month:null,
   trend:q.fiftyDayAverage>0?100*(q.regularMarketPrice/q.fiftyDayAverage-1):null,
   date:new Date(q.regularMarketTime*1000).toISOString().slice(0,10)
  }))
 }
 if(kind==='filingPrices'){
  const feed=await read(yahoo+'v8/finance/chart/'+ticker+'?interval=1d&range=10y&events=splits',3600000)
  const ch=feed.chart.result[0]
  if(ch.meta.symbol!==ticker||ch.meta.currency!=='USD'||ch.meta.exchangeTimezoneName!=='America/New_York')throw Error('Expected USD stock history')
  const date=t=>new Date(t*1000).toISOString().slice(0,10)
  const splits=Object.values(ch.events?.splits||{}).map(v=>({date:date(v.date),factor:v.numerator/v.denominator}))
  if(splits.some(x=>!Number.isFinite(x.factor)||x.factor<=0))throw Error('Invalid split data')
  const bars=ch.timestamp.map((t,i)=>({date:date(t),close:ch.indicators.quote[0].close[i]})).filter(b=>b.close>0)
  if(!bars.length)throw Error('No daily prices')
  return {bars,splits}
 }
 if(kind==='asset'){
  const feed=await read(yahoo+'v8/finance/chart/'+ticker+'?interval=1d&range=10y&includeAdjustedClose=true&events=splits',300000)
  const ch=feed.chart.result[0]
  if(ch.meta.currency!=='USD'||ch.meta.symbol!==ticker)throw Error('USD prices unavailable')
  const bars=ch.timestamp.map((ts,i)=>({date:new Date(ts*1000).toISOString().slice(0,10),c:ch.indicators.quote[0].close[i],adj:ch.indicators.adjclose?.[0]?.adjclose?.[i]})).filter(b=>b.c>0)
  if(!bars.length)throw Error('Empty price series')
  let sector
  if(!['BTC-USD','ETH-USD','SPY','QQQ'].includes(ticker)){
   try{sector=(await read('https://api.nasdaq.com/api/quote/'+ticker+'/summary?assetclass=stocks',86400000)).data.summaryData.Sector.value}catch{}
  }
  const splitDates=Object.values(ch.events?.splits||{}).filter(x=>Number.isFinite(x.date)).map(x=>new Date(x.date*1000).toISOString().slice(0,10))
  return {sector,bars,splitDates}
 }
 if(kind==='events'||kind==='minutes'){
  const intraday=kind==='minutes'
  const feed=await read(yahoo+'v8/finance/chart/'+ticker+(intraday?'?interval=1m&range=1d':'?interval=1d&range=10y&events=div,splits,earn'),intraday?60000:86400000)
  const ch=feed.chart.result[0]
  if(ch.meta.symbol!==ticker)throw Error('Chart symbol mismatch')
  if(!intraday)return Object.entries(ch.events||{}).flatMap(([type,items])=>Object.values(items).filter(x=>x.date).map(x=>({date:new Date(x.date*1000).toISOString().slice(0,10),label:type==='dividends'?'Dividend '+x.amount+' '+ch.meta.currency:type==='splits'?'Split '+x.splitRatio:type,code:type==='dividends'?'D':type==='splits'?'S':'E'})))
  const q=ch.indicators.quote[0]
  return ch.timestamp.map((ts,i)=>({date:new Date(ts*1000).toISOString(),o:q.open[i],c:q.close[i],h:q.high[i],l:q.low[i],v:q.volume[i]})).filter(b=>b.v>0&&[b.c,b.h,b.l].every(Number.isFinite))
 }
 if(kind==='news'){
  const feed=await read(yahoo+'v1/finance/search?q='+({'BTC-USD':'Bitcoin','ETH-USD':'Ethereum'}[ticker]||ticker)+'&quotesCount=0&newsCount=8',600000)
  return feed.news.filter(n=>n.title&&n.link?.startsWith('https://')&&n.providerPublishTime).map(n=>({published:new Date(n.providerPublishTime*1000).toISOString(),related:n.relatedTickers||[],title:n.title,publisher:n.publisher,date:new Date(n.providerPublishTime*1000).toISOString().slice(0,10),url:n.link}))
 }
 const result=await read('https://api.nasdaq.com/api/analyst/'+ticker+'/earnings-date',21600000)
 const report=result.data?.reportText
 const match=report?.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/)
 if(!match)throw Error('No date reported')
 return {date:match[3]+'-'+match[1].padStart(2,'0')+'-'+match[2].padStart(2,'0'),forecast:report.match(/consensus EPS forecast for the quarter is ([^ ]+)/i)?.[1]?.replace(/\.$/,'')}
}

const dayMs=86400000
export function historyHealth(rows,firstTrade,coin,now=Date.now()){
 const start=rows[0].date,end=rows.at(-1).date
 const expected=Math.max(now-3652*dayMs,Date.parse(firstTrade)||0)
 const gaps=[]
 for(let i=1;i<rows.length;i++)if(Date.parse(rows[i].date)-Date.parse(rows[i-1].date)>(coin?1:4)*dayMs)gaps.push(rows[i-1].date+' → '+rows[i].date)
 return {start,end,count:rows.length,firstTrade,gaps,short:Date.parse(start)>expected+(coin?2:7)*dayMs,stale:now-Date.parse(end)>(coin?2:5)*dayMs}
}
export function combineBars(old,fresh){
 if(!fresh.length||fresh.some((b,i)=>!Number.isFinite(b.c)||b.c<=0||!Number.isFinite(Date.parse(b.date))||i&&fresh[i-1].date>=b.date))throw Error('Invalid daily price response')
 const latest=old.at(-1),incoming=fresh.at(-1)
 if(latest?.date===incoming.date&&Date.parse(incoming.asOf)<Date.parse(latest.asOf))throw Error('Older intraday price response')
 const map=new Map(old.map(b=>[b.date,b]))
 const overlap=fresh.filter(b=>map.has(b.date)&&b.date!==old.at(-1)?.date)
 if(old.length&&fresh.at(-1).date<old.at(-1).date)throw Error('Older price response')
 const conflict=overlap.some(b=>Math.abs(map.get(b.date).c/b.c-1)>.03)
 const dates=new Set(fresh.map(b=>b.date))
 const cutoff=Date.parse(fresh.at(-1).date)-3650*dayMs
 if(old.length&&(!overlap.length||conflict)&&old.some(b=>!dates.has(b.date)&&Date.parse(b.date)>=cutoff)){
  throw Error('Incompatible price history')
 }
 if(conflict||!overlap.length)map.clear()
 for(const b of fresh)map.set(b.date,b)
 return [...map.values()].sort((a,b)=>a.date.localeCompare(b.date))
}
function coverageFor(ticker,rows,firstTrade){
 const coin=['BTC-USD','ETH-USD'].includes(ticker)
 const health=historyHealth(rows,firstTrade,coin)
 if(!coin&&ticker!=='SPY'&&rows.at(-1)?.usStock&&fs.existsSync(cacheDir+'history-SPY.json')){
  try{
   const reference=JSON.parse(fs.readFileSync(cacheDir+'history-SPY.json')).value
   const dates=new Set(rows.map(b=>b.date))
   health.missingSessions=reference.filter(b=>b.date>health.start&&b.date<health.end&&!dates.has(b.date)).map(b=>b.date)
   health.comparedFrom=reference[0]?.date
  }catch{}
 }
 return health
}
async function daily(ticker,saved,repair){
 const now=Date.now()
 const old=saved?.value||[]
 const recent=!repair&&now-Date.parse(saved?.checked)<dayMs&&now-Date.parse(old.at(-1)?.date)<14*dayMs
 const path='v8/finance/chart/'+ticker+'?interval=1d&'
 const urls=[yahoo+path+'range='+(recent?'1mo':'10y'),'https://query2.finance.yahoo.com/'+path+'period1='+Math.floor((now-3653*dayMs)/1000)+'&period2='+Math.floor(now/1000)]
 let best,issue
 for(const url of urls){
  try{
   const feed=await read(url,60000)
   const chart=feed.chart.result[0],q=chart.indicators.quote[0]
   const bars=chart.timestamp.map((ts,i)=>({asOf:new Date((i===chart.timestamp.length-1&&chart.meta.regularMarketTime||ts)*1000).toISOString(),date:new Date(ts*1000).toISOString().slice(0,10),o:q.open[i],c:q.close[i],h:q.high[i],l:q.low[i],v:q.volume[i]})).filter(b=>[b.o,b.c,b.h,b.l].every(Number.isFinite))
   if(!bars.length)throw Error('Missing daily bars')
   const m=chart.meta
   if(m.symbol!==ticker||m.currency!=='USD')throw Error('Unexpected symbol or currency')
   bars.at(-1).usStock=!!(m.regularMarketTime&&m.symbol===ticker&&m.currency==='USD'&&m.exchangeTimezoneName==='America/New_York'&&['EQUITY','ETF'].includes(m.instrumentType))

   const firstTrade=m.firstTradeDate>0?new Date(m.firstTradeDate*1000).toISOString().slice(0,10):saved?.health?.firstTrade
   const rows=combineBars(best?.value||old,bars).filter(b=>now-Date.parse(b.date)<3660*dayMs)
   const health=coverageFor(ticker,rows,firstTrade)
   const result={health,value:studies(rows),checked:recent&&url===urls[0]?saved.checked:new Date(now).toISOString(),source:new URL(url).hostname}
   if(!best||health.end>best.health.end||health.end===best.health.end&&rows.length>best.value.length)best=result
   if(recent||!(health.short||health.stale||health.gaps.length||health.missingSessions?.length))break
  }catch(e){issue=e}
 }
 if(!best)throw issue
 return best
}
export async function research(kind,ticker,online,repair=false){
 if(!['capitalization','asset','filingPrices','fourHour','history','news','earnings','discover','events','minutes'].includes(kind)||!/^[A-Z][A-Z0-9-]{0,12}$/.test(ticker))throw Error('Invalid research request')
 const path=cacheDir+kind+'-'+ticker+'.json'
 const saved=fs.existsSync(path)?JSON.parse(fs.readFileSync(path,'utf8')):null
 if(online){
  try{
   const data=kind==='history'?await daily(ticker,saved,repair):{value:await researchData(kind,ticker)}
   if(kind==='history'&&fs.existsSync(path)){
    const current=JSON.parse(fs.readFileSync(path,'utf8'))
    if(current.updated!==saved?.updated){
     if(current.value.at(-1).asOf>data.value.at(-1).asOf)return current
     data.value=studies(combineBars(current.value,data.value))
     data.health=coverageFor(ticker,data.value,data.health.firstTrade)
    }
   }
   if(kind==='filingPrices'&&saved&&(data.value.bars.length<saved.value.bars.length*.9||data.value.bars.at(-1).date<saved.value.bars.at(-1).date))throw Error('Short price response')
   if(kind==='fourHour'&&saved&&(data.value.at(-1).date<saved.value.at(-1).date||data.value.length<saved.value.length*.9))throw Error('Short hourly feed')
   data.updated=new Date().toISOString()
   fs.writeFileSync(path+'.tmp',JSON.stringify(data))
   fs.renameSync(path+'.tmp',path)
   return data
  }catch(e){if(!saved)throw Error(kind+' unavailable · '+e.message)}
 }
 if(!saved)throw Error('No saved '+kind+'. Enable online data.')
 if(kind==='history')saved.health=coverageFor(ticker,saved.value,saved.health?.firstTrade)
 return {...saved,cached:true,failed:!!online}
}
