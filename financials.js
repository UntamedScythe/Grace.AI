// One financial workspace. The chosen company and period belong to this section, separate from the chart above it.
// Hovering previews a period. Only the period control or a column heading changes the one used for analysis.
let openFinancial=()=>{}
function initFinancials(){
 const names=finNames
 const sheets={income:'revenue cost gross grossMargin research admin operating operatingMargin interest tax net netMargin basicEPS eps',balance:'cash securities liquid receivables inventory current ppe assets payables due short paper debtCurrent debtNon debt liabilities equity shares',flow:'ocf capex fcf fcfMargin invest finance comp buybacks dividends'}
 const views={Overview:'overview',Statements:'growth',Ratios:'margins',Valuation:'overview',Analysis:'overview'},sheetFocus={income:'growth',balance:'liquidity',flow:'conversion'}
 let data,period='annual',pick=null,view='Overview',sheet='income',seq=0,custom='',display=[],chartAt='',own=false
 const value=(row,k)=>row?.d[k]?.v
 const periodLabel=r=>(r.interval==='ttm'?'TTM ':r.interval==='annual'?'FY ':'')+r.end
 function format(v,k,unit=0){
  if(!Number.isFinite(v))return '—'
  const margin=k.endsWith('Margin'),special=margin||k==='eps'||k==='basicEPS',abs=Math.abs(v)
  const scale=special?1:unit||(abs>=1e9?1e9:abs>=1e6?1e6:abs>=1000?1000:1)
  const suffix=margin?'%':unit?'':({1000:'K',1000000:'M',1000000000:'B'}[scale]||'')
  const n=(abs/scale).toLocaleString('en-US',{minimumFractionDigits:special&&!margin?2:0,maximumFractionDigits:unit===1&&!margin?6:2})
  return (v<0?'−':'')+(!unit&&!margin&&k!=='shares'?'$':'')+(abs&&n==='0'?'<0.01':n)+suffix
 }
 const short={liquid:'Cash & investments',cover:'Cash less debt',grossMargin:'Gross',operatingMargin:'Operating',netMargin:'Net',fcfMargin:'Free cash flow'}
 const compare=(r,k)=>finCompare(data,r.interval,r,k),yoy=(r,k)=>finDelta(compare(r,k))
 // The chosen period, read from the saved rows each time so a refresh cannot leave an old copy behind.
 const chosen=()=>{const row=pick&&data?.[pick.interval].find(r=>r.end===pick.end);return row&&{...row,interval:pick.interval}}
 function closeOverlay(card){
  if(document.fullscreenElement)document.exitFullscreen()
  card?.leave?.()
 }
 // Send a question about one saved period to chat. The chart does not change and no amounts are sent.
 function askGrace(row,focus,text){
  if(!row)return
  closeOverlay(document.querySelector('.finOverlay'))
  const prior=finPrior(data,row.interval,row)
  draftFinancial({ticker:data.ticker,interval:row.interval,end:row.end,focus,...(prior&&{compare:prior.end})},text)
 }
 function trace(r,k,scroll=false,box=$('finTrace')){
  const cell=r.d[k],c=compare(r,k)
  box.replaceChildren(element('strong',names[k]+' · '+periodLabel(r)+' · '+format(cell?.v,k)))
  if(cell){
   box.append(element('div',(cell.note||'Reported by the company')+(finBalances.includes(k)?' · balance on '+r.end:' · '+r.start+' to '+r.end)))
   box.append(element('div',Number.isFinite(c.was)?format(c.was,k)+' for the comparable period ended '+c.priorEnd+' · change '+finDelta(c):c.why))
   box.scrollTop=0
   for(const id of cell.ids){
    const x=data.refs[id],link='https://www.sec.gov/Archives/edgar/data/'+data.cik+'/'+x.accn.replaceAll('-','')+'/'+x.accn+'-index.html'
    const line=element('div')
    line.append(filingLink(x.form+' filed '+x.filed,link),' · '+(x.start?x.start+' to ':'')+x.end+' · '+x.tag+' · '+x.val.toLocaleString('en-US',{maximumFractionDigits:6})+' '+x.unit)
    box.append(line)
   }
   box.append(act('Ask Grace about this figure',()=>{closeOverlay(box.closest('.finGraph'));askGrace(r,k,'What does '+names[k].toLowerCase()+' show here, and what should I verify?')}))
  }else box.append(element('div',c.why))
  if(scroll)box.scrollIntoView({block:'nearest'})
 }
 // One color per measure everywhere. Neighbors stay apart for color-blind readers.
 const palette={revenue:'#3d8fe0',gross:'#9a78e8',operating:'#d9772f',net:'#0fa67a',grossMargin:'#9a78e8',operatingMargin:'#d9772f',netMargin:'#0fa67a',fcfMargin:'#3d8fe0',ocf:'#3d8fe0',capex:'#d9772f',fcf:'#0fa67a',cash:'#3d8fe0',securities:'#0fa67a',liquid:'#3d8fe0',debt:'#d9772f',cover:'#9a78e8'}
 const settings=new Map(),charts=[]
 let over=-1
 const observer=new ResizeObserver(entries=>{for(const e of entries)charts.find(g=>g.canvas===e.target)?.draw()})
 function clearCharts(){
  observer.disconnect();charts.length=0;over=-1
  for(const id of ['finPlots','finPerShare','finTrend'])$(id).replaceChildren()
 }
 function sync(i){
  if(over===i)return
  over=i
  for(const g of charts)g.draw()
 }
 function csv(keys,title,rows=display){
  downloadFinancial(new Blob([financialCSV(rows,keys,names)],{type:'text/csv;charset=utf-8'}),data.ticker+'-'+title+'.csv')
 }
 // `mini` keeps a trend compact. Expanding it brings back every control, the figures under it and its source detail.
 function graph(root,title,keys,guide,initial,focus,mini=true){
  const card=element('div');card.className='finGraph'+(mini?' mini':'')
  const head=element('div'),tools=element('div'),modes=element('div'),legend=element('div'),wrap=element('div'),canvas=element('canvas'),tip=element('div'),under=element('div'),dates=element('select'),heading=element('h3',title)
  head.className='line';tools.className='finTools';legend.className='finLegend';wrap.className='finCanvas';tip.className='finTip';under.className='finNumbers';modes.className='finModes'
  dates.setAttribute('aria-label','Mix at period end')
  display.forEach((r,i)=>dates.add(new Option(r.end,i)));dates.selectedIndex=display.length-1
  canvas.tabIndex=0;canvas.setAttribute('role','img');canvas.setAttribute('aria-label',title+'. Arrow keys preview periods and Enter shows the source.')
  tip.hidden=true;wrap.append(canvas,tip)
  const base=keys.filter(k=>title!=='Revenue & net income'||['revenue','net'].includes(k)),saved=title+' '+keys,opt=settings.get(saved)||{style:initial,visible:base}
  settings.set(saved,opt)
  const available=k=>display.some(r=>r.d[k])
  const showing=()=>opt.style==='Mix'?['cash','securities']:opt.visible.filter(available)
  if(!showing().length)opt.visible=keys.filter(available)
  const colors=Object.fromEntries([...keys,'cash','securities'].map(k=>[k,palette[k]||'#3d8fe0']))
  const mark=()=>display.findIndex(r=>r.interval===pick?.interval&&r.end===pick.end)
  const opts=()=>({rows:display,keys:showing(),style:opt.style,colors,format,names,hover:over,pieIndex:dates.selectedIndex,mark:mark()})
  let geom
  function draw(){geom=paintFinance(canvas,opts())}
  function tooltip(i){
   if(!geom){tip.hidden=true;return}
   tip.replaceChildren(element('strong',periodLabel(display[i])),element('small',i===mark()?'Selected period · change from a year earlier':'Preview · change from a year earlier'))
   for(const k of showing()){
    const line=element('div'),key=element('span',names[k]);key.className='finKey';key.style.setProperty('--ink',colors[k])
    line.append(key,element('b',format(value(display[i],k),k)),element('span',yoy(display[i],k)||'—'))
    tip.append(line)
   }
   tip.hidden=false
   tip.style.left=Math.max(0,Math.min(canvas.clientWidth-tip.offsetWidth,geom.x(i)>canvas.clientWidth*.52?geom.x(i)-tip.offsetWidth-14:geom.x(i)+14))+'px'
  }
  function preview(i){if(i===over&&!tip.hidden)return;sync(i);tooltip(i)}
  canvas.onpointermove=e=>{if(geom)preview(geom.index(e.offsetX))}
  canvas.onpointerleave=canvas.onblur=()=>{tip.hidden=true;sync(-1)}
  canvas.onclick=e=>{
   if(!geom)return
   const i=geom.index(e.offsetX),k=geom.nearest(i,e.offsetX,e.offsetY)
   if(k)inspect(display[i],k)
  }
  canvas.onkeydown=e=>{
   if(!geom)return
   const at=over>=0?over:mark()>=0?mark():display.length-1
   if(['ArrowRight','ArrowLeft'].includes(e.key)){
    e.preventDefault();preview(Math.max(0,Math.min(display.length-1,at+(over<0?0:e.key==='ArrowRight'?1:-1))))
   }else if(e.key==='Enter'){e.preventDefault();inspect(display[at],showing()[0])}
   else if(e.key==='Escape'&&!tip.hidden){e.stopPropagation();tip.hidden=true;sync(-1)}
  }
  const detail=element('div');detail.className='finDetail';detail.hidden=true
  let from
  function inspect(r,k){
   from=document.activeElement
   trace(r,k,false,detail);detail.hidden=false
   const close=act('Close',()=>{detail.hidden=true;(from?.isConnected?from:canvas).focus()})
   detail.prepend(close);detail.scrollIntoView({block:'nearest'});close.focus({preventScroll:true})
  }
  function rebuild(){
   tip.hidden=true;detail.hidden=true
   for(const b of modes.children)b.setAttribute('aria-pressed',b.textContent===opt.style)
   const mix=opt.style==='Mix',shown=showing(),now=chosen()
   dates.hidden=!mix;legend.replaceChildren()
   for(const k of mix?shown:keys){
    const btn=act(short[k]||names[k],()=>{
     if(shown.includes(k)&&shown.length===1)return
     opt.visible=shown.includes(k)?opt.visible.filter(v=>v!==k):[...opt.visible,k]
     rebuild();[...legend.children].find(b=>b.dataset.key===k)?.focus()
    })
    btn.dataset.key=k
    // A compact trend lists only the lines it draws. The rest appear when it is expanded.
    if(!shown.includes(k)&&!base.includes(k))btn.classList.add('finSpare')
    if(now&&available(k))btn.append(element('b',format(value(now,k),k)))
    btn.setAttribute('aria-pressed',shown.includes(k));btn.style.setProperty('--ink',colors[k])
    btn.disabled=mix||!available(k)
    btn.setAttribute('aria-label',names[k]+(now&&available(k)?' '+format(value(now,k),k):''))
    btn.title=available(k)?(shown.includes(k)?'Hide ':'Show ')+names[k]:names[k]+' is not reported for these periods'
    legend.append(btn)
   }
   const t=element('table'),top=t.createTHead().insertRow(),periods=mix?[display[dates.selectedIndex]]:[...display].reverse()
   top.append(element('th',mix?'Liquid assets':'Period end'))
   for(const r of periods)top.append(element('th',periodLabel(r)))
   for(const k of shown){
    const tr=t.insertRow(),key=tr.insertCell(),name=element('span',names[k]);name.className='finKey';name.style.setProperty('--ink',colors[k]);key.append(name)
    for(const r of periods){
     const td=tr.insertCell(),v=value(r,k)
     if(!Number.isFinite(v)){td.textContent='—';continue}
     const b=act(format(v,k),()=>inspect(r,k))
     b.title='Source · '+names[k]+' · '+r.end+' · '+(yoy(r,k)?yoy(r,k)+' from a year earlier':compare(r,k).why)
     b.onmouseenter=()=>sync(display.indexOf(r));b.onmouseleave=()=>sync(-1)
     td.append(b)
    }
   }
   under.replaceChildren(t);draw()
  }
  for(const mode of [...(initial==='Split'?['Split','Mix']:[]),'Area','Bars','Line']){
   const b=act(mode,()=>{opt.style=mode;rebuild()})
   if(mode==='Mix')b.title='Cash and short-term investment mix at one date'
   modes.append(b)
  }
  dates.onchange=rebuild
  const open=()=>card.classList.contains('finOverlay')||document.fullscreenElement===card
  function shape(){
   const on=open()
   expand.textContent=on?'Close':'Expand';expand.setAttribute('aria-expanded',on)
   if(on){card.setAttribute('role','dialog');card.setAttribute('aria-label',data.ticker+' '+title)}else{card.removeAttribute('role');card.removeAttribute('aria-label')}
   draw()
  }
  // Closing always returns focus to the button that opened the chart.
  card.leave=()=>{if(!card.classList.contains('finOverlay'))return;card.classList.remove('finOverlay');shape();expand.focus()}
  const cover=()=>{card.classList.add('finOverlay');shape();expand.focus()}
  const expand=act('Expand',()=>{
   if(open())closeOverlay(card)
   else if(document.fullscreenEnabled)card.requestFullscreen().catch(cover)
   else cover()
  })
  expand.setAttribute('aria-expanded',false)
  card.onfullscreenchange=()=>{shape();if(document.fullscreenElement!==card)expand.focus()}
  card.onkeydown=e=>{
   if(!card.classList.contains('finOverlay'))return
   if(e.key==='Escape'){e.preventDefault();card.leave()}
   if(e.key==='Tab'){
    const stops=[...card.querySelectorAll('button:not(:disabled),canvas,select,a')].filter(x=>x.offsetParent),edge=e.shiftKey?stops[0]:stops.at(-1)
    if(document.activeElement===edge){e.preventDefault();(e.shiftKey?stops.at(-1):stops[0]).focus()}
   }
  }
  const png=act('PNG',()=>{
   const out=element('canvas')
   paintFinance(out,{...opts(),hover:-1,mark:-1,exportTitle:data.ticker+' · '+title+' · '+finIntervals[period]+' · '+display[0].end+' to '+display.at(-1).end+' · SEC'})
   out.toBlob(blob=>{if(blob)downloadFinancial(blob,data.ticker+'-'+title+'.png')})
  })
  const ask=act('Ask Grace',()=>{closeOverlay(card);askGrace(chosen(),focus,names[focus]?'What does '+names[focus].toLowerCase()+' show here, and what should I verify?':'What stands out in '+title.toLowerCase()+' for this period?')})
  const more=element('div');more.className='finExtras';more.append(modes,dates,png,act('CSV',()=>csv(showing(),title,opt.style==='Mix'?[display[dates.selectedIndex]]:display)),ask)
  tools.append(more,expand)
  head.append(heading,tools)
  const note=element('small',guide);note.className='finGuide'
  card.append(head,legend,wrap,under,detail,note)
  root.append(card);charts.push({canvas,draw});observer.observe(canvas);rebuild()
 }

 // ---- Views. Only the open one is drawn, so no chart waits behind a hidden tab.
 const change=(r,k)=>{const c=compare(r,k),s=element('span',finDelta(c)||'—');s.title=Number.isFinite(c.was)?format(c.was,k)+' for the period ended '+c.priorEnd:c.why||'';s.className='finDelta';return s}
 function snapshot(row){
  const box=$('finSnap'),detail=element('div');detail.className='finDetail';detail.hidden=true
  const block=(title,keys,note)=>{
   const t=element('table'),top=t.createTHead().insertRow()
   top.append(element('th',title),element('th','USD'),element('th','Year over year'))
   for(const k of keys){
    const tr=t.insertRow(),cell=element('th',k==='liquid'?'Cash & short-term investments':names[k]);cell.scope='row';tr.append(cell)
    const td=tr.insertCell(),v=value(row,k)
    if(Number.isFinite(v)){const b=act(format(v,k),()=>{detail.hidden=false;trace(row,k,true,detail);const close=act('Close',()=>{detail.hidden=true;b.focus()});detail.prepend(close)});b.title='Source for '+names[k];td.append(b)}
    else{td.textContent='Unavailable';td.className='finGap';td.title=compare(row,k).why}
    tr.insertCell().append(change(row,k))
   }
   box.append(t);if(note)box.append(element('small',note))
  }
  box.replaceChildren()
  block('Results',['revenue','operating','net','fcf','eps'])
  block('Balance on '+row.end,[value(row,'liquid')===undefined?'cash':'liquid','debt','current','due','equity'],'Long-term debt only. Short-term borrowing and leases are separate.')
  box.append(detail)
 }
 function overview(row){
  $('finAnswers').replaceChildren(...finReadings(data,row.interval,row).map(r=>{
   const box=element('div'),ask=act('Ask Grace',()=>askGrace(row,r.focus,r.title));ask.className='finLink';ask.setAttribute('aria-label','Ask Grace. '+r.title)
   box.append(element('h3',r.title),element('p',r.text),ask);return box
  }))
  graph($('finPlots'),'Revenue & net income',['revenue','net','operating','gross'],'Compare sales with earnings. A dashed tail shows the latest trailing year when it extends beyond the last fiscal year.','Bars','growth')
  graph($('finPlots'),'Margins',['grossMargin','operatingMargin','netMargin','fcfMargin'],'Each margin shows cents kept per dollar of revenue. Changes are in percentage points.','Line','margins')
  graph($('finPlots'),'Operating & free cash flow',['ocf','fcf','capex'],'Free cash flow is operating cash flow less capital spending. Check which of the two moved.','Bars','conversion')
  if(!display.some(r=>r.d.liquid)&&display.some(r=>r.d.cash))graph($('finPlots'),'Cash & long-term debt',['cash','debt'],'Cash and equivalents only. These filings do not report short-term investments separately, and a missing debt figure does not mean there is none.','Bars','liquidity')
  else graph($('finPlots'),'Cash & long-term debt',['liquid','debt','cover'],'Split shows cash and investments above zero and long-term debt below. The line subtracts long-term debt only. Mix shows what liquid assets hold.','Split','liquidity')
  snapshot(row)
  perShare()
 }
 function perShare(){
  if(!$('finMore').open||$('finPerShare').children.length||view!=='Overview'||!display.length)return
  graph($('finPerShare'),'Diluted earnings per share',['eps'],'Reported EPS only. Quarterly EPS is never added to estimate a trailing figure.','Bars','eps')
  graph($('finPerShare'),'Shares outstanding',['shares'],'Common shares at period end. Compare share growth with per-share earnings.','Line','shares')
 }
 function trend(){
  observer.disconnect();charts.length=0;over=-1;$('finTrend').replaceChildren()
  graph($('finTrend'),names[custom],[custom],finBalances.includes(custom)?'A balance on one day, not a total for the period.':custom.endsWith('Margin')?'Share of revenue. Changes are in percentage points.':'The total for each period.',finBalances.includes(custom)||custom.endsWith('Margin')?'Line':'Bars',custom)
 }
 function statement(row){
  const keys=sheets[sheet].split(' ')
  if(!keys.includes(custom))custom=keys[0]
  for(const b of $('finTabs').children)b.setAttribute('aria-pressed',b.dataset.sheet===sheet)
  const t=element('table'),dates=[...display].reverse(),head=t.createTHead().insertRow(),unit=+$('finUnit').value
  head.append(element('th',finPeriodWord()))
  const current=r=>r.interval===pick.interval&&r.end===pick.end
  for(const r of dates){
   const th=element('th'),b=act(periodLabel(r),()=>{choosePeriod(r.interval,r.end);[...$('finTable').querySelectorAll('thead button')].find(x=>x.getAttribute('aria-pressed')==='true')?.focus()})
   b.setAttribute('aria-pressed',current(r));b.title=current(r)?'Selected for analysis':'Use this period for analysis'
   th.append(b);if(current(r))th.className='finNow';head.append(th)
   if(current(r)){const gap=element('th','Year over year');gap.className='finNow';head.append(gap)}
  }
  for(const k of keys){
   const tr=t.insertRow(),name=act(names[k],()=>{custom=k;for(const b of t.querySelectorAll('tbody td:first-child button'))b.setAttribute('aria-pressed',b===name);trend();trace(chosen(),k)})
   name.setAttribute('aria-pressed',k===custom);name.title='Show the trend and source';tr.insertCell().append(name)
   for(const r of dates){
    const cell=tr.insertCell(),v=value(r,k),now=current(r)
    if(now)cell.className='finNow'
    if(!Number.isFinite(v)){cell.append('—');cell.title=names[k]+' is not available for '+r.end}
    else{
     const b=act(format(v,k,unit),()=>trace(r,k,true))
     b.title=names[k]+' · '+format(v,k)+' · '+r.end+' · show source'
     if(v<0)b.className='briefDown'
     cell.append(b)
    }
    if(now){const diff=tr.insertCell();diff.className='finNow';diff.append(change(r,k))}
   }
  }
  $('finTable').replaceChildren(t);$('finTable').scrollLeft=0
  trend();trace(row,custom)
  renderSegments(data,format,()=>load(data.ticker,true))
 }
 const finPeriodWord=()=>period==='quarter'?'Quarter ended':period==='ttm'?'Trailing year ended':'Year ended'
 function analysis(row){
  const topics=[['conversion','Profit versus cash'],['margins','Changes in margins'],['liquidity','Liquidity'],['downside','What could undermine this']],actions=finActions(data,row.interval,row)
  $('finTopics').replaceChildren(...topics.map(([focus,title])=>{
   const box=element('div'),offer=actions.find(a=>a.focus===focus),list=element('ul')
   for(const text of finObservations(data,row.interval,row,focus).slice(0,2))list.append(element('li',text))
   box.append(element('h3',title),list,element('small',finLimit(data,row.interval,row,focus)))
   if(offer){const b=act(offer.label,()=>askGrace(row,focus,offer.label));b.className='finOffer';box.append(b)}
   return box
  }))
  $('finOffline').textContent='Code writes these observations from the filings, so they work without Ollama. Each question goes to chat for you to review and send.'
  renderQuality(data,names,format,trace,pick,(q,text)=>askGrace({...data[q.interval].find(r=>r.end===q.end),interval:q.interval},'downside',text))
 }
 function show(){
  for(const name of Object.keys(views)){
   const on=name===view,tab=$('finView'+name)
   tab.setAttribute('aria-selected',on);tab.tabIndex=on?0:-1;$('finPanel'+name).hidden=!on
  }
  clearCharts()
  const row=chosen()
  if(!row)return
  if(view==='Overview')overview(row)
  else if(view==='Statements')statement(row)
  else if(view==='Ratios')renderRatios(data,display,format,trace,pick)
  else if(view==='Valuation'){
   const v=valuation(data)
   $('finPriced').textContent='These tools do not follow the period selected above. Multiples use '+(v.end?'the trailing year ended '+v.end:'a trailing year that is unavailable')+' with '+(v.date?'the price from '+v.date:'no saved price')+'. The DCF and peer tools show their own dates.'
   renderFundamentals(data,display,format,trace,()=>load(data.ticker,true))
  }else analysis(row)
 }
 function choosePeriod(interval,end){
  if(!data?.[interval].some(r=>r.end===end))return
  pick={interval,end}
  if(interval!==period&&!(period==='annual'&&display.some(r=>r.appended&&r.end===end)))period=interval
  render()
 }
 function render(){
  if(!data)return
  for(const b of $('finFrames').querySelectorAll('button'))b.setAttribute('aria-pressed',b.dataset.period===period)
  const rows=data[period],last=rows.at(-1),years=+$('finRange').value
  display=last?rows.filter(r=>!years||Date.parse(last.end)-Date.parse(r.end)<(years*365.25-30)*86400000).map(r=>({...r,interval:period})):[]
  const tail=data.ttm.at(-1)
  $('finAppend').hidden=period!=='annual'||!tail||!last||tail.end<=last.end
  const appended=!$('finAppend').hidden&&$('finLatest').checked
  if(appended)display.push({...tail,interval:'ttm',appended:true})
  // The chosen period stays while it exists here. A fiscal year opens on the last full year, never on the trailing one.
  const options=[...(appended?[{interval:'ttm',end:tail.end}]:[]),...rows.map(r=>({interval:period,end:r.end})).reverse()]
  if(!options.some(o=>o.interval===pick?.interval&&o.end===pick.end))pick=options.find(o=>o.interval===period&&o.end===pick?.end)||options.find(o=>o.interval===period)||null
  $('finPeriod').replaceChildren(...options.map(o=>new Option(periodLabel(o),o.interval+' '+o.end,false,o.interval===pick?.interval&&o.end===pick.end)))
  $('finSheetCSV').disabled=!display.length;$('finAsk').disabled=$('finPeriod').disabled=!pick
  $('finViews').hidden=!pick
  if(!pick){
   clearCharts();for(const name of Object.keys(views))$('finPanel'+name).hidden=true
   $('finRead').textContent='There are not enough consecutive filings for this interval. Try another one.';return
  }
  const row=chosen(),prior=finPrior(data,row.interval,row)
  const label=finPeriodName(row.interval,row.end)
  $('finRead').replaceChildren(element('strong',label[0].toUpperCase()+label.slice(1)),element('span',prior?' compared with '+prior.end:' with no comparable period saved'),element('small',' USD, except percentages, shares and per-share amounts'))
  show()
 }
 function coverage(){
  const checks=[]
  for(const [key,n,label] of [['annual',10,'annual'],['quarter',20,'quarterly']]){
   const rows=data[key].slice(-n),end=rows.at(-1)?.end
   if(!end){checks.push('No '+label+' periods');continue}
   const gaps=rows.filter((r,i)=>i&&Date.parse(r.start)-Date.parse(rows[i-1].end)!==86400000)
   const missing=['revenue','net','ocf'].map(k=>[names[k],rows.filter(r=>!r.d[k]).length]).filter(x=>x[1])
   checks.push(label+' '+rows[0].start+' to '+end+' · '+rows.length+' periods checked'+(gaps.length?' · Nonconsecutive before '+gaps.map(r=>r.start).join(', '):'')+(missing.length?' · Missing '+missing.map(([label,count])=>label+' ('+count+')').join(', '):'')+(Date.now()-Date.parse(end)>(key==='annual'?490:165)*86400000?' · Check for newer filings':''))
  }
  return checks.join(' / ')
 }
 async function load(t,refresh=false,want){
  $('dcfDesk').hidden=true;$('qualityDesk').hidden=true
  setPeerCompany(t)
  const token=++seq,same=data?.ticker===t
  $('finTicker').value=t;$('finStatus').textContent='Reading '+t+'…'
  $('finHealth').hidden=true;$('finContent').hidden=true;clearCharts();data=null;if(!want)custom='';$('finName').textContent=t||'Company financials'
  if(!same)pick=null
  try{
   const result=await api({kind:'statements',ticker:t,refresh,online:$('online').checked})
   if(token!==seq)return
   data=result;$('finName').textContent=t+' · '+data.company
   $('finStatus').textContent=data.refreshIssue?'Refresh failed. Showing filings saved '+timeLabel(data.saved)+' · '+data.refreshIssue:'SEC filings saved '+timeLabel(data.saved)
   $('finHealth').hidden=false
   $('finCount').textContent='SEC coverage · '+data.annual.length+' annual periods · '+data.quarter.length+' quarters · '+data.ttm.length+' trailing periods'
   $('finGaps').textContent=(data.coverageNote?data.coverageNote+' ':'')+coverage()+'. Use Refresh SEC to recheck. Short histories can reflect limited filings. Missing values stay blank.'
   $('finSource').href='https://data.sec.gov/api/xbrl/companyfacts/CIK'+data.cik.padStart(10,'0')+'.json'
   if(want){period=want.interval;pick={interval:want.interval,end:want.end}}
   $('finContent').hidden=false;render()
   renderDCF(data,names,format,trace)
   if(want&&(pick?.end!==want.end||pick.interval!==want.interval))$('finStatus').textContent='The '+finPeriodName(want.interval,want.end)+' is not in the saved filings. Another period is shown.'
  }catch(e){if(token===seq)$('finStatus').textContent=e.message+' Use Refresh SEC for a US company. Sends your saved SEC contact.'}
 }
 function current(){own=false;chartAt=selected;load(selected||symbols[0]||'')}
 // A company opened here stays when the chart changes. One that came from the chart follows it.
 function visit(){
  $('finCurrent').textContent=isSymbol(selected)&&!isCoin(selected)?'Use chart · '+selected:'Use chart'
  if(location.hash==='#fund'&&!own&&(!data||chartAt!==selected))current()
 }
 // Return to the figures behind a reply.
 openFinancial=s=>{
  own=true;view=names[s.focus]?'Statements':'Overview';location.hash='fund'
  if(names[s.focus]){custom=s.focus;sheet=Object.keys(sheets).find(k=>sheets[k].split(' ').includes(s.focus))||'income'}
  if(data?.ticker===s.ticker){period=s.interval;pick={interval:s.interval,end:s.end};render()}
  else load(s.ticker,false,s)
 }
 $('finForm').onsubmit=e=>{e.preventDefault();own=true;load($('finTicker').value.trim().toUpperCase())}
 $('finCurrent').onclick=current
 $('finDownload').onclick=()=>{const t=$('finTicker').value.trim().toUpperCase();if(t!==data?.ticker)own=true;load(t,true)}
 for(const b of $('finFrames').querySelectorAll('button'))b.onclick=()=>{period=b.dataset.period;render()}
 $('finPeriod').onchange=()=>{const [interval,end]=$('finPeriod').value.split(' ');choosePeriod(interval,end)}
 for(const b of $('finTabs').children)b.onclick=()=>{sheet=b.dataset.sheet;show()}
 for(const name of Object.keys(views)){
  const tab=$('finView'+name)
  tab.onclick=()=>{view=name;show()}
  tab.onkeydown=e=>{
   const all=Object.keys(views),at=all.indexOf(name),to={ArrowRight:(at+1)%all.length,ArrowLeft:(at+all.length-1)%all.length,Home:0,End:all.length-1}[e.key]
   if(to===undefined)return
   e.preventDefault();view=all[to];show();$('finView'+view).focus()
  }
 }
 $('finMore').ontoggle=perShare
 $('finSheetCSV').onclick=()=>csv(sheets[sheet].split(' '),sheet)
 $('finLatest').onchange=render;$('finUnit').onchange=show;$('finRange').onchange=render
 $('finAsk').onclick=()=>askGrace(chosen(),view==='Statements'?sheetFocus[sheet]:views[view],'What stands out in this period, and what should I verify?')
 window.addEventListener('hashchange',visit)
 setTimeout(visit,600)
}
