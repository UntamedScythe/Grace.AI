const patternDefaults={RSI:true,Cross:true,Candle:true,developing:true,fib:false,markers:true}
let patternPrefs={...patternDefaults},patternData=null,patternChoice=null,patternHits=[],patternAnchor='',patternSource=null
function completedIndex(a,frame,coin,now=new Date()){
 const i=a.length-1
 if(i<0)return -1
 if(frame==='fourHour')return a[i].complete?i:i-1
 if(frame==='minute')return i-1
 const b=a[i],today=now.toISOString().slice(0,10)
 if(frame==='month')return i-Number(candleKey(today,frame)===b.key)
 if(frame==='week'&&candleKey(today,frame)===b.key){
  if(coin||new Date(b.date+'T00:00Z').getUTCDay()!==5)return i-1
 }
 if(b.date<today)return i
 if(coin)return i-1
 const eastern=d=>new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hourCycle:'h23',hour:'2-digit',minute:'2-digit'}).format(d)
 return b.asOf&&eastern(new Date(b.asOf))>='16:00'&&eastern(now)>='16:00'?i:i-1
}
let queuedPattern=null
function openPatternSignal(h){
 if(h.frame){
  $('frame').value=h.frame==='week'?'week':'day';chartFrame=$('frame').value
  $('patternPanel').hidden=false;$('patternsOpen').classList.add('active');$('patternFilter').value=''
  if(h.frame==='minute')$('minuteStudy').open=true
 }
 queuedPattern=h.frame&&h.frame!=='minute'?h:null
 openSignal(h.ticker)
}
function readPatterns(){
 if(patternSource===plotBars&&patternAnchor===board)return
 patternSource=plotBars;patternAnchor=board;patternChoice=null
 const closed=completedIndex(plotBars,chartFrame,isCoin(selected))
 // Hidden drawings keep their number and take no part.
 const drawn=chartPrefs.show.marks?board.map(m=>m.hidden?{}:m):[]
 patternData=patternMath.analyze(plotBars,closed,drawn)
 patternData.closed=closed
 const last=plotBars.length-1
 patternData.recent=patternData.levels.find(x=>x.source==='auto')
 if(patternPrefs.days!==0)patternData.levels=patternMath.fib(plotBars,last,patternMath.major(plotBars,last,patternData.pivots,patternPrefs.days??60),drawn)
 if($('outlook').open)loadOutlook()
 if($('fibOrigin'))syncFibOrigin()
 if(queuedPattern&&plotBars.length){
  const h=queuedPattern;queuedPattern=null
  if(h.ticker===selected&&chartFrame===h.frame){
   const match=patternData.events.find(e=>e.knownDate===h.asOf&&h.text.includes(e.name))
   if(match){patternChoice=match;back=Math.max(0,plotBars.length-match.at-1-Math.floor(viewSpan()*.23))}
  }
 }
 renderPatterns()
}
function enabledEvent(e){return patternPrefs[e.family]&&patternPrefs[e.name]!==false&&(!e.developing||patternPrefs.developing)}
function fibAtSignal(e,last=plotBars.length-1,pivots=patternData.pivots){
 if(!e)return []
 const i=e.developing?last:e.known
 return patternMath.fib(plotBars,i,patternPrefs.days===0?pivots.filter(p=>p.i+2<i):patternMath.major(plotBars,i,pivots,patternPrefs.days??60)).slice(0,1)
}
// The same checks on the candles up to i only, for a question about an earlier date.
let pastPatterns={}
function patternsAt(i){
 const key=[i,chartFrame,patternPrefs.days,chartPrefs.show.marks].join()
 if(pastPatterns.bars===plotBars&&pastPatterns.board===board&&pastPatterns.key===key)return pastPatterns.data
 const bars=plotBars.slice(0,i+1),closed=Math.min(i,patternData.closed),drawn=chartPrefs.show.marks?board.map(m=>m.hidden||!drawnBy(m,plotBars,i,chartFrame)?{}:m):[]
 const data={...patternMath.analyze(bars,closed,drawn),closed}
 if(patternPrefs.days!==0)data.levels=patternMath.fib(bars,i,patternMath.major(bars,i,data.pivots,patternPrefs.days??60),drawn)
 pastPatterns={bars:plotBars,board,key,data};return data
}
function patternContext(){
 if(!patternData||patternSource!==plotBars)return {}
 const i=askedIndex(),live=i>=plotBars.length-1
 if(!live){
  const d=patternsAt(i),focus=patternChoice&&d.events.find(e=>e.name===patternChoice.name&&e.at===patternChoice.at)||null
  return {ticker:selected,frame:chartFrame,asOf:plotBars[i].date,lastCompleted:plotBars[d.closed]?.date,focus,note:patternValidity(focus),displayedSwing:null,lookbackDays:patternPrefs.days??60,comparison:null,autoAtSignal:fibAtSignal(focus,i,d.pivots),events:d.events.filter(enabledEvent).slice(-6),nearestAuto:d.levels.filter(x=>x.source==='auto').slice(0,2),nearestDrawn:d.levels.filter(x=>x.source==='manual').slice(0,2)}
 }
 const d=patternData
 return {ticker:selected,frame:chartFrame,asOf:plotBars.at(-1)?.date,lastCompleted:plotBars[d.closed]?.date,focus:patternChoice,note:patternValidity(patternChoice),displayedSwing:displaySwing(),lookbackDays:patternPrefs.days??60,comparison:outlookState?.ticker===selected?outlookState:null,autoAtSignal:fibAtSignal(patternChoice),events:d.events.filter(enabledEvent).slice(-6),nearestAuto:d.levels.filter(x=>x.source==='auto').slice(0,2),nearestDrawn:d.levels.filter(x=>x.source==='manual').slice(0,2)}
}
// A question about a candle past the edge of the view brings that candle into it, so the chart and the question share a date.
function showThrough(i){const next=plotBars.length-1-i;if(back>next){back=next;cursor=null;paint()}}
const patternInk=d=>d>0?'#72e9bd':d<0?'#ff9791':'#f3c87a'
function patternValidity(e){
 const pivot=plotBars[e?.at]
 return pivot&&e.dir&&e.family!=='Cross'?' A close '+(e.dir>0?'below '+usd(pivot.l):'above '+usd(pivot.h))+' would challenge this reading.':''
}
function describePattern(e){
 const start=plotBars[e.start],pivot=plotBars[e.at],recent=plotBars.at(-1)
 const note=e.family==='RSI'?' RSI sampled at the two price pivots. '+(e.developing?'Needs two completed bars to the right.':'The second pivot held for two more candles.'):''
 const validity=patternValidity(e)
 const state=e.developing?'Developing':'Confirmed '+e.knownDate
 return [e.name,start.date===pivot.date?pivot.date:start.date+' → '+pivot.date,state,e.why+note+validity+(e.at===plotBars.length-1&&recent.rvol?' Volume '+mult(recent.rvol)+'.':'')].join(' · ')
}
function selectPattern(e){
 patternChoice=e
 if(e.family==='RSI'&&!visible.has('rsi'))document.querySelector('[data-study=rsi]').click()
 if(e.family==='Cross')for(const key of ['ma50','ma200'])if(!visible.has(key))document.querySelector('[data-study='+key+']').click()
 if(e.at-e.start+5>viewSpan())span=Math.min(2520,(e.at-e.start+6)*frameSize())
 back=Math.max(0,plotBars.length-e.at-1-Math.floor(viewSpan()*.23));cursor=null
 renderPatterns();paint()
}
function fibDescription(f){
 return f.label+' · '+f.from.date+' '+usd(f.from.p)+' → '+f.to.date+' '+usd(f.to.p)+' · '+f.ratio+' '+f.kind+' '+usd(f.price)+' · '+f.check+' · close '+pct(f.distance)+' from level · tolerance ±'+usd(f.pad)
}
function patternAlert(price){
 editRule()
 $('alertTicker').value=selected
 $('alertMetric').value='price';metricGuide()
 $('alertSide').value=price>plotBars.at(-1).c?'above':'below'
 $('alertValue').value=Number(price.toFixed(5));location.hash='alerts';$('alertValue').focus()
}
function renderPatterns(){
 const box=$('patternList'),fib=$('patternFib'),detail=$('patternDetail')
 if(!box)return
 box.replaceChildren();fib.replaceChildren();detail.replaceChildren()
 if(!plotBars.length||!patternData){$('patternsOpen').textContent='Patterns';return}
 const filter=$('patternFilter').value.toLowerCase()
 const events=patternData.events.filter(e=>enabledEvent(e)&&e.name.toLowerCase().includes(filter)).reverse()
 const recent=events.filter(e=>e.known>=plotBars.length-5)
 $('patternsOpen').textContent='Patterns'+(recent.length?' · '+recent.length:'')
 if($('patternPanel').hidden)return
 const e=patternChoice||events[0]
 if($('patternStudy').open)showPatternStudy(e)
 if(e){
  const f=fibAtSignal(e)[0]
  const reason=f?' Fib at '+(e.knownDate||'latest bar')+' · '+fibDescription(f)+'. '+(!f.dir?'No directional confirmation.':!e.dir?'Check direction separately.':f.dir===e.dir?'Reaction aligns with the pattern.':'Reaction conflicts with the pattern.'):' No prior swing confirmed for a Fibonacci check.'
  const desc=element('p',describePattern(e)+reason)
  desc.style.borderLeft='3px solid '+patternInk(e.dir)
  detail.append(desc,act('Inspect on chart',()=>selectPattern(e)),act('Ask Grace',()=>{patternChoice=e;showThrough(e.developing?plotBars.length-1:e.known);researchDraft(selected,'Assess this '+chartFrame+' setup for '+selected+' and explain the Fibonacci evidence, conflicting signals, uncertainty and invalidation. '+describePattern(e)+reason,chartFrame)}))
  const p=plotBars[e.at]
  detail.append(act('Price alert',()=>patternAlert(e.dir<0?p.l:p.h)))
 }
 for(const item of events){
  const r=act('',()=>{selectPattern(item);$('patternHistory').open=false})
  const title=element('span',item.name);title.style.color=patternInk(item.dir)
  r.append(element('small',item.atDate),title,element('small',item.developing?'Developing':'Confirmed '+item.knownDate))
  box.append(r)
 }
 if(!events.length)box.textContent='No matching patterns in the loaded history.'
 const levels=patternData.levels
 if(!levels.length){fib.textContent='No eligible swing yet. Draw Fibonacci or Extension to check your own levels.';return}
 fib.append(element('small','Against the latest '+chartFrame+' close on '+plotBars.at(-1).date+' · '+(patternData.closed===plotBars.length-1?'completed':'still developing')+'. Auto uses opposite swing points confirmed before this bar. Each zone extends 0.25% or 0.2 prior ATR, whichever is wider.'))
 const groups=new Map()
 for(const f of levels){
  if(!groups.has(f.label))groups.set(f.label,[])
  groups.get(f.label).push(f)
 }
 for(const [name,items] of groups){
  const f=items[0],g=element('details');g.open=name==='Auto'||items.some(x=>x.near)
  g.append(element('summary',name+' · '+f.from.date+' '+usd(f.from.p)+' → '+f.to.date+' '+usd(f.to.p)))
  g.append(element('small',(f.to.p>f.from.p?'Rising':'Falling')+' swing. Retracements measure a pullback from the endpoint. Extensions project beyond it. A test alone cannot establish a reversal.'))
  for(const x of items){
   const r=element('div');r.className='fibRow'
   const status=element('span',x.check+' · '+pct(x.distance))
   status.style.color=x.touch||x.dir?patternInk(x.dir):'var(--muted)'
   r.append(element('span',x.ratio+' '+x.kind),element('b',usd(x.price)),status,act('Alert',()=>patternAlert(x.price)),act('Ask',()=>{showThrough(plotBars.length-1);researchDraft(selected,'Explain the math and relevance of this Fibonacci check for '+selected+' on '+plotBars.at(-1).date+'. What would support or contradict it? '+fibDescription(x),chartFrame)}))
   g.append(r)
  }
  fib.append(g)
 }
}
function paintPatterns({bars,x,y,top,base,bottom,width,pane,line,label}){
 patternHits=[];signalLines=[]
 if(patternPrefs.clean||!patternData||!bars.length)return
 const first=plotBars.indexOf(bars[0]),last=first+bars.length-1
 ctx.save()
 if(autoFibShown()&&last===plotBars.length-1)paintAutoFib({y,top,base,width,line})
 if(!patternPrefs.markers){ctx.restore();return}
 const used=[]
 for(const e of patternData.events.filter(enabledEvent).sort((u,v)=>Number(v===patternChoice)-Number(u===patternChoice)||Number(u.family==='Candle')-Number(v.family==='Candle'))){
  if(e.at<first||e.at>last||!e.developing&&e.known>last)continue
  const b=plotBars[e.at],p=plotBars[e.start],xx=x(e.at-first),col=patternInk(e.dir)
  if(e===patternChoice){
   ctx.fillStyle=col+'20';ctx.fillRect(Math.max(0,x(e.start-first)-5),18,xx-Math.max(0,x(e.start-first))+11,base-18)
  }
  if(e.family==='RSI'&&e.start>=first){
   const px=x(e.start-first)
   ctx.lineWidth=2;ctx.setLineDash(e.hidden?[6,4]:[])
   line(px,y(p[e.field]),xx,y(b[e.field]),col)
   if(visible.has('rsi')){
    const py=bottom+pane*(1-p.rsi/100),ey=bottom+pane*(1-b.rsi/100)
    line(px,py,xx,ey,col)
    signalLines.push({px,py,xx,ey,e})
   }
   ctx.setLineDash([]);ctx.lineWidth=1
  }
  const py=Math.max(23,Math.min(base+9,e.dir>0?y(b.l)+10:y(b.h)-10))
  if(used.some(pt=>Math.abs(pt.x-xx)<(e.family==='Candle'?26:17)&&Math.abs(pt.y-py)<18))continue
  used.push({x:xx,y:py})
  ctx.beginPath();ctx.arc(xx,py,7,0,2*Math.PI);ctx.fillStyle=e.developing?'#101c28':col;ctx.fill();ctx.strokeStyle=col;ctx.stroke()
  label(e.family==='RSI'?(e.hidden?'H':'R'):e.family==='Cross'?'×':e.name.includes('Engulfing')?'E':e.name.includes('Hammer')?'h':'•',xx-3.5,py+3.5,e.developing?col:'#071522')
  patternHits.push({x:xx,y:py,e})
 }
 ctx.restore()
}
function patternClick(e){
 if($('pen').value!=='Pan')return false
 const h=signalAt(e)
 if(!h)return false
 $('patternPanel').hidden=false;$('patternsOpen').classList.add('active')
 hideSignalHint();selectPattern(h.e);return true
}
function initPatterns(){
 patternPrefs={...patternDefaults,...savedJSON('patternPrefs',{})}
 const box=$('patternChecks')
 for(const [key,name] of Object.entries({markers:'Chart markers',RSI:'RSI divergence',Cross:'MA crosses',Candle:'Candles',developing:'Developing',fib:'Auto Fib lines'})){
  const l=element('label'),input=element('input')
  input.type='checkbox';input.checked=patternPrefs[key]
  input.onchange=()=>{patternPrefs[key]=input.checked
   if(input.checked){
    patternPrefs.clean=false
    if(signalTypes[key]){
     patternPrefs.markers=true
     for(const n of signalTypes[key])delete patternPrefs[n]
    }
   }
   syncPatternPicker()}
  l.append(input,' '+name);box.append(l)
 }
 $('outlook').ontoggle=loadOutlook
 initFibStyle();initPatternPicker()
 $('patternsOpen').onclick=()=>{const panel=$('patternPanel');panel.hidden=!panel.hidden;$('patternsOpen').classList.toggle('active',!panel.hidden);renderPatterns()}
 $('patternFilter').oninput=()=>{patternChoice=null;renderPatterns()}
}
async function scanSetups(sample,daily,valid){
 if(alertBook.settings.patterns===false)return
 const ticker=sample.ticker,coin=isCoin(ticker),marks=savedJSON('marks.'+ticker,[])
 sample.setups=[]
 for(const frame of ['day','week']){
  const a=frame==='day'?daily:technicals(sample.hist.value,frame)
  const closed=completedIndex(a,frame,coin)
  sample.setups.push(...patternMath.notices(a,closed,frame,marks))
 }
 if(!alertBook.settings.fastPatterns||coin||ticker!==selected||!valid())return
 const m=await query('minutes',ticker).catch(()=>null)
 if(!m||m.cached||!m.value.every(b=>Number.isFinite(b.o)))return
 const a=technicals(m.value,'day')
 sample.setups.push(...patternMath.notices(a,a.length-2,'minute'))
}

const signalTypes={
 RSI:['Regular bullish divergence','Regular bearish divergence','Hidden bullish divergence','Hidden bearish divergence'],
 Cross:['Golden cross','Death cross','Approaching golden cross','Approaching death cross','Failed golden cross','Failed death cross','Reclaimed SMA 200','Lost SMA 200'],
 Candle:['Hammer','Inverted Hammer','Hanging Man','Shooting Star','Bullish Engulfing','Bearish Engulfing','Bullish Harami','Bearish Harami','Doji','Dragonfly Doji','Gravestone Doji','Spinning Top','Marubozu','Inside Bar','Outside Bar','Piercing Line','Dark Cloud Cover','Tweezer Bottom','Tweezer Top','Morning Star','Evening Star','Three White Soldiers','Three Black Crows']
}
let signalLines=[]
function hideSignalHint(){$('signalHint').hidden=true}
function signalAt(e){
 const x=e.offsetX,y=e.offsetY
 return patternHits.find(p=>Math.hypot(x-p.x,y-p.y)<=9)||signalLines.find(s=>{
  const dx=s.xx-s.px,dy=s.ey-s.py,t=Math.max(0,Math.min(1,((x-s.px)*dx+(y-s.py)*dy)/(dx*dx+dy*dy||1)))
  return Math.hypot(x-s.px-t*dx,y-s.py-t*dy)<7
 })
}
function patternHover(event){
 const h=!drag&&$('pen').value==='Pan'&&signalAt(event),tip=$('signalHint')
 if(!h)return hideSignalHint()
 const e=h.e
 tip.textContent=e.name+(e.developing?' · forming':'')+' · Click to inspect / ask Grace'
 tip.style.color=patternInk(e.dir);tip.hidden=false
 tip.style.left=Math.max(4,Math.min(innerWidth-tip.offsetWidth-6,event.clientX+10))+'px'
 tip.style.top=Math.max(4,event.clientY-tip.offsetHeight-12)+'px'
}
function syncPatternPicker(save=true){
 const p=patternPrefs
 $('cleanPatterns').textContent=p.clean?'Restore patterns':'Clean chart'
 $('cleanPatterns').setAttribute('aria-pressed',!!p.clean)
 for(const [i,input] of [...$('patternChecks').querySelectorAll('input')].entries())input.checked=p[['markers','RSI','Cross','Candle','developing','fib'][i]]
 $('fibShow').checked=!!p.fib&&!p.clean
 for(const input of $('patternOptions').querySelectorAll('input'))input.checked=p[input.dataset.family]&&p[input.value]!==false
 if(!save)return
 storeJSON('patternPrefs',p);patternChoice=null;hideSignalHint();renderPatterns();paint()
}
function initPatternPicker(){
 const p=patternPrefs,box=$('patternOptions')
 box.replaceChildren()
 $('cleanPatterns').onclick=()=>{p.clean=!p.clean;syncPatternPicker()}
 box.append(act('Show all patterns',()=>{Object.assign(p,patternDefaults,{clean:false});for(const name of Object.values(signalTypes).flat())delete p[name];syncPatternPicker()}))
 for(const [family,names] of Object.entries(signalTypes)){
  box.append(element('b',family==='Cross'?'Moving averages':family==='Candle'?'Candlesticks':'RSI'))
  const grid=element('div')
  for(const name of names){
   const label=element('label'),row=element('div'),input=element('input')
   input.type='checkbox';input.value=name;input.dataset.family=family
   input.onchange=()=>{
    if(!p[family])for(const n of names)p[n]=false
    p[name]=input.checked;p[family]=names.some(n=>p[n]!==false)
    if(input.checked){p.clean=false;p.markers=true}
    syncPatternPicker()
   }
   label.append(input,' '+name)
   const only=act('Only',()=>{
    for(const [k,group] of Object.entries(signalTypes)){
     p[k]=family===k
     for(const n of group)p[n]=n===name
    }
    p.markers=true;p.clean=false;p.fib=false;$('patternFilter').value='';syncPatternPicker()
    if(family==='RSI'&&!visible.has('rsi'))document.querySelector('[data-study=rsi]').click()
   })
   only.setAttribute('aria-label','Show only '+name)
   row.append(label,only);grid.append(row)
  }
  box.append(grid)
 }
 syncPatternPicker(false)
 $('patternStudy').ontoggle=()=>{if($('patternStudy').open){if(!spySeries.length&&!spyTask)spyTask=query('history','SPY').then(r=>{spySeries=r.value;renderPatterns()}).catch(()=>{}).finally(()=>spyTask=null)
  renderPatterns()}}
 window.addEventListener('scroll',hideSignalHint,true)
}

function patternEvidence(a,d,e){
 const i=e.developing?a.length-1:e.known,b=a[i]
 const fib=patternMath.fib(a,i,d.pivots.filter(p=>p.i+2<i)).find(f=>f.dir&&f.touch&&!f.near)
 const cues=[]
 function add(group,dir,why){if(dir)cues.push({group,dir,why})}
 if(b.ma50>0&&b.ma200>0)add('Trend',Math.sign(b.ma50-b.ma200),'50 vs 200 SMA')
 if(Number.isFinite(b.rsi))add('Momentum',Math.sign(b.rsi-50),'RSI '+b.rsi.toFixed(1))
 if(b.rvol>=2)add('Volume',Math.sign(b.c-b.o),b.rvol.toFixed(1)+'× on '+(b.c>b.o?'up':'down')+' bar')
 if(fib)add('Fib',fib.dir,fib.ratio+' '+fib.kind+' · '+fib.check)
 const candles=new Set(d.events.filter(x=>x.family==='Candle'&&x.known===i&&x.dir).map(x=>x.dir))
 if(candles.size===1)add('Candle',[...candles][0],'directional shape')
 return cues
}
function replayPattern(a,d,e,n,spy,requireFib=false){
 const split=Math.floor((d.closed+1)*.7),results=[]
 let end=-1,overlap=0,pending=0
 for(const x of d.events.filter(x=>x.name===e.name&&x.dir===e.dir&&!x.developing).sort((u,v)=>u.known-v.known)){
  const i=x.known
  if(requireFib&&!patternEvidence(a,d,x).some(c=>c.group==='Fib'&&c.dir===x.dir))continue
  if(i+n>d.closed){pending++;continue}
  if(i<end){overlap++;continue}
  const first=a[i+1],last=a[i+n]
  if(!(first.o>0&&last.c>0))continue
  const net=100*(last.c/first.o-1)-.2
  const lo=Math.min(...a.slice(i+1,i+n+1).map(b=>b.l))
  const entry=spy.get(first.start||first.date),exit=spy.get(last.date)
  const edge=entry?.o>0&&exit?.c>0?net-(100*(exit.c/entry.o-1)-.2):null
  results.push({date:x.knownDate,net,edge,low:100*(lo/first.o-1),late:i>=split})
  end=i+n
 }
 return {results,overlap,pending}
}
let studyFibOnly=false
function showPatternStudy(e){
 const box=$('studyResults');box.replaceChildren()
 if(!e){box.textContent='Select a pattern to inspect.';return}
 const a=plotBars,d=patternData,cues=patternEvidence(a,d,e)
 box.append(element('b',e.name+' · '+(e.knownDate||'forming')+' · '+selected))
 for(const dir of [1,-1]){
  const row=cues.filter(c=>c.dir===dir).map(c=>c.group+' ('+c.why+')')
  const label=e.dir?dir===e.dir?'Supports':'Conflicts':dir>0?'Bullish':'Bearish'
  const p=element('p',label+' · '+(row.join(' · ')||'No directional evidence'))
  p.style.color=patternInk(dir);box.append(p)
 }
 box.append(element('small','One reading per group, including the pattern itself where applicable. Related readings can overlap. No probability score.'))
 if(e.dir){
  const l=element('label'),c=element('input');c.type='checkbox';c.checked=studyFibOnly
  c.onchange=()=>{studyFibOnly=c.checked;showPatternStudy(e)}
  l.style.display='block';l.append(c,' Require matching automatic Fib reaction in history');box.append(l)
 }
 const spy=new Map((chartFrame==='fourHour'?fourData?.spy||[]:spySeries).map(b=>[b.date,b]))
 const mean=xs=>xs.reduce((s,v)=>s+v,0)/xs.length
 const fmt=x=>x.toFixed(2)+'%'
 box.append(element('p','All loaded '+chartFrame+' bars through '+(a[d.closed]?.date||'—')+' · same pattern and direction · long price returns even for bearish signals.'))
 for(const n of [5,20,30]){
  const {results:r,overlap,pending}=replayPattern(a,d,e,n,spy,e.dir&&studyFibOnly)
  const edge=r.map(t=>t.edge).filter(Number.isFinite),late=r.filter(t=>t.late)
  let text=n+' bars · '+r.length+' samples'
  if(r.length){
   const wins=r.filter(t=>t.net>0).length,losses=r.filter(t=>t.net<0).length
   text+=' · '+wins+' up / '+losses+' down · mean '+fmt(mean(r.map(t=>t.net)))+' · worst low vs entry '+fmt(Math.min(...r.map(t=>t.low)))
   text+=edge.length?' · vs SPY '+mean(edge).toFixed(2)+' pp ('+edge.length+')':' · SPY unavailable'
   text+=' · last 30% of history '+(late.length?fmt(mean(late.map(t=>t.net)))+' ('+late.length+')':'—')
   if(r.length<10)text+=' · small sample'
  }
  box.append(element('p',text+' · '+pending+' unfinished / '+overlap+' overlapping skipped'))
 }
 box.append(element('small','Entry at the next open after confirmation, exit at bar close. Deduct 0.20 percentage points round trip for both series. Exact SPY dates only. Excludes dividends and personal drawings. Historical results can include dates after your selection.'))
 const report=box.innerText
 box.append(act('Ask Grace about results',()=>researchDraft(selected,'Evaluate this historical comparison for '+selected+'. Explain conflicts, sample limits and risk. '+report,chartFrame)))
}

const swingPins=new Map()
function displaySwing(){
 const key=selected+'|'+chartFrame
 if(swingPins.has(key))return swingPins.get(key)
 const f=patternData?.levels.find(r=>r.source==='auto')
 return f?{from:f.from,to:f.to,locked:false}:null
}
function syncFibOrigin(){
 const swing=displaySwing()
 $('fitFib').disabled=$('lockFib').disabled=!swing
 $('fibDays').disabled=$('fibCustom').disabled=!!swing?.locked
 $('lockFib').textContent=swing?.locked?'Unlock swing':'Lock swing'
 $('fibOrigin').textContent=swing?(swing.locked?'Locked for this tab · ':patternPrefs.days===0?'Latest confirmed swing · ':'Largest confirmed swing over '+(patternPrefs.days??60)+' days · ')+swing.from.date+' '+usd(swing.from.p)+' → '+swing.to.date+' '+usd(swing.to.p)+'. Locks affect chart lines only. Pattern checks use unlocked anchors.':'Waiting for two confirmed opposite pivots.'
}
function initFibStyle(){
 const p=patternPrefs
 function save(){
  p.clean=false;p.fib=true
  syncPatternPicker()
 }
 const days=p.days??60
 $('fibDays').value=[0,7,30,60,90,180,365].includes(days)?days:-1
 $('fibCustom').hidden=$('fibDays').value!=='-1'
 $('fibCustom').value=days||60
 function changeDays(){
  const custom=$('fibDays').value==='-1'
  $('fibCustom').hidden=!custom
  if(custom&&!$('fibCustom').reportValidity())return
  p.days=custom?Math.max(3,+$('fibCustom').value):+$('fibDays').value
  patternSource=null;save()
 }
 $('fibDays').onchange=changeDays;$('fibCustom').onchange=changeDays
 $('fibSecond').checked=!!p.second
 $('fibSecond').onchange=e=>{p.second=e.target.checked;save()}
 $('fitFib').onclick=()=>{
  const s=displaySwing()
  if(!s)return
  const i=plotBars.findIndex(b=>b.date===s.from.date)
  if(i<0){$('fibOrigin').textContent='Locked anchor outside loaded history. Unlock to update.';return}
  back=0;cursor=null;span=Math.ceil((plotBars.length-i+4)*frameSize()/(isCoin(selected)&&chartFrame==='day'?1.45:1))
  if([504,1260,2520].includes(span))span++
  save();drawTiles()
 }
 $('lockFib').onclick=()=>{
  const key=selected+'|'+chartFrame,s=displaySwing()
  if(!s)return
  if(s.locked)swingPins.delete(key)
  else swingPins.set(key,{...s,locked:true})
  syncFibOrigin();save();if($('outlook').open)loadOutlook()
 }
 $('fibReset').onclick=()=>{delete p.pocket;$('fibPocket').checked=true;changeCharts(c=>{c.fib.auto={}});save();showAutoStyle()}
 $('fibShow').onchange=e=>{p.fib=e.target.checked;if(p.fib)p.clean=false;syncPatternPicker()}
 $('fibPocket').checked=p.pocket!==false
 $('fibPocket').onchange=e=>{p.pocket=e.target.checked;save()}
 showAutoStyle()
 syncFibOrigin()
}
// Styles saved before this version stay with the pattern settings, so an older Grace can still read them.
const autoStyle=()=>chartPrefs.fib.auto??{...(patternPrefs.opacity!=null&&{opacity:patternPrefs.opacity}),...(patternPrefs.levelStyle&&{levels:patternPrefs.levelStyle})}
const autoLook=()=>fibLook(autoStyle(),'auto')
const autoFibShown=()=>!!patternPrefs.fib&&!patternPrefs.clean&&back<=0&&!!displaySwing()
function showAutoStyle(){
 styleControls($('fibLevels'),{kind:'auto',look:autoLook(),ratios:fibPalette.map(p=>String(p[0])),change:(v,save=true)=>{
  const next=mergeStyle(structuredClone(autoStyle()),v)
  changeCharts(p=>{p.fib.auto=next},save)
  if(!save)return
  if(!patternPrefs.fib||patternPrefs.clean){patternPrefs.fib=true;patternPrefs.clean=false;syncPatternPicker()}
  showSettings()
 }})
}
const swingPrice=({from,to},r)=>r>100?from.p+(to.p-from.p)*r/100:to.p-(to.p-from.p)*r/100
function autoFibLevels(){
 const swing=displaySwing(),look=autoLook()
 return swing?fibPalette.map(([r])=>({pct:String(r),price:swingPrice(swing,r),...look.level(String(r))})).filter(l=>l.show&&l.price>0):[]
}
function paintAutoFib({y,top,base,width,line}){
 const swing=displaySwing(),{from,to}=swing,look=autoLook(),notes=[],ax=markX(from),bx=markX(to)
 const [left,right]=levelSpan(look,ax,bx,width)
 ctx.save();ctx.beginPath();ctx.rect(0,top-1,width,base-top+2);ctx.clip()
 if(patternPrefs.pocket!==false){
  const a=y(swingPrice(swing,61.8)),b=y(swingPrice(swing,65))
  ctx.fillStyle='#ffba3824';ctx.fillRect(left,a,right-left,b-a)
 }
 const recent=patternData.recent
 if(patternPrefs.second&&recent&&(from.date!==recent.from.date||to.date!==recent.to.date)){
  ctx.setLineDash([2,5])
  for(const r of [38.2,50,61.8]){
   const py=y(swingPrice(recent,r))
   line(0,py,width,py,'#b2eeff99');notes.push({text:'Recent '+r+'%',x:6,y:py,color:'#b2eeff',size:11})
  }
  ctx.setLineDash([])
 }
 ctx.restore()
 paintLevels(autoFibLevels(),look,[left,right],{y,top,base,line,width},notes)
 ctx.save()
 for(const [p,at] of [[from,ax],[to,bx]]){
  if(at<0||at>width)continue
  ctx.beginPath();ctx.arc(at,y(p.p),4,0,Math.PI*2)
  ctx.fillStyle='#111c28';ctx.fill();ctx.strokeStyle='#ffcf61';ctx.lineWidth=2;ctx.stroke()
 }
 ctx.restore();paintNotes(notes,top,base)
}
