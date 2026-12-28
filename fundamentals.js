function valuation(data){
 const row=data.ttm.at(-1),list=data.listing,bar=data.bar
 const useList=list?.price>0&&(!bar||list.date>=bar.date)
 const price=useList?list.price:bar?.c,date=useList?list.date:bar?.date
 const age=(Date.parse(date)-Date.parse(row?.end))/86400000
 const aligned=price>0&&age>=0&&age<=190
 const get=k=>row?.d[k]?.v
 const direct=useList&&Number.isFinite(list.eps)
 const eps=direct?list.eps:aligned?get('eps'):null
 const cap=useList&&list.cap>0?list.cap:aligned&&get('shares')>0?price*get('shares'):null
 const estimate=!(useList&&list.cap>0)
 const metrics=[]
 function add(name,a,b,why,approx=false){
  const label=!Number.isFinite(a)||!Number.isFinite(b)?'—':b<=0?'N/M':(approx?'≈ ':'')+(a/b).toFixed(2)+'×'
  metrics.push({name,label,why,inputs:Number.isFinite(a)&&Number.isFinite(b)?a.toLocaleString('en-US',{maximumFractionDigits:5})+' ÷ '+b.toLocaleString('en-US',{maximumFractionDigits:5}):'Comparable data unavailable'})
 }
 if(Number.isFinite(eps))add('Trailing P/E',price,eps,'Price per share divided by '+(direct?'Yahoo trailing EPS.':'reported SEC diluted EPS for the trailing year.'))
 else add('Trailing P/E',aligned?cap:null,get('common')??get('net'),'Market capitalization divided by trailing '+(get('common')!=null?'income available to common shareholders.':'net income. This proxy can differ from diluted P/E.'),true)
 add('Price / sales',aligned?cap:null,get('revenue'),'Market capitalization divided by trailing revenue.',estimate)
 add('Price / book',aligned?cap:null,get('equity'),'Market capitalization divided by period-end shareholders’ equity.',estimate)
 add('Price / FCF',aligned?cap:null,get('fcf'),'Market capitalization divided by trailing free cash flow.',estimate)
 return {metrics,price,date,cap,estimate,end:row?.end}
}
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
function segmentLabel(key){
 if(key.startsWith('country:'))try{return new Intl.DisplayNames(['en'],{type:'region'}).of(key.slice(8))}catch{}
 return key.split(':').at(-1).replace(/(?:Segment)?Member$/,'').replace(/([a-z])([A-Z])/g,'$1 $2').replace('IPhone','iPhone').replace('IPad','iPad').replace('Homeand','Home and')
}
function renderFundamentals(data,display,format,trace,refresh){
 const root=$('finExtra'),v=valuation(data)
 root.replaceChildren()
 const head=element('div');head.className='line'
 head.append(element('h3','Latest valuation'),filingLink(v.price?'Yahoo · '+format(v.price,'price')+' · '+v.date:'Price unavailable','https://finance.yahoo.com/quote/'+data.ticker))
 const grid=element('div'),note=element('p');grid.className='valGrid'
 for(const m of v.metrics){
  const b=act('',()=>{note.textContent=m.name+' · '+m.why+' '+m.inputs})
  b.append(element('small',m.name),element('strong',m.label));b.title=m.why;grid.append(b)
 }
 note.textContent=v.metrics[0].why+' '+v.metrics[0].inputs
 const info=element('small','Trailing year ending '+(v.end||'—')+' · '+(v.estimate?'Estimated market cap uses price × period-end shares.':'Market cap from Yahoo screener.')+' ≈ estimate · N/M means nonpositive denominator · — missing or mismatched inputs. '+(v.date&&Date.now()-Date.parse(v.date)>5*86400000?'Older price. Refresh before relying on these figures.':''))
 root.append(head,grid,note,info)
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
  panel.append(element('small',report?'No supported breakdown reconciles to reported annual revenue. See the filing for additional disclosures.':'Refresh SEC to check the latest annual report for products, business segments and geography. Uses your saved SEC contact.'))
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
