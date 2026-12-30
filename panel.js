let panelState='News',activeReport=null
function panel(tab){
 panelState=tab
 for(const [name,id] of Object.entries({News:'newsView',Chat:'assistant',Research:'reports'})){
  $(id).hidden=tab!==name
  $('tab'+name).classList.toggle('active',tab===name)
 }
 if(tab==='Chat')$('messages').scrollTop=$('messages').scrollHeight
 prefs.gracePanel=tab
}
function scope(bars){
 $('chartScope').textContent=selected+' · '+(bars.length?bars[0].date+' → '+bars.at(-1).date:'no visible data')+' · '+seenMarks().length+' drawings'
}
function contextPanel(){
 // The prepared question or the last visible candle sets the date. Nothing later is included.
 const focus=series.length?focusContext():null,bars=series.length?askedBars():[]
 // Hidden drawings stay out, and so do drawings that end after this date.
 const marks=seenMarks().slice(-20).map(({m:{points,color,style,locked,hidden,...m},index})=>{
  m.number=index+1
  if(points)m.path=points.filter((_,i)=>i%Math.ceil(points.length/8)===0)
  const levels=markLevels({...m,style})
  if(levels.length)m.levels=levels.map(l=>[l.r,+l.price.toFixed(2)])
  return m
 })
 const prices=bars.map(b=>b.c)
 const matched=peer?bars.filter(b=>peer.map.has(b.date)):[]
 const comparison=matched.length>1?{symbol:peer.ticker,from:matched[0].date,to:matched.at(-1).date,peerReturnPct:100*(peer.map.get(matched.at(-1).date)/peer.map.get(matched[0].date)-1),stockReturnPct:100*(matched.at(-1).c/matched[0].c-1)}:null
 const chart=bars.length?{interval:typeof chartFrame==='undefined'?'day':chartFrame,logScale:typeof chartLog!=='undefined'&&chartLog,start:bars[0].date,end:bars.at(-1).date,sessions:bars.length,high:Math.max(...bars.map(b=>b.h)),low:Math.min(...bars.map(b=>b.l)),changePct:100*(prices.at(-1)/prices[0]-1),indicators:[...visible],...linesContext(),endBar:bars.at(-1),sampledCloses:bars.filter((_,i)=>i%Math.ceil(bars.length/18)===0).map(b=>[b.date,b.c]),comparison}:null
 if(chart&&focus)chart.selected=focus
 return {chart,marks,patterns:typeof patternContext==='function'?patternContext():{},headlines:[...$('news').querySelectorAll('a')].slice(0,4).map(n=>n.textContent.slice(0,260)),priorAnalysis:activeReport?.answer?.slice(0,1300)}
}
let filingBusy=false
function updateFilingButton(){
 const button=$('filing'),stock=selected&&!isCoin(selected)
 button.disabled=filingBusy||!stock
 button.textContent=stock?'SEC ↓ '+selected:'SEC ↓'
 button.title=stock?'Refresh SEC financials for '+selected:'Select a US stock to refresh SEC financials'
}
function syncPanel(){
 activeReport=null;updateFilingButton();$('deep').disabled=isCoin(selected);scope([]);$('reportsBody').replaceChildren();$('reportTitle').textContent=selected+' research'
 $('fileStatus').textContent='';showChecks();showOutcomes();showAlignment()
}
function showChecks(){
 const row=rows.find(r=>r.ticker===selected),node=$('checks')
 node.replaceChildren()
 if(isCoin(selected)){node.textContent='Crypto trades continuously. Use the chart, headlines and portfolio. SEC filings and earnings do not apply.';return}
 if(!row){node.textContent='No annual data loaded. Use SEC ↓ to download.';return}
 node.append(element('b','FY '+row.end+' · '+row.company))
 if(row.issue)node.append(element('p','SEC issue · '+row.issue))
 for(const key of [...keys,'gross']){
  const p=element('p',key.toUpperCase()+'   '+pct(row[key])+'   ')
  const source=row.sources?.[key]
  if(source){
   const a=element('a',source+' ↗')
   a.href=source.startsWith('Yahoo')?'https://finance.yahoo.com/quote/'+selected+'/financials/':source.startsWith('Nasdaq')?'https://www.nasdaq.com/market-activity/stocks/'+selected.toLowerCase()+'/financials':'https://www.sec.gov/edgar/browse/?CIK='+row.cik
   a.target='_blank';a.rel='noopener noreferrer';p.append(a)
  }else p.append('No matching annual figure')
  node.append(p)
 }
 if(row.proxy)node.append(element('p','FCF uses purchases of productive assets. These can include intangible or rental assets.'))
 node.append(element('b','Review flags'))
 for(const flag of row.flags?.length?row.flags:['No triggered checks in available data. Missing facts can limit coverage.'])node.append(element('p',flag))
}
function mergeRow(row){
 rows=rows.filter(r=>r.ticker!==row.ticker);rows.push(row);draw();showChecks()
}
async function downloadSelected(){
 const ticker=selected
 if(!ticker||filingBusy||isCoin(ticker))return
 filingBusy=true;updateFilingButton();$('fileStatus').textContent='Fetching '+ticker+'…'
 try{
  const row=await api({ticker,refresh:true})
  mergeRow(row)
  $('fileStatus').textContent=ticker+' · FY '+row.end+(row.issue?' · Check source notes':' loaded')
  if(selected===ticker)panel('Research')
 }catch(e){$('fileStatus').textContent=e.message}
 finally{filingBusy=false;updateFilingButton()}
}
async function analyze(kind,link){
 const ticker=selected,version=view
 if(!ticker||$('deep').disabled)return
 panel('Research');$('deep').disabled=true
 const box=$('reportsBody')
 box.textContent='Gathering sources for '+ticker+' and analyzing locally…'
 $('reports').prepend(box);$('reports').scrollTop=0
 try{
  const result=await api({kind,ticker,link,preferences:kind==='report'?contextGrace():undefined})
  if(version!==view)return
  if(result.row)mergeRow(result.row)
  activeReport=result
  const text=element('article')
  markdown(text,result.answer);box.replaceChildren(text)
  if(result.gaps?.length)box.prepend(element('p','No matched excerpts for '+result.gaps.join(', ')+'. Check the originals below.'))
  result.refs.forEach((ref,i)=>{
   const a=element('a','['+(i+1)+'] '+ref.label+' ↗')
   a.href=ref.url;a.target='_blank';a.rel='noopener noreferrer';box.append(a)
  })
  box.append(act('Discuss in chat',()=>{panel('Chat');$('q').focus()}))
 }catch(e){if(version===view)box.textContent=e.message}
 finally{$('deep').disabled=isCoin(selected)}
}
function initPanel(){
 $('stories').append($('assistant'))
 const draft=$('q'),dialog=$('draftDialog'),form=$('chat')
 draft.addEventListener('keydown',e=>{
  if(e.key!=='Enter'||e.shiftKey||e.isComposing||e.keyCode===229)return
  e.preventDefault()
  if(!e.repeat)form.requestSubmit()
 })
 // Move the same form so the selection, undo history and unsent text stay together.
 $('expandDraft').onclick=()=>{
  dialog.append(form)
  dialog.showModal()
  draft.focus()
 }
 dialog.addEventListener('keydown',e=>{
  if(e.key==='Escape')e.stopPropagation()
 })
 dialog.oncancel=e=>{e.preventDefault();$('collapseDraft').click()}
 $('collapseDraft').onclick=()=>{
  dialog.close()
  $('assistant').append(form)
  draft.focus({preventScroll:true})
 }
 for(const tab of ['News','Chat','Research'])$('tab'+tab).onclick=()=>panel(tab)
 panel(prefs.gracePanel||'Chat')
 $('openChat').onclick=()=>{panel('Chat');$('q').focus({preventScroll:true})}
 $('engine').value=prefs.graceEngine||'8b'
 $('engine').onchange=()=>{prefs.graceEngine=$('engine').value;statusAI()}
 const grip=$('grip')
 const resize=n=>{n=Math.max(300,Math.min(n,innerWidth*.43));document.body.style.setProperty('--side',n+'px');prefs.graceWidth=n}
 if(prefs.graceWidth)resize(+prefs.graceWidth)
 grip.onpointerdown=e=>{grip.setPointerCapture(e.pointerId);e.preventDefault()}
 grip.onpointermove=e=>{if(grip.hasPointerCapture(e.pointerId))resize($('stories').getBoundingClientRect().right-e.clientX)}
 grip.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();resize($('stories').clientWidth+(e.key==='ArrowLeft'?24:-24))}}
 $('filing').onclick=downloadSelected
 $('deep').onclick=()=>analyze('report')
 api({kind:'bench'}).then(arr=>{
  $('bench').textContent='One fictional test. Correct revenue growth 20%, FCF margins 20% and 10%. Both models made arithmetic errors. Times include loading.'
  for(const b of arr)$('bench').append(element('p',b.model+' · '+fmt(b.seconds,1)+' s · '+b.tps+' tokens/s · '+b.answer))
 }).catch(()=>{})
}
