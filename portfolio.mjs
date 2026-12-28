import {cacheDir} from './locations.mjs'
import fs from 'node:fs'
import {randomUUID} from 'node:crypto'
import {research} from './market.mjs'
import {setTimeout as sleep} from 'node:timers/promises'

const funds=['SPY','QQQ']
const crypto=t=>t==='BTC-USD'||t==='ETH-USD'
const valid=t=>typeof t==='string'&&/^[A-Z][A-Z0-9-]{0,12}$/.test(t)
const round=n=>Math.round(n*1e8)/1e8
const sum=(a,k)=>a.reduce((n,v)=>n+v[k],0)
const today=()=>new Date().toISOString().slice(0,10)
const amount=n=>Number.isFinite(n)&&n>=0&&n<=1e10
export function clean(input){
 const {ticker,type,date,qty,price,fee,note}=input
 if(!valid(ticker)||!['Buy','Sell','Dividend','Note'].includes(type))throw Error('Choose a transaction type and a valid ticker.')
 if(!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||date>today())throw Error('Enter a valid date through today (UTC).')
 if(typeof note!=='string'||note.length>1600||(type==='Note'&&!note.trim()))throw Error('Add a journal entry up to 1,600 characters.')
 const trade=type==='Buy'||type==='Sell'
 if(trade&&(!amount(qty)||qty<1e-8||qty!==round(qty)||!amount(fee)))throw Error('Enter a positive quantity with at most 8 decimal places and a nonnegative fee.')
 if(type!=='Note'&&(!amount(price)||price<=0))throw Error('Enter a positive price or dividend.')
 if(type==='Dividend'&&crypto(ticker))throw Error('Cash dividends are for stocks and funds.')
 if(trade&&qty*price>1e12)throw Error('Trade value exceeds the ledger limit.')
 return {ticker,type,date,qty:trade?qty:0,price:type==='Note'?0:price,fee:trade?fee:0,note:note.trim()}
}
function state(){return {cash:0,contributed:0,holdings:new Map()}}
function apply(s,e){
 const {ticker,type,price,qty,fee}=e
 if(type==='Note')return 0
 const h=s.holdings.get(ticker)||{ticker,qty:0,basis:0,realized:0,dividends:0}
 s.holdings.set(ticker,h)
 if(type==='Buy'){
  const cost=qty*price+fee
  h.qty=round(h.qty+qty);h.basis+=cost
  const added=Math.max(0,cost-s.cash)
  s.cash=Math.max(0,s.cash-cost);s.contributed+=added
  return added
 }
 if(type==='Sell'){
  if(qty>h.qty)throw Error(ticker+' · Sale exceeds recorded holdings on '+e.date+'. Check earlier transactions.')
  const proceeds=price*qty-fee
  if(proceeds<0)throw Error('Fee exceeds sale proceeds.')
  const basis=h.basis*(qty/h.qty)
  h.realized+=proceeds-basis;h.qty=round(h.qty-qty);h.basis=h.qty?h.basis-basis:0
  s.cash+=proceeds
 }else{h.dividends+=price;s.cash+=price}
 return 0
}
function order(entries){return [...entries].sort((a,b)=>a.date.localeCompare(b.date))}
export function calculate(entries,feeds,sectors={}){
 const s=state(),dates=new Map(),prices=new Map(),curve=[]
 const ledger=order(entries)
 for(const e of ledger){
  if(!dates.has(e.date))dates.set(e.date,{events:[],bars:[]})
  dates.get(e.date).events.push(e)
 }
 const start=ledger.find(e=>e.type!=='Note')?.date
 const indices=funds.map(t=>({t,units:0,cash:0,covered:!!start&&feeds[t]?.[0]?.date<=start}))
 const floor=Object.values(feeds).flatMap(b=>b.length?[b[0].date]:[]).sort()[0]
 for(const [t,bars] of Object.entries(feeds))for(const bar of bars){
  if(!start||bar.date<start||!(bar.c>0))continue
  if(!dates.has(bar.date))dates.set(bar.date,{events:[],bars:[]})
  dates.get(bar.date).bars.push([t,bar])
 }
 for(const date of [...dates.keys()].sort()){
  const {events,bars}=dates.get(date)
  for(const e of events){
   const added=apply(s,e)
   for(const f of indices)f.cash+=added
   if(e.type==='Buy'&&!prices.has(e.ticker))prices.set(e.ticker,{date,c:e.price,manual:true})
  }
  for(const [t,bar] of bars)prices.set(t,bar)
  if(!s.contributed||!floor||date<floor)continue
  let value=s.cash
  for(const h of s.holdings.values())if(h.qty)value+=h.qty*prices.get(h.ticker).c
  const point={date,grace:round(value-s.contributed)||0}
  for(const f of indices){
   const b=prices.get(f.t)
   if(!f.covered||!b?.adj)continue
   if(b.date===date){f.units+=f.cash/b.adj;f.cash=0}
   point[f.t]=round(f.cash+f.units*b.adj-s.contributed)||0
  }
  if(![...s.holdings.values()].some(h=>h.qty&&prices.get(h.ticker)?.manual))curve.push(point)
 }
 const holdings=[...s.holdings.values()].map(h=>{
  const b=prices.get(h.ticker),price=b&&!b.manual?b.c:null
  const value=!h.qty?0:price===null?null:price*h.qty
  return {...h,avg:h.qty?h.basis/h.qty:0,price,date:price?b.date:null,value,unrealized:value===null?null:value-h.basis,sector:crypto(h.ticker)?'Crypto':funds.includes(h.ticker)?'Index funds':sectors[h.ticker]||'Unclassified'}
 })
 const complete=holdings.every(h=>h.value!==null)
 const total=complete?sum(holdings,'value')+s.cash:null
 const weights=new Map()
 for(const h of holdings)if(h.qty&&total){h.weight=100*h.value/total;weights.set(h.sector,(weights.get(h.sector)||0)+h.weight)}
 const allocation=[...weights].map(([name,weight])=>({name,weight}))
 if(s.cash&&total)allocation.push({name:'Cash',weight:100*s.cash/total})
 allocation.sort((a,b)=>b.weight-a.weight)
 return {total,cash:s.cash,contributed:s.contributed,realized:sum(holdings,'realized'),dividends:sum(holdings,'dividends'),unrealized:complete?sum(holdings,'unrealized'):null,
  pnl:complete?total-s.contributed:null,holdings,allocation,curve:curve.filter((p,i)=>i%Math.max(1,Math.ceil(curve.length/600))===0||i===curve.length-1)}
}
export function change(book,{revision,operation,id,entry}){
 if(revision!==book.revision)throw Error('Another window updated the ledger. Reload before editing.')
 const entries=book.entries.slice()
 const i=entries.findIndex(r=>r.id===id)
 if(operation==='add')entries.push({...clean(entry),id:randomUUID()})
 else if(i<0)throw Error('Transaction not found.')
 else if(operation==='delete')entries.splice(i,1)
 else if(operation==='edit')entries[i]={...clean(entry),id}
 else throw Error('Unsupported operation.')
 const check=state()
 for(const e of order(entries))apply(check,e)
 return {entries,revision:revision+1}
}
function cached(path){try{return JSON.parse(fs.readFileSync(path,'utf8'))}catch{return null}}
export function priceWarnings(t,entries,last,splitDates,now=Date.now()){
 const warnings=[]
 if(last&&now-Date.parse(last)>(crypto(t)?2:5)*86400000)warnings.push(t+' · stale price from '+last)
 const buys=entries.filter(e=>e.ticker===t&&e.type==='Buy')
 const dates=[...new Set(splitDates)].filter(d=>buys.some(b=>b.date<d)&&Date.parse(d)<=now).sort()
 if(dates.length)warnings.push(t+' · split on '+dates.join(', ')+'. Verify share counts and cost basis. Transactions are not auto-adjusted.')
 return warnings
}
export async function portfolio(request,store){
 let book=store.ledger()
 if(request.operation){
  book=change(book,request)
  store.saveBook(book)
 }
 const names=[...new Set(book.entries.filter(e=>e.type!=='Note').map(e=>e.ticker))]
 const feeds={},sectors={},issues=[]
 for(const t of names.length?new Set([...names,...funds]):[]){
  const path=cacheDir+'asset-'+t+'.json'
  let data=cached(path)
  if(request.refresh===true){
   try{
    const fresh=await research('asset',t,true)
    if(fresh.cached)issues.push(t+' · refresh failed, using saved prices')
    data=fresh
    await sleep(280)
   }catch{issues.push(t+' · price feed unavailable')}
  }
  let values=data?.value?.bars||[]
  sectors[t]=data?.value?.sector
  const daily=cached(cacheDir+'history-'+t+'.json')
  if(!values.length&&daily)values=daily.value.map(({date,c})=>({date,c}))
  else if(daily&&daily.updated>data?.updated&&!funds.includes(t)){
   const b=daily.value.at(-1)
   if(b?.c>0&&b.date>=values.at(-1)?.date)values=[...values.filter(v=>v.date!==b.date),{date:b.date,c:b.c}]
  }
  if(!values.length)issues.push(t+' · missing prices')
  else if(book.entries.some(e=>e.type==='Buy'&&e.ticker===t&&e.date<values[0].date))issues.push(t+' · partial price history')
  const events=cached(cacheDir+'events-'+t+'.json')?.value||[]
  const splits=[...(data?.value?.splitDates||[]),...events.filter(e=>e.code==='S').map(e=>e.date)]
  issues.push(...priceWarnings(t,book.entries,values.at(-1)?.date,splits))
  feeds[t]=values
 }
 return {...book,...calculate(book.entries,feeds,sectors),issues}
}
