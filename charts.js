const advancedStyles={
 bands:['Bollinger 20','#68d9cf'],ema9:['EMA 9','#72e1a1'],ema21:['EMA 21','#f99e66'],ema50:['EMA 50','#a88aff'],ema200:['EMA 200','#ffc3df'],
 relative:['RS vs SPY','#76c6ff'],atr:['ATR 14','#ffd57a'],adx:['ADX 14','#ffb68f'],obv:['OBV','#84e6cb'],stoch:['Stoch RSI','#b59fff'],
 vwap:['VWAP 20','#ffee80'],cloud:['Ichimoku','#99bdff'],zones:['Auto levels','#ffd587'],year:['52W high / low','#99becb']
}
const emaHelp='Exponential moving average gives more weight to recent closes. Shorter periods respond faster but can whipsaw. Look for sustained trends.'
const studyHelp={
 bands:'20-bar SMA ± two population standard deviations. A touch alone cannot predict a reversal. Narrow bands flag quieter prices, without a direction.',
 ema9:emaHelp,ema21:emaHelp,ema50:emaHelp,ema200:emaHelp,
 relative:'20-bar price return minus SPY return in percentage points on matching dates. Positive means outperformance, even if both declined. Excludes dividends.',
 atr:'Wilder average true range in dollars over 14 bars, including gaps. Larger values mean more movement, not a direction.',
 adx:'Wilder trend strength over 14 bars. Above 25 can suggest a stronger trend in either direction. It can lag reversals.',
 obv:'On-balance volume adds volume on up closes and subtracts it on down closes. Look for divergence. The baseline depends on loaded history.',
 stoch:'Unsmoothed 14-bar position of RSI in its recent range. Above 80 or below 20 is extreme. Momentum can persist.',
 vwap:'Rolling 20-bar volume-weighted typical price from high, low and close. For a single session see Session VWAP below.',
 cloud:'Ichimoku conversion and base lines use 9 and 26 bars. The cloud uses 26 and 52 bars shifted forward 26. Above the cloud suggests strength. No projection past available candles.',
 zones:'Clusters of nearby swing highs or lows in view, confirmed by two bars on each side. Adjust the zone width in Indicators. Levels change when you pan.',
 year:'Highest high and lowest low in the 52 calendar weeks ending at the last visible candle. A high alone does not imply overvaluation.'
}
const techGuide={bandPct:'0 is the lower band, 100 the upper. Values can go outside the bands.',bandWidth:'Upper minus lower divided by SMA 20 as a percentage.',tight:'Percent of the last 126 valid widths narrower than this one. Try ≤ 10 for a squeeze.',...studyHelp}
for(const k of ['ema9','ema21','ema50','ema200','vwap'])techGuide[k]='Close relative to '+advancedStyles[k][0]+'. Zero means the lines meet.'
const extraPanes=['relative','atr','adx','obv','stoch']
let plotBars=[],chartFrame='day',chartLog=false,chartNews=[],eventRows=[],eventErrors=[],chartPeers=[],layouts=[],chartGeneration=0,spySeries=[],spyTask=null
const frameSize=()=>chartFrame==='fourHour'?(isCoin(selected)?1/8.7:.5):chartFrame==='day'?1:chartFrame==='week'?5:21
function viewSpan(){
 if([504,1260,2520].includes(span)&&plotBars.length){
  const edge=new Date(plotBars.at(-1).date)
  edge.setUTCFullYear(edge.getUTCFullYear()-span/252)
  const first=plotBars.findIndex(b=>b.date>=edge.toISOString().slice(0,10))
  if(first>=0)return plotBars.length-first
 }
 return Math.max(1,Math.round(span/frameSize()*(isCoin(selected)&&chartFrame==='day'?1.45:1)))
}
async function enrichScan(samples,valid){
 const need=alertBook.rules.some(r=>r.enabled&&r.metric==='relative')
 let spy=samples.find(s=>s.ticker==='SPY')?.hist
 if(need&&!spy&&valid())spy=await query('history','SPY').catch(()=>null)
 if(spy&&!spy.cached){spySeries=spy.value;if(visible.has('relative')){refreshTechnical();paint()}}
 for(const sample of samples){
  const daily=sample.hist?.value,b=daily?.at(-1)
  if(!b||sample.hist.cached)continue
  const a=technicals(daily,'day',spy&&!spy.cached?spy.value:[])
  b.tech=techValues(a)
  if(valid())await scanSetups(sample,a,valid)
 }
}
let fourRequest=0,fourData=null
function useFour(){
 plotBars=technicals(fourData.value,'fourHour',fourData.spy||[])
 const list=plotBars,last=list.at(-1)
 const dates=new Set(list.map(b=>b.date.slice(0,10)))
 const missing=series.filter(b=>b.date>=list[0].date.slice(0,10)&&!dates.has(b.date)).length
 $('fourStatus').textContent=(fourData.cached?'Saved · ':'')+'Yahoo hourly · '+(isCoin(selected)?'UTC · 24/7':'ET · 09:30–13:30 and 13:30–16:00 · shorter on early closes')+' · '+list[0].date.slice(0,10)+' → '+last.date+(last.complete?'':' · last bar unconfirmed')+(missing?' · '+missing+' daily dates without hourly coverage':'')
}
async function refreshTechnical(){
 const request=++fourRequest,ticker=selected
 $('fourStatus').hidden=chartFrame!=='fourHour'
 for(const b of $('ranges').children)b.hidden=chartFrame==='fourHour'&&+b.dataset.n>252
 if(chartFrame==='fourHour'){
  if(span>252)span=252
  if(fourData?.ticker===ticker)useFour()
  else {plotBars=[];$('fourStatus').textContent='Loading hourly prices…'}
  if(!ticker)return
  try{
   const [data,spy]=await Promise.all([query('fourHour',ticker),visible.has('relative')?query('fourHour','SPY').catch(()=>null):null])
   if(request!==fourRequest)return
   fourData={...data,ticker,spy:spy?.value};useFour();paint();candlesChanged();updateEvents()
  }catch(e){if(request===fourRequest)$('fourStatus').textContent=e.message+' · Enable Auto research to fetch hourly data.'}
  return
 }
 plotBars=technicals(series,chartFrame,spySeries)
 $('stamp').title='Last candle may still be forming. A dash indicates insufficient data.'
}
function updateFrame(){
 if(chartFrame!==$('frame').value&&peer){peer=null;$('compare').textContent='Compare'}
 chartFrame=$('frame').value;back=0;cursor=null;draft=boardEdit=boardPreview=null
 if(chartPick)chartPick={...chartPick,key:undefined}
 refreshTechnical();paint();candlesChanged();drawTiles();updateEvents()
}
function fetchSpy(){
 if(chartFrame==='fourHour'){refreshTechnical();return}
 if(spyTask||spySeries.length)return
 spyTask=query('history','SPY').then(r=>{spySeries=r.value;refreshTechnical();paint()}).catch(()=>{$('hint').textContent='SPY unavailable. Relative strength needs matching bars.'}).finally(()=>spyTask=null)
}
function chartLevels(bars){
 const levels=[]
 if(visible.has('zones')){
  const dist=bars.at(-1).c*Number($('zoneWidth').value)/100
  for(const z of levelZones(bars,dist))levels.push({p:z.price,title:z.price<=bars.at(-1).c?'Support':'Resistance',pad:dist,col:color(bars.at(-1).c-z.price)})
 }
 if(visible.has('year')){
  const end=Date.parse(bars.at(-1).date),recent=series.filter(b=>Date.parse(b.date)<=end&&Date.parse(b.date)>end-364*86400000)
  if(recent.length&&Date.parse(series[0]?.date)<=end-363*86400000){
   levels.push({p:Math.max(...recent.map(b=>b.h)),title:'52W high',col:'#9bccff'},{p:Math.min(...recent.map(b=>b.l)),title:'52W low',col:'#9bccff'})
  }
 }
 return levels
}
function paintAdvanced({bars,x,y,width,line,label,trace,ext,dx,base,bands,traceLine}){
 function ribbon(a,b,positive,negative){
  for(let i=1;i<bars.length;i++){
   const p=bars[i-1],q=bars[i]
   if(![p[a],p[b],q[a],q[b]].every(Number.isFinite))continue
   ctx.beginPath();ctx.moveTo(x(i-1),y(p[a]));ctx.lineTo(x(i),y(q[a]));ctx.lineTo(x(i),y(q[b]));ctx.lineTo(x(i-1),y(p[b]));ctx.closePath()
   ctx.fillStyle=q[a]>=q[b]?positive:negative;ctx.fill()
  }
 }
 if(visible.has('bands')){
  const fill=bands[0].color+Math.round(.25*bands[0].opacity).toString(16).padStart(2,'0')
  ribbon('upper','lower',fill,fill)
  // The middle band is SMA 20. Draw that line once.
  for(const l of bands)if(l.series!=='SMA:20'||!shownLines().some(o=>o.key!=='bands'&&o.series===l.series))traceLine(l)
 }
 if(visible.has('cloud')){
  ribbon('cloudA','cloudB','#65e8a634','#ff878735')
  for(const [k,c] of [['tenkan','#80aaff'],['kijun','#ff8f83'],['cloudA','#60bf88'],['cloudB','#d88089']])trace(k,y,c)
  const offset=plotBars.indexOf(bars[0])+26
  for(let i=1;i<bars.length;i++){
   const p=plotBars[offset+i-1],q=plotBars[offset+i]
   if(q&&p&&y(q.c)>=12&&y(q.c)<=base&&y(p.c)>=12&&y(p.c)<=base)line(x(i-1),y(p.c),x(i),y(q.c),'#cc9aff66')
  }
 }

 ctx.save()
 for(const {p,pad,title,col} of ext){
  if(pad){ctx.fillStyle=col+'16';ctx.fillRect(0,y(p+pad),width,y(p-pad)-y(p+pad))}
  ctx.setLineDash([5,4]);line(0,y(p),width,y(p),col);label(title+' '+usd(p),4,Math.max(12,y(p)-3),col)
 }
 ctx.restore()
}
function paintPanes({bars,sub,b,row,pane,width,line,label,trace}){
 for(const k of sub){
  const [name,col]=advancedStyles[k],data=bars.map(r=>r[k]).filter(Number.isFinite)
  const fixed=['adx','stoch'].includes(k)
  const low=fixed?0:Math.min(0,...data),high=fixed?100:Math.max(0,...data)
  const py=v=>row+pane-5-(v-low)*(pane-24)/(high-low||1)
  line(0,row+1,width,row+1,'#293b4c')
  for(const p of k==='adx'?[25]:k==='stoch'?[20,80]:[0])line(0,py(p),width,py(p),'#304554')
  trace(k,py,col);label(name+'  '+fmt(b[k],k==='obv'?0:2)+(k==='relative'?' pp':''),4,row+14,col)
  label(k==='obv'?compactNum(high):fmt(high,1),width+5,row+19)
  row+=pane
 }
}
const compactNum=v=>Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:1}).format(v)
// Notes that belong to no single line.
function studyNotes(b){
 const parts=[]
 if(visible.has('bands')&&Number.isFinite(b.bandWidth))parts.push('Width '+pct(b.bandWidth)+(b.tight<=10?', squeeze':''))
 if(visible.has('cloud')&&!Number.isFinite(b.cloudB))parts.push('Cloud needs 78 bars')
 if(visible.has('year')&&Date.parse(plotBars.at(-1).date)-Date.parse(series[0]?.date)<363*86400000)parts.push('52W unavailable')
 return parts.join('   ')
}
function drawRisk(g,m,ax,bx){
 const {a,b,target}=m,{y,line,label,width}=g
 const right=Math.min(width,Math.max(ax+105,bx))
 for(const [p,col] of [[b.p,'#ff9089'],[target,'#65e4b4']]){
  if(!p)continue
  ctx.fillStyle=col+'2d';ctx.fillRect(ax,y(a.p),right-ax,y(p)-y(a.p))
  line(ax,y(p),right,y(p),col)
  label(usd(p)+' '+pct(100*(p/a.p-1)),ax+3,y(p)-3,col)
 }
 line(ax,y(a.p),right,y(a.p),'#e7eeff')
 if(target)label('Reward / risk '+fmt(Math.abs((target-a.p)/(a.p-b.p)),2)+'×',ax+3,y(a.p)-3)
}
