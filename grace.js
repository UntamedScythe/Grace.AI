const baseline='Call yourself Grace. Be straightforward and challenge my assumptions. Teach me, including when my idea is weak. I usually hold US stocks for several months to a year and sometimes longer. I may miss check-ins. I have held MP for years with gains. Do not assume a current position. Separate established growth, aggressive growth and turnaround ideas. Flag exceptional event-driven or short-term setups separately, including merger risks. If discussing options, quantify the downside and never assume quick profits.'
const savedJSON=(key,otherwise)=>JSON.parse(prefs.getItem('grace.'+key)??JSON.stringify(otherwise))
const storeJSON=(key,value)=>prefs.setItem('grace.'+key,JSON.stringify(value))
let board=[],future=[],draft=null,geometry=null,peer=null,searchSeq=0,runId=0
let logGrace=[]
function contextGrace(question=""){
 return {pastDecisions:relevantDecisions(question),mode:$('mode').value,profile:$('profile').value,thesis:$('journal').value,entryPrice:board.find(d=>d.type==='Buy-in')?.a.p,observations:logGrace.filter(i=>i.ticker===selected).slice(0,5)}
}
function switchGrace(){
 past=[];board=savedJSON('marks.'+selected,[]);future=[];draft=geometry=peer=null
 $('compare').textContent='Compare';$('pen').value='Pan';$('hint').textContent=''
 const thesis=savedJSON('thesis.'+selected,{})
 $('thesisFor').value=thesis.support||'';$('thesisAgainst').value=thesis.challenge||'';$('thesisOn').checked=!!thesis.on
 $('journal').value=savedJSON('note.'+selected,'');$('noteLabel').textContent=selected

 $('saved').textContent=''
}
function saveBoard(){if(typeof patternAnchor!=='undefined')patternAnchor=null;storeJSON('marks.'+selected,board);paint()}
function addMark(m){
 const prev=board.slice()
 if(m.type==='Buy-in')board=board.filter(item=>item.type!==m.type)
 board.push(m);past.push(prev);future=[];draft=null;$('pen').value='Pan';$('hint').textContent='';saveBoard()
}
let past=[]
function point(e){
 const g=geometry
 if(!g||!series.length)return
 const date=g.bars[Math.min(g.bars.length-1,Math.max(0,Math.floor(e.offsetX/g.dx)))].date
 return {date,p:+g.invert(Math.min(g.base,Math.max(g.top,e.offsetY))).toFixed(4)}
}
function startDrawing(e){
 const type=$('pen').value
 if(type==='Pan'||!geometry)return false
 if(e.offsetY>geometry.base||e.offsetX>geometry.width)return true
 const a=point(e)
 if(!a)return true
 chart.setPointerCapture(e.pointerId)
 const m={type,a,b:a,color:$('ink').value}
 if(type==='Note'){m.text=prompt('Annotation')?.slice(0,120);if(!m.text)return true}
 if(['Horizontal','Stop','Target','Note'].includes(type))addMark(m)
 else {draft=m;if(type==='Freehand')draft.points=[a]}
 return true
}
function moveDrawing(e){
 if(!draft)return
 draft.b=point(e)
 if(draft.points&&draft.points.length<600)draft.points.push(draft.b)
}
function endDrawing(e){if(draft){moveDrawing(e);if(draft.type==='Risk / reward'){const target=Number(prompt('Dragged from entry to stop. Enter target price.',(3*draft.a.p-2*draft.b.p).toFixed(2)));if(!Number.isFinite(target)||target<=0||(target-draft.a.p)*(draft.b.p-draft.a.p)>=0){draft=null;paint();$('hint').textContent='Target must be opposite the stop across entry.';return}draft.target=target}addMark(draft)}}
function extraPrices(bars){
 const values=board.filter(d=>d.type==='Extension').map(d=>d.a.p+2.618*(d.b.p-d.a.p))
 values.push(...board.filter(d=>['Buy-in','Target','Stop','Horizontal'].includes(d.type)).map(d=>d.a.p))
 for(const d of board)if(d.type==='Risk / reward')values.push(d.a.p,d.b.p,d.target)
 if(positionCost())values.push(positionCost())
 if(peer){
  const first=bars.find(b=>peer.map.has(b.date))
  peer.factor=first?first.c/peer.map.get(first.date):0
  for(const b of bars)if(peer.factor&&peer.map.has(b.date))values.push(peer.map.get(b.date)*peer.factor)
 }
 return values
}
function overlay(g){
 geometry=g
 const {bars,x,y,width,base,line,label}=g
 const px=a=>x(plotBars.findIndex(b=>chartFrame==='fourHour'&&a.date.length===10?b.date.startsWith(a.date):b.key===candleKey(a.date,chartFrame))-plotBars.indexOf(bars[0]))
 ctx.save();ctx.beginPath();ctx.rect(0,0,width,base+10);ctx.clip()
 const avg=positionCost()
 if(avg){line(0,y(avg),width,y(avg),'#ffdc72');label('Portfolio avg '+usd(avg),width-145,Math.max(11,y(avg)-4),'#ffdc72')}
 if(peer&&peer.factor){
  let last
  bars.forEach((bar,i)=>{
   const val=peer.map.get(bar.date)*peer.factor
   if(!val)return
   if(last)line(last.x,last.y,x(i),y(val),'#ff97c9')
   last={x:x(i),y:y(val)}
  })
 }
 for(const m of draft?[...board,draft]:board){
  const {type,a,b,color:c}=m,ax=px(a),bx=px(b),ay=y(a.p),by=y(b.p)
  const horizontal=(p,title)=>{line(0,y(p),width,y(p),c);label(title+' '+usd(p),5,Math.max(11,y(p)-3),c)}
  if(['Buy-in','Stop','Target','Horizontal'].includes(type))horizontal(a.p,type)
  else if(type==='Note')label(m.text,ax,ay,c)
  else if(type==='Freehand')m.points.slice(1).forEach((pt,i)=>line(px(m.points[i]),y(m.points[i].p),px(pt),y(pt.p),c))
  else if(type==='Risk / reward')drawRisk(g,m,ax,bx)
  else if(type==='Zone'){ctx.fillStyle=c+'40';ctx.fillRect(ax,ay,bx-ax,by-ay)}
  else if(['Fibonacci','Extension'].includes(type)){
   const ratios=type==='Fibonacci'?[0,.236,.382,.5,.618,.786,1]:[1,1.272,1.618,2,2.618]
   for(const r of ratios)horizontal(type==='Fibonacci'?b.p+(a.p-b.p)*r:a.p+(b.p-a.p)*r,fmt(r*100,1)+'%')
   line(ax,ay,bx,by,c)
  }else{line(ax,ay,bx,by,c);if(type==='Measure')label(pct(100*(b.p/a.p-1)),bx,by,c)}
 }
 ctx.restore()
}
function category(r){
 const mode=$('stylePick').value
 $('rule').textContent='  '+({'Established':'$10B+ cap and positive trailing EPS','Aggressive':'Day move ≥ 4% or volume ≥ 2×','Turnaround':'P/E 0–20, below SMA 50 and rising today','All candidates':'Active US listings · research leads only'})[mode]
 return mode==='All candidates'||(mode==='Established'&&r.cap>=1e10&&r.eps>0)||(mode==='Aggressive'&&(Math.abs(r.day)>=4||r.ratio>=2))||(mode==='Turnaround'&&r.pe>0&&r.pe<=20&&r.trend<0&&r.day>0)
}
function drawLog(){
 $('updates').replaceChildren()
 for(const item of logGrace.slice(0,12)){
  const b=act(item.ticker+' · '+item.text,()=>{choose(item.ticker);location.hash='desk'})
  b.prepend(element('small',item.date+'   '));$('updates').append(b)
 }
 if(!logGrace.length)$('updates').textContent='No new signals. Monitoring volume, large moves, earnings dates and deal headlines.'
}
function observe(ticker,date,text){
 if(logGrace.some(r=>r.ticker===ticker&&r.date===date&&r.text===text))return
 logGrace.unshift({ticker,date,text});logGrace=logGrace.slice(0,150);storeJSON('log',logGrace);drawLog()
}
async function runResearch(manual=false){
 if(gamingPaused||!$('online').checked){monitorStatus();return}
 async function start(lock){
  if(!lock||resourceScan){
   resourceSkipped++;scheduleAlerts()
   $('lastRun').textContent='Research already running · skipped duplicate scan'
   return
  }
  if(gamingPaused||!$('online').checked)return
  resourceScan=true
  const start=performance.now(),stats={total:0,fresh:0,state:'Interrupted'}
  try{await scanResearch(manual,stats)}
  finally{
   resourceScan=false;resourceLast={...stats,seconds:((performance.now()-start)/1000).toFixed(1)}
   scheduleAlerts()
  }
 }
 if(navigator.locks)return navigator.locks.request('grace-scan',{ifAvailable:true},start).catch(alertError)
 return start(true).catch(alertError)
}
async function scanResearch(manual,stats){
 const token=++runId,id=batch
 const valid=()=>!gamingPaused&&id===batch&&token===runId&&$('online').checked
 if(!valid()){$('lastRun').textContent='Automatic research paused';return}
 await reloadAlerts()
 if(!valid())return
 const cfg=alertBook.settings,samples=[],errors=[]
 const focus=[...new Set([...(wallet?.holdings||[]).filter(h=>h.qty>0).map(h=>h.ticker),...symbols,...monitoredTheses(),...alertBook.rules.filter(r=>r.enabled).map(r=>r.ticker)])]
 $('lastRun').textContent='Scanning…'
 $('scanState').textContent='Checking '+focus.length+' symbols…'
 const results=await query('discover','US').catch(()=>null)
 if(!valid())return
 if(!results||results.cached)errors.push('Discovery')
 if(results&&!results.cached){candidates=results.value;discover();for(const r of candidates.filter(r=>!symbols.includes(r.ticker)&&r.ratio>=2).slice(0,4))observe(r.ticker,r.date,'Outside watchlist · '+mult(r.ratio)+' normal 3-month volume')}
 const extra=candidates.filter(r=>!symbols.includes(r.ticker)).slice(0,5)
 if(cfg.discover)extra.push(...candidates.filter(r=>!focus.includes(r.ticker)&&r.ratio>=cfg.vol).slice(0,4))
 let checked=0
 for(const t of new Set([...focus,...extra.map(r=>r.ticker),...(isCoin(selected)?[selected]:[])])){
  if(!valid())return
  const [news,hist,event]=await Promise.all([query('news',t).catch(()=>null),query('history',t).catch(()=>null),focus.includes(t)&&!isCoin(t)?query('earnings',t).catch(()=>null):null])
  if(!valid())return
  let filings=[]
  if(cfg.filings&&!isCoin(t)&&(focus.includes(t)||extra.some(r=>r.ticker===t&&r.ratio>=cfg.vol))){
   try{filings=await api({kind:'recentFilings',ticker:t,online:true})}catch{errors.push(t+' SEC')}
  }
  if(!valid())return
  if(focus.includes(t)&&(!news||news.cached))errors.push(t+' news')
  if(cfg.earnings&&!isCoin(t)&&focus.includes(t)&&(!event||event.cached))errors.push(t+' earnings')
  stats.total++;if(hist&&!hist.cached)stats.fresh++
  samples.push({ticker:t,news,hist,event,filings})
  if(hist&&!hist.cached){
   checked++;allBars[t]=hist;settleReviews(t,hist.value)
   const b=hist.value.at(-1),prev=hist.value.at(-2)
   if(b.rvol>=2)observe(t,b.date,'Volume '+mult(b.rvol)+' vs 20 days')
   if(prev&&Math.abs(b.c/prev.c-1)>=.05)observe(t,b.date,'Daily change '+pct(100*(b.c/prev.c-1)))
   if(selected===t)chartData()
  }
  if(event&&!event.cached){
   calendar[t]=event.value
   const days=(Date.parse(event.value.date)-Date.now())/86400000
   if(days>=-1&&days<=7)observe(t,event.value.date,'Estimated earnings · Nasdaq')
  }
  for(const n of news?.value||[])if(/\b(merger|acquisition|buyout|takeover|acquire[sd]?|tender offer|spin-off)\b/i.test(n.title))observe(t,n.date,'Possible deal · verify relevance · '+n.title)
  await new Promise(done=>setTimeout(done,500))
 }
 if(valid()){
  eventsList();symbolList()
  $('lastRun').textContent=checked+' charts checked · '+new Date().toLocaleTimeString()+' · '+cfg.interval+' min interval'
  const portfolio=wallet?.entries.length?await api({kind:'portfolio'}).catch(()=>null):wallet
  if(!portfolio&&wallet?.entries.length)errors.push('Portfolio')
  await enrichScan(samples,valid)
  await commitScan({samples,errors,focus,manual,discover:results&&!results.cached?results.value:[],portfolio},valid)
  if(valid())await scanPaper(samples,valid)
  if(valid())await checkForecasts(valid,new Set(samples.map(x=>x.ticker)))
  if(valid())await scanVideos(focus,valid)
  if(valid())await scanPods(valid)
  const recent=viewed.slice(0,8).map(v=>v.ticker).filter(t=>!focus.includes(t))
  const next=recent.find(t=>!allBars[t]?.checked||Date.now()-Date.parse(allBars[t].checked)>86400000)
  if(valid()&&next){
   const prices=await query('history',next).catch(()=>null)
   if(valid()&&prices){allBars[next]=prices;if(next===selected)chartData()}
  }
  if(valid()&&cfg.filings){
   const updated=await api({kind:'maintainFacts',online:true,symbols:[...focus,...recent]}).catch(()=>null)
   if(valid()&&updated?.symbol)$('lastRun').textContent+=' · SEC facts updated for '+updated.symbol
  }
  if(valid())stats.state=errors.length?'With gaps':'Complete'
 }
}
function initGrace(){
 const session=location.port==='4792'?null:new EventSource('/session')
 initResources(session)
 window.addEventListener('pagehide',()=>session?.close())
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
 $('profile').value=savedJSON('profile',baseline)
 function remember(){storeJSON('profile',$('profile').value);if(selected)storeJSON('note.'+selected,$('journal').value);$('saved').textContent='See save status above'}
 $('keep').onclick=()=>{
  const message=historyLog.filter(m=>m.role==='user'&&m.topic===selected).at(-1)
  if(!message||!selected)return alert('Ask Grace a question first.')
  const note=prompt('Review your note for '+selected,message.content)
  if(!note?.trim())return
  const value=($('journal').value+'\n'+new Date().toLocaleDateString()+' · '+note.trim()).trim()
  if(value.length>2400)return alert('Shorten the journal entry to fit 2,400 characters.')
  $('journal').value=value;remember();location.hash='memory'
 }
 $('remember').onclick=remember;$('profile').oninput=$('journal').oninput=remember
 $('forget').onclick=()=>{if(confirm('Clear all saved research flags?')){logGrace=[];storeJSON('log',[]);drawLog()}}
 $('challenge').onclick=()=>{$('mode').selectedIndex=2;$('q').value='Challenge my thesis for '+selected+'. Identify the strongest counterargument, missing information and what would change your view.';$('chat').requestSubmit()}
 $('stylePick').onchange=()=>{discover()}
 $('search').oninput=async()=>{
  const q=$('search').value.trim(),id=++searchSeq
  $('matches').replaceChildren();if(!q)return
  try{
   const data=await api({kind:'lookup',ticker:q})
   if(id!==searchSeq)return
   for(const r of data){const line=element('div');line.append(act(r.ticker+'   '+r.title,()=>{$('search').value='';$('matches').replaceChildren();choose(r.ticker);location.hash='desk'}),watchButton(r.ticker));$('matches').append(line)}
   if(!data.length)$('matches').textContent='No match in saved SEC directory'
  }catch(e){$('matches').textContent=e.message}
 }
 $('search').onkeydown=e=>{if(e.key==='Enter')$('matches').querySelector('button')?.click()}
 document.addEventListener('click',e=>{if(!e.target.closest('#finder')){$('matches').replaceChildren();searchSeq++}})
 document.addEventListener('keydown',e=>{
  if(e.ctrlKey&&e.key.toLowerCase()==='k'){e.preventDefault();$('search').focus();$('search').select()}
  if(e.key==='Escape'){$('matches').replaceChildren();draft=null;$('pen').value='Pan';document.body.classList.remove('wide');paint()}
 })

 $('entry').onclick=()=>{const p=Number(prompt('Average entry price per share in USD',board.find(m=>m.type==='Buy-in')?.a.p||''));if(p>0&&Number.isFinite(p)){const a={date:series.at(-1)?.date,p};addMark({type:'Buy-in',a,b:a,color:'#60efbf'})}}
 $('undo').onclick=()=>{if(board.length){future.push(board);board=past.pop()||board.slice(0,-1);saveBoard()}}
 $('redo').onclick=()=>{if(future.length){past.push(board);board=future.pop();saveBoard()}}
 $('pen').onchange=()=>{$('hint').textContent=$('pen').value==='Risk / reward'?'Drag from entry to stop, then enter a target.':['Trend','Zone','Measure','Freehand','Fibonacci','Extension'].includes($('pen').value)?'Drag from start to end on the price chart. Esc cancels.':$('pen').value==='Pan'?'':'Click a price on the chart.'}
 $('expand').onclick=()=>document.body.classList.toggle('wide')
 $('compare').onclick=async()=>{
  if(peer){peer=null;$('compare').textContent='Compare';$('hint').textContent='';paint();return}
  const t=prompt('Compare SPY, QQQ, BTC-USD, ETH-USD or a stock ticker','SPY')?.trim().toUpperCase(),current=selected
  if(!t)return
  try{
   const frame=chartFrame,data=frame==='fourHour'?await query('fourHour',t):allBars[t]||await query('history',t)
   if(current!==selected||frame!==chartFrame)return
   peer={map:new Map(data.value.map(b=>[b.date,b.c])),ticker:t}
   $('compare').textContent=t+' ×';$('hint').textContent='Pink · '+t+' scaled to the first shared close in view. Price performance excludes dividends.';paint()
  }catch(e){$('hint').textContent=e.message}
 }
 drawLog()
}
