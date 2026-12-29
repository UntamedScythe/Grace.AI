let viewed=[],discussed=[],visitQueue=Promise.resolve(),watchTicker='',reviewEvery=false
const listTickers=list=>list[1].toUpperCase().split(/[ ,]+/).filter(Boolean)
const memberships=t=>lists.filter(list=>listTickers(list).includes(t)).map(list=>list[0])
function watchButton(t){
 const b=act('☆',()=>pickWatch(t))
 b.dataset.watch=t
 describeWatch(b,t)
 return b
}
function describeWatch(b,t){
 const names=memberships(t)
 b.textContent=(names.length?'★':'☆')+(b.id==='addNow'?(names.length?' Saved · '+names.length:' Watch'):'')
 b.classList.toggle('isSaved',!!names.length)
 b.title=(names.length?names.join(', ')+' · ':'')+'Choose watchlists for '+t
 b.setAttribute('aria-label',b.title)
}
function paintWatches(){
 describeWatch($('addNow'),selected)
 $('addNow').disabled=!selected
 for(const b of document.querySelectorAll('[data-watch]'))describeWatch(b,b.dataset.watch)
}
function changePane(recent){
 $('recentPane').hidden=!recent;$('activePane').hidden=recent
 $('recentMode').setAttribute('aria-pressed',recent)
 $('listMode').setAttribute('aria-pressed',!recent)
 if(recent)showRecent()
}
function showRecent(){
 const box=$('recentRows');box.replaceChildren()
 function row(t,sub){
  const line=element('div'),b=act(t,()=>openSignal(t))
  b.append(element('small',sub));line.append(b,watchButton(t));box.append(line)
 }
 $('clearViews').disabled=!viewed.length
 if(!viewed.length)box.append(element('p','Open a chart from search, alerts or disclosures to see it here.'))
 for(const v of viewed)row(v.ticker,new Date(v.time).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}))
 const topics=discussed.filter(t=>!viewed.some(v=>v.ticker===t))
 if(topics.length){
  box.append(element('small','From saved chats'))
  for(const t of topics)row(t,'Earlier conversation')
 }
}
function recordVisit(t){
 visitQueue=visitQueue.then(async()=>{
  viewed=await vault(t?'visit':'clearVisits',{topic:t})
  showRecent()
 }).catch(e=>{$('watchStatus').textContent='History could not save · '+e.message})
}
function pickWatch(t){
 if(!t)return
 watchTicker=t
 const active=$('lists').selectedIndex
 $('watchTitle').textContent='Watch '+t
 $('watchError').textContent='';$('watchNew').value=''
 $('watchChoices').replaceChildren()
 lists.forEach((list,i)=>{
  const ticks=listTickers(list),l=element('label'),c=element('input')
  c.type='checkbox';c.checked=ticks.includes(t);c.disabled=!c.checked&&ticks.length>=50
  l.append(c,element('span',list[0]+(i===active?' · active':'')),element('small',ticks.length+'/50'))
  $('watchChoices').append(l)
 })
 const quick=$('watchQuick')
 quick.textContent='Add to '+lists[active][0]
 const first=$('watchChoices').querySelectorAll('input')[active]
 quick.hidden=first.checked||first.disabled
 quick.onclick=()=>{first.checked=true;$('watchForm').requestSubmit()}
 $('watchDialog').showModal()
}
function uniqueName(name){
 return !lists.some(([n])=>n.trim().toLowerCase()===name.toLowerCase())
}
async function applyWatch(e){
 e.preventDefault()
 const err=$('watchError'),active=$('lists').selectedIndex,t=watchTicker,name=$('watchNew').value.trim()
 if($('lists').disabled){err.textContent='Wait for the current scan to finish.';return}
 if(!uniqueName(name)&&name){err.textContent='That list already exists. Select it above.';return}
 const next=lists.map(list=>list.slice())
 for(const [i,c] of [...$('watchChoices').querySelectorAll('input')].entries()){
  const ticks=listTickers(next[i])
  if(c.checked&&!ticks.includes(t))ticks.push(t)
  next[i][1]=ticks.filter(x=>x!==t||c.checked).join(' ')
 }
 if(name)next.push([name,t])
 const changed=next[active][1]!==lists[active][1],draft=$('tickers').value
 if(changed&&draft!==lists[active][1]){err.textContent='Save your pending ticker edits in Edit first.';return}
 lists.splice(0,lists.length,...next);selectList(active);save()
 if(!changed)$('tickers').value=draft
 $('watchDialog').close();paintWatches()
 if(changed){scan(false,true);window.dispatchEvent(new Event('watchlistchange'))}
 try{
  await flushPrefs()
  const names=memberships(t)
  voiceSaved(t)
  $('watchStatus').textContent=t+(names.length?' saved in '+names.join(', '):' removed from watchlists')
 }catch(e){$('watchStatus').textContent=e.message}
}
function initWorkspace(data){
 viewed=savedJSON('recent',[]);discussed=data.topics||[]
 $('recentMode').onclick=()=>changePane(true)
 $('listMode').onclick=()=>changePane(false)
 $('clearViews').onclick=()=>{if(confirm('Clear chart visits? Saved chats and watchlists stay intact.'))recordVisit('')}
 $('watchCancel').onclick=()=>$('watchDialog').close()
 $('watchForm').onsubmit=applyWatch
 $('addNow').onclick=()=>pickWatch(selected)
 $('quickCreate').onclick=()=>$('create').click()
 $('renameList').onclick=()=>{
  const list=lists[$('lists').selectedIndex],n=prompt('Rename watchlist',list[0])?.trim()
  if(!n||n===list[0])return
  if(!uniqueName(n)&&n.toLowerCase()!==list[0].toLowerCase())return alert('Choose a different name.')
  list[0]=n
  const option=$('lists').selectedOptions[0]
  option.text=option.value=n;$('listTitle').textContent='Watchlist · '+n;save();paintWatches()
 }
 $('create').onclick=()=>{
  const n=prompt('New watchlist name')?.trim()
  if(!n)return
  if(!uniqueName(n))return alert('Choose a different name.')
  lists.push([n,'']);selectList(lists.length-1);changePane(false);scan()
 }
 initReviews()
}
// Adjusted bars must still contain the recorded price on the decision date. Null means it cannot be checked.
function priceBasis(d,bars){
 if(d.source||!d.date)return true
 const base=bars.find(x=>x.date===d.date)
 return base?d.price>=base.l*.995&&d.price<=base.h*1.005:null
}
const basisChanged='The recorded price is outside that day’s adjusted range. Check for a split.'
// A disputed result stays in the record but never reaches the model as a measured outcome.
function decisionContext(d,bars=typeof allBars==='undefined'?undefined:allBars[d.ticker]?.value){
 const issue=d.result?.disputed||(bars&&priceBasis(d,bars)===false?basisChanged:'')
 if(!issue)return d
 const {result,...rest}=d
 return {...rest,resultStatus:(result?'Saved result disputed. ':'Not scored. ')+issue}
}
function reviewResult(d,bars,today,updated){
 if(!d.due||d.result||d.due>=today||!(d.price>0)||!bars.length||bars[0].date>d.due)return null
 const b=bars.find(x=>x.date>=d.due&&x.date<today&&x.c>0)
 if(!b||Date.parse(b.date)-Date.parse(d.due)>7*86400000)return null
 if(!priceBasis(d,bars))return null
 const change=100*(b.c/d.price-1)
 if(d.source){
  const base=bars.find(x=>x.date===d.anchor.date)
  if(!base||!(Math.abs(base.c/d.anchor.price-1)<.001)||!(Date.parse(updated)>=Date.parse(b.date)+86400000)||!Number.isFinite(change))return null
  const actual=change>d.band+1e-8?'up':change< -d.band-1e-8?'down':'flat'
  return {date:b.date,price:b.c,change,actual,verdict:actual===d.direction?'Matched':'Missed'}
 }
 const verdict=d.direction==='note'?'Reviewed':b.c===d.price?'Flat':(d.direction==='up')===(b.c>d.price)?'Matched':'Missed'
 return {date:b.date,price:b.c,change,verdict}
}
function settleReviews(t,bars,updated=allBars[t]?.updated){
 if(!t||!bars?.length)return
 const key='decisions.'+t,notes=savedJSON(key,[]),today=new Date().toISOString().slice(0,10)
 let changed=false
 for(const d of notes){
  const result=reviewResult(d,bars,today,updated)
  if(result){d.result=result;changed=true}
  if(d.result){
   const suspect=priceBasis(d,bars)===false
   if(suspect!==!!d.result.disputed){
    if(suspect)d.result.disputed=basisChanged
    else delete d.result.disputed
    changed=true
   }
  }
 }
 if(changed){storeJSON(key,notes);showOutcomes()}
}
function allDecisions(){
 return Object.keys(initialPrefs).filter(k=>k.startsWith('grace.decisions.')).flatMap(k=>JSON.parse(initialPrefs[k]).map(d=>({...d,ticker:k.split('.')[2]}))).sort((a,b)=>(b.created||b.date).localeCompare(a.created||a.date))
}
function relevantDecisions(question){
 const words=new Set(question.toLowerCase().match(/[a-z0-9-]{4,}/g)||[])
 const mentioned=new Set((question.match(/\b[A-Za-z][A-Za-z0-9-]*\b/g)||[]).filter(t=>t.length>2||t===t.toUpperCase()).map(t=>t.toUpperCase()))
 return allDecisions().map(d=>{
  const overlap=new Set((d.note+' '+(d.invalidate||'')).toLowerCase().match(/[a-z0-9-]{4,}/g)||[])
  const count=[...words].filter(w=>overlap.has(w)).length
  const score=(d.ticker===selected?6:0)+(mentioned.has(d.ticker)?8:0)+(count>=2?count:0)
  return {d,score}
 }).filter(x=>x.score).sort((a,b)=>b.score-a.score).slice(0,5).map(x=>decisionContext(x.d))
}
function showOutcomes(){
 const box=$('outcomes')
 box.replaceChildren()
 const all=allDecisions(),due=all.filter(d=>d.due&&!d.result&&d.due<new Date().toISOString().slice(0,10)).length
 $('memoryLink').textContent=due?'Memory · '+due:'Memory'
 $('memoryLink').title=due+' pending reviews need a completed bar'
 const notes=forecastSummary(all.filter(d=>reviewEvery||d.ticker===selected))
 $('track').textContent='Record decision'+(selected?' · '+selected:'')
 $('reviewAll').textContent=reviewEvery?'Selected symbol':'All symbols'
 if(!notes.length)box.append(element('p','No decisions here yet. Record an idea from a chart to review it later.'))
 for(const d of notes){
  const r=d.result,saved=allBars[d.ticker]?.value,b=saved?.at(-1),mismatch=!!saved&&priceBasis(d,saved)===false
  const move=b&&!mismatch&&b.date>=d.date&&d.price>0?' · '+pct(100*(b.c/d.price-1))+' as of '+b.date:''
  const status=r?(r.disputed?'Disputed · ':'')+r.verdict+' · '+pct(r.change)+' at '+usd(r.price)+' on '+r.date:d.due?(d.due>=new Date().toISOString().slice(0,10)?'Pending':'Awaiting close · open chart to check')+move:'Journal'+move
  const card=element('article'),head=element('div'),label=element('strong',status)
  head.className='line'
  if(r?.verdict==='Missed'&&!r.disputed)label.style.color='var(--coral)'
  head.append(act(d.ticker,()=>openSignal(d.ticker)),label)
  const expectation=d.direction==='flat'?'Sideways':d.direction==='up'?'Rise':d.direction==='down'?'Fall':'Decision'
  card.append(head,element('small',forecastLabel(d)+' · '+(d.created?'Recorded '+d.created.slice(0,10)+' · ':'')+usd(d.price)+' on '+d.date+' · '+expectation+(d.due?' · review '+d.due:'')),element('p',d.note))
  if(d.source){
   if(d.facts)card.append(element('small','At prediction · RSI '+Number(d.facts.rsi).toFixed(1)+' · SMA 50 '+usd(d.facts.sma50)+' · 20-session move '+pct(d.facts.change20)))
   if(r)card.append(element('p','Expected '+expectation.toLowerCase()+' · actual '+(r.actual==='flat'?'sideways':r.actual)+'. A price result alone cannot establish the cause.'))
   else if(d.due<new Date().toISOString().slice(0,10))card.append(element('p','Not scored yet. Check for missing or revised prices, splits or a stale close.'))
  }
  if(r?.disputed||mismatch)card.append(element('p','Price basis changed. '+(r?.disputed||basisChanged)+(r?' Grace does not use this result.':' This decision will not be scored.')))
  else if(!d.source&&!r&&d.due&&d.due<new Date().toISOString().slice(0,10)&&saved&&priceBasis(d,saved)===null)card.append(element('p','Not scored. No saved price for the decision date, so its price basis cannot be checked.'))
  if(d.invalidate)card.append(element('p','Reconsider if '+d.invalidate))
  card.append(act('Review with Grace',()=>researchDraft(d.ticker,'Critique this dated decision. Distinguish process from outcome, identify uncertainty and a strong counterargument, and tell me what could change the conclusion. '+JSON.stringify(decisionContext(d)))))
  const lesson=act('Suggest lesson',async()=>{
   if(!$('lessonBox').hidden&&!confirm('Replace the current unsaved lesson?'))return
   $('lessonBox').hidden=false;$('lessonBox').scrollIntoView({block:'nearest'});$('lesson').value='';$('lessonStatus').textContent=' Asking your local model…'
   const seq=++lessonRequest
   try{
    const result=await api({kind:'lesson',rows:decisionContext(d)})
    if(seq!==lessonRequest)return
    if(!$('lesson').value)$('lesson').value=result.answer.trim().slice(0,500)
    $('lessonStatus').textContent=' Review before adding. Your profile is unchanged.'
   }catch(e){if(seq===lessonRequest)$('lessonStatus').textContent=' '+e.message+' · You can draft your own lesson.'}
  })
  if(!d.source||r)card.append(lesson)
  box.append(card)
 }
}
let lessonRequest=0
function initReviews(){
 initForecasts()
 let snapshot
 $('reviewAll').onclick=()=>{reviewEvery=!reviewEvery;showOutcomes()}
 $('recordHere').onclick=$('track').onclick=()=>{
  const bar=series.at(-1)
  if(!selected||!(bar?.c>0))return alert('Load a chart with a price first.')
  snapshot={ticker:selected,date:bar.date,price:bar.c}
  $('decisionForm').reset()
  $('decisionTitle').textContent='Record decision · '+selected
  $('decisionPrice').textContent='Reference '+usd(bar.c)+' · '+bar.date+' · '+(allBars[selected]?.cached?'saved data':'latest bar, possibly incomplete')+'. Review starts today. No trade is placed.'
  $('reason').value=$('journal').value.slice(0,400)
  $('decisionDialog').showModal()
 }
 $('decisionCancel').onclick=()=>$('decisionDialog').close()
 $('decisionForm').onsubmit=e=>{
  e.preventDefault()
  const note=$('reason').value.trim()
  if(!note)return
  const {ticker,date,price}=snapshot,created=new Date().toISOString(),due=new Date(Date.now()+Number($('horizon').value)*86400000).toISOString().slice(0,10)
  const key='decisions.'+ticker
  storeJSON(key,[...savedJSON(key,[]),{date,price,created,due,direction:$('direction').value,note,invalidate:$('invalidate').value.trim()}])
  $('decisionDialog').close();showOutcomes();$('watchStatus').textContent='Decision saved for '+ticker+' · review in Memory on '+due
 }
 $('discardLesson').onclick=()=>{lessonRequest++;$('lessonBox').hidden=true;$('lesson').value=''}
 $('approveLesson').onclick=()=>{
  const note=$('lesson').value.trim()
  if(!note)return
  const profile=$('profile').value+'\n'+note
  if(profile.length>2400){$('lessonStatus').textContent=' Shorten your profile or lesson to fit 2,400 characters.';return}
  $('profile').value=profile;storeJSON('profile',profile);$('discardLesson').click()
  $('saved').textContent='Lesson added to preferences'
 }
}

function forecastLabel(d){
 return d.source==='model'?'Grace · '+d.model:d.source==='paper'?'Paper · '+d.model:'My decision'
}
function forecastSummary(records){
 const today=new Date().toISOString().slice(0,10),box=$('forecastScores')
 $('forecastName').textContent='Grace forecast · '+(selected||'choose a chart')
 box.replaceChildren()
 for(const [key,label] of [['model','Grace model'],['paper','Paper strategy'],['mine','My calls']]){
  const group=records.filter(d=>(d.source||'mine')===key&&['up','down','flat'].includes(d.direction))
  const scored=group.filter(d=>d.result&&!d.result.disputed),disputed=group.filter(d=>d.result?.disputed).length,wins=scored.filter(d=>d.result.verdict==='Matched').length
  const tile=element('div')
  tile.append(element('small',label),element('strong',scored.length?wins+' / '+scored.length+' matched · '+Math.round(wins/scored.length*100)+'%':'No scores yet'),element('small',(group.length-scored.length-disputed)+' pending'+(disputed?' · '+disputed+' disputed':'')))
  box.append(tile)
 }
 const filter=$('forecastFilter').value,source=$('forecastSource').value
 const notes=records.filter(d=>(!source||source===(d.source||'mine'))&&(!filter||filter===(d.result?.verdict||(d.due?d.due<today?'due':'pending':''))))
 $('forecastCount').textContent=notes.length+(notes.length===1?' record · ':' records · ')+(reviewEvery?'all symbols':selected||'no chart')+' · scores above include all outcomes'
 return notes
}
function syncPredictions(orders){
 let changed=false
 for(const o of orders){
  if(!o.prediction||o.status!=='Filled'||o.side!=='Buy')continue
  const key='decisions.'+o.t,rows=savedJSON(key,[])
  if(rows.some(d=>d.sourceId===o.prediction.sourceId))continue
  storeJSON(key,[...rows,o.prediction]);changed=true
 }
 if(changed)showOutcomes()
}
function dueForecasts(){
 const today=new Date().toISOString().slice(0,10)
 return allDecisions().filter(d=>d.source&&!d.result&&d.due<today)
}
async function checkForecasts(valid=()=>true,skip=new Set()){
 const due=dueForecasts()
 const symbols=[...new Set(due.map(d=>d.ticker))].filter(t=>!skip.has(t))
 for(const t of symbols){
  if(!valid())return
  const h=await api({kind:'history',ticker:t,online:$('online').checked}).catch(()=>null)
  if(h?.value&&valid())settleReviews(t,h.value,h.updated)
 }
 return due.length-dueForecasts().length
}
function initForecasts(){
 const button=$('forecastRun'),status=$('forecastStatus')
 $('forecastSource').onchange=$('forecastFilter').onchange=showOutcomes
 button.onclick=async()=>{
  const ticker=selected,days=+$('forecastDays').value,key='decisions.'+ticker
  if(!ticker){status.textContent='Choose a chart first.';return}
  const exists=day=>savedJSON(key,[]).some(d=>d.source==='model'&&d.days===days&&d.created.slice(0,10)===day)
  if(exists(new Date().toISOString().slice(0,10))){status.textContent='Already recorded for '+ticker+' and this horizon today.';return}
  button.disabled=true;status.textContent='Asking the local model about '+ticker+'…'
  try{
   const prediction=await api({kind:'forecast',ticker,days})
   if(exists(prediction.created.slice(0,10)))throw Error('Already recorded today.')
   storeJSON(key,[...savedJSON(key,[]),prediction])
   await flushPrefs()
   reviewEvery=selected!==ticker
   $('forecastSource').value='model';$('forecastFilter').value=''
   showOutcomes()
   status.textContent='Recorded '+ticker+' · '+days+' days · review '+prediction.due
  }catch(e){status.textContent=e.message}
  finally{button.disabled=false}
 }
 $('forecastCheck').onclick=async()=>{
  $('forecastCheck').disabled=true;status.textContent='Checking due model and paper calls…'
  try{
   const n=await checkForecasts()
   await flushPrefs();showOutcomes()
   status.textContent=n+' newly scored · '+dueForecasts().length+' still awaiting usable closes.'+($('online').checked?'':' Saved prices only.')
  }catch(e){status.textContent=e.message}
  finally{$('forecastCheck').disabled=false}
 }
}
