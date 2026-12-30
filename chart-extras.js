function changeChartSymbol(){
 chartGeneration++;chartNews=[];eventRows=[];eventErrors=[]
 $('chartEvents').replaceChildren();$('minuteBody').replaceChildren()
 const generation=chartGeneration
 queueMicrotask(()=>{
  if(generation!==chartGeneration)return
  if(!$('chartEvents').hidden)fetchEvents()
  if($('minuteStudy').open)loadMinutes()
  drawTiles()
 })
}
function combinedEvents(){
 const rows=[...eventRows,...chartNews.map(n=>({date:n.date,label:n.title,code:'N',url:n.url}))]
 const eps=calendar[selected]
 if(eps?.date)rows.push({date:eps.date,label:'Estimated earnings · Nasdaq',code:'E'})
 for(const o of sim?.orders||[])if(o.t===selected&&o.fill)rows.push({date:o.fill.asOf.slice(0,10),code:'P',label:'Paper '+o.side+' · '+o.qty+' at '+usd(o.fill.price)})
 return rows.sort((a,b)=>b.date.localeCompare(a.date))
}
async function fetchEvents(){
 const id=chartGeneration,t=selected
 if(!t)return
 $('chartEvents').textContent='Reading event sources…'
 const res=await Promise.allSettled([isCoin(t)?{value:[]}:query('events',t),isCoin(t)?[]:api({kind:'chartEvents',ticker:t}),!isCoin(t)&&!calendar[t]?query('earnings',t):null])
 if(id!==chartGeneration)return
 eventRows=[...(res[0].value?.value||[]),...(res[1].value||[])]
 if(res[2].value)calendar[t]=res[2].value.value
 eventErrors=res.flatMap((r,i)=>r.status==='rejected'?[['Corporate actions','Congress','Earnings'][i]+' unavailable']:r.value?.cached?['Saved '+(i?'earnings':'actions')]:[])
 updateEvents();paint()
}
function updateEvents(){
 const box=$('chartEvents')
 if(box.hidden)return
 box.replaceChildren(element('small','N News · E Earnings · D Dividend · S Split · C Congress trade · F Filed · P Paper. Available records only. Calendar estimates can change. '+eventErrors.join(' · ')))
 const events=combinedEvents()
 for(const ev of events){
  const row=element('div'),date=act(ev.date+' · '+ev.code,()=>{
   const idx=plotBars.findIndex(b=>chartFrame==='fourHour'?b.date.startsWith(ev.date):b.key===candleKey(ev.date,chartFrame))
   if(idx<0){$('hint').textContent='No corresponding candle in loaded history.';return}
   back=Math.max(0,plotBars.length-idx-1-Math.floor(viewSpan()/2));paint()
   if(geometry){cursor=geometry.x(geometry.bars.indexOf(plotBars[idx]));paint()}
  })
  row.append(date,ev.url?.startsWith('https://')?filingLink(ev.label,ev.url):ev.label);box.append(row)
 }
 if(!events.length)box.append(element('p','No matching events in the available data.'))
}
function eventPins(bars,x,top,label){
 if($('chartEvents').hidden)return
 const grouped=new Map()
 for(const e of combinedEvents()){
  const k=candleKey(e.date,chartFrame)
  if(e.date>bars.at(-1).date)continue
  if(!grouped.has(k))grouped.set(k,new Set())
  grouped.get(k).add(e.code)
 }
 let end=-1
 bars.forEach((b,i)=>{
  const events=grouped.get(chartFrame==='fourHour'?b.date.slice(0,10):b.key)
  if(!events||x(i)<end)return
  const title=[...events].join('')
  label(title,x(i),12,'#ffcd85');end=x(i)+title.length*8+4
 })
}
function volumeBuckets(bars){
 const hi=Math.max(...bars.map(b=>b.h)),lo=Math.min(...bars.map(b=>b.l)),step=(hi-lo||.01)/16
 const buckets=Array(16).fill(0)
 let cash=0,volume=0
 for(const b of bars){
  const price=(b.h+b.l+b.c)/3
  buckets[Math.min(15,Math.max(0,Math.floor((price-lo)/step)))]+=b.v
  cash+=price*b.v;volume+=b.v;b.meanPrice=cash/volume
 }
 return {buckets,hi,lo,step,volume,vwap:cash/volume}
}
async function loadMinutes(){
 const t=selected,box=$('minuteBody'),id=chartGeneration
 if(!t||isCoin(t)){box.textContent='Session study is for US equities.';return}
 box.textContent='Checking minute bars…'
 try{
  const r=await query('minutes',t)
  if(id!==chartGeneration)return
  const bars=r.value
  if(!bars.length)throw Error('No minute volume available.')
  const {buckets,hi,lo,step,vwap}=volumeBuckets(bars)
  const canvas=element('canvas');canvas.width=1050;canvas.height=306
  const c=canvas.getContext('2d'),y=p=>285-(p-lo)*260/(hi-lo||1)
  for(const [key,col] of [['c','#80bdff'],['meanPrice','#ffc66e']]){
   c.beginPath();c.lineWidth=2.6;c.strokeStyle=col
   bars.forEach((b,i)=>c.lineTo(10+i*680/Math.max(1,bars.length-1),y(b[key])))
   c.stroke()
  }
  c.font='16px Segoe UI'
  const max=Math.max(...buckets)
  buckets.forEach((n,i)=>{
   c.fillStyle=n===max?'#65dfbb':'#306681'
   c.fillRect(730,y(lo+(i+1)*step),n/max*195,14)
   c.fillStyle='#c0ccde';c.fillText(fmt(lo+(i+.5)*step,2),940,y(lo+i*step)-2)
  })
  box.replaceChildren(element('p',(r.cached?'Saved · ':'')+'Yahoo · '+bars[0].date.slice(0,10)+' · '+bars.length+' minute bars through '+timeLabel(bars.at(-1).date)+' · Blue close · Gold VWAP '+usd(vwap)),canvas,element('small','Estimated volume profile at right. Each minute’s volume goes to its typical price bucket. Missing or delayed minutes affect both estimates.'))
 }catch(e){if(id===chartGeneration)box.textContent=e.message}
}
let tileEpoch=0
async function drawTiles(){
 const id=++tileEpoch,box=$('chartTiles'),count=Number($('tileCount').value)
 box.replaceChildren();box.hidden=count===1
 if(box.hidden)return
 const tickers=[...new Set([...symbols,'SPY','QQQ','MSFT','AAPL'])].filter(t=>t!==selected&&!chartPeers.includes(t))
 for(let i=0;i<count-1;i++){
  if(!chartPeers[i]||chartPeers[i]===selected)chartPeers[i]=tickers.shift()
  const t=chartPeers[i],card=element('div'),head=element('div'),input=element('input'),note=element('small')
  input.value=t;input.maxLength=13;input.setAttribute('aria-label','Comparison ticker '+(i+1))
  input.onchange=()=>{const value=input.value.trim().toUpperCase();if(/^[A-Z][A-Z0-9-]{0,12}$/.test(value)){chartPeers[i]=value;drawTiles()}}
  head.className='line';head.append(input,note,act('Open',()=>openSignal(t)));card.append(head);box.append(card)
  const data=chartFrame==='fourHour'?await query('fourHour',t).catch(()=>null):allBars[t]||await query('history',t).catch(()=>null)
  if(id!==tileEpoch)return
  if(!data){note.textContent='No chart available';continue}
  if(chartFrame!=='fourHour')allBars[t]=data
  const anchor=back?geometry?.bars.at(-1)?.date:null
  const a=groupCandles(data.value,chartFrame).filter(b=>!anchor||b.date<=anchor).slice(-viewSpan())
  if(!a.length)continue
  note.textContent=(data.cached?'Saved · ':'')+a.at(-1).date+' · '+usd(a.at(-1).c)+' · '+pct(100*(a.at(-1).c/a[0].c-1))
  const canvas=element('canvas');canvas.width=640;canvas.height=245;card.append(canvas)
  const c=canvas.getContext('2d'),dx=630/a.length,f=p=>chartLog?Math.log(p):p,lo=Math.min(...a.map(b=>f(b.l))),hi=Math.max(...a.map(b=>f(b.h))),y=p=>220-210*(f(p)-lo)/(hi-lo||1)
  a.forEach((b,i)=>{
   const x=5+(i+.5)*dx
   c.fillStyle=color(b.c-b.o);c.fillRect(x,y(b.h),1.4,Math.max(1,y(b.l)-y(b.h)))
   c.fillRect(x-dx*.32,Math.min(y(b.c),y(b.o)),Math.max(dx*.64,1),Math.max(1,Math.abs(y(b.c)-y(b.o))))
  })
  c.fillStyle='#abc4df';c.font='16px Segoe UI';c.fillText(a[0].date,4,242);c.fillText(a.at(-1).date,538,242)
 }
}
function initCharts(){
 const saved=savedJSON('charts',{layouts:[]})
 layouts=saved.layouts;chartPrefs=chartTools(saved.tools)
 initPatterns()
 function layoutOptions(){
  $('chartLayouts').replaceChildren(new Option('Layouts',''),...layouts.map((l,i)=>new Option(l.name,String(i))))
 }
 layoutOptions()
 $('studyPicker').append(element('label','Level zone ± '))
 const zone=element('select');zone.id='zoneWidth';zone.setAttribute('aria-label','Support and resistance zone width')
 for(const v of [.25,.5,1,2,3])zone.add(new Option(v+'%',v))
 zone.value='1';zone.onchange=()=>paint();$('studyPicker').append(zone)
 initChartControls()
 $('moreStudies').onclick=()=>{$('studyPicker').hidden=!$('studyPicker').hidden;$('moreStudies').classList.toggle('active',!$('studyPicker').hidden)}
 $('studyButtons').onclick=()=>{if(visible.has('relative'))fetchSpy()}
 $('frame').onchange=updateFrame
 $('logPrice').onclick=()=>{chartLog=!chartLog;$('logPrice').classList.toggle('active',chartLog);paint();drawTiles()}
 $('tileCount').onchange=drawTiles
 $('eventToggle').onclick=()=>{$('chartEvents').hidden=!$('chartEvents').hidden;$('eventToggle').classList.toggle('active',!$('chartEvents').hidden);if(!$('chartEvents').hidden)fetchEvents();paint()}
 $('minuteStudy').ontoggle=()=>{if($('minuteStudy').open)loadMinutes()}
 $('saveLayout').onclick=()=>{
  if(chartPeers.slice(0,+$('tileCount').value-1).length!==+$('tileCount').value-1){$('hint').textContent='Wait for the other charts to load.';return}
  const name=prompt('Name this layout. Reuse a name to update it.')?.trim().slice(0,40)
  if(!name)return
  layouts=layouts.filter(l=>l.name!==name)
  layouts.push({name,frame:chartFrame,span,keys:[...visible],log:chartLog,peers:chartPeers.slice(0,+$('tileCount').value-1),zone:zone.value})
  saveCharts();layoutOptions();$('chartLayouts').value=String(layouts.length-1)
 }
 $('chartLayouts').onchange=()=>{
  const l=layouts[$('chartLayouts').value]
  if(!l)return
  visible.clear();for(const key of l.keys)if(Object.hasOwn(styles,key))visible.add(key)
  showStudies();chartPrefs.on=[...visible];saveCharts();showSettings()
  chartLog=!!l.log;$('logPrice').classList.toggle('active',chartLog)
  zone.value=l.zone||'1';span=l.span;$('frame').value=l.frame
  chartPeers=l.peers.slice();$('tileCount').value=String(1+chartPeers.length)
  if(visible.has('relative'))fetchSpy()
  updateFrame()
 }
}
