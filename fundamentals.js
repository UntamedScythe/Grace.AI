// One valuation path for the dashboard and local assistant.
function valuation(data,now=Date.now()){
 const row=data.ttm?.at(-1),list=data.listing,bar=data.bar
 const valid=n=>Number.isFinite(n)&&n>0
 const days=(a,b)=>(Date.parse(a)-Date.parse(b))/86400000
 const useList=valid(list?.price)&&(!valid(bar?.c)||list.date>=bar.date)
 const price=useList?list.price:bar?.c,date=useList?list.date:bar?.date
 const aligned=d=>days(d,row?.end)>=0&&days(d,row?.end)<=190
 const get=k=>row?.d[k]?.v
 const split=data.qualitySplits?.some(d=>d>row?.end&&d<=date)
 // Reported shares and EPS need split coverage through the price date. Provider figures carry their own basis.
 const covered=data.splitCoverage?.through>=date,comparable=!split&&covered
 const age=(now-Date.parse(date))/86400000,freshListing=useList&&age>=0&&age<8
 const direct=freshListing&&Number.isFinite(list.eps)
 const eps=direct?list.eps:aligned(date)&&comparable?get('eps'):null
 const snap=data.capSnapshot
 const fromNasdaq=valid(snap?.cap)&&aligned(snap.date)&&(!date||Math.abs(days(snap.date,date))<=5)
 const fromList=freshListing&&valid(list.cap)&&aligned(date)
 const shares=get('shares')
 const cap=fromList?list.cap:fromNasdaq?snap.cap:valid(price)&&aligned(date)&&valid(shares)&&comparable?price*shares:null
 const estimate=!fromList&&!fromNasdaq
 const missing=!row?'No four consecutive SEC quarters.':split?'A split affects the share basis.':!aligned(date)?'Check price and earnings dates.':!covered?'Split history is not verified through '+date+'.'+(data.splitCoverage?.reason?' '+data.splitCoverage.reason:''):'Missing price, shares or income.'
 const capSource=fromList?'Yahoo · '+date:fromNasdaq?'Nasdaq · retrieved '+snap.date:valid(cap)?'Yahoo close × SEC period-end shares · '+date:'No matching market cap. '+missing
 const metrics=[]
 const fmt=n=>n.toLocaleString('en-US',{maximumFractionDigits:6})
 function add(name,a,b,why,approx=false){
  const missing=!valid(a)||!Number.isFinite(b)
  const status=missing?'Unavailable':b<=0?'N/M':approx?'Estimated':'Calculated'
  const label=status==='N/M'?'N/M':missing?'—':(approx?'≈ ':'')+(a/b).toFixed(2)+'×'
  const inputs=missing?'Missing or mismatched inputs.':fmt(a)+' ÷ '+fmt(b)
  metrics.push({name,label,status,why,inputs})
 }
 function provider(name,n,why,reported=false){
  const status=!Number.isFinite(n)?'Unavailable':n<=0?'N/M':reported?'Reported':'Estimated'
  metrics.push({name,status,why,label:valid(n)?(reported?'':'≈ ')+n.toFixed(2)+'×':status==='N/M'?'N/M':'—',inputs:valid(n)?'Provider multiple · '+date:'No usable provider multiple for this quote.'})
 }
 const gap=valid(cap)?'':' '+missing+' Refresh SEC with online data enabled.'
 if(Number.isFinite(eps)&&valid(price))add('Trailing P/E',price,eps,'Yahoo price on '+date+' divided by '+(direct?'Yahoo trailing EPS.':'SEC diluted EPS for the year ended '+row.end+'.'))
 else if(freshListing&&valid(list.pe))provider('Trailing P/E',list.pe,'Yahoo trailing P/E · '+date+'.',true)
 else add('Trailing P/E',cap,get('common')??get('net'),valid(cap)?capSource+' market cap divided by trailing SEC '+(get('common')!=null?'common earnings':'net income')+' ending '+row.end+'. Proxy may differ from diluted P/E.':gap.trim(),true)
 add('Price / sales',cap,get('revenue'),'Market cap divided by trailing revenue.'+gap,estimate)
 add('Price / book',cap,get('equity'),'Market cap divided by period-end equity.'+gap,estimate)
 add('Price / FCF',cap,get('fcf'),'Market cap divided by trailing operating cash flow less capital spending.'+gap,estimate)
 if(freshListing&&Number.isFinite(list.forwardEPS))add('Forward P/E',price,list.forwardEPS,'Yahoo price divided by estimated forward EPS · '+date+'.',true)
 else provider('Forward P/E',freshListing?list.forwardPE:null,'Yahoo forward multiple requires a matching analyst estimate.')
 provider('PEG',freshListing?list.peg:null,'Yahoo PEG uses estimated earnings growth. Check the forecast horizon before comparing companies.')
 for(const m of metrics){
  if(m.status==='N/M')m.why+=' Nonpositive denominator or provider multiple.'
 }
 return {metrics,price,date,cap,capSource,estimate,end:row?.end}
}
if(typeof module!=='undefined')module.exports={valuation}
const ratioChecks=[
 ['Current ratio','current','due','Current assets ÷ current liabilities'],
 ['Cash ratio','liquid','due','Cash and short-term investments ÷ current liabilities'],
 ['LT debt / equity','debt','equity','Long-term debt ÷ shareholders’ equity'],
 ['Interest coverage','operating','interest','Operating income ÷ interest expense'],
 ['Cash conversion','ocf','net','Operating cash flow ÷ net income'],
 ['Return on equity','net','equity','Trailing or annual income ÷ average equity',true],
 ['Return on assets','net','assets','Trailing or annual income ÷ average assets',true],
 ['Asset turnover','revenue','assets','Trailing or annual revenue ÷ average assets',true]
]
function ratioValue(data,r,check){
 const [,a,b,,avg]=check,prior=avg&&data[r.interval].find(p=>Date.parse(r.start)-Date.parse(p.end)===86400000)
 const top=r.d[a]?.v,base=r.d[b]?.v,den=avg?(base+prior?.d[b]?.v)/2:base
 if(!Number.isFinite(top)||!Number.isFinite(den)||avg&&r.interval==='quarter')return '—'
 if(den<=0)return 'N/M'
 return a==='net'?(top/den*100).toFixed(2)+'%':(top/den).toFixed(2)+'×'
}
function splitNote(data){
 const c=data.splitCoverage
 if(!c?.through)return 'Split history not verified'+(c?.checked?' since '+c.checked:'')+'.'
 return 'Splits checked '+c.checked+(c.status==='inferred'?', inferred through '+c.through+' from matching prices':'')+'.'
}
function segmentLabel(key){
 if(key.startsWith('country:'))try{return new Intl.DisplayNames(['en'],{type:'region'}).of(key.slice(8))}catch{}
 return key.split(':').at(-1).replace(/(?:Segment)?Member$/,'').replace(/([a-z])([A-Z])/g,'$1 $2').replace('IPhone','iPhone').replace('IPad','iPad').replace('Homeand','Home and')
}
function renderFundamentals(data,display,format,trace,refresh){
 const root=$('finExtra'),v=valuation(data)
 root.replaceChildren()
 const head=element('div');head.className='line'
 head.append(element('h3','Latest valuation'),filingLink(v.price?'Yahoo · '+format(v.price,'price')+' · '+v.date:'Price unavailable','https://finance.yahoo.com/quote/'+data.ticker))
 const grid=element('div'),note=element('p'),ask=act('Ask Grace',()=>researchDraft(data.ticker,'Explain '+data.ticker+' '+chosen.name+' and its limitations. Saved valuation · '+chosen.label+' · '+chosen.status+' · '+chosen.why+' '+chosen.inputs))
 grid.className='valGrid'
 let chosen
 function select(m){
  chosen=m
  note.textContent=m.name+' · '+m.status+' · '+m.why+' '+m.inputs
  ask.textContent='Ask about '+m.name
  Array.from(grid.children).forEach((b,i)=>b.setAttribute('aria-pressed',v.metrics[i]===m))
 }
 for(const m of v.metrics){
  const b=act('',()=>select(m))
  b.append(element('small',m.name),element('strong',m.label),element('small',m.status))
  b.title=m.why+' '+m.inputs;b.dataset.status=m.status;grid.append(b)
 }
 select(v.metrics[0])
 const count=v.metrics.filter(m=>m.status!=='Unavailable').length
 head.append(element('small',count+' of '+v.metrics.length+' covered · N/M means not meaningful'))
 const info=element('details')
 info.append(element('summary','Sources and coverage'),element('p','SEC trailing year ending '+(v.end||'unavailable')+' · Market cap · '+v.capSource+'. '+splitNote(data)+' Estimates use ≈. '+(v.date&&Date.now()-Date.parse(v.date)>5*86400000?'Older price. Refresh before relying on these figures.':'')),filingLink('SEC financials',$('finSource').href),element('span','  '),filingLink('Nasdaq summary','https://www.nasdaq.com/market-activity/stocks/'+data.ticker.toLowerCase()))
 root.append(head,grid,note,ask,info)
 const ratios=element('details');ratios.append(element('summary','Liquidity, leverage, returns & efficiency'))
 const wrap=element('div'),t=element('table'),th=t.createTHead().insertRow()
 wrap.className='finNumbers'
 const dates=[...display].reverse()
 th.append(element('th','Ratio'),...dates.map(r=>element('th',(r.appended?'TTM · ':'')+r.end)))
 const hint=element('p','Select a ratio for its calculation. Returns and turnover require a full year and both opening and closing balances.')
 for(const check of ratioChecks){
  const tr=t.insertRow()
  tr.insertCell().append(act(check[0],()=>{hint.textContent=check[3]}))
  for(const r of dates){
   const b=act(ratioValue(data,r,check),()=>{
    hint.textContent=r.end+' · '+check[3]+' · '+ratioValue(data,r,check)
    for(const k of check.slice(1,3))if(r.d[k])hint.append(act('Inspect '+k,()=>trace(r,k,true)))
   })
   b.title=check[3];tr.insertCell().append(b)
  }
 }
 wrap.append(t);ratios.append(hint,wrap);root.append(ratios)
 const panel=element('div');panel.className='segmentPanel'
 root.append(panel)
 const report=data.segments
 const title=element('div');title.className='line';title.append(element('h3','Revenue breakdown · annual'))
 if(report)title.append(filingLink('10-K filed '+report.filed,report.url))
 panel.append(title)
 if(data.segmentIssue)panel.append(element('p','SEC refresh unavailable · '+data.segmentIssue+' · showing saved coverage if available.'))
 const rows=(report?.rows||[]).filter(x=>data.annual.some(r=>r.end===x.end&&r.d.revenue?.v===x.total))
 if(!rows.length){
  panel.append(element('small',report?'No supported breakdown reconciles to reported annual revenue. Refresh SEC if this breakdown was saved by an earlier version, or see the filing.':'Refresh SEC to check the latest annual report for products, business segments and geography. Uses your saved SEC contact.'))
  if(!report)panel.append(act('Load SEC breakdown',refresh))
  return
 }
 const tools=element('div'),chart=element('div'),table=element('div'),detail=element('p')
 tools.className='finTools';table.className='finNumbers'
 const colors=['#55acff','#fdb76a','#bb96ff','#5bdec2','#f98995','#cada77','#82c2d3','#efa6e2']
 const domain=[...new Set(rows.map(r=>r.axis))]
 function draw(axis){
  const series=rows.filter(r=>r.axis===axis),keys=[...new Set(series.flatMap(r=>r.parts.map(p=>p.member)))]
  for(const b of tools.children)b.setAttribute('aria-pressed',b.dataset.axis===axis)
  const grid=element('table'),tr=grid.createTHead().insertRow()
  tr.append(element('th',series[0].kind),...series.map(r=>element('th',r.end)))
  chart.replaceChildren()
  function read(r,p){
   detail.textContent=r.end+' · '+segmentLabel(p.member)+' · '+format(p.v,'revenue')+' of '+format(r.total,'revenue')+' ('+(100*p.v/r.total).toFixed(2)+'%) · '+p.member
  }
  for(const r of series){
   const line=element('div'),bar=element('div');line.className='segmentLine'
   line.append(element('small',r.end),bar,element('small',format(r.total,'revenue')))
   for(const [i,k] of keys.entries()){
    const p=r.parts.find(p=>p.member===k)
    if(!p||p.v<=0)continue
    const share=p.v/r.total*100
    const b=act(share>=12?share.toFixed(1)+'%':'',()=>read(r,p))
    b.style.background=colors[i%colors.length];b.style.width=share+'%';b.title=segmentLabel(k)+' · '+format(p.v,'revenue')
    b.onmouseenter=b.onfocus=()=>read(r,p);bar.append(b)
   }
   if(r.parts.every(p=>p.v>=0))chart.append(line)
  }
  for(const [i,k] of keys.entries()){
   const tr=grid.insertRow(),name=tr.insertCell();name.textContent=segmentLabel(k);name.style.color=colors[i%colors.length]
   for(const r of series){
    const cell=tr.insertCell(),p=r.parts.find(x=>x.member===k)
    if(!p){cell.textContent='—';continue}
    const b=act(format(p.v,'revenue')+' · '+(100*p.v/r.total).toFixed(1)+'%',()=>read(r,p))
    b.onmouseenter=()=>read(r,p);cell.append(b)
   }
  }
  table.replaceChildren(grid);read(series[0],series[0].parts[0])
 }
 for(const axis of domain){
  const b=act(rows.find(r=>r.axis===axis).kind,()=>draw(axis));b.dataset.axis=axis;tools.append(b)
 }
 panel.append(tools,chart,detail,table,element('small','Annual comparisons from the latest saved 10-K. Only supported breakdowns within 0.2% of SEC revenue appear. Views overlap. Do not add them together.'))
 draw(domain[0])
}
