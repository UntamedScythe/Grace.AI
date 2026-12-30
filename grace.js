const baseline='Be straightforward and challenge my assumptions. Explain the evidence, key risks and what could change the conclusion. Ask about my goals before assuming a time horizon or position.'
const savedJSON=(key,otherwise)=>JSON.parse(prefs.getItem('grace.'+key)??JSON.stringify(otherwise))
const storeJSON=(key,value)=>prefs.setItem('grace.'+key,JSON.stringify(value))
let board=[],future=[],draft=null,boardEdit=null,boardPreview=null,geometry=null,peer=null,searchSeq=0,runId=0
let logGrace=[]
function contextGrace(question=""){
 const entry=shownMarks(false).find(d=>d.m.type==='Buy-in')?.m.a
 return {pastDecisions:relevantDecisions(question),mode:$('mode').value,profile:$('profile').value,thesis:$('journal').value,entryPrice:entry?.p,...(entry?.date&&{entryDate:entry.date}),observations:logGrace.filter(i=>i.ticker===selected).slice(0,5)}
}
function switchGrace(){
 past=[];board=savedJSON('marks.'+selected,[]);future=[];draft=boardEdit=boardPreview=geometry=peer=chartPick=null
 showPick();showSettings()
 $('compare').textContent='Compare';$('pen').value='Pan';$('hint').textContent=''
 const thesis=savedJSON('thesis.'+selected,{})
 $('thesisFor').value=thesis.support||'';$('thesisAgainst').value=thesis.challenge||'';$('thesisOn').checked=!!thesis.on
 $('journal').value=selected?savedJSON('note.'+selected,''):'';$('noteLabel').textContent=selected

 $('saved').textContent=''
}
function saveBoard(){if(typeof patternAnchor!=='undefined')patternAnchor=null;storeJSON('marks.'+selected,board);followAsk();paint();showPick();showSettings()}
// One finished change is one undo step and one save.
function commitBoard(next){
 past.push(board);if(past.length>100)past.shift()
 future=[];restoreBoard(next)
}
function restoreBoard(next){followMarks(board,next);board=next;draft=boardEdit=boardPreview=null;saveBoard()}
function undoBoard(shortcut=false){
 if(past.length){future.push(board);restoreBoard(past.pop())}
 // The button can also take back drawings from an earlier session. The shortcut cannot.
 else if(!shortcut&&board.length&&!board.at(-1).locked){future.push(board);restoreBoard(board.slice(0,-1))}
}
function redoBoard(){if(future.length){past.push(board);restoreBoard(future.pop())}}
function addMark(m){
 if(fibRatios[m.type]&&!m.style&&chartPrefs.fib.manual)m.style=structuredClone(chartPrefs.fib.manual)
 if(!chartPrefs.show.marks)showMarks(true)
 commitBoard([...(m.type==='Buy-in'?board.filter(item=>item.type!==m.type):board),m])
 $('pen').value='Pan';$('hint').textContent=''
 if(m.type!=='Buy-in')setPick({kind:'mark',index:board.length-1})
}
// Drawings in view, with an unfinished drag or style preview in place of the saved mark.
function shownMarks(live=true){
 const edit=live&&(boardEdit||boardPreview),list=chartPrefs.show.marks?board.map((m,index)=>({m:edit?.index===index?edit.mark:m,index})).filter(x=>!x.m.hidden):[]
 if(live&&draft)list.push({m:draft,index:-1})
 return list
}
let past=[]
// Anchors are saved by candle and price. A date without its own candle uses the one before it.
let barKeys={}
function barIndexOf(date){
 if(barKeys.bars!==plotBars){
  barKeys={bars:plotBars,map:new Map(),days:new Map()}
  plotBars.forEach((b,i)=>{barKeys.map.set(b.key,i);const d=b.date.slice(0,10);if(!barKeys.days.has(d))barKeys.days.set(d,i)})
 }
 const day=chartFrame==='fourHour'&&date.length===10,key=day?date:candleKey(date,chartFrame),found=(day?barKeys.days:barKeys.map).get(key)
 if(found!==undefined)return found
 let lo=0,hi=plotBars.length
 while(lo<hi){const mid=lo+hi>>1;if(plotBars[mid].key<=key)lo=mid+1;else hi=mid}
 return lo-1
}
const markX=a=>geometry.x(barIndexOf(a.date)-geometry.first)
const oneClick=['Horizontal','Stop','Target','Note'],onePrice=['Buy-in','Stop','Target','Horizontal'],twoPoints=['Trend','Zone','Measure','Fibonacci','Extension']
function point(e,snap=false){
 const g=geometry
 if(!g||!series.length)return
 const i=Math.min(g.bars.length-1,Math.max(0,Math.floor(e.offsetX/g.dx)))
 if(snap&&chartPrefs.snap&&!e.altKey){const near=snapCandle(g.bars,i,e.offsetX,e.offsetY,g);if(near)return near}
 return {date:g.bars[i].date,p:+g.invert(Math.min(g.base,Math.max(g.top,e.offsetY))).toFixed(4)}
}
function handlesOf(m){
 const ends=twoPoints.includes(m.type)?['a','b']:onePrice.includes(m.type)?['a']:[]
 return ends.map(end=>({end,x:onePrice.includes(m.type)?geometry.width-24:markX(m[end]),y:geometry.y(m[end].p)})).filter(h=>h.x>=0&&h.x<=geometry.width&&h.y>=geometry.top-6&&h.y<=geometry.base+6)
}
function handleAt(e){
 const m=pickedMark()
 if(!m||m.locked||m.hidden||!chartPrefs.show.marks||!geometry)return
 return handlesOf(m).map(h=>({...h,d:Math.hypot(h.x-e.offsetX,h.y-e.offsetY)})).filter(h=>h.d<=11).sort((a,b)=>a.d-b.d)[0]
}
function startEdit(e){
 const h=$('pen').value==='Pan'&&handleAt(e)
 if(!h)return false
 chart.setPointerCapture(e.pointerId)
 boardEdit={index:chartPick.index,end:h.end,mark:pickedMark(),x:e.offsetX,y:e.offsetY,moved:false}
 return true
}
function cancelGesture(){
 if(!draft&&!boardEdit)return false
 draft=boardEdit=null;$('pen').value='Pan';$('hint').textContent='Cancelled. Nothing was saved.';paint()
 return true
}
function markAt(e){
 const g=geometry,X=e.offsetX,Y=e.offsetY
 const seg=(x1,y1,x2,y2)=>{const dx=x2-x1,dy=y2-y1,t=Math.max(0,Math.min(1,((X-x1)*dx+(Y-y1)*dy)/(dx*dx+dy*dy||1)));return Math.hypot(X-x1-t*dx,Y-y1-t*dy)}
 let best=null,near=6
 for(const {m,index} of shownMarks(false)){
  const ax=markX(m.a),bx=markX(m.b),ay=g.y(m.a.p),by=g.y(m.b.p)
  let d=99
  if(onePrice.includes(m.type))d=Math.abs(Y-ay)
  else if(m.type==='Note')d=X>=ax-4&&X<=ax+90&&Y>=ay-13&&Y<=ay+5?0:99
  else if(m.type==='Freehand')for(let i=1;i<m.points.length;i++)d=Math.min(d,seg(markX(m.points[i-1]),g.y(m.points[i-1].p),markX(m.points[i]),g.y(m.points[i].p)))
  else if(m.type==='Zone')d=Math.min(seg(ax,ay,bx,ay),seg(bx,ay,bx,by),seg(bx,by,ax,by),seg(ax,by,ax,ay))
  else if(m.type==='Risk / reward'){const right=Math.min(g.width,Math.max(ax+105,bx));d=Math.min(...[m.a.p,m.b.p,m.target].filter(p=>p>0).map(p=>seg(ax,g.y(p),right,g.y(p))))}
  else{
   d=seg(ax,ay,bx,by)
   if(fibRatios[m.type]){const [from,to]=levelSpan(fibLook(m.style,'manual',m.color),ax,bx,g.width);if(X>=from&&X<=to)for(const l of markLevels(m))d=Math.min(d,Math.abs(Y-g.y(l.price)))}
  }
  if(d<=near){near=d;best=index}
 }
 return best
}
function startDrawing(e){
 const type=$('pen').value
 if(type==='Pan'||!geometry)return false
 if(e.offsetY>geometry.base||e.offsetX>geometry.width)return true
 const a=point(e,twoPoints.includes(type))
 if(!a)return true
 chart.setPointerCapture(e.pointerId)
 const m={type,a,b:a,color:$('ink').value}
 if(type==='Note'){m.text=prompt('Annotation')?.slice(0,120);if(!m.text)return true}
 if(oneClick.includes(type))addMark(m)
 else {draft=m;draftFrom={x:e.offsetX,y:e.offsetY};if(fibRatios[type]&&chartPrefs.fib.manual)m.style=structuredClone(chartPrefs.fib.manual);if(type==='Freehand')draft.points=[a]}
 return true
}
let draftFrom=null
function moveDrawing(e){
 if(boardEdit){
  const p=point(e,twoPoints.includes(boardEdit.mark.type))
  if(!boardEdit.moved&&Math.hypot(e.offsetX-boardEdit.x,e.offsetY-boardEdit.y)<3||!p)return
  boardEdit.moved=true
  boardEdit.mark=onePrice.includes(boardEdit.mark.type)?{...boardEdit.mark,a:{...boardEdit.mark.a,p:p.p},b:{...boardEdit.mark.b,p:p.p}}:{...boardEdit.mark,[boardEdit.end]:p}
  return
 }
 if(!draft)return
 draft.b=point(e,twoPoints.includes(draft.type))
 if(draft.points&&draft.points.length<600)draft.points.push(draft.b)
}
function endDrawing(e){
 if(boardEdit){
  moveDrawing(e)
  const {index,mark,moved}=boardEdit
  boardEdit=null
  if(moved)commitBoard(board.map((m,i)=>i===index?mark:m));else paint()
  return
 }
 if(draft){
 // A click without a drag has no second point.
 if(draftFrom&&Math.hypot(e.offsetX-draftFrom.x,e.offsetY-draftFrom.y)<4){draft=draftFrom=null;$('hint').textContent='Press, drag to the end of the move, then release.';paint();return}
 draftFrom=null;moveDrawing(e);if(draft.type==='Risk / reward'){const target=Number(prompt('Dragged from entry to stop. Enter target price.',(3*draft.a.p-2*draft.b.p).toFixed(2)));if(!Number.isFinite(target)||target<=0||(target-draft.a.p)*(draft.b.p-draft.a.p)>=0){draft=null;paint();$('hint').textContent='Target must be opposite the stop across entry.';return}draft.target=target}addMark(draft)}}
function extraPrices(bars){
 const shown=shownMarks(false).map(x=>x.m),values=shown.filter(d=>d.type==='Extension').map(d=>d.a.p+2.618*(d.b.p-d.a.p))
 values.push(...shown.filter(d=>onePrice.includes(d.type)).map(d=>d.a.p))
 for(const d of shown)if(d.type==='Risk / reward')values.push(d.a.p,d.b.p,d.target)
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
 const {bars,x,y,width,top,base,line,label}=g,px=markX,notes=[]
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
 for(const {m} of shownMarks()){
  const {type,a,b,color:c}=m,ax=px(a),bx=px(b),ay=y(a.p),by=y(b.p)
  if(onePrice.includes(type)){line(0,ay,width,ay,c);notes.push({text:type+' '+usd(a.p),x:5,y:ay,color:c,size:11})}
  else if(type==='Note')label(m.text,ax,ay,c)
  else if(type==='Freehand')m.points.slice(1).forEach((pt,i)=>line(px(m.points[i]),y(m.points[i].p),px(pt),y(pt.p),c))
  else if(type==='Risk / reward')drawRisk(g,m,ax,bx)
  else if(type==='Zone'){ctx.fillStyle=c+'40';ctx.fillRect(ax,ay,bx-ax,by-ay)}
  else if(fibRatios[type]){
   const look=fibLook(m.style,'manual',c)
   paintLevels(markLevels(m).map(l=>({...l,...look.level(l.pct)})),look,levelSpan(look,ax,bx,width),g,notes)
   line(ax,ay,bx,by,c)
  }else{line(ax,ay,bx,by,c);if(type==='Measure')label(pct(100*(b.p/a.p-1)),bx,by,c)}
 }
 paintNotes(notes,top,base)
 ctx.restore()
 // A finger drags the drawing, not the page, while there is something to drag.
 const picked=pickedMark();chart.style.touchAction=$('pen').value!=='Pan'||picked&&!picked.locked?'none':''
}
// Drawn last, so a pattern marker never covers a handle. A filled handle is locked.
function paintHandles(){
 const m=chartPick?.kind==='mark'&&shownMarks().find(x=>x.index===chartPick.index)?.m
 if(!m)return
 ctx.save();ctx.lineWidth=2;ctx.strokeStyle=m.color
 for(const h of handlesOf(m)){ctx.beginPath();ctx.arc(h.x,h.y,5,0,2*Math.PI);ctx.fillStyle=m.locked?m.color:'#0a1017';ctx.fill();ctx.stroke()}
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
  const inChart=!!e.target.closest?.('#desk main'),typing=!!e.target.closest?.('textarea,[contenteditable],input:not([type=checkbox],[type=color],[type=range])')
  if(e.key==='Escape'){
   if(cancelGesture()){e.preventDefault();return}
   $('matches').replaceChildren();$('pen').value='Pan';if(inChart&&!typing)chartPick=null
   document.body.classList.remove('wide');showPick();paint()
  }
  // Typing keeps its own undo everywhere.
  if(!inChart||typing||draft||boardEdit)return
  const key=e.key.toLowerCase()
  if((e.ctrlKey||e.metaKey)&&!e.altKey&&['z','y'].includes(key)){e.preventDefault();if(key==='y'||e.shiftKey)redoBoard();else undoBoard(true)}
  if(['Delete','Backspace'].includes(e.key)&&e.target===chart&&pickedMark()){e.preventDefault();removeMark(chartPick.index)}
 })

 $('entry').onclick=()=>{const p=Number(prompt('Average entry price per share in USD',board.find(m=>m.type==='Buy-in')?.a.p||''));if(p>0&&Number.isFinite(p)){const a={date:series.at(-1)?.date,p};addMark({type:'Buy-in',a,b:a,color:'#60efbf'})}}
 $('undo').onclick=()=>undoBoard();$('redo').onclick=redoBoard
 $('pen').onchange=()=>{$('hint').textContent=$('pen').value==='Risk / reward'?'Drag from entry to stop, then enter a target.':['Trend','Zone','Measure','Freehand','Fibonacci','Extension'].includes($('pen').value)?'Press at the start of the move, drag to its end and release. Esc cancels.':$('pen').value==='Pan'?'':'Click a price on the chart.';paint()}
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
