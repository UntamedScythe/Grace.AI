function initFinancials(){
 const names={cover:'After long-term debt',revenue:'Revenue',cost:'Cost of sales',gross:'Gross profit',grossMargin:'Gross margin',research:'Research & development',admin:'Selling, general & admin',operating:'Operating income',operatingMargin:'Operating margin',interest:'Interest expense',tax:'Income tax expense',net:'Net income',netMargin:'Net margin',basicEPS:'Basic EPS',eps:'Diluted EPS',cash:'Cash & equivalents',securities:'Short-term investments',liquid:'Cash + short-term investments',receivables:'Receivables',inventory:'Inventory',current:'Current assets',ppe:'Property & equipment, net',assets:'Total assets',payables:'Accounts payable',due:'Current liabilities',short:'Short-term borrowings',paper:'Commercial paper',debtCurrent:'Long-term debt due soon',debtNon:'Noncurrent long-term debt',debt:'Long-term debt',liabilities:'Total liabilities',equity:'Shareholders’ equity',shares:'Common shares outstanding',ocf:'Operating cash flow',capex:'Capital spending',fcf:'Free cash flow',fcfMargin:'Free cash flow margin',invest:'Investing cash flow',finance:'Financing cash flow',comp:'Share-based compensation',buybacks:'Share repurchases',dividends:'Dividends paid'}
 const sheets={income:'revenue cost gross grossMargin research admin operating operatingMargin interest tax net netMargin basicEPS eps',balance:'cash securities liquid receivables inventory current ppe assets payables due short paper debtCurrent debtNon debt liabilities equity shares',flow:'ocf capex fcf fcfMargin invest finance comp buybacks dividends'}
 let data,period='annual',sheet='income',seq=0,custom='',display=[],chartAt=''
 const value=(row,k)=>row?.d[k]?.v
 function format(v,k,unit=0){
  if(!Number.isFinite(v))return '—'
  const margin=k.endsWith('Margin'),special=margin||k==='eps'||k==='basicEPS',abs=Math.abs(v)
  const scale=special?1:unit||(abs>=1e9?1e9:abs>=1e6?1e6:abs>=1000?1000:1)
  const suffix=margin?'%':unit?'':({1000:'K',1000000:'M',1000000000:'B'}[scale]||'')
  const n=(abs/scale).toLocaleString('en-US',{maximumFractionDigits:unit===1&&!margin?6:2})
  return (v<0?'−':'')+(!unit&&!margin&&k!=='shares'?'$':'')+(abs&&n==='0'?'<0.01':n)+suffix
 }
 function trace(r,k,scroll=false,box=$('finTrace')){
  const cell=r.d[k]
  box.replaceChildren(element('strong',names[k]+' · '+r.end+' · '+format(cell?.v,k)))
  if(cell){
   box.append(element('div',cell.note||'Reported by the company'))
   box.scrollTop=0
   for(const id of cell.ids){
    const x=data.refs[id],link='https://www.sec.gov/Archives/edgar/data/'+data.cik+'/'+x.accn.replaceAll('-','')+'/'+x.accn+'-index.html'
    const line=element('div')
    line.append(filingLink(x.form+' filed '+x.filed,link),' · '+(x.start?x.start+' → ':'')+x.end+' · '+x.tag+' · '+x.val.toLocaleString('en-US',{maximumFractionDigits:6})+' '+x.unit)
    box.append(line)
   }
  }else box.append(' · No comparable reported value.')
  if(cell)box.append(act('Ask Grace about this figure',()=>{
   box.closest('.finGraph')?.classList.remove('finOverlay')
   if(document.fullscreenElement)document.exitFullscreen()
   researchDraft(data.ticker,'Explain '+names[k]+' for '+data.ticker+' at '+r.end+' ('+r.interval+'). '+format(cell.v,k)+' USD unless a percentage or share count. '+(cell.note||'SEC reported figure')+'. Year over year change '+(yoy(r,k)||'unavailable')+'. What should I verify?')
  }))
  if(scroll)box.scrollIntoView({block:'nearest'})
 }
 const palette={revenue:'#51aaff',gross:'#bf99ff',operating:'#ffad68',net:'#49d8a2',grossMargin:'#51aaff',operatingMargin:'#ff9d62',netMargin:'#b093ff',fcfMargin:'#48d4b5',ocf:'#51aaff',capex:'#ff9c68',fcf:'#61d9b5',cash:'#4ea8ff',securities:'#67dec1',liquid:'#58b7ff',debt:'#ff9d72',cover:'#d3a2ff'}
 const settings=new Map(),charts=[]
 let over=-1
 const observer=new ResizeObserver(entries=>{for(const e of entries)charts.find(g=>g.canvas===e.target)?.draw()})
 function sync(i){
  if(over===i)return
  over=i
  for(const g of charts)g.draw()
 }
 function csv(keys,title,rows=display){
  downloadFinancial(new Blob([financialCSV(rows,keys,names)],{type:'text/csv;charset=utf-8'}),data.ticker+'-'+title+'.csv')
 }
 function yoy(r,k){
  const prev=data[r.interval].find(b=>Math.abs((Date.parse(r.end)-Date.parse(b.end))/86400000-365)<14)
  const n=value(r,k),p=value(prev,k)
  if(!Number.isFinite(n)||!Number.isFinite(p)||r.d[k].basis!==prev.d[k].basis)return ''
  if(['eps','basicEPS','shares'].includes(k)){
   const [a,b]=[r,prev].map(x=>data.refs[x.d[k].ids[0]].filed).sort()
   if(data.qualitySplits?.some(d=>d>a&&d<=b))return ''
  }
  const sign=n>=p?'+':''
  return sign+(k.endsWith('Margin')?fmt(n-p,2)+' pp':p>0&&n>=0?fmt(100*(n/p-1),1)+'%':format(n-p,k))
 }
 function graph(title,keys,guide,initial='Line'){
  const card=element('div');card.className='finGraph'
  const head=element('div'),tools=element('div'),modes=element('div'),legend=element('div'),wrap=element('div'),canvas=element('canvas'),tip=element('div'),under=element('div'),dates=element('select')
  head.className='line';tools.className='finTools';legend.className='finLegend';wrap.className='finCanvas';tip.className='finTip';under.className='finNumbers'
  dates.setAttribute('aria-label','Mix at period end')
  display.forEach((r,i)=>dates.add(new Option(r.end,i)));dates.selectedIndex=display.length-1
  canvas.tabIndex=0;canvas.setAttribute('aria-label',title+' · use arrow keys for periods and Enter for source')
  tip.hidden=true;wrap.append(canvas,tip)
  const opt=settings.get(title)||{style:initial,visible:keys.filter(k=>title!=='Revenue & profits'||['revenue','net'].includes(k))}
  settings.set(title,opt)
  const available=k=>display.some(r=>r.d[k])
  const showing=()=>opt.style==='Mix'?['cash','securities']:opt.visible.filter(available)
  if(!showing().length)opt.visible=keys.filter(available)
  const colors=Object.fromEntries([...keys,'cash','securities'].map(k=>[k,palette[k]||'#67baff']))
  const opts=()=>({rows:display,keys:showing(),style:opt.style,colors,format,names,hover:over,pieIndex:dates.selectedIndex})
  let geom
  function draw(){geom=paintFinance(canvas,opts())}
  function tooltip(i){
   if(!geom){tip.hidden=true;return}
   tip.replaceChildren(element('strong',display[i].end+' · '+display[i].interval.toUpperCase()),element('small','USD except % and shares · YoY change'))
   for(const k of showing()){
    const line=element('div'),key=element('span',names[k]);key.style.color=colors[k]
    line.append(key,element('b',format(value(display[i],k),k,1)),element('span',yoy(display[i],k)||'—'))
    tip.append(line)
   }
   tip.hidden=false
   tip.style.left=Math.max(0,Math.min(canvas.clientWidth-tip.offsetWidth,geom.x(i)>canvas.clientWidth*.52?geom.x(i)-tip.offsetWidth-14:geom.x(i)+14))+'px'
  }
  function pick(i){if(i===over&&!tip.hidden)return;sync(i);tooltip(i)}
  canvas.onpointermove=e=>{if(geom)pick(geom.index(e.offsetX))}
  canvas.onpointerleave=canvas.onblur=()=>{tip.hidden=true;sync(-1)}
  canvas.onclick=e=>{
   if(!geom)return
   const i=geom.index(e.offsetX),k=geom.nearest(i,e.offsetX,e.offsetY)
   if(k)inspect(display[i],k)
  }
  canvas.onkeydown=e=>{
   if(!geom)return
   if(['ArrowRight','ArrowLeft'].includes(e.key)){
    e.preventDefault();pick(Math.max(0,Math.min(display.length-1,(over<0?display.length-1:over)+(e.key==='ArrowRight'?1:-1))))
   }else if(e.key==='Enter')inspect(display[over<0?display.length-1:over],showing()[0])
  }
  const detail=element('div');detail.className='finDetail';detail.hidden=true
  function inspect(r,k){
   trace(r,k,false,detail);detail.hidden=false
   detail.prepend(act('Close',()=>detail.hidden=true))
   detail.scrollIntoView({block:'nearest'})
  }
  function rebuild(){
   tip.hidden=true;detail.hidden=true
   for(const b of modes.children)b.setAttribute('aria-pressed',b.textContent===opt.style)
   const mix=opt.style==='Mix',shown=showing()
   dates.hidden=!mix;legend.replaceChildren()
   for(const k of mix?shown:keys){
    const btn=act(names[k],()=>{
     if(shown.includes(k)&&shown.length===1)return
     opt.visible=shown.includes(k)?opt.visible.filter(v=>v!==k):[...opt.visible,k]
     rebuild()
    })
    btn.setAttribute('aria-pressed',shown.includes(k));btn.style.setProperty('--ink',colors[k])
    btn.disabled=mix||!available(k)
    if(!available(k))btn.title='No comparable figures for these dates'
    legend.append(btn)
   }
   const t=element('table'),head=t.createTHead().insertRow(),periods=mix?[display[dates.selectedIndex]]:[...display].reverse()
   head.append(element('th',mix?'Liquid assets':'Period end'))
   for(const r of periods)head.append(element('th',(r.appended?'TTM · ':'')+r.end))
   for(const k of shown){
    const tr=t.insertRow(),key=tr.insertCell();key.textContent=names[k];key.style.color=colors[k]
    for(const r of periods){
     const td=tr.insertCell(),v=value(r,k)
     if(!Number.isFinite(v)){td.textContent='—';continue}
     const b=act(format(v,k),()=>inspect(r,k))
     b.title='Source · '+names[k]+' · '+r.end+' · '+(yoy(r,k)||'No comparison')+' YoY'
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
  const expand=act('Expand',()=>{
   if(card.classList.contains('finOverlay')){card.classList.remove('finOverlay');expand.textContent='Expand';return}
   if(document.fullscreenElement)document.exitFullscreen()
   else if(document.fullscreenEnabled)card.requestFullscreen().catch(()=>{card.classList.add('finOverlay');expand.textContent='Exit'})
   else {card.classList.add('finOverlay');expand.textContent='Exit'}
  })
  card.onfullscreenchange=()=>{expand.textContent=document.fullscreenElement===card?'Exit':'Expand';draw()}
  const png=act('PNG',()=>{
   const out=element('canvas')
   paintFinance(out,{...opts(),hover:-1,exportTitle:data.ticker+' · '+title+' · '+period+' · '+display[0].end+' to '+display.at(-1).end+' · SEC'})
   out.toBlob(blob=>{if(blob)downloadFinancial(blob,title+'.png')})
  })
  const ask=act('Ask Grace',()=>{
   card.classList.remove('finOverlay');expand.textContent='Expand'
   const keys=showing(),list=opt.style==='Mix'?[display[dates.selectedIndex]]:display.slice(-5)
   const text='Explain '+data.ticker+' '+title+' trends, what changed and what to verify. Values from SEC filings in USD except percentages, EPS or shares. Debt here is long-term only. '+JSON.stringify(list.map(r=>[r.end,r.interval,...keys.map(k=>names[k]+' '+format(value(r,k),k))]))
   if(document.fullscreenElement)document.exitFullscreen()
   researchDraft(data.ticker,text)
  })
  tools.append(modes,dates,png,act('CSV',()=>csv(showing(),title,opt.style==='Mix'?[display[dates.selectedIndex]]:display)),expand,ask)
  head.append(element('h3',title),tools)
  card.append(head,wrap,legend,under,detail,element('small',guide))
  $('finPlots').append(card);charts.push({canvas,draw});observer.observe(canvas);rebuild()
 }

 function table(){
  if(!display.length)return
  for(const b of $('finTabs').children)b.setAttribute('aria-pressed',b.dataset.sheet===sheet)
  const t=element('table'),dates=[...display].reverse(),head=t.createTHead().insertRow()
  for(const label of ['Period end',...dates.map(r=>(r.appended?'TTM - ':'')+r.end)])head.append(element('th',label))
  for(const k of sheets[sheet].split(' ')){
   const row=t.insertRow()
   row.insertCell().append(act(names[k],()=>{custom=k;plots();$('finPlots').scrollIntoView({block:'start'})}))
   for(const r of dates){
    const cell=row.insertCell(),v=value(r,k)
    if(!Number.isFinite(v)){cell.textContent='—';continue}
    const b=act(format(v,k,+$('finUnit').value),()=>trace(r,k,true))
    b.title=names[k]+' · '+format(v,k)+' · inspect source'
    if(v<0)b.className='briefDown'
    cell.append(b)
   }
  }
  $('finTable').replaceChildren(t);$('finTable').scrollLeft=0
 }
 function plots(){
  observer.disconnect();charts.length=0;over=-1;$('finPlots').replaceChildren()
  if(custom)graph(names[custom],[custom],'Selected statement row. Choose another row to change this chart.')
  graph('Revenue & profits',['revenue','net','operating','gross'],'Compare sales with earnings. The dashed tail shows the latest trailing year when it extends beyond the last fiscal year.','Area')
  graph('Margins',['grossMargin','operatingMargin','netMargin','fcfMargin'],'Each margin shows cents retained per dollar of revenue. Year-over-year changes are in percentage points.')
  graph('Cash & debt',['liquid','debt','cover'],'Split shows cash and investments above zero and long-term debt below. The line subtracts long-term debt only. Mix shows the composition of liquid assets.','Split')
  graph('Cash flow',['ocf','capex','fcf'],'Free cash flow is operating cash flow less capital spending. Check whether new investment explains a decline.','Bars')
  graph('Diluted earnings per share',['eps'],'Reported EPS only. Quarterly EPS is never added to estimate a trailing figure.','Bars')
  graph('Shares outstanding',['shares'],'Period-end common shares. Compare share growth with per-share earnings.')
 }
 function render(){
  if(!data)return
  for(const b of $('finFrames').querySelectorAll('button'))b.setAttribute('aria-pressed',b.dataset.period===period)
  const rows=data[period],last=rows.at(-1)
  const years=+$('finRange').value
  display=last?rows.filter(r=>!years||Date.parse(last.end)-Date.parse(r.end)<(years*365.25-30)*86400000).map(r=>({...r,interval:period})):[]
  const tail=data.ttm.at(-1)
  $('finAppend').hidden=period!=='annual'||!tail||!last||tail.end<=last.end
  if(!$('finAppend').hidden&&$('finLatest').checked)display.push({...tail,interval:'ttm',appended:true})
  observer.disconnect();charts.length=0;over=-1
  $('finSheetCSV').disabled=!display.length
  for(const id of ['finPlots','finTable','finTrace','finExtra'])$(id).replaceChildren()
  $('finAsk').disabled=!last
  if(!last){$('finRead').textContent='Insufficient consecutive filing periods. Try another interval.';return}
  const summary=display.at(-1)
  renderFundamentals(data,display,format,trace,()=>load(data.ticker,true))
  const prior=data[summary.interval].find(r=>Math.abs((Date.parse(summary.end)-Date.parse(r.end))/86400000-365)<14)
  const lines=[]
  for(const k of ['revenue','net','fcf']){
   const n=value(summary,k),p=value(prior,k)
   if(!Number.isFinite(n))continue
   const delta=Number.isFinite(p)?k==='revenue'&&p>0?(n>=p?'+':'')+fmt(100*(n/p-1),1)+'%':(n>=p?'+':'')+format(n-p,k):''
   lines.push(names[k]+' '+format(n,k)+(delta?' ('+delta+' YoY)':''))
  }
  $('finRead').textContent=summary.interval.toUpperCase()+' '+summary.start+' → '+summary.end+'   ·   '+lines.join('   ·   ')
  plots();table();$('finTrace').textContent='Select a figure for its SEC filing and calculation. Chart a row by selecting its name.'
 }
 function coverage(){
  const checks=[]
  for(const [key,n,label] of [['annual',10,'annual'],['quarter',20,'quarterly']]){
   const rows=data[key].slice(-n),end=rows.at(-1)?.end
   if(!end){checks.push('No '+label+' periods');continue}
   const gaps=rows.filter((r,i)=>i&&Date.parse(r.start)-Date.parse(rows[i-1].end)!==86400000)
   const missing=['revenue','net','ocf'].map(k=>[names[k],rows.filter(r=>!r.d[k]).length]).filter(x=>x[1])
   checks.push(label+' '+rows[0].start+' → '+end+' · '+rows.length+' periods checked'+(gaps.length?' · Nonconsecutive before '+gaps.map(r=>r.start).join(', '):'')+(missing.length?' · Missing '+missing.map(([label,count])=>label+' ('+count+')').join(', '):'')+(Date.now()-Date.parse(end)>(key==='annual'?490:165)*86400000?' · Check for newer filings':''))
  }
  return checks.join(' / ')
 }
 async function load(t,refresh=false){
  $('dcfDesk').hidden=true;$('qualityDesk').hidden=true
  setPeerCompany(t)
  const token=++seq
  $('finTicker').value=t;$('finStatus').textContent='Reading '+t+'…'
  $('finHealth').hidden=true;$('finContent').hidden=true;data=null;custom='';$('finName').textContent=t||'Company financials'
  try{
   const result=await api({kind:'statements',ticker:t,refresh,online:$('online').checked})
   if(token!==seq)return
   data=result;$('finName').textContent=t+' · '+data.company
   $('finStatus').textContent='SEC Company Facts · saved '+timeLabel(data.saved)+' · latest available comparative filings · missing figures are left blank'
   if(data.refreshIssue)$('finStatus').textContent='Refresh failed · showing saved filings from '+timeLabel(data.saved)+' · '+data.refreshIssue
   $('finHealth').hidden=false
   $('finCount').textContent='SEC coverage · '+data.annual.length+' annual periods · '+data.quarter.length+' quarters · '+data.ttm.length+' trailing periods'
   $('finGaps').textContent=(data.coverageNote?data.coverageNote+' ':'')+coverage()+'. Use Refresh SEC to recheck. Short histories can reflect limited filings. Missing values stay blank.'
   $('finSource').href='https://data.sec.gov/api/xbrl/companyfacts/CIK'+data.cik.padStart(10,'0')+'.json'
   $('finContent').hidden=false;render()
   renderQuality(data,names,format,trace)
   renderDCF(data,names,format,trace)
  }catch(e){if(token===seq)$('finStatus').textContent=e.message+' Use Refresh SEC for a US company. Sends your saved SEC contact.'}
 }
 function current(){chartAt=selected;load(selected||symbols[0]||'')}
 function visit(){if(location.hash==='#fund'&&(!data||chartAt!==selected))current()}
 $('finForm').onsubmit=e=>{e.preventDefault();load($('finTicker').value.trim().toUpperCase())}
 $('finCurrent').onclick=current
 $('finDownload').onclick=()=>load($('finTicker').value.trim().toUpperCase(),true)
 for(const b of $('finFrames').querySelectorAll('button'))b.onclick=()=>{period=b.dataset.period;render()}
 for(const b of $('finTabs').children)b.onclick=()=>{sheet=b.dataset.sheet;table()}
 $('finSheetCSV').onclick=()=>csv(sheets[sheet].split(' '),sheet)
 $('finGrid').onclick=()=>{const compact=$('finPlots').classList.toggle('compact');$('finGrid').setAttribute('aria-pressed',compact);$('finGrid').textContent=compact?'Full width':'Two columns'}
 $('finLatest').onchange=render
 $('finUnit').onchange=table;$('finRange').onchange=render
 $('finAsk').onclick=()=>{
  const last=display.at(-1)
  const points=data[last.interval].filter(r=>r.end===last.end||Math.abs((Date.parse(last.end)-Date.parse(r.end))/86400000-365)<14).map(r=>({start:r.start,end:r.end,...Object.fromEntries([...new Set([...sheets[sheet].split(' '),'revenue','operating','net','ocf','capex','fcf','cash','debt',custom])].map(k=>[k,value(r,k)]))}))
  researchDraft(data.ticker,'Review '+data.ticker+' SEC '+last.interval+' figures. Compare profit and cash generation, liquidity, debt and missing data. Give the strongest counterargument. USD, margins in %, debt is long-term only, ocf is operating cash flow, capex is spending. '+JSON.stringify(points.slice(-2))+ ' Coverage '+coverage()+' Latest valuation '+JSON.stringify(valuation(data).metrics.map(x=>[x.name,x.label])))
 }
 window.addEventListener('hashchange',visit)
 setTimeout(visit,600)
}
