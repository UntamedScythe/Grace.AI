function alertEngine(){
 const defaults={patterns:true,fastPatterns:false,breakout:false,squeeze:false,interval:15,morning:'08:00',quietFrom:'22:00',quietTo:'07:00',desktop:false,filings:false,headlines:false,deals:true,earnings:true,portfolio:true,volume:true,moves:true,discover:true,lead:7,vol:2,move:5,weight:25,loss:10}
 const names={price:'Price $',rsi:'RSI 14',rvol:'Relative volume ×',macd:'MACD minus signal',move:'Daily change %',ma20:'Gap to SMA 20 %',ma50:'Gap to SMA 50 %',ma200:'Gap to SMA 200 %',fib:'Fibonacci price $',bandPct:'Bollinger position %',bandWidth:'Bollinger width %',tight:'Band width percentile',atr:'ATR 14 $',relative:'20-day return vs SPY (pp)',adx:'ADX 14',stoch:'Stochastic RSI %',obv:'On-balance volume',ema9:'Gap to EMA 9 %',ema21:'Gap to EMA 21 %',ema50:'Gap to EMA 50 %',ema200:'Gap to EMA 200 %',vwap:'Gap to rolling VWAP 20 %'}
 const dateKey=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
 const clock=d=>String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')
 function quiet(c,d){
  const t=clock(d),a=c.quietFrom,b=c.quietTo
  return a===b?false:a<b?t>=a&&t<b:t>=a||t<b
 }
 const num=v=>Number.isFinite(v)?v.toLocaleString('en-US',{maximumFractionDigits:2}):'—'
 const isFresh=(date,now,hours)=>{const age=now-Date.parse(date);return age>=-60000&&age<hours*3600000}
 function values(b,prev){
  const v={...b.tech,price:b.c,fib:b.c,rsi:b.rsi,rvol:b.rvol,macd:Number.isFinite(b.macd)&&Number.isFinite(b.signal)?b.macd-b.signal:null,move:prev?.c>0?(b.c/prev.c-1)*100:null}
  for(const k of ['ma20','ma50','ma200'])v[k]=b[k]>0?(b.c/b[k]-1)*100:null
  return v
 }
 function evaluate(state,input,now=new Date()){
  const c=state.settings,day=dateKey(now),at=now.toISOString(),hits=[],moves=[],upcoming=[],unavailable=[]
  const seen=new Set(state.items.map(e=>e.key))
  function push(key,kind,ticker,text,source,asOf,url){
   if(seen.has(key))return
   seen.add(key);hits.push({key,kind,ticker,text,source,asOf,url,at,read:false})
  }
  const volumes=[],opportunities=[]
  for(const {ticker:t,news,hist,event,filings,setups=[]} of input.samples){
   const b=hist?.value?.at(-1),when=b?.asOf||b?.date
   const coin=['BTC-USD','ETH-USD'].includes(t)
   const tracked=input.focus.includes(t)
   const url='https://finance.yahoo.com/quote/'+t
   if(!b||hist.cached||!isFresh(when,now,coin?36:108)){
    if(tracked)unavailable.push(t)
   }else{
    const v=values(b,hist.value.at(-2))
    if(tracked){
     if(Number.isFinite(v.move))moves.push({t,move:v.move,asOf:b.date})
     if(c.moves&&Math.abs(v.move)>=c.move)push('move'+t+b.date,'Move',t,'Daily change '+num(v.move)+'%','Yahoo Finance',when,url)
     if(c.volume&&v.rvol>=c.vol){
      volumes.push(t+' '+num(v.rvol)+'×')
      push('vol'+t+b.date,'Volume',t,num(v.rvol)+'× prior 20-day average','Yahoo Finance',when,url)
     }
    }
    for(const r of state.rules.filter(r=>r.enabled&&r.ticker===t)){
     const value=v[r.metric]
     if(!Number.isFinite(value))continue
     const active=r.side==='above'?value>=r.level:value<=r.level
     if(active&&!r.active){
      r.trigger=(r.trigger||0)+1
      push('rule'+r.id+':'+r.trigger,'Rule',t,(r.label||names[r.metric])+' '+num(value)+' · '+(r.side==='above'?'≥ ':'≤ ')+num(r.level),'Yahoo Finance',when,url)
     }
     r.active=active;r.checked=at;r.value=value;r.asOf=when
    }
   }
   if(tracked&&c.patterns!==false&&b&&!hist.cached&&isFresh(when,now,coin?36:108))for(const setup of setups){
    if(!isFresh(setup.date,now,setup.frame==='week'?240:setup.frame==='minute'?1:coin?60:120))continue
    if(setup.frame==='minute'&&!c.fastPatterns)continue
    const key='pattern:'+t+':'+setup.frame+':'+setup.date+':'+setup.dir
    if(seen.has(key))continue
    push(key,setup.dir>0?'Bullish setup':'Bearish setup',t,setup.text,'Yahoo · completed bar',setup.date,url)
    hits.at(-1).frame=setup.frame
   }
   if(tracked&&c.breakout&&b?.tech?.breakout&&!hist.cached&&isFresh(when,now,coin?36:108)&&b.rvol>=c.vol)push('bandbreak'+t+b.date,'Band breakout',t,'Outside '+b.tech.breakout+' band after a squeeze · '+num(b.rvol)+'× volume · RSI '+num(b.rsi)+' · session may be incomplete','Yahoo daily',when,url)
   if(tracked&&c.squeeze&&b&&!hist.cached&&isFresh(when,now,coin?36:108)&&b.tech?.tight<=10)push('squeeze'+t+b.date,'Squeeze',t,'Bollinger width in bottom 10% of 126 sessions · '+num(b.tech.bandWidth)+'% wide · direction unknown','Yahoo daily',when,url)
   if(!tracked)continue
   if(c.earnings&&event&&!event.cached){
    const d=event.value.date,days=(Date.parse(d)-Date.parse(day))/86400000
    if(days>=0&&days<=c.lead){
     upcoming.push(t+' '+d)
     push('eps'+t+d,'Earnings',t,'Estimated report '+d+(event.value.forecast?' · EPS '+event.value.forecast:''),'Nasdaq · estimate',event.updated,'https://www.nasdaq.com/market-activity/stocks/'+t+'/earnings')
    }
   }
   if(news&&!news.cached)for(const n of news.value){
    const date=n.published||n.date
    if(!isFresh(date,now,n.published?24:36))continue
    const deal=/\b(merger|acquisition|buyout|takeover|acquire[sd]?|tender offer|spin-off)\b/i.test(n.title)
    if(c.headlines||(c.deals&&deal))push('news'+n.url,deal?'Possible deal':'Headline',t,n.title+' · Verify relevance',n.publisher,date,n.url)
   }
   if(c.filings)for(const f of filings||[]){
    if(isFresh(f.accepted||f.date,now,72))push('sec'+f.accession,'Filing',t,f.form+' filed '+f.date+(f.items?' · Items '+f.items:''),'SEC EDGAR',f.accepted||f.date,f.url)
   }
  }
  const risks=[]
  if(c.portfolio)for(const h of input.portfolio?.holdings||[]){
   if(!(h.qty>0&&h.price>0&&h.avg>0)||!isFresh(h.date,now,['BTC-USD','ETH-USD'].includes(h.ticker)?48:120))continue
   const change=100*(h.price/h.avg-1)
   const reason=[]
   if(h.weight>=c.weight)reason.push(num(h.weight)+'% weight')
   if(change<=-c.loss)reason.push(num(change)+'% vs average cost')
   if(reason.length){
    risks.push(h.ticker+' '+reason.join(', '))
    push('risk'+h.ticker+day,'Portfolio',h.ticker,reason.join(' · '),'Manual ledger + Yahoo Finance',h.date)
   }
  }
  if(c.discover)for(const r of (input.discover||[]).filter(r=>!input.focus.includes(r.ticker)&&r.ratio>=c.vol&&isFresh(r.date,now,108)).slice(0,4)){
   opportunities.push(r.ticker+' '+num(r.ratio)+'×')
   push('idea'+r.ticker+r.date,'Discovery',r.ticker,num(r.ratio)+'× 3-month volume · outside your list','Yahoo most active',r.date,'https://finance.yahoo.com/quote/'+r.ticker)
  }
  for(const h of [...hits,...state.items]){
   if(!['Discovery','Volume'].includes(h.kind)||h.context?.length)continue
   const sample=input.samples.find(r=>r.ticker===h.ticker)
   if(!sample)continue
   const near=d=>Math.abs(Date.parse(d)-Date.parse(h.asOf.slice(0,10)))<=86400000
   const context=[]
   for(const f of c.filings&&sample.filings||[])if(near(f.date))context.push({date:f.date,title:'SEC '+f.form,url:f.url})
   for(const n of sample.news?.value||[]){
    if(near(n.date)&&(n.related?.includes(h.ticker)||n.title.toUpperCase().split(/[^A-Z0-9-]+/).includes(h.ticker)))context.push({date:n.date,title:n.title,url:n.url})
   }
   h.context=context.slice(0,3)
  }
  const flags=hits.filter(h=>['Possible deal','Filing','Headline'].includes(h.kind))
  const latest=[...flags,...state.items.filter(h=>['Possible deal','Filing','Headline'].includes(h.kind)&&isFresh(h.at,now,24))]
  const book=input.portfolio
  const holdings=book?.holdings?.filter(h=>h.qty>0)||[]
  const priced=holdings.every(h=>h.date&&isFresh(h.date,now,['BTC-USD','ETH-USD'].includes(h.ticker)?48:120))
  const money=n=>n.toLocaleString('en-US',{style:'currency',currency:'USD'})
  const overview=holdings.length?(priced&&Number.isFinite(book.total)&&Number.isFinite(book.pnl)?money(book.total)+' total · '+money(book.pnl)+' gain/loss since contributions · oldest bar '+holdings.map(h=>h.date).sort()[0]:'Prices incomplete or stale. Refresh the portfolio for current totals.'):''
  const lines=[
   ['Your portfolio',overview],
   ['Biggest moves',moves.sort((a,b)=>Math.abs(b.move)-Math.abs(a.move)).slice(0,4).map(m=>m.t+' '+num(m.move)+'% ('+m.asOf+')').join(' · ')],
   ['Earnings ahead',upcoming.join(' · ')],['Portfolio review',risks.join(' · ')],['Unusual volume',volumes.join(' · ')],
   ['Outside the list',opportunities.join(' · ')],['News and filings',latest.slice(0,3).map(h=>h.ticker+' · '+h.text).join(' / ')],
   ['Data gaps',unavailable.length?'No fresh price for '+unavailable.join(', '):'']
  ].filter(pair=>pair[1])
  state.last={at,checked:input.focus.length-unavailable.length,total:input.focus.length,gaps:unavailable,errors:input.errors||[]}
  if(input.manual||state.brief?.day===day||clock(now)>=c.morning){
   const announce=!input.manual&&state.brief?.day!==day
   state.brief={day,at,lines,focus:input.focus,report:dailyReport(input,c,now,day,overview,unavailable)}
   if(announce)push('brief'+day,'Briefing','','Your daily research briefing is ready','Grace',at)
  }
  state.items=[...hits.reverse(),...state.items].slice(0,300)
  return hits
 }
 return {defaults,names,quiet,clock,dateKey,evaluate,values}
}

function dailyReport(input,c,now,day,overview,absent){
 const fresh=(date,hours)=>{const age=now-Date.parse(date);return age>=-60000&&age<hours*3600000}
 const sources=new Map(input.samples.map(s=>[s.ticker,s]))
 const holdings=new Map((input.portfolio?.holdings||[]).filter(h=>h.qty>0).map(h=>[h.ticker,h]))
 const rows=input.focus.map(t=>{
  const {hist,news,filings,event,setups=[]}=sources.get(t)||{},h=holdings.get(t)
  const b=absent.includes(t)?null:hist?.value?.at(-1),prev=hist?.value?.at(-2)
  const change=b?.c>0&&prev?.c>0?100*(b.c/prev.c-1):null
  const cost=b?.c>0&&h?.avg>0?100*(b.c/h.avg-1):null
  const weight=h&&b&&h.date===b.date?h.weight:null
  const row={t,held:!!h,date:b?.date,price:b?.c,change,volume:b?.rvol,cost,weight,
   risk:!!(c.portfolio&&h&&((cost!=null&&cost<=-c.loss)||(weight!=null&&weight>=c.weight))),
   newsMissing:!news||!!news.cached,stories:[],technical:[]}
  if(!row.newsMissing){
   const seen=new Set()
   for(const n of [...news.value].sort((a,b)=>Date.parse(b.published||b.date)-Date.parse(a.published||a.date))){
    const date=n.published||n.date
    if(!fresh(date,72)||!/^https:\/\//i.test(n.url)||!n.title||seen.has(n.url))continue
    const tagged=n.related?.includes(t)||n.title.toUpperCase().split(/[^A-Z0-9-]+/).includes(t)
    if(n.related?.length&&!tagged)continue
    seen.add(n.url)
    row.stories.push({date,title:n.title.slice(0,300),publisher:n.publisher||'Yahoo Finance',url:n.url,tagged:!!tagged})
    if(row.stories.length===3)break
   }
  }
  if(c.filings)for(const f of filings||[]){
   const date=f.accepted||f.date
   if(fresh(date,72)&&/^https:\/\//i.test(f.url))row.stories.unshift({date,title:f.form+' filed '+f.date,publisher:'SEC EDGAR',url:f.url,tagged:true})
  }
  if(c.earnings&&event&&!event.cached){
   const date=event.value.date,days=(Date.parse(date)-Date.parse(day))/86400000
   if(days>=0&&days<=c.lead)row.earnings=date
  }
  if(b&&c.patterns!==false)for(const s of setups){
   if(['day','week'].includes(s.frame)&&fresh(s.date,s.frame==='week'?240:/-USD$/.test(t)?60:120))
    row.technical.push({frame:s.frame,asOf:s.date,text:s.text,dir:s.dir})
  }
  if(b&&c.breakout&&b.tech?.breakout&&b.rvol>=c.vol)row.technical.push({asOf:b.date,text:'Outside '+b.tech.breakout+' band after squeeze · session may be incomplete'})
  if(b&&c.squeeze&&Number.isFinite(b.tech?.tight)&&b.tech.tight<=10)row.technical.push({asOf:b.date,text:'Band width in bottom 10% · direction unknown'})
  return row
 })
 const outside=c.discover?(input.discover||[]).filter(r=>!input.focus.includes(r.ticker)&&r.ratio>=c.vol&&fresh(r.date,108)).slice(0,4).map(({ticker:t,ratio,date})=>({t,ratio,date})):[]
 return {rows,outside,overview,move:c.move,vol:c.vol,lead:c.lead,errors:input.errors||[],missingBook:input.errors?.includes('Portfolio')||false}
}
