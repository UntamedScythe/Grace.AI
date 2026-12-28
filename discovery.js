function bandVote(p,b){
 if(![p?.upper,p?.lower,p?.ma20,b.upper,b.lower,b.ma20].every(Number.isFinite))return [null,'Needs 21 bars']
 const up=b.c>p.c&&b.c>b.o,down=b.c<p.c&&b.c<b.o
 if(b.rvol>=1.5){
  if(up&&b.c>b.upper&&p.c<=p.upper)return [1,'Upper breakout with high volume']
  if(down&&b.c<b.lower&&p.c>=p.lower)return [-1,'Lower breakdown with high volume']
 }
 if(b.c>b.lower&&b.c<b.upper){
  if(up&&p.l<=p.lower&&b.c>p.h)return [1,'Lower rejection confirmed above prior high']
  if(down&&p.h>=p.upper&&b.c<p.l)return [-1,'Upper rejection confirmed below prior low']
  if(up&&p.c<=p.ma20&&b.c>b.ma20&&b.ma20>p.ma20)return [1,'Reclaimed rising middle band']
  if(down&&p.c>=p.ma20&&b.c<b.ma20&&b.ma20<p.ma20)return [-1,'Lost falling middle band']
 }
 return [0,b.tight<=10?'Squeeze · direction unconfirmed':'No confirmed band signal']
}
function technicalRank(raw,spy,now=new Date(),frame='day',coin=false,days=60){
 const a=technicals(raw,frame,frame==='week'?groupCandles(spy,frame):spy)
 const last=completedIndex(a,frame,coin,now)
 if(last<49)return {issue:'Fewer than 50 completed bars'}
 const setup=patternMath.analyze(a.slice(0,last+1),last)
 const history=[]
 for(let i=Math.max(49,last-9);i<=last;i++)history.push(scoreBar(a,i,setup,days))
 const result=history.at(-1)
 for(const [k,v] of result.evidence.entries()){
  let n=1
  while(n<history.length&&history.at(-1-n).evidence[k].dir===v.dir)n++
  if(v.dir)v.age=history.length===1?'first available':n===history.length?n+'+ bars':n===1?'new this bar':n+' bars'
 }
 const before=history.at(-2)
 result.delta=before?result.bull-before.bull:null
 result.history=history.map(({date,bull,bear,missing})=>({date,bull,bear,missing}))
 return result
}
function scoreBar(a,i,setup,days){
 const b=a[i]
 const evidence=[]
 const vote=(label,dir,text)=>evidence.push({label,dir,text})
 const number=n=>Number(n.toFixed(2))
 const events=setup.events.filter(e=>!e.developing&&e.known<=i&&e.known>=i-2)
 function direction(family){
  const matches=events.filter(e=>e.family===family&&e.dir)
  const last=matches.filter(e=>e.known===matches.at(-1)?.known)
  const sign=new Set(last.map(e=>e.dir))
  return {dir:sign.size===1?last[0].dir:0,text:last.length?last.map(e=>e.name).join(', ')+' · '+last[0].knownDate:'No directional pattern in three bars'}
 }
 const trend=b.ma200>0?b.c>b.ma50&&b.ma50>b.ma200?1:b.c<b.ma50&&b.ma50<b.ma200?-1:0:null
 vote('Trend',trend,trend===null?'Needs 200 bars':trend===1?'Price > 50 SMA > 200 SMA':trend===-1?'Price < 50 SMA < 200 SMA':'Mixed price and moving averages')
 const rsi=direction('RSI')
 vote('RSI',rsi.dir||(b.rsi>=50&&b.rsi<70?1:b.rsi<40?-1:0),number(b.rsi)+(rsi.dir?' · '+rsi.text:b.rsi>=70?' · extended':''))
 vote('MACD',Math.sign(b.macd-b.signal),'MACD minus signal '+number(b.macd-b.signal))
 vote('Volume',!Number.isFinite(b.rvol)?null:b.rvol>=1.5?Math.sign(b.c-a[i-1].c):0,Number.isFinite(b.rvol)?number(b.rvol)+'× prior 20 bars · '+(b.c>a[i-1].c?'up':b.c<a[i-1].c?'down':'flat'):'No volume comparison')
 vote('Relative strength',Number.isFinite(b.relative)?Math.sign(b.relative):null,Number.isFinite(b.relative)?number(b.relative)+' pp vs SPY over 20 bars':'No matching SPY dates')
 const c=direction('Candle')
 vote('Candles',c.dir,c.text)
 const anchors=days?patternMath.major(a,i,setup.pivots,days):setup.pivots.filter(p=>p.i+2<i)
 const levels=patternMath.fib(a,i,anchors)
 const fib=levels.find(f=>f.dir&&f.touch&&!f.near)
 vote('Fibonacci',fib?.dir??(levels.length?0:null),fib?fib.ratio+' '+fib.kind+' at '+number(fib.price)+' · '+fib.check:levels.length?'No clear reaction':'No confirmed swing')
 const past=a.slice(i-20,i)
 vote('Breakout',b.c>Math.max(...past.map(x=>x.h))?1:b.c<Math.min(...past.map(x=>x.l))?-1:0,'Close vs prior 20-bar range '+number(Math.min(...past.map(x=>x.l)))+' – '+number(Math.max(...past.map(x=>x.h))))
 vote('Bollinger Bands',...bandVote(a[i-1],b))
 return {date:b.date,levels:levels.filter(f=>f.kind==='Retracement').map(f=>({ratio:f.ratio,price:f.price})),evidence,bull:evidence.filter(x=>x.dir===1).length,bear:evidence.filter(x=>x.dir===-1).length,missing:evidence.filter(x=>x.dir===null).length}
}
function rankOrder(a,b){
 return b.score.bull-a.score.bull||a.score.bear-b.score.bear||a.score.missing-b.score.missing||a.ticker.localeCompare(b.ticker)
}
let rankRun=0,rankSource=null,rankResults=new Map(),rankDone=false,rankOnline=false,rankVisible=false
function rankList(force=false){
 if(!candidates.length)return
 const online=$('online').checked
 if(force||rankSource!==candidates||rankOnline!==online){
  rankSource=candidates;rankOnline=online;rankResults=new Map();rankDone=false
  const run=++rankRun
  const valid=()=>run===rankRun&&rankSource===candidates&&online===$('online').checked
  const stocks=candidates.filter(c=>!symbols.includes(c.ticker))
  ;(async()=>{
   const spy=await query('history','SPY').catch(()=>null)
   for(const r of stocks){
    if(!valid())return
    try{
     const h=await query('history',r.ticker)
     if(!valid())return
     const s=technicalRank(h.value,spy?.value||[])
     rankResults.set(r.ticker,{...s,cached:!!h.cached})
    }catch{if(valid())rankResults.set(r.ticker,{issue:'History unavailable'})}
    if(valid()&&$('rank').value==='signals'&&rankResults.size%5===0)showRanks()
    if(online)await new Promise(resolve=>setTimeout(resolve,360))
   }
   if(valid()){rankDone=true;if($('rank').value==='signals')showRanks()}
  })()
 }
 showRanks()
}
function showRanks(){
 const box=$('picks'),open=new Set([...box.querySelectorAll('details[open]')].map(el=>el.dataset.ticker))
 const pool=candidates.filter(r=>!symbols.includes(r.ticker)),rows=pool.filter(category).map(r=>({...r,score:rankResults.get(r.ticker)}))
 const latest=pool.map(r=>rankResults.get(r.ticker)?.date).filter(Boolean).sort().at(-1)
 const comparable=r=>r.score?.date&&r.score.date===latest&&Date.now()-Date.parse(latest)<6*86400000
 const sorted=rows.filter(comparable).sort(rankOrder),rest=rows.filter(r=>!comparable(r))
 const pos=box.scrollTop
 box.replaceChildren()
 $('rankStatus').textContent=(rankDone?'Completed':'Checking '+rankResults.size+'/'+pool.length)+' · '+sorted.length+' ranked'+(latest?' · bars through '+latest:'')+' · '+rest.length+' unranked'
 for(const [i,r] of [...sorted,...rest].entries()){
  const el=element('div'),s=r.score,ok=comparable(r)
  el.className='rankRow'
  const head=element('div'),name=act(r.ticker,()=>openSignal(r.ticker))
  head.append(element('small',ok?'#'+(i+1):'—'),name,element('span',r.name||r.ticker),element('span',pct(r.day)),watchButton(r.ticker))
  el.append(head)
  if(ok){
   const g=element('details'),sum=element('summary')
   g.dataset.ticker=r.ticker;g.open=open.has(r.ticker)
   sum.append(element('strong',s.bull+' / 9 bullish'),element('span',' · '+s.bear+' bearish · '+(9-s.bull-s.bear-s.missing)+' neutral'+(s.missing?' · '+s.missing+' missing':'')+(s.cached?' · saved':'')))
   if(s.delta)sum.append(directionBadge(s.delta))
   g.append(sum,scoreStrip(s.history))
   for(const v of s.evidence){
    const line=element('div',(v.dir===1?'▲ ':v.dir===-1?'▼ ':v.dir===null?'? ':'– ')+v.label+' · '+v.text+(v.age?' · '+v.age:''))
    line.className=v.dir===1?'briefUp':v.dir===-1?'briefDown':'';g.append(line)
   }
   g.append(act('Ask Grace',()=>researchDraft(r.ticker,'Review '+r.ticker+' completed daily signals for '+s.date+'. Explain opposing evidence, correlation and invalidation. '+JSON.stringify({history:s.history,evidence:s.evidence}))))
   el.append(g)
  }else el.append(element('small',s?.issue||(s?.date?'Older data · '+s.date:'Waiting for history')))
  box.append(el)
 }
 if(!rows.length)box.textContent='No matches in this category.'
 box.scrollTop=pos
}
function initDiscoveryRank(){
 const start=()=>{if($('rank').value==='signals'&&candidates.length)rankList()}
 window.addEventListener('hashchange',()=>{if(location.hash==='#ideas')start()})
 new IntersectionObserver(entries=>{rankVisible=entries[0].isIntersecting;if(rankVisible)start()}).observe($('ideas'))
 $('rescore').onclick=()=>rankList(true)
 $('online').addEventListener('change',()=>{if(rankVisible||location.hash==='#ideas')start()})
}

function directionBadge(n){
 const badge=element('span',n==null?'':n>0?' ↑ +'+n:n<0?' ↓ '+n:' · unchanged')
 badge.className=n>0?'briefUp':n<0?'briefDown':''
 return badge
}
function scoreStrip(history){
 const strip=element('div');strip.className='scoreStrip'
 for(const bar of history){
  const col=element('span',bar.bull+'')
  col.title=bar.date+' · '+bar.bull+' bullish · '+bar.bear+' bearish · '+bar.missing+' missing'
  col.setAttribute('aria-label',col.title)
  col.style.setProperty('--fill',bar.bull*100/9+'%')
  strip.append(col)
 }
 strip.append(element('small',history[0].date+' → '+history.at(-1).date))
 return strip
}
function fibMatches(frames){
 const hits=[]
 for(const [i,a] of frames.entries())for(const b of frames.slice(i+1)){
  if(a.stale||b.stale)continue
  for(const x of a.levels||[])for(const y of b.levels||[]){
   const gap=2*Math.abs(x.price-y.price)/(x.price+y.price)
   if(gap<=.005)hits.push({gap,a:a.name,b:b.name,x,y})
  }
 }
 return hits.sort((a,b)=>a.gap-b.gap)
}
let outlookRun=0,outlookState=null
async function loadOutlook(){
 const id=++outlookRun,ticker=selected,box=$('outlookBody')
 if(!$('outlook').open)return
 outlookState=null;box.textContent='Comparing completed bars…'
 if(!ticker||!series.length){box.textContent='Load daily history first.';return}
 const get=(kind,t)=>query(kind,t).catch(()=>null)
 const [four,spy,fastSpy]=await Promise.all([get('fourHour',ticker),get('history','SPY'),get('fourHour','SPY')])
 if(id!==outlookRun||ticker!==selected||!$('outlook').open)return
 box.replaceChildren()
 const days=patternPrefs.days??60,coin=isCoin(ticker),frames=[]
 const now=new Date()
 for(const [frame,name] of [['fourHour','4H'],['day','Daily'],['week','Weekly']]){
  const intraday=frame==='fourHour'
  const raw=intraday?four?.value:series
  const score=raw?technicalRank(raw,(intraday?fastSpy:spy)?.value||[],now,frame,coin,days):{issue:'No hourly prices · enable Auto research'}
  const row=element('details'),summary=element('summary',name+' · ')
  row.append(summary);box.append(row)
  if(score.issue){summary.append(score.issue);continue}
  const stale=now-Date.parse(score.date.slice(0,10))>(frame==='week'?12:coin?2:6)*86400000
  frames.push({name,stale,...score})
  const tilt=score.bull-score.bear
  const tag=element('strong',tilt>0?'Bullish':tilt<0?'Bearish':'Mixed')
  tag.className=tilt>0?'briefUp':tilt<0?'briefDown':''
  summary.append(tag,' · '+score.bull+'/9 bullish · '+score.bear+' bearish · '+score.missing+' missing',directionBadge(score.delta),' · '+score.date+(stale?' · stale':''))
  row.append(scoreStrip(score.history))
  for(const v of score.evidence){
   const line=element('div',(v.dir===1?'▲ ':v.dir===-1?'▼ ':v.dir===null?'? ':'– ')+v.label+' · '+v.text+(v.age?' · '+v.age:''))
   line.className=v.dir===1?'briefUp':v.dir===-1?'briefDown':'';row.append(line)
  }
 }
 const hits=fibMatches(frames).slice(0,5)
 box.append(element('b','Fib overlap · within 0.5%'))
 if(!hits.length)box.append(element('div','No matching retracements across available fresh intervals.'))
 for(const h of hits)box.append(element('div',h.a+' '+h.x.ratio+' '+usd(h.x.price)+' ↔ '+h.b+' '+h.y.ratio+' '+usd(h.y.price)))
 const summary={ticker,days,frames:frames.map(({name,date,bull,bear,missing,delta,stale})=>({name,date,bull,bear,missing,delta,stale})),hits}
 outlookState=summary
 box.append(element('small','Arrows show the change in bullish count since the prior bar. History is reconstructed from up to ten completed bars. Direction compares bullish and bearish counts. Fib uses '+(days?days+' calendar days':'the latest swing')+' without chart locks. Matching levels can share the same anchors. Discover always uses 60 days on daily bars.'))
 if(frames.length)box.append(act('Ask Grace',()=>researchDraft(ticker,'Compare completed intervals, changing signal counts, stale or missing evidence and shared Fibonacci levels. '+JSON.stringify(summary))))
}
