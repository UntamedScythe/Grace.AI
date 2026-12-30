// Legend, price labels, selection, settings and prepared questions for the main chart. The numbers come from chart-levels.js.
let chartPrefs=chartTools(),linesVersion=0,linesCache={},zonesCache={},chartPick=null,chartAsk=null,settingsTab='lines',settingsFrom=null,fibGroup='mine'
const frameWords={fourHour:'4-hour',day:'daily',week:'weekly',month:'monthly'}
const lineAbout={SMA:'Average of the last N closes.',EMA:'Average close that gives recent candles more weight.',VWAP:'Average price of the last N candles, weighted by volume.',BB:'SMA 20 with bands two standard deviations above and below.',RSI:'Compares gains and losses over 14 candles.'}
function saveCharts(){storeJSON('charts',{layouts,tools:chartPrefs})}
function shownLines(){
 const key=[...visible].join()+'|'+linesVersion
 if(linesCache.bars!==plotBars||linesCache.key!==key)linesCache={bars:plotBars,key,list:priceLines(plotBars,chartPrefs.lines,visible)}
 return linesCache.list
}
// One place changes a setting. A preview redraws, a finished change is also saved.
function changeCharts(change,save=true){
 change(chartPrefs);linesVersion++;nameLines()
 if(save){saveCharts();followAsk()}
 paint();showPick()
}
function nameLines(){
 for(const key of Object.keys(chartLines)){
  const s=lineSettings(chartPrefs.lines,key),b=document.querySelector('[data-study='+key+']')
  styles[key][1]=s.color
  if(!chartLines[key].fixed)styles[key][0]=s.label
  if(b){b.textContent=styles[key][0];b.style.setProperty('--tag',s.color)}
 }
}
function setStudy(key,on){
 if(on)visible.add(key);else visible.delete(key)
 showStudies();chartPrefs.on=[...visible];saveCharts()
 if(chartPick?.kind==='line'&&chartPick.id===key&&!on)setPick(null)
 followAsk();paint();showSettings()
}
function showStudies(){
 for(const b of document.querySelectorAll('[data-study]')){const on=visible.has(b.dataset.study);b.classList.toggle('active',on);b.setAttribute('aria-pressed',on)}
}
const lastShown=()=>Math.max(0,plotBars.length-1-back)
const stillForming=i=>i===plotBars.length-1&&(patternData?.closed??i)<i
const barAt=key=>key==null?lastShown():plotBars.findIndex(b=>b.key===key)

// New candles arrived. Values in the bar, an open panel and an unsent question follow them.
function candlesChanged(){followAsk();showPick();showSettings()}

// ---- Legend
let legendKey=null,legendCells=[],legendAt=-1
function clearLegend(){legendKey=null;$('studyValues').replaceChildren();showMore([])}
function renderLegend(i){
 const box=$('studyValues'),lines=shownLines(),on=chartPrefs.show.legend,key=on+'|'+linesVersion+'|'+lines.map(l=>l.id).join()
 legendAt=i
 if(key!==legendKey){
  legendKey=key;legendCells=[]
  const chips=[]
  for(const name of on?[...new Set(lines.map(l=>l.key))]:[]){
   const own=lines.filter(l=>l.key===name),chip=act('',()=>{$('tip').hidden=true;setPick({kind:'line',id:name,key:plotBars[legendAt]?.key})}),value=element('b')
   chip.dataset.line=name;chip.style.setProperty('--ink',own[0].color);chip.setAttribute('aria-describedby','tip')
   chip.append(element('span',name==='bands'?'BB 20':own[0].label),value)
   for(const ev of ['mouseenter','focus'])chip.addEventListener(ev,()=>{if(ev==='mouseenter'||chip.matches(':focus-visible'))showTip(chip,explainLine(name,legendAt))})
   for(const ev of ['mouseleave','blur'])chip.addEventListener(ev,()=>$('tip').hidden=true)
   chips.push(chip);legendCells.push({value,ids:own.map(l=>l.id),n:own[0].n})
  }
  const note=element('span');note.className='legendNote';chips.push(note);legendCells.note=note
  box.replaceChildren(...chips)
 }
 const byId=new Map(lines.map(l=>[l.id,l]))
 for(const c of legendCells){
  const text=c.ids.map(id=>byId.get(id).values[i]).some(Number.isFinite)?c.ids.map(id=>priceLabel(byId.get(id).values[i])).join(' / '):i<c.n-1?'needs '+c.n+' candles':'—'
  if(c.value.textContent!==text)c.value.textContent=text
 }
 const note=on?studyNotes(plotBars[i]):''
 if(legendCells.note.textContent!==note)legendCells.note.textContent=note
}
function candleState(i){
 const last=i===plotBars.length-1
 return [cursor!==null?'Selected':back>0?'Last in view':'Latest',back>0&&cursor===null?'earlier than the latest '+plotBars.at(-1).date:'',stillForming(i)?'still forming':last?'completed':''].filter(Boolean).join(' · ')
}
function lineRelation(l,i){
 const v=l.values[i],close=plotBars[i].c,d=priceDistance(close,v)
 if(!Number.isFinite(v))return l.label+(i<l.n-1?' needs '+l.n+' candles. '+(i+1)+' are loaded.':' has no value here.')
 return l.label+' '+usd(v)+'. '+(d==null?'No percentage from a price of zero or less.':Math.abs(d)<.05?'The close of '+usd(close)+' is level with it.':'The close of '+usd(close)+' is '+pct(Math.abs(d))+(d>0?' above.':' below.')+' Distance '+(d>0?'+':'−')+pct(Math.abs(d))+'.')
}
function explainLine(name,i){
 if(!plotBars[i])return ''
 const own=shownLines().filter(l=>l.key===name)
 return [lineAbout[chartLines[name].kind].replace('last N','last '+own[0]?.n),...own.map(l=>lineRelation(l,i)),plotBars[i].date+' · '+frameWords[chartFrame]+' candles'+(stillForming(i)?' · still forming':'')].join('\n')
}

// ---- Price labels beside the axis
function laneTags(){
 if(!plotBars.length)return []
 const i=lastShown(),b=plotBars[i],tags=[]
 if(chartPrefs.show.labels){
  tags.push({text:'Close  '+priceLabel(b.c),price:b.c,color:color(b.c-b.o),rank:0,h:16,size:11,solid:back<=0,close:true})
  shownLines().forEach((l,k)=>{if(Number.isFinite(l.values[i]))tags.push({text:l.label+'  '+priceLabel(l.values[i]),price:l.values[i],color:l.color,rank:1+k*2,h:16,size:11})})
 }
 const order=pctText=>2+2*['61.8','50','38.2','23.6','78.6','0','100','161.8','127.2','200','261.8'].indexOf(pctText)
 if(autoFibShown()){const look=autoLook();if(look.side==='right'&&look.extend!=='swing')for(const l of autoFibLevels())tags.push({text:l.pct+'%  '+priceLabel(l.price),price:l.price,color:l.color,rank:order(l.pct),h:look.size+5,size:look.size})}
 // With several sets of levels in view, a drawing's labels carry its number.
 const fibs=shownMarks().filter(({m})=>fibRatios[m.type]&&m.b),several=fibs.length+Number(autoFibShown())>1
 for(const {m,index} of fibs){
  const name=several&&index>=0?'#'+(index+1)+'  ':'',look=fibLook(m.style,'manual',m.color)
  if(look.side==='right'&&look.extend!=='swing')for(const l of markLevels(m))tags.push({text:name+l.pct+'%  '+priceLabel(l.price),price:l.price,color:look.level(l.pct).color,rank:order(l.pct)+.5,h:look.size+5,size:look.size})
 }
 return tags
}
const textWidths=new Map()
function widthOf(t){
 // Digits share one width, so a price only needs measuring once per length.
 const key=t.size+t.text.replace(/\d/g,'0')
 if(!textWidths.has(key)){if(textWidths.size>400)textWidths.clear();ctx.font='600 '+t.size+'px Segoe UI';textWidths.set(key,ctx.measureText(t.text).width)}
 return textWidths.get(key)
}
const laneWidth=tags=>tags.length?Math.ceil(Math.max(...tags.map(widthOf)))+21:0
let moreKey=''
function paintLane(tags,{y,top,base,width,line}){
 const shown=tags.map(t=>({...t,y:y(t.price)})).filter(t=>t.price>0&&t.y>=top-2&&t.y<=base+2)
 const {placed,hidden}=layoutLabels(shown,top-7,base+34)
 ctx.save();ctx.textBaseline='middle'
 for(const t of placed){
  const left=width+11,wide=widthOf(t)+10
  line(width,t.y,left,t.at,t.color)
  ctx.fillStyle=t.solid?t.color:'#0e1a26';ctx.fillRect(left,t.at-t.h/2+.5,wide,t.h-1)
  if(t.close&&!t.solid){ctx.strokeStyle=t.color;ctx.strokeRect(left+.5,t.at-t.h/2+1,wide-1,t.h-2)}
  else if(!t.solid){ctx.fillStyle=t.color;ctx.fillRect(left,t.at-t.h/2+.5,2,t.h-1)}
  ctx.fillStyle=t.solid?'#071522':t.color;ctx.font='600 '+t.size+'px Segoe UI';ctx.fillText(t.text,left+6,t.at+.5)
 }
 if(back>0&&tags.length){ctx.fillStyle='#ffcf87';ctx.font='11px Segoe UI';ctx.fillText('At '+plotBars[lastShown()].date.slice(0,10),width+11,6)}
 ctx.restore();showMore(hidden)
 return placed
}
function showMore(hidden){
 const list=[...hidden].sort((a,b)=>b.price-a.price),key=list.map(t=>t.text+t.color).join('|'),box=$('labelMore')
 if(key===moreKey)return
 moreKey=key;box.hidden=!list.length
 if(!list.length)return
 box.querySelector('summary').textContent=list.length+' more price'+(list.length>1?'s':'')
 box.querySelector('ul').replaceChildren(...list.map(t=>{const li=element('li',t.text);li.style.color=t.color;return li}))
}

// ---- Fibonacci lines, shared by drawings and the automatic swing
function paintLevels(levels,look,[from,to],{y,top,base,line,width},notes){
 ctx.save();ctx.beginPath();ctx.rect(0,top-1,width,base-top+2);ctx.clip()
 for(const l of levels){
  const py=y(l.price)
  if(!(l.price>0)||py<top-1||py>base+1||to<0||from>width)continue
  ctx.globalAlpha=look.opacity/100;ctx.lineWidth=l.width;ctx.setLineDash(dashFor(look,l.pct));line(from,py,to,py,l.color)
  if(look.side==='left'||look.side==='right'&&look.extend==='swing')notes.push({text:l.pct+'% '+usd(l.price),x:look.side==='left'?Math.max(0,from)+5:Math.min(width-90,to+5),y:py,color:l.color,size:look.size})
 }
 ctx.restore()
}
const levelSpan=(look,ax,bx,width)=>look.extend==='full'?[0,width]:look.extend==='right'?[Math.min(ax,bx),width]:[Math.min(ax,bx),Math.max(ax,bx)]
// In-chart text sits above its line. A second label in the same place moves aside, and is left out if there is no room.
function paintNotes(notes,top,base){
 const used=[]
 ctx.save()
 for(const n of notes){
  ctx.font=n.size+'px Segoe UI'
  const wide=n.wide??ctx.measureText(n.text).width+6,clash=y=>used.some(u=>Math.abs(u.y-y)<(u.size+n.size)/2+2&&n.x<u.x+u.wide&&u.x<n.x+wide)
  const at=[-3,n.size+1,-n.size-5,2*n.size+4].map(d=>n.y+d).find(v=>v>=top-7&&v<=base+8&&!clash(v))
  if(at==null)continue
  used.push({x:n.x,y:at,wide,size:n.size})
  ctx.fillStyle='#0a1017c4';ctx.fillRect(n.x-2,at-n.size+1,wide,n.size+2);ctx.fillStyle=n.color;ctx.fillText(n.text,n.x,at)
 }
 ctx.restore()
}

// ---- Price zones, using only candles up to the one asked about
function zonesAt(i){
 if(!chartPrefs.zones.on||!plotBars[i])return []
 const fibOn=autoFibShown()&&i===plotBars.length-1,key=[i,linesVersion,[...visible].join(),chartFrame,selected,fibOn,fibOn?JSON.stringify(displaySwing()):'',chartPrefs.show.marks,viewSpan(),$('zoneWidth')?.value].join('|')
 if(zonesCache.bars===plotBars&&zonesCache.board===board&&zonesCache.key===key)return zonesCache.list
 const bar=plotBars[i],inputs=[]
 for(const l of shownLines()){
  const v=l.values[i],old=l.values[i-5]
  inputs.push({name:l.label,price:v,series:l.series,kind:l.kind==='VWAP'?'volume':'average',...(!l.id.startsWith('bands.')&&Number.isFinite(old)&&Number.isFinite(v)&&{slope:Math.sign(v-old)})})
 }
 const swing=(name,from,to,pct,price,extension)=>inputs.push({name,price,kind:'swing',series:pct==='0'?'pivot:'+to.p:pct==='100'?'pivot:'+(extension?to.p:from.p):'fib:'+[from.date,from.p,to.date,to.p,pct].join()})
 if(fibOn){const s=displaySwing();for(const l of autoFibLevels())swing('Auto Fib '+l.pct+'%',s.from,s.to,l.pct,l.price)}
 for(const {m,index} of shownMarks(false)){
  if(!m.a||!m.b||!drawnBy(m,plotBars,i,chartFrame))continue
  if(fibRatios[m.type])for(const l of markLevels(m))swing('Drawing '+(index+1)+' '+l.pct+'%',m.a,m.b,l.pct,l.price,m.type==='Extension')
  else if(['Horizontal','Stop','Target','Buy-in'].includes(m.type))inputs.push({name:'Your '+m.type.toLowerCase()+' line',price:m.a.p,series:'mark:'+index,kind:'mark'})
 }
 for(const l of chartLevels(plotBars.slice(Math.max(0,i+1-viewSpan()),i+1)))inputs.push({name:l.title.startsWith('52W')?l.title:'Swing '+l.title.toLowerCase(),price:l.p,kind:'swing',series:'pivot:'+l.p})
 const list=priceZones(inputs,{tolerance:chartPrefs.zones.tolerance,close:bar.c}).sort((a,b)=>Math.abs(a.distance)-Math.abs(b.distance)).map(z=>({...z,date:bar.date}))
 zonesCache={bars:plotBars,board,key,list}
 return list
}
const zoneName=z=>({support:'Support zone','resistance':'Resistance zone','at price':'Zone at the price'})[z.side]
const zoneRange=z=>usd(z.low)+(z.high-z.low>=.005?' to '+usd(z.high):'')
function paintZones(zones,{y,width,line,label}){
 if(!zones.length)return []
 const boxes=[]
 for(const z of zones){
  const a=Math.min(y(z.high),y(z.low)-2)-2,b=Math.max(y(z.low),y(z.high)+2)+2,picked=chartPick?.kind==='zone'&&matchZone([z],chartPick.names)
  ctx.fillStyle=picked?'#a9c4e030':'#a9c4e01c';ctx.fillRect(0,a,width,b-a)
  ctx.save();ctx.setLineDash([1,3]);line(0,a,width,a,'#a9c4e088');line(0,b,width,b,'#a9c4e088');ctx.restore()
  const text=z.levels.length+' levels',wide=48
  if(!boxes.some(o=>Math.abs(o.y-(a-3))<15)){ctx.fillStyle='#0a1017c4';ctx.fillRect(width-wide-3,a-13,wide+1,13);label(text,width-wide,a-3,'#c3d5e8');boxes.push({x:width-wide,y:a-3,wide,zone:z})}
 }
 return boxes
}
const matchZone=(zones,names)=>{
 const score=z=>z.levels.filter(l=>names.includes(l.name)).length
 return [...zones].sort((a,b)=>score(b)-score(a)).find(z=>score(z)>1)
}

// ---- Selection
function setPick(target){chartPick=target;showPick();showSettings();paint()}
function pickedMark(target=chartPick){return target?.kind==='mark'?board[target.index]:undefined}
// Undo, redo and edits replace the list. Follow the selected drawing to its new place, or let go of it.
function followMarks(before,after){
 const move=t=>{
  if(t?.kind!=='mark')return t
  const m=before[t.index],i=after.indexOf(m)
  return i>=0?{...t,index:i}:before.length===after.length?t:null
 }
 chartPick=move(chartPick)
 if(chartAsk?.target&&chartAsk.ticker===selected)chartAsk.target=move(chartAsk.target)
}
function pickAt(e){
 const g=geometry
 if(!g||e.offsetX>g.width)return setPick(null)
 const zone=g.zoneBoxes?.find(b=>e.offsetX>=b.x-4&&Math.abs(e.offsetY-(b.y-4))<9)?.zone
 if(zone)return pickZone(zone)
 const mark=markAt(e)
 if(mark!=null)return setPick({kind:'mark',index:mark})
 const i=lastShown()-g.bars.length+1+Math.max(0,Math.min(g.bars.length-1,Math.floor(e.offsetX/g.dx)))
 let best=null,near=7
 for(const l of shownLines()){const v=l.values[i],d=Number.isFinite(v)?Math.abs(g.y(v)-e.offsetY):99;if(d<near){near=d;best=l}}
 if(best)return setPick({kind:'line',id:best.key,key:plotBars[i].key})
 if(chartPick)setPick(null)
}
const pickZone=z=>setPick({kind:'zone',names:z.levels.map(l=>l.name),key:plotBars.find(b=>b.date===z.date)?.key})
function showPick(){
 const bar=$('pickBar'),f=chartPick&&chartFacts(chartPick)
 if(!f){if(chartPick&&plotBars.length)chartPick=null;bar.hidden=true;return}
 const out=[],mark=pickedMark(),small=(text,label,fn,off)=>{const b=act(text,fn);b.setAttribute('aria-label',label);b.title=label;b.disabled=!!off;out.push(b);return b}
 if(chartPick.kind==='line'){
  out.push(element('span',f.values.map(v=>v.name+' '+priceLabel(v.price)).join(' / ')+' · '+f.date+(f.values.length===1&&f.values[0].closeVsLinePct!=null?' · close '+signed(f.values[0].closeVsLinePct):'')))
  const id=chartPick.id
  small('Style','Line settings',()=>openSettings('lines',$('pickBar')));small('Hide','Hide this line',()=>setStudy(id,false))
 }else if(mark){
  const index=chartPick.index
  out.push(element('span',f.type+' '+(f.from.price===f.to.price?priceLabel(f.from.price):priceLabel(f.from.price)+' → '+priceLabel(f.to.price))))
  const ink=element('input');ink.type='color';ink.value=isColor(mark.color)?mark.color:'#f6c56a';ink.disabled=!!mark.locked;ink.setAttribute('aria-label','Drawing color');ink.title='Drawing color'
  ink.onchange=()=>editMark(index,{color:ink.value});out.push(ink)
  if(fibRatios[mark.type])small('Style','Fibonacci levels and style',()=>{fibGroup='mine';openSettings('fib',$('pickBar'))})
  small(mark.locked?'Unlock':'Lock',mark.locked?'Unlock this drawing':'Lock against changes',()=>editMark(index,{locked:!mark.locked}))
  small('Hide','Hide this drawing',()=>editMark(index,{hidden:true}));small('Delete','Delete this drawing',()=>removeMark(index),mark.locked)
 }else{
  out.push(element('span',zoneName(f)+' '+zoneRange(f)+' · '+f.levels.length+' levels'));small('Details','Zone details',()=>openSettings('zones',$('pickBar')))
 }
 out.push(act('Ask Grace',()=>askChart(chartPick)));small('✕','Clear selection',()=>{setPick(null);chart.focus({preventScroll:true})})
 // Keep the keyboard on the same control while the bar is rebuilt.
 const at=[...bar.children].indexOf(document.activeElement)
 bar.replaceChildren(...out);bar.hidden=false
 if(at>=0)(bar.children[at]??bar.lastChild).focus()
}
const signed=v=>(v>=0?'+':'−')+pct(Math.abs(v))
function editMark(index,change){
 const m={...board[index],...change}
 for(const k of ['locked','hidden'])if(!m[k])delete m[k]
 commitBoard(board.map((x,i)=>i===index?m:x))
}
function removeMark(index){if(board[index]&&!board[index].locked){commitBoard(board.filter((_,i)=>i!==index));chart.focus({preventScroll:true})}}

// ---- What Grace is told, and the question prepared for her
// Every number comes from the arrays the chart is drawn from, at one named candle.
function chartFacts(target){
 const i=barAt(target.key),bar=plotBars[i]
 if(!bar)return null
 const base={interval:chartFrame,date:bar.date,close:bar.c,candle:stillForming(i)?'still forming':'completed',...(i<plotBars.length-1&&{historical:true,latestCandle:plotBars.at(-1).date})}
 if(target.kind==='line'){
  const own=shownLines().filter(l=>l.key===target.id)
  if(!own.length)return null
  const s=own[0]
  return {kind:'indicator',name:target.id==='bands'?'BB 20':s.label,...(chartLines[target.id].kind!=='BB'&&{period:s.n}),...base,values:own.map(l=>lineFact(l,i)),style:{color:s.color,widthPx:s.width,opacityPct:s.opacity}}
 }
 if(target.kind==='mark'){
  const m=board[target.index]
  if(!m||m.hidden||!chartPrefs.show.marks)return null
  const levels=markLevels(m).map(l=>({level:l.pct+'%',price:tidyPrice(l.price)})),near=[...levels].sort((a,b)=>Math.abs(a.price-bar.c)-Math.abs(b.price-bar.c))[0]
  const look=fibRatios[m.type]&&fibLook(m.style,'manual',m.color)
  return {kind:'drawing',by:'user annotation',number:target.index+1,type:m.type,...base,from:{date:m.a.date,price:m.a.p},to:{date:m.b.date,price:m.b.p},...(m.target!=null&&{target:m.target}),...(m.text&&{text:m.text}),...(levels.length&&{levels,nearest:{...near,closeVsLevelPct:rounded(priceDistance(bar.c,near.price))},style:{opacityPct:look.opacity,line:look.dash,extend:look.extend}}),...(m.locked&&{locked:true})}
 }
 const z=matchZone(zonesAt(i),target.names)
 return z?{kind:'zone',...base,...z,distance:undefined,closeVsZonePct:rounded(z.distance),tolerancePct:chartPrefs.zones.tolerance,low:tidyPrice(z.low),high:tidyPrice(z.high),levels:z.levels.map(l=>({...l,price:tidyPrice(l.price)}))}:null
}
const rounded=v=>v==null?null:+v.toFixed(1),tidyPrice=v=>+v.toFixed(2)
const lineFact=(l,i)=>{const v=l.values[i];return Number.isFinite(v)?{name:l.label,price:tidyPrice(v),closeVsLinePct:rounded(priceDistance(plotBars[i].c,v))}:{name:l.label,price:null,missing:i<l.n-1?'needs '+l.n+' candles, '+(i+1)+' loaded':'no value'}}
function askText(f){
 const where='on the '+selected+' '+frameWords[f.interval]+' chart',when=f.date+(f.candle==='still forming'?' (still forming)':'')
 if(f.kind==='indicator')return 'Explain '+f.name+' '+where+'. On '+when+' the close was '+usd(f.close)+' and '+f.values.map(v=>v.price==null?v.name+' had no value ('+v.missing+')':v.name+' was '+usd(v.price)).join(', ')+'. What does this support, what conflicts with it and what would change the reading?'
 if(f.kind==='drawing')return 'Explain my selected '+f.type+' drawing '+where+(f.from.price===f.to.price?' at '+usd(f.from.price):' from '+usd(f.from.price)+' on '+f.from.date+' to '+usd(f.to.price)+' on '+f.to.date)+'. '+(f.nearest?'The nearest level is '+f.nearest.level+' at '+usd(f.nearest.price)+'. ':'')+'On '+when+' the close was '+usd(f.close)+'. What does the drawing suggest, and what would weaken that reading?'
 return 'Explain the '+(f.side==='at price'?'price zone':f.side+' zone')+' from '+usd(f.low)+' to '+usd(f.high)+' '+where+'. It contains '+f.levels.map(l=>l.name+' '+usd(l.price)).join(', ')+'. On '+when+' the close was '+usd(f.close)+'. Which of these levels are independent, what conflicts, and what would break the zone?'
}
// The candle a question is about. A prepared question keeps its own. Any other question is about the last visible one.
function askedIndex(){
 const t=chartAsk?.ticker===selected&&chartAsk.frame===chartFrame&&$('q').value.includes(chartAsk.text)?chartAsk.target:null,i=t?barAt(t.key):-1
 return i>=0?i:lastShown()
}
// The candles in view, ending at that one.
function askedBars(){const n=geometry?.bars.length||0,i=askedIndex();return n?plotBars.slice(Math.max(0,i+1-n),i+1):[]}
// Drawings that existed by then. The rest stay saved and on the chart.
const seenMarks=()=>plotBars.length?shownMarks(false).filter(x=>drawnBy(x.m,plotBars,askedIndex(),chartFrame)):shownMarks(false)
const inTime=target=>target.kind!=='mark'||!!board[target.index]&&drawnBy(board[target.index],plotBars,barAt(target.key),chartFrame)
// Prepare a question and wait for Send. Anything already typed stays above it.
function askChart(target){
 target={...target,key:target.key??plotBars[lastShown()]?.key}
 if(!inTime(target)){$('hint').textContent='This drawing ends after the last candle in view. Scroll forward to ask about it.';return}
 const f=target&&chartFacts(target)
 if(!f)return
 const q=$('q'),text=askText(f),had=chartAsk&&q.value.includes(chartAsk.text)
 const value=had?q.value.replace(chartAsk.text,()=>text):q.value.trim()?q.value.trimEnd()+'\n\n'+text:text
 panel('Chat')
 if(value.length>q.maxLength){$('chatState').textContent='Shorten your draft to add this question.';q.focus();return}
 q.value=value;draftedText=text;draftedTicker=selected
 chartAsk={ticker:selected,frame:chartFrame,target,text}
 $('chatState').textContent='Review the question, then send.'
 showAlignment();q.focus();q.setSelectionRange(value.length,value.length)
}
// Keep an unsent question equal to the chart. If its subject is gone, take back only the text Grace prepared.
function followAsk(){
 if(!chartAsk)return
 const q=$('q')
 if(!q.value.includes(chartAsk.text)){chartAsk=null;return}
 if(selected!==chartAsk.ticker||!plotBars.length)return
 if(chartAsk.target&&chartAsk.frame!==chartFrame)Object.assign(chartAsk,{frame:chartFrame,target:{...chartAsk.target,key:plotBars[lastShown()].key}})
 const f=chartAsk.target&&inTime(chartAsk.target)&&chartFacts(chartAsk.target),text=f?askText(f):''
 if(text===chartAsk.text)return
 const caret=q.selectionStart
 q.value=q.value.replace(chartAsk.text,()=>text);q.setSelectionRange(caret,caret)
 if(f){chartAsk.text=draftedText=text}
 else{q.value=q.value.trim();chartAsk=null;draftedText='';draftedTicker='';$('chatState').textContent='The item you asked about is not shown at that date, so its question was removed.'}
 showAlignment()
}
// The item in the draft comes first, then the current selection.
function focusContext(){
 followAsk()
 const t=chartAsk?(chartAsk.ticker===selected?chartAsk.target:null):chartPick
 return t&&inTime(t)?chartFacts(t):null
}
function linesContext(){
 if(!plotBars.length)return {}
 const i=askedIndex(),zones=zonesAt(i).slice(0,3)
 return {indicators:[...visible].map(k=>styles[k]?.[0]??k),lines:shownLines().map(l=>lineFact(l,i)),lastCandle:stillForming(i)?'still forming':'completed',...(i<plotBars.length-1&&{historical:true,latestCandle:plotBars.at(-1).date}),...(zones.length&&{zones:zones.map(z=>({side:z.side,low:tidyPrice(z.low),high:tidyPrice(z.high),closeVsZonePct:rounded(z.distance),levels:z.levels.map(l=>l.name+' '+tidyPrice(l.price)),...(z.conflicts.length&&{conflicts:z.conflicts}),...(z.shared&&{shared:z.shared})}))})}
}

// ---- Settings panel
function openSettings(tab,from){
 settingsFrom=from??settingsFrom;settingsTab=tab;$('chartSettings').hidden=false;showSettings()
 for(const id of ['chartGear','drawGear'])$(id).setAttribute('aria-expanded',true)
 $('settingTabs').querySelector('[aria-pressed=true]').focus({preventScroll:true})
}
function closeSettings(){
 $('chartSettings').hidden=true
 for(const id of ['chartGear','drawGear'])$(id).setAttribute('aria-expanded',false)
 const back=settingsFrom?.id==='pickBar'?(settingsFrom.hidden?chart:settingsFrom.querySelector('button')):settingsFrom
 ;(back??chart).focus({preventScroll:true})
}
function field(kind,name,value,{options,min,max,step,off,preview,done}){
 const f=element(kind==='select'?'select':'input')
 if(kind==='select')for(const [v,t] of options)f.add(new Option(t,v))
 else{f.type=kind;if(min!=null)f.min=min;if(max!=null)f.max=max;if(step)f.step=step}
 if(kind==='checkbox')f.checked=value;else f.value=value
 f.setAttribute('aria-label',name);f.title=name;f.dataset.f=name;f.disabled=!!off
 const read=()=>kind==='checkbox'?f.checked:kind==='number'||kind==='range'?Number(f.value):f.value
 if(preview)f.oninput=()=>preview(read())
 f.onchange=()=>{if(kind==='number'&&!f.reportValidity()){f.value=value;return}done(read())}
 return f
}
const labelled=(text,...nodes)=>{const l=element('label');l.append(text,...nodes);return l}
const ticked=(text,node)=>{const l=element('label');l.append(node,text);return l}
const widthOptions=lineWidths.map(n=>[n,n+' px'])
function showSettings(){
 if($('chartSettings').hidden)return
 const held=document.activeElement?.dataset?.f,panel=$('chartSettings')
 for(const b of $('settingTabs').querySelectorAll('[data-tab]'))b.setAttribute('aria-pressed',b.dataset.tab===settingsTab)
 for(const [tab,id] of Object.entries({lines:'setLines',fib:'setFib',marks:'setMarks',zones:'setZones'}))$(id).hidden=tab!==settingsTab
 ;({lines:showLineSettings,fib:showFibSettings,marks:showMarkSettings,zones:showZoneSettings})[settingsTab]()
 if(held&&!panel.contains(document.activeElement))[...panel.querySelectorAll('[data-f]')].find(n=>n.dataset.f===held&&n.offsetParent)?.focus({preventScroll:true})
}
function showLineSettings(){
 const box=$('setLines'),rows=[]
 const show=element('div');show.className='setRow'
 for(const [k,t] of [['labels','Price labels'],['legend','Legend']])show.append(ticked(t,field('checkbox',t,chartPrefs.show[k],{done:v=>changeCharts(p=>{p.show[k]=v})})))
 rows.push(show)
 const grid=element('div');grid.className='lineGrid'
 for(const h of ['Line','Period','Color','Width','Opacity','']){const c=element('small',h);grid.append(c)}
 for(const key of Object.keys(chartLines)){
  const s=lineSettings(chartPrefs.lines,key),name=key==='bands'?'Bollinger 20':s.label
  const set=(change,save)=>changeCharts(p=>{p.lines[key]={...p.lines[key],...change}},save)
  const finish=change=>{set(change,true);showSettings()}
  const reset=act('↺',()=>{changeCharts(p=>{delete p.lines[key]});showSettings()});reset.setAttribute('aria-label','Reset '+name);reset.title='Reset '+name;reset.dataset.f='reset '+key;reset.disabled=!chartPrefs.lines[key]
  const slot=chartLines[key].kind+(chartLines[key].fixed?'':' slot '+chartLines[key].n)
  grid.append(ticked(name,field('checkbox','Show '+slot,visible.has(key),{done:v=>setStudy(key,v)})),
   chartLines[key].fixed?element('small',String(s.n)):field('number',slot+' period',s.n,{min:2,max:maxPeriod,step:1,done:v=>finish({n:v})}),
   field('color',slot+' color',s.color,{preview:v=>set({color:v},false),done:v=>finish({color:v})}),
   field('select',slot+' width',s.width,{options:widthOptions,done:v=>finish({width:Number(v)})}),
   field('number',slot+' opacity percent',s.opacity,{min:10,max:100,step:5,done:v=>finish({opacity:v})}),reset)
 }
 const all=act('Reset all lines',()=>{changeCharts(p=>{p.lines={}});showSettings()});all.dataset.f='reset lines'
 rows.push(grid,all,element('small','Periods count candles of the open interval. Crossover signals, alerts and the screener always use SMA 50 and 200.'))
 box.replaceChildren(...rows)
}
// The same controls style one drawing, new drawings and the automatic levels.
function styleControls(box,{kind,look,ratios,off,change}){
 const row=element('div');row.className='setRow'
 const pick=(name,key,value,options)=>labelled(name,field('select',name,value,{options,off,done:v=>change({[key]:key==='size'?Number(v):v})}))
 const amount=element('output',look.opacity+'%')
 row.append(labelled('Opacity',field('range','Opacity percent',look.opacity,{min:10,max:100,step:5,off,preview:v=>{amount.textContent=v+'%';change({opacity:v},false)},done:v=>change({opacity:v})}),amount),
  pick('Line','dash',look.dash,[...(kind==='auto'?[['mixed','Mixed']]:[]),['solid','Solid'],['dashed','Dashed'],['dotted','Dotted']]),
  pick('Length','extend',look.extend,[['full','Full width'],['right','Extend right'],['swing','Swing only']]),
  pick('Labels','side',look.side,[['left','Left'],['right','Right'],['off','Off']]),
  pick('Text size','size',look.size,labelSizes.map(n=>[n,n+' px'])))
 if(kind!=='auto')row.append(ticked('Color each level',field('checkbox','Color each level',look.palette,{off,done:v=>change({palette:v})})))
 const levels=element('div');levels.className='levelGrid'
 for(const pct of ratios){
  const s=look.level(pct),set=(v,save)=>change({levels:{[pct]:v}},save),cell=element('div')
  cell.append(ticked(pct+'%',field('checkbox',pct+'% level',s.show,{off,done:v=>set({show:v})})),
   field('color',pct+'% color',s.color,{off,preview:v=>set({color:v},false),done:v=>set({color:v})}),
   field('select',pct+'% width',s.width,{off,options:widthOptions,done:v=>set({width:Number(v)})}))
  levels.append(cell)
 }
 box.replaceChildren(row,levels)
}
const mergeStyle=(old={},change)=>{const next={...old,...change};if(change.levels){next.levels={...old.levels};for(const [k,v] of Object.entries(change.levels))next.levels[k]={...old.levels?.[k],...v}}return next}
const pcts=type=>fibRatios[type].map(r=>String(+(100*r).toFixed(1)))
function showFibSettings(){
 const mine=fibGroup==='mine'
 $('fibMine').setAttribute('aria-pressed',mine);$('fibAutomatic').setAttribute('aria-pressed',!mine);$('fibManual').hidden=!mine;$('fibAuto').hidden=mine
 if(!mine){showAutoStyle();return}
 const box=$('fibManual'),m=pickedMark(),chosen=m&&fibRatios[m.type]?m:null,index=chartPick?.index
 const head=element('small',chosen?'Drawing '+(index+1)+' · '+chosen.type+(chosen.locked?' · locked. Unlock it to make changes.':''):'New drawings. Select a drawing on the chart to style it alone.')
 const area=element('div'),saved=chosen?chosen.style:chartPrefs.fib.manual
 const change=(v,save=true)=>{
  if(chosen){
   const next={...chosen,style:mergeStyle(chosen.style,v)}
   if(save){boardPreview=null;commitBoard(board.map((x,i)=>i===index?next:x))}else{boardPreview={index,mark:next};paint()}
  }else changeCharts(p=>{p.fib.manual=mergeStyle(p.fib.manual,v)},save)
  if(save)showSettings()
 }
 styleControls(area,{kind:'manual',look:fibLook(saved,'manual',chosen?chosen.color:$('ink').value),ratios:chosen?pcts(chosen.type):fibPalette.map(p=>String(p[0])),off:chosen?.locked,change})
 const row=element('div');row.className='setRow'
 if(chosen){
  const use=act('Use for new drawings',()=>{changeCharts(p=>{p.fib.manual=structuredClone(chosen.style||{})});$('hint').textContent='New Fibonacci drawings will use this style.'});use.dataset.f='use style'
  const plain=act('Reset style',()=>{const {style,...rest}=chosen;commitBoard(board.map((x,i)=>i===index?rest:x));showSettings()});plain.dataset.f='reset style';plain.disabled=!chosen.style||!!chosen.locked
  row.append(use,plain,anchorField(index,'a','Start price'),anchorField(index,'b','End price'))
 }else{const plain=act('Reset style',()=>{changeCharts(p=>{delete p.fib.manual});showSettings()});plain.dataset.f='reset style';plain.disabled=!chartPrefs.fib.manual;row.append(plain)}
 box.replaceChildren(head,area,row)
}
function anchorField(index,end,name){
 const m=board[index]
 return labelled(name,field('number',name,m[end].p,{min:.0001,step:'any',off:m.locked,done:v=>{if(v>0){editMark(index,{[end]:{...m[end],p:v}});showSettings()}}}))
}
function showMarkSettings(){
 const box=$('setMarks'),top=element('div');top.className='setRow'
 top.append(ticked('Show my drawings',field('checkbox','Show my drawings',chartPrefs.show.marks,{done:v=>{showMarks(v)}})),ticked('Snap to highs and lows',field('checkbox','Snap to highs and lows',chartPrefs.snap,{done:setSnap})))
 const list=element('div');list.className='markList'
 board.forEach((m,index)=>{
  const row=element('div'),name=act((index+1)+'. '+m.type+' '+(m.a.p===m.b.p?priceLabel(m.a.p):priceLabel(m.a.p)+' → '+priceLabel(m.b.p))+(m.text?' · '+m.text:''),()=>{if(m.hidden)editMark(index,{hidden:false});if(!chartPrefs.show.marks)showMarks(true);setPick({kind:'mark',index})})
  name.setAttribute('aria-pressed',chartPick?.kind==='mark'&&chartPick.index===index);name.dataset.f='mark '+index
  const button=(text,what,fn,off)=>{const b=act(text,()=>{fn();showSettings()});b.setAttribute('aria-label',what+' drawing '+(index+1));b.dataset.f=what+index;b.disabled=!!off;row.append(b)}
  row.append(name);button(m.hidden?'Show':'Hide',m.hidden?'Show':'Hide',()=>editMark(index,{hidden:!m.hidden}));button(m.locked?'Unlock':'Lock',m.locked?'Unlock':'Lock',()=>editMark(index,{locked:!m.locked}));button('Delete','Delete',()=>commitBoard(board.filter((_,i)=>i!==index)),m.locked)
  list.append(row)
 })
 if(!board.length)list.append(element('p','No drawings on '+selected+' yet. Choose Fibonacci in the drawing list, then press on the chart and drag.'))
 box.replaceChildren(top,list,element('small','Ctrl+Z undoes and Ctrl+Y redoes. Delete removes the selected drawing. Esc stops a drag. Hold Alt to draw without snapping. Hidden drawings still feed alerts you created.'))
}
function showZoneSettings(){
 const box=$('setZones'),top=element('div');top.className='setRow'
 top.append(ticked('Show price zones',field('checkbox','Show price zones',chartPrefs.zones.on,{done:v=>{changeCharts(p=>{p.zones.on=v});showSettings()}})),
  labelled('Within',field('select','Zone tolerance',chartPrefs.zones.tolerance,{options:zoneTolerances.map(v=>[v,v+'%']),done:v=>{changeCharts(p=>{p.zones.tolerance=Number(v)});showSettings()}})))
 const list=element('div');list.className='zoneList'
 const zones=zonesAt(lastShown())
 for(const z of zones){
  const card=element('article'),head=element('div'),d=z.distance
  head.append(element('strong',zoneName(z)+' '+zoneRange(z)),element('small','Close '+(d==null?'—':signed(d))+' from the middle'))
  card.append(head,element('p',z.levels.map(l=>l.name+(l.also?' (same line as '+l.also.join(', ')+')':'')+' '+usd(l.price)).join(' · ')))
  for(const c of z.conflicts)card.append(element('p','Conflict: '+c+'.'))
  if(z.shared)card.append(element('small',z.shared))
  const row=element('div'),show=act('Select',()=>pickZone(z)),question=act('Ask Grace',()=>askChart({kind:'zone',names:z.levels.map(l=>l.name),key:plotBars.find(b=>b.date===z.date)?.key}))
  show.dataset.f='zone '+z.levels[0].name;question.dataset.f='ask '+z.levels[0].name;row.append(show,question);card.append(row);list.append(card)
 }
 if(chartPrefs.zones.on&&!zones.length)list.append(element('p','No two enabled levels are within '+chartPrefs.zones.tolerance+'% of each other. Turn on more lines or widen the tolerance.'))
 box.replaceChildren(top,list,element('small',(plotBars.length?'As of '+plotBars[lastShown()].date+' · '+frameWords[chartFrame]+'. ':'')+'A zone starts at its lowest price and takes every enabled level within the tolerance. Only candles up to that date are used. A cluster is a place to watch, not a forecast.'))
}
function setSnap(on){changeCharts(p=>{p.snap=on});$('snapMarks').setAttribute('aria-pressed',on);showSettings()}
function showMarks(on){
 if(!on&&chartPick?.kind==='mark')chartPick=null
 patternAnchor=null;changeCharts(p=>{p.show.marks=on});showSettings()
}
function initChartControls(){
 for(const b of $('settingTabs').querySelectorAll('[data-tab]'))b.onclick=()=>{settingsTab=b.dataset.tab;showSettings()}
 $('settingsClose').onclick=closeSettings
 $('chartSettings').addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();e.preventDefault();closeSettings()}})
 const toggle=(id,tab)=>{$(id).onclick=()=>$('chartSettings').hidden||settingsTab!==tab()?openSettings(tab(),$(id)):closeSettings()}
 toggle('chartGear',()=>'lines');toggle('drawGear',()=>fibRatios[$('pen').value]||fibRatios[pickedMark()?.type]?'fib':'marks')
 $('fibMine').onclick=()=>{fibGroup='mine';showSettings()};$('fibAutomatic').onclick=()=>{fibGroup='auto';showSettings()}
 $('fibOpen').onclick=()=>{fibGroup='auto';openSettings('fib',$('fibOpen'))}
 $('zonesOpen').onclick=()=>openSettings('zones',$('zonesOpen'))
 $('snapMarks').onclick=()=>setSnap(!chartPrefs.snap);$('snapMarks').setAttribute('aria-pressed',chartPrefs.snap)
 if(chartPrefs.on){visible.clear();for(const k of chartPrefs.on)if(Object.hasOwn(styles,k))visible.add(k)}
 nameLines();showStudies()
}
