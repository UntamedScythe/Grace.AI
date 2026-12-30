const help={
 'RSI':'Relative strength index compares gains and losses over 14 sessions. Around 50 is neutral. Above 70 is often called overbought and below 30 oversold. Strong trends can persist at either extreme.',
 'MACD':'Blue is the 12-period EMA minus the 26-period EMA. Orange is its 9-period signal. Histogram = MACD minus signal. Green bars are above the signal, red below. Taller bars mean a wider gap.',
 'SMA':'Simple moving average of daily closes. Trading above a rising average can suggest an uptrend. Shorter windows react faster and give more false signals.',
 'RVOL':'Trading volume divided by the prior 20-session average. 1× is typical. This screen flags 2× or more. Incomplete sessions can look unusually quiet. High volume alone gives no direction.',
 'Sales YoY':'Annual revenue change vs the preceding year. The default growth screen uses 15% or more. Check whether acquisitions or a weak prior year explain the increase.',
 '3Y CAGR':'Annualized sales growth over three years. The default minimum is 12%. A steady rate is easier to interpret than a one-year spike.',
 'EPS YoY':'Change in diluted earnings per share. Default minimum 15%. A nonpositive base makes this comparison unreliable. Buybacks can raise EPS.',
 'Operating':'Operating profit as a share of revenue. Default minimum 10%. Compare with businesses in the same industry.',
 'Net':'Profit after expenses and tax divided by revenue. Default minimum 5%. Look for stability and check one-time gains.',
 'FCF':'Free cash flow margin. Operating cash flow less capital spending, divided by revenue. A 5% margin leaves $5 per $100 of sales. Default minimum 5%. Compare with peers and multiple years. An asterisk marks estimated spending.',
 'Gross':'Sales left after cost of sales, before overhead. Sustained improvement versus peers is more useful than one universal cutoff.',
 'Score':'Share of six selected financial thresholds met, out of 100. A 100 meets every rule but says nothing about valuation or future returns.',
 'Bid':'Highest displayed buying price and quoted size from the provider. A tight gap to the ask generally means less trading friction. Sizes can change quickly.',
 'Ask':'Lowest displayed selling price and quoted size. A smaller spread relative to price generally favors liquidity.',
 'Volume':'Stock shares or crypto USD trading volume. Compare with recent sessions. More trading can accompany gains or losses.',
 'Pressure':'A rough estimate using where each minute closed in its range. Higher buying pressure means closes nearer highs. No reliable target or proof of buyer intent.',
 'Market cap':'Market value of outstanding shares. Use it to compare similarly sized companies. Bigger does not mean cheaper.',
 '52-week range':'Lowest and highest prices over the past year. Neither end alone tells you what the company is worth.',
 'Forecast':'Estimated quarterly earnings per share. Compare the eventual result with expectations and prior-year earnings. Higher expectations can be harder to meet.',
 'Trend':'Percentage above or below the 50-session moving average. Positive means above trend. Large gaps can reverse.',
 'Discovery volume':'Current session volume divided by the provider’s three-month daily average. 2× is elevated. This uses a longer baseline than chart RVOL.'
}
function showTip(el,text){
 const box=el.getBoundingClientRect(),tip=$('tip')
 tip.textContent=text;tip.hidden=false
 tip.style.left=Math.max(6,Math.min(box.left,innerWidth-tip.offsetWidth-10))+'px'
 tip.style.top=(box.bottom+tip.offsetHeight+12<innerHeight?box.bottom+8:Math.max(6,box.top-tip.offsetHeight-8))+'px'
}
function explain(el,key){
 el.dataset.help=key;el.tabIndex=0
 const show=()=>showTip(el,help[key])
 el.addEventListener('mouseenter',show);el.addEventListener('focus',show);el.addEventListener('click',show)
 for(const ev of ['mouseleave','blur'])el.addEventListener(ev,()=>$('tip').hidden=true)
}
for(const ev of ['scroll','keydown','pointerdown'])window.addEventListener(ev,()=>$('tip').hidden=true,true)
const element=(tag,txt='')=>{const node=document.createElement(tag);node.textContent=txt;return node}
const act=(name,fn)=>{const b=element('button',name);b.onclick=fn;return b}
const pct=n=>Number.isFinite(n)?fmt(n,1)+'%':'—'
const mult=n=>Number.isFinite(n)?fmt(n,2)+'×':'—'
const color=n=>n>=0?'#6de4ba':'#ff9089'
const chart=$('plot'),ctx=chart.getContext('2d')
let selected='',series=[],symbols=[],allBars={},calendar={},candidates=[],batch=0,view=0,span=63,back=0,cursor=null,drag=null
const styles={ma20:['SMA 20','#72c8ff'],ma50:['SMA 50','#f5bd71'],ma200:['SMA 200','#cf9cff'],rsi:['RSI 14','#ad9aff'],macd:['MACD','#68c8ff']}
Object.assign(styles,advancedStyles);Object.assign(help,studyHelp)
const visible=new Set(['ma20','ma50','rsi'])
for(const [key,[title,col]] of Object.entries(styles)){
 const button=act(title,()=>setStudy(key,!visible.has(key)))
 button.style.setProperty('--tag',col)
 button.dataset.study=key;explain(button,studyHelp[key]?key:title.split(' ')[0]);$(!advancedStyles[key]||key==='bands'?'studies':'studyButtons').append(button)
}
for(const [title,n] of Object.entries({'1M':21,'3M':63,'6M':126,'1Y':252,'2Y':504,'5Y':1260,'10Y':2520})){
 const b=act(title,()=>{span=n;back=0;cursor=null;paint();drawTiles()});b.dataset.n=n;$('ranges').append(b)
}
function paint(){
 if(!chart.clientWidth)return
 const start=performance.now()
 try{drawMainChart()}finally{measureChart(start)}
}
function drawMainChart(){
 chart.style.minHeight=(270+96*(Number(visible.has('rsi'))+Number(visible.has('macd'))+extraPanes.filter(k=>visible.has(k)).length))+'px'
 const w=chart.clientWidth,h=chart.clientHeight,dpr=devicePixelRatio||1
 chart.width=w*dpr;chart.height=h*dpr;ctx.scale(dpr,dpr)
 const label=(s,x,y,col='#93a8be')=>{ctx.fillStyle=col;ctx.font='11px Segoe UI';ctx.fillText(s,x,y)}
 const line=(a,b,c,d,col)=>{ctx.strokeStyle=col;ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.stroke()}
 for(const b of $('ranges').children)b.classList.toggle('active',+b.dataset.n===span)
 $('ohlc').textContent='';readPatterns();patternHits=[]
 if(!plotBars.length){clearLegend();geometry=null;scope([]);label(chartFrame==='fourHour'?'No four-hour bars loaded':'No daily bars loaded',14,h/2);return}
 const n=Math.min(viewSpan(),plotBars.length)
 back=Math.max(0,Math.min(back,plotBars.length-n))
 // Labels share the price axis, so the candles give up only the part that does not fit there.
 const first=plotBars.length-back-n,tags=laneTags(),gutter=Math.max(0,Math.min(Math.round(w*.3),laneWidth(tags)-60))
 const width=w-62-gutter,dx=width/n
 const bars=plotBars.slice(first,first+n);scope(bars)
 const sub=extraPanes.filter(k=>visible.has(k)),numPanes=sub.length+Number(visible.has('rsi'))+Number(visible.has('macd'))
 const pane=Math.min(96,Math.round(h*.18)),top=18,bottom=h-26-pane*numPanes,base=bottom-55
 const lines=shownLines(),indicators=visible.has('cloud')?['cloudA','cloudB','tenkan','kijun']:[]
 const prices=bars.flatMap(b=>[b.h,b.l,...indicators.map(k=>b[k])])
 for(const l of lines)for(let i=first;i<first+n;i++)prices.push(l.values[i])
 prices.push(...extraPrices(bars))
 const ext=chartLevels(bars)
 for(const level of ext)prices.push(level.p)
 const validPrices=prices.filter(v=>Number.isFinite(v)&&(!chartLog||v>0))
 const lo=Math.min(...validPrices),hi=Math.max(...validPrices),vol=Math.max(1,...bars.map(b=>b.v||0))
 const f=p=>chartLog?Math.log(Math.max(p,1e-10)):p,inv=v=>chartLog?Math.exp(v):v
 const x=i=>(i+.5)*dx,y=p=>base-(f(p)-f(lo))*(base-top)/(f(hi)-f(lo)||1)
 const invert=v=>inv(f(lo)+(base-v)*(f(hi)-f(lo))/(base-top))
 for(let i=0;i<=4;i++){
  const p=inv(f(lo)+(f(hi)-f(lo))*i/4)
  line(0,y(p),width,y(p),'#213040')
 }
 const placed=paintLane(tags,{y,top,base,width,line})
 for(let i=0;i<=4;i++){
  const p=inv(f(lo)+(f(hi)-f(lo))*i/4)
  if(!placed.some(t=>Math.abs(t.at-y(p))<t.h/2+6))label(fmt(p,2),width+(tags.length?11:5),y(p)+4)
 }
 const traceLine=l=>{
  const picked=chartPick?.kind==='line'&&chartPick.id===l.key
  ctx.save();ctx.globalAlpha=l.opacity/100;ctx.strokeStyle=l.color;ctx.lineWidth=l.width+(picked?1:0);ctx.beginPath()
  for(let i=0;i<n;i++){const v=l.values[first+i];if(Number.isFinite(v)&&(!chartLog||v>0))ctx.lineTo(x(i),y(v))}
  ctx.stroke()
  if(picked){const i=barAt(chartPick.key)-first,v=l.values[first+i];if(i>=0&&i<n&&Number.isFinite(v)){ctx.globalAlpha=1;ctx.fillStyle=l.color;ctx.beginPath();ctx.arc(x(i),y(v),4,0,2*Math.PI);ctx.fill()}}
  ctx.restore()
 }
 const trace=(key,fn,col,look)=>{
  ctx.beginPath();ctx.strokeStyle=col;ctx.lineWidth=look?.width??1.45;ctx.globalAlpha=(look?.opacity??100)/100
  bars.forEach((b,i)=>{if(Number.isFinite(b[key]))ctx.lineTo(x(i),fn(b[key]))})
  ctx.stroke();ctx.lineWidth=1;ctx.globalAlpha=1
 }
 const zoneBoxes=paintZones(zonesAt(first+n-1),{y,width,line,label})
 paintAdvanced({bars,x,y,width,top,base,line,label,trace,ext,dx,bands:lines.filter(l=>l.key==='bands'),traceLine})
 bars.forEach((b,i)=>{
  const col=color(b.c-b.o),size=Math.max(1,dx*.68)
  line(x(i),y(b.h),x(i),y(b.l),col)
  ctx.fillStyle=col;ctx.fillRect(x(i)-size/2,Math.min(y(b.o),y(b.c)),size,Math.max(1,Math.abs(y(b.o)-y(b.c))))
  ctx.fillStyle=b.rvol>=2?'#ffc470':col+'85';ctx.fillRect(x(i)-size/2,bottom,size,-b.v/vol*h*.115)
  if(i%Math.ceil(n/Math.max(2,Math.floor(width/96)))===0)label(chartFrame==='fourHour'?b.date.slice(5):b.date,Math.max(0,x(i)-20),h-5)
 })
 for(const l of lines)if(l.key!=='bands')traceLine(l)
 let row=bottom
 const idx=cursor===null?n-1:Math.max(0,Math.min(n-1,Math.floor(cursor/dx))),b=bars[idx]
 if(visible.has('rsi')){
  const py=v=>row+pane*(1-v/100)
  for(const v of [30,70]){line(0,py(v),width,py(v),'#344158');label(v,width+6,py(v)+4)}
  trace('rsi',py,styles.rsi[1],lineSettings(chartPrefs.lines,'rsi'));label('RSI '+fmt(b.rsi,1),3,row+11);row+=pane
 }
 if(visible.has('macd')){
  const max=Math.max(.001,...bars.flatMap(t=>[Math.abs(t.macd),Math.abs(t.signal),Math.abs(t.macdHist??0)]))
  const py=v=>row+pane*(.56-.39*v/max)
  const barWidth=Math.min(22,dx*.78),zero=py(0)
  bars.forEach((t,i)=>{
   if(!Number.isFinite(t.macdHist)||!t.macdHist)return
   ctx.fillStyle=t.macdHist>0?'#37dca2ad':'#ff6579b8'
   ctx.fillRect(x(i)-barWidth/2,zero,barWidth,py(t.macdHist)-zero)
  })
  line(0,zero,width,zero,'#536679');label('0',width+6,zero)
  trace('macd',py,styles.macd[1]);trace('signal',py,'#ffbd72')
  const digits=max<.1?4:max<1?3:2
  label('MACD '+fmt(b.macd,digits),3,row+12,styles.macd[1])
  label('Signal '+fmt(b.signal,digits),w/3,row+12,'#ffbd72')
  label('Hist '+fmt(b.macdHist,digits),w*2/3,row+12,b.macdHist>0?'#67e1bc':b.macdHist<0?'#ff8392':'#a4b7cb')
 }
 if(visible.has('macd'))row+=pane
 paintPanes({bars,sub,b,row,pane,width,line,label,trace})
 overlay({bars,first,x,y,width,lo,hi,top,base,dx,line,label,invert,zoneBoxes})
 paintPatterns({bars,x,y,top,base,bottom,width,pane,line,label});eventPins(bars,x,top,label);paintHandles();renderLegend(first+idx)
 if(cursor!==null)line(x(idx),0,x(idx),h-20,'#b6caddaa')
 $('ohlc').textContent=b.date+'   O '+fmt(b.o,2)+'   H '+fmt(b.h,2)+'   L '+fmt(b.l,2)+'   C '+fmt(b.c,2)+(isCoin(selected)?'   Vol $':'   Vol ')+fmt(b.v)+'   RVOL '+mult(b.rvol)+'   ·   '+candleState(first+idx)
}
let cursorKeys=false
chart.onpointerdown=e=>{if(e.button>0||!e.isPrimary)return;if(startEdit(e)||patternClick(e)||startDrawing(e))return;chart.setPointerCapture(e.pointerId);drag=[e.clientX,back,e.clientY,false]}
let hoverDraw=0,hoverPoint
chart.onpointermove=e=>{cursor=e.offsetX;cursorKeys=false;moveDrawing(e);if(drag&&Math.hypot(e.clientX-drag[0],e.clientY-drag[2])>3)drag[3]=true;if(drag)back=drag[1]+Math.round((e.clientX-drag[0])*Math.min(viewSpan(),plotBars.length)/((geometry?.width??chart.clientWidth-62)));hoverPoint={offsetX:e.offsetX,offsetY:e.offsetY,clientX:e.clientX,clientY:e.clientY}
 if(!hoverDraw)hoverDraw=requestAnimationFrame(()=>{hoverDraw=0;paint();patternHover(hoverPoint);chart.style.cursor=boardEdit?'grabbing':$('pen').value==='Pan'&&handleAt(hoverPoint)?'grab':''})
}
chart.onpointerup=e=>{const from=drag;drag=null;endDrawing(e);if(from){if(from[3])drawTiles();else pickAt(e)}};chart.onpointercancel=()=>{drag=null;cancelGesture()}
chart.onpointerleave=()=>{cancelAnimationFrame(hoverDraw);hoverDraw=0;hideSignalHint();cursor=null;paint()}
// A candle chosen with the arrow keys stays chosen while its values are in use, and clears on the way out.
for(const el of [chart,$('studyValues'),$('pickBar')])el.addEventListener('focusout',e=>{if(cursorKeys&&!['plot','studyValues','pickBar'].some(id=>$(id).contains(e.relatedTarget))){cursorKeys=false;cursor=null;paint()}})
chart.onwheel=e=>{if(!series.length)return;e.preventDefault();span=Math.min(chartFrame==='fourHour'?252:2520,Math.max(5,Math.round(span*(e.deltaY>0?1.25:.8))));paint();drawTiles()}
chart.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();cursorKeys=true;const dx=((geometry?.width??chart.clientWidth-62))/Math.min(viewSpan(),plotBars.length||1);cursor=Math.max(0,Math.min((geometry?.width??chart.clientWidth-62)-dx/2,(cursor??(geometry?.width??chart.clientWidth-62)-dx/2)+(e.key==='ArrowLeft'?-dx:dx)));paint()}}
$('home').onclick=()=>{back=0;cursor=null;paint();drawTiles()}
new ResizeObserver(()=>paint()).observe(chart)
function showStats(){
 const r=rows.find(v=>v.ticker===selected),last=series.at(-1)
 $('stats').replaceChildren()
 const data=[['RSI',fmt(last?.rsi,1)],['MACD',fmt(last?.macd,2)],['RVOL',mult(last?.rvol)],['Score',r?.score??'—'],['Sales YoY',pct(r?.growth)],['EPS YoY',pct(r?.eps)],['Operating',pct(r?.margin)],['FCF',pct(r?.fcf)+(r?.proxy?'*':'')]]
 if(isCoin(selected))data.splice(3,5,['Volume',last?'$'+fmt(last.v):'—'])
 for(const [key,value] of data){
  const cell=element('div');cell.append(element('small',key),value);explain(cell,key);$('stats').append(cell)
 }
 $('corp').textContent=isCoin(selected)?coinName(selected)+' · USD · UTC daily bars':(r?.company||candidates.find(t=>t.ticker===selected)?.name||'US equity')+(r?' · FY '+r.end:' · SEC data unavailable')
}
function symbolList(){
 $('symbols').replaceChildren()
 const flags=[]
 for(const ticker of symbols){
  const bars=allBars[ticker]?.value,last=bars?.at(-1),prev=bars?.at(-2)
  const btn=act(ticker,()=>choose(ticker))
  btn.classList.toggle('active',selected===ticker)
  const price=element('span',usd(last?.c))
  if(prev){const delta=100*(last.c/prev.c-1),change=element('small',pct(delta));change.style.color=color(delta);price.append(change);btn.title=last.date}
  if(last?.rvol>=2)flags.push(ticker+' '+mult(last.rvol)+' · '+last.date)
  btn.append(price);const line=element('div');line.className='symbolRow';line.append(btn,watchButton(ticker));$('symbols').append(line)
 }
 $('volflag').textContent=!symbols.length?'Empty list · search for a symbol and click its star.':flags.length?'Unusual volume · '+flags.join(' / '):'No 2× volume flags · '+symbols.filter(t=>allBars[t]).length+'/'+symbols.length+' charts loaded'
}
function chartData(){
 const response=allBars[selected]
 series=response?.value||[];refreshTechnical();if(!$('chartEvents').hidden)updateEvents()
 const last=series.at(-1),prior=series.at(-2)
 $('last').textContent=usd(last?.c)
 if(prior){const change=100*(last.c/prior.c-1),el=element('small',pct(change)+' · '+last.date);el.style.color=color(change);$('last').append(el)}
 $('stamp').textContent=(response?.cached?'Saved · ':'')+'Yahoo daily · '+(last?.date||'No bars')
 priceCoverage(response)
 settleReviews(selected,series);paint();candlesChanged();showStats();showOutcomes();symbolList()
}
function priceCoverage(response){
 const h=response?.health
 $('historyPanel').hidden=!selected
 $('repairPrices').disabled=!$('online').checked
 $('priceLink').href='https://finance.yahoo.com/quote/'+encodeURIComponent(selected)+'/history/'
 $('historyLabel').textContent=h?[h.start+' → '+h.end,h.count+' daily bars',h.stale?'Stale':'',h.short?'Short history':'',h.missingSessions?.length?h.missingSessions.length+' unmatched sessions':h.gaps.length?h.gaps.length+' possible gaps':'',response.failed?'Refresh failed · saved prices':''].filter(Boolean).join('  ·  '):'Price coverage unavailable'
 $('historyDetail').textContent=(h?['Yahoo Finance',h.firstTrade?'First trade reported '+h.firstTrade:'Listing date unknown',h.gaps.length?'Long breaks (can include suspensions) '+h.gaps.slice(0,4).join(', '):'No long breaks detected',h.missingSessions?.length?'No bars on SPY sessions including '+h.missingSessions.slice(0,4).join(', '):'Check covers available dates only',response.checked?'Full check '+response.checked.slice(0,10):'Full check pending'].join(' · '):'')+(!$('online').checked?' · Enable online data for repairs.':'')
}
$('repairPrices').onclick=async()=>{
 const ticker=selected
 if(!ticker||!$('online').checked)return
 $('repairPrices').disabled=true;$('historyDetail').textContent='Checking ten years of daily prices…'
 try{
  const result=await api({kind:'history',ticker,online:true,refresh:true})
  allBars[ticker]=result
  if(selected===ticker)chartData()
 }catch(e){if(selected===ticker)$('historyDetail').textContent=e.message}
 finally{$('repairPrices').disabled=!$('online').checked}
}
const query=(kind,ticker)=>api({kind,ticker,online:!gamingPaused&&$('online').checked})
async function choose(ticker,manual=true){
 if(manual&&ticker&&/^[A-Z0-9-]{1,16}$/.test(ticker))recordVisit(ticker)
 const id=++view
 selected=ticker;changeChartSymbol();switchGrace();paintWatches();syncPanel();back=0;cursor=null
 $('selected').textContent=ticker||'New list';$('news').replaceChildren();$('brief').hidden=true;$('digest').disabled=true
 $('source').textContent=ticker?'Loading…':''
 chartData()
 if(!ticker)return
 if(!symbols.includes(ticker)&&(!allBars[ticker]||isCoin(ticker)||!allBars[ticker].checked||allBars[ticker].health?.stale))query('history',ticker).then(r=>{if(id===view){allBars[ticker]=r;chartData()}}).catch(e=>{if(id===view)$('stamp').textContent=e.message})
 try{
  const data=await query('news',ticker)
  if(id!==view)return
  $('source').textContent='Yahoo search · '+(data.cached?'Saved ':'')+data.updated.slice(0,10)
  $('digest').disabled=!data.value.length
  chartNews=data.value;updateEvents();if(!$('chartEvents').hidden)paint();data.value.forEach((n,i)=>{
   const a=element('a');a.href=n.url;a.target='_blank';a.rel='noopener noreferrer'
   a.append(element('small','['+(i+1)+'] '+n.publisher+' · '+n.date),n.title);$('news').append(a);if(n.url.startsWith('https://finance.yahoo.com/'))$('news').append(act('Read with Grace ↗',()=>analyze('article',n.url)))
  })
 }catch(e){if(id===view)$('source').textContent=e.message}
}
$('digest').onclick=async()=>{
 const id=view;$('digest').disabled=true;$('brief').hidden=false;$('brief').textContent='Grace is reading the first six headlines locally…'
 try{const r=await api({kind:'brief',ticker:selected});if(id===view)markdown($('brief'),'**Headline summary only**\n'+r.answer)}
 catch(e){if(id===view)$('brief').textContent=e.message+' · Check Ollama.'}
 finally{if(id===view)$('digest').disabled=false}
}
let dayRequest=0,marketDay=false
$('day').value=new Date().toISOString().slice(0,10)
$('returnList').onclick=()=>{dayRequest++;marketDay=false;$('calendarTitle').textContent='Watchlist';eventsList()}
$('dayForm').onsubmit=async e=>{
 e.preventDefault()
 const id=++dayRequest,date=$('day').value
 marketDay=true;$('events').replaceChildren();$('calendarTitle').textContent='Checking Nasdaq…'
 try{
  const data=await api({kind:'calendar',ticker:date})
  if(id!==dayRequest)return
  $('calendarTitle').textContent=date+' · '+data.length+' scheduled'
  for(const r of data){
   const a=element('a');a.className='event';a.href='https://www.nasdaq.com/market-activity/stocks/'+encodeURIComponent(r.ticker)+'/earnings';a.target='_blank';a.rel='noopener noreferrer'
   const name=element('b',r.ticker);name.append(element('small',r.name))
   a.append(name,element('small',({'time-after-hours':'After close','time-pre-market':'Before open'})[r.time]||'Time TBD'),element('span',r.forecast||'—'))
   explain(a.lastChild,'Forecast');$('events').append(a)
  }
 }catch(e){if(id===dayRequest)$('calendarTitle').textContent=e.message}
}
function eventsList(){
 if(marketDay)return
 $('events').replaceChildren()
 for(const t of symbols.filter(t=>!isCoin(t)).sort((a,b)=>(calendar[a]?.date||'z').localeCompare(calendar[b]?.date||'z'))){
  const item=calendar[t],btn=act('',()=>{choose(t);location.hash='desk'})
  btn.className='event';btn.append(element('b',t),element('span',item?.date||'Unavailable'),element('small',item?.forecast||'—'))
  explain(btn.lastChild,'Forecast');$('events').append(btn)
 }
}
function discover(){
 const key=$('rank').value
 $('picks').replaceChildren()
 $('rankInfo').hidden=key!=='signals'
 if(key==='signals'){
  if(rankVisible||location.hash==='#ideas')rankList()
  else $('rankStatus').textContent='Open Discover to rank the active list.'
  return
 }
 const external=candidates.filter(category).filter(r=>!symbols.includes(r.ticker)&&Number.isFinite(r[key])&&(key==='ratio'||r[key]>0||$('stylePick').value!=='All candidates')).sort((a,b)=>b[key]-a[key])
 for(const r of external.slice(0,12)){
  const row=element('div');row.className='pick'
  const select=act(r.ticker,()=>{choose(r.ticker);location.hash='desk'})
  select.title=r.name;select.append(element('small',r.name||''))
  const trend=element('span',pct(r.trend)+' SMA'),volume=element('span',mult(r.ratio))
  explain(trend,'Trend');explain(volume,'Discovery volume')
  const gain=element('span',pct(r.day));gain.style.color=color(r.day)
  const add=watchButton(r.ticker)
  row.append(select,trend,volume,gain,add);$('picks').append(row)
 }
 if(!external.length)$('picks').textContent='No matches in available data.'
}
$('rank').onchange=discover
async function loadDesk(keepChart=false){
 const id=++batch
 symbols=lists[$('lists').selectedIndex][1].split(' ').filter(Boolean)
 if(location.hash==='#disclosures')window.dispatchEvent(new Event('watchlistchange'))
 allBars={};calendar={};candidates=[]
 choose((keepChart&&selected)|| (symbols.includes(selected)?selected:symbols[0]||''),false)
 $('picks').replaceChildren();if(!marketDay)$('events').replaceChildren();$('universe').textContent='Scanning…'
 query('discover','US').then(r=>{
  if(id!==batch)return
  candidates=r.value
  $('universe').textContent=(r.cached?'Saved · ':'')+'Yahoo most active · '+(candidates[0]?.date||'')+' · '+candidates.length+' equities scanned. Watchlist excluded. Gap to SMA 50 · Volume vs 3-month average · Day change. Select a star to save.'
  discover()
 }).catch(e=>{if(id===batch)$('universe').textContent=e.message})
 for(const ticker of symbols){
  if(id!==batch)return
  const [hist,event]=await Promise.allSettled([query('history',ticker),isCoin(ticker)?null:query('earnings',ticker)])
  if(id!==batch)return
  if(event.value)calendar[ticker]=event.value.value
  if(hist.value){allBars[ticker]=hist.value;settleReviews(ticker,hist.value.value)}
  if(selected===ticker){chartData();if(hist.reason)$('stamp').textContent=hist.reason.message}
  else symbolList()
  if($('online').checked)await new Promise(resolve=>setTimeout(resolve,350))
 }
 if(id===batch){eventsList();runResearch()}
}
$('picker').append($('lists'))
$('edit').onclick=()=>{location.hash='manage';$('tickers').focus()}
$('online').checked=false
$('online').onchange=()=>{prefs.research=$('online').checked?'yes':'no';monitorStatus();loadDesk()}
$('reload').onclick=()=>{if(!$('online').checked){$('online').checked=true;$('online').onchange()}else loadDesk()}

for(const th of document.querySelectorAll('th')){
 const text=th.textContent,key=Object.keys(help).find(k=>text.startsWith(k))||(/est\.|pressure/.test(text)?'Pressure':text==='Share volume'?'Volume':null)
 if(key)explain(th,key)
}
explain($('volflag'),'RVOL')
initDiscoveryRank();startGrace()
