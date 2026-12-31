const peerMetrics={growth:'Sales YoY',cagr:'Sales CAGR · 3Y',op:'Operating margin',profit:'Net margin',cash:'FCF margin',pe:'P/E',ps:'P/S',pb:'P/B',pfcf:'P/FCF'}
const peerGroups=[
 'NVDA AMD INTC AVGO QCOM MU','MP USAR UUUU AREC','GME BBY WMT TGT','AAPL MSFT GOOGL META','MSFT ORCL CRM ADBE','META GOOGL PINS SNAP','AMZN WMT COST TGT','TSLA GM F RIVN','AAL DAL UAL LUV','PLTR SNOW CRM NOW','COIN HOOD IBKR','MSTR MARA RIOT CLSK','LLY ABBV MRK PFE','ALB MOS FMC','AMC CNK IMAX','CRWV NBIS AMZN MSFT','SNDK MU STX WDC','HD LOW','NFLX DIS WBD','V MA AXP','JPM BAC WFC C'
].map(s=>s.split(' '))
function suggestPeers(t){
 const group=peerGroups.find(g=>g[0]===t)||peerGroups.find(g=>g.includes(t))
 return group?group.filter(x=>x!==t).slice(0,4):[]
}
function peerMedian(values){
 const list=values.filter(Number.isFinite).sort((a,b)=>a-b),n=list.length
 return {n,value:n<2?null:(list[Math.floor((n-1)/2)]+list[Math.floor(n/2)])/2}
}
function peerFormat(v,key){
 return Number.isFinite(v)?v.toLocaleString('en-US',{maximumFractionDigits:2})+(['pe','ps','pb','pfcf'].includes(key)?'×':'%'):v==='N/M'?v:'—'
}
function peerBench(rows,target,industry=false){
 const end=target.history.at(-1).end
 const eligible=rows.filter(x=>x.cik!==target.cik&&(!industry||target.industry?.sic&&x.industry?.sic===target.industry.sic))
  .map(x=>x.history.at(-1)).filter(r=>Math.abs(Date.parse(r.end)-Date.parse(end))<=185*86400000)
 return Object.fromEntries(Object.keys(peerMetrics).map(k=>[k,peerMedian(eligible.map(r=>r[k]))]))
}
let peerRun=0,peerObserver
function setPeerCompany(ticker){
 ++peerRun;peerObserver?.disconnect()
 const desk=$('peerDesk'),input=$('peerTickers'),status=$('peerStatus'),root=$('peerResults')
 desk.hidden=!/^[A-Z][A-Z0-9-]{0,12}$/.test(ticker)||isCoin(ticker)
 root.replaceChildren();status.textContent=''
 if(desk.hidden)return
 const defaults=suggestPeers(ticker)
 input.value=savedJSON('peers.'+ticker,defaults).join(' ')
 $('peerHelp').textContent='Edit the suggested comparison list for '+ticker+'. Suggestions may include related businesses outside its industry. Compare saved works offline. Refresh group sends your saved contact to the SEC and requests public Yahoo prices.'
 async function run(live=false,save=false){
  const tickers=[...new Set(input.value.toUpperCase().split(/[\s,]+/).filter(t=>t&&t!==ticker))]
  const id=++peerRun
  if(tickers.length>6||tickers.some(t=>!/^[A-Z][A-Z0-9-]{0,12}$/.test(t)||isCoin(t))){status.textContent='Use up to six US stock tickers separated by spaces or commas.';return}
  if(save)storeJSON('peers.'+ticker,tickers)
  peerObserver?.disconnect();root.replaceChildren()
  const group=[],notes=[],unavailable=[]
  for(const t of [ticker,...tickers]){
   status.textContent=(live?'Refreshing ':'Reading saved filings for ')+t+'…'
   try{
    const report=await api({kind:'peer',ticker:t,refresh:live})
    if(id!==peerRun)return
    if(group.some(x=>x.cik===report.cik))notes.push(t+' · duplicate issuer excluded')
    else{
     group.push(report)
     if(report.issues.length)notes.push(t+' · '+report.issues.join(', '))
    }
   }catch(e){if(!live&&e.message.includes('No saved'))unavailable.push(t);else notes.push(t+' · '+e.message)}
   if(id!==peerRun)return
   if(t===ticker&&!group.length)break
  }
  if(unavailable.length)notes.push('No saved filings for '+unavailable.join(', '))
  status.textContent=notes.join(' / ')+(notes.length&&!live?' · Try Refresh group.':'')
  if(group.length)drawPeers(group,root)
 }
 desk.ontoggle=()=>{if(desk.open)run();else ++peerRun}
 $('peerForm').onsubmit=e=>{e.preventDefault();run(false,true)}
 $('peerRefresh').onclick=()=>run(true,true)
 $('peerReset').onclick=()=>{input.value=defaults.join(' ');run(false,true)}
 if(desk.open)run()
}
function drawPeers(group,root){
 const target=group[0],keys=Object.keys(peerMetrics)
 const latest=x=>x.history.at(-1)
 const bench=peerBench(group,target),industry=peerBench(group,target,true)
 const heading=element('div');heading.className='line'
 heading.append(element('h3',target.ticker+' · Latest annual filings'),element('small',target.industry?target.industry.name+' · SEC SIC '+target.industry.sic:'SEC industry unavailable'))
 const wrap=element('div'),table=element('table'),head=table.createTHead().insertRow()
 wrap.className='finNumbers';wrap.append(table)
 for(const label of ['Issuer','Fiscal end','Price date',...Object.values(peerMetrics)])head.append(element('th',label))
 const body=table.createTBody()
 function source(x,r){
  return filingLink(r.end,'https://www.sec.gov/Archives/edgar/data/'+Number(x.cik)+'/'+r.accn.replaceAll('-','')+'/'+r.accn+'-index.html')
 }
 for(const x of group){
  const row=body.insertRow(),r=latest(x)
  const excluded=Math.abs(Date.parse(r.end)-Date.parse(latest(target).end))>185*86400000
  const ticker=act(x.ticker,()=>openSignal(x.ticker));ticker.title=x.company+' · Open chart'
  row.insertCell().append(ticker,' ',filingLink(x.industry?.sic||'SEC','https://data.sec.gov/submissions/CIK'+x.cik+'.json'))
  row.insertCell().append(source(x,r),excluded?' · outside window':'',Date.now()-Date.parse(r.end)>500*86400000?' · older filing':'')
  row.insertCell().append(r.date?filingLink(r.date,'https://finance.yahoo.com/quote/'+x.ticker+'/history/'):'—')
  for(const k of keys)row.insertCell().textContent=peerFormat(r[k],k)
 }
 for(const [name,m] of [['Peer median',bench],['Same SIC median',industry]]){
  const row=body.insertRow(),td=row.insertCell();td.colSpan=3;td.textContent=name
  for(const k of keys)row.insertCell().textContent=peerFormat(m[k].value,k)+' ('+m[k].n+')'
 }
 root.append(heading,wrap,element('small','Medians exclude '+target.ticker+' and require two distinct peers per metric within 185 days of its fiscal end. Counts in parentheses. Same SIC uses only selected issuers with a matching SEC industry code. These are sample medians.'))
 const line=element('div'),metric=element('select'),tools=element('div'),legend=element('div')
 line.className=tools.className='line';legend.className='finLegend'
 metric.setAttribute('aria-label','Peer chart metric')
 for(const [k,label] of Object.entries(peerMetrics))metric.add(new Option(label,k))
 metric.value=group.some(x=>x.history.some(r=>Number.isFinite(r.pe)))?'pe':'growth'
 const canvas=element('canvas'),readout=element('div'),guide=element('p')
 canvas.tabIndex=0;canvas.setAttribute('aria-label','Annual comparison by filing year. Use left or right arrows to inspect.')
 readout.className='finDetail'
 const colors={},names={},visible=new Set(group.map(x=>x.ticker))
 const years=[...new Set(group.flatMap(x=>x.history.map(r=>r.filed.slice(0,4))))].sort().slice(-10)
 const matches=years.map(year=>group.map(x=>x.history.findLast(r=>r.filed.startsWith(year))))
 let hover=years.length-1,plot
 const draw=()=>{
  const k=metric.value
  const rows=years.map((year,i)=>({end:year+'-01-01',interval:'annual',d:Object.fromEntries(group.map((x,j)=>[x.ticker,{v:matches[i][j]?.[k]}]))}))
  plot=paintFinance(canvas,{rows,keys:[...visible],style:'Line',colors,names,format:v=>peerFormat(v,k),hover})
  readout.replaceChildren(element('b',years[hover]+' filings'))
  for(const [j,x] of group.entries()){
   if(!visible.has(x.ticker))continue
   const r=matches[hover][j],entry=element('div')
   entry.append(x.ticker+' · '+peerFormat(r?.[k],k)+'  ')
   if(r){
    entry.append(source(x,r),' · filed '+r.filed)
    if(r.ambiguous)entry.append(' · split near filing, multiple withheld')
    else if(r.price)entry.append(' · '+r.date+' close $'+r.price.toFixed(2)+(r.factor!==1?' · restored with '+r.factor+'× split factor':''))
    else entry.append(' · price unavailable')
   }
   readout.append(entry)
  }
  const r=latest(target),past=peerMedian(target.history.slice(0,-1).map(p=>p[k])),m=bench[k]
  const gap=Number.isFinite(r[k])&&Number.isFinite(m.value)?r[k]-m.value:null
  const spread=gap===null?'':' · '+(gap>0?'+':'')+gap.toFixed(2)+(['pe','ps','pb','pfcf'].includes(k)?'×':' percentage points')+' vs peers'
  guide.textContent=target.ticker+' · '+peerMetrics[k]+' '+peerFormat(r[k],k)+'   /   prior median '+peerFormat(past.value,k)+' ('+past.n+')   /   peer median '+peerFormat(m.value,k)+' ('+m.n+')'+spread
 }
 for(const [i,x] of group.entries()){
  const t=x.ticker
  colors[t]=['#6ce9be','#66b4ff','#ffbb65','#d496ff','#ff839a','#a4d94c','#e9ecf1'][i];names[t]=t
  const b=act(t,()=>{if(visible.has(t)){if(visible.size===1)return;visible.delete(t)}else visible.add(t);b.setAttribute('aria-pressed',visible.has(t));draw()})
  b.style.setProperty('--ink',colors[t]);b.setAttribute('aria-pressed','true');legend.append(b)
 }
 metric.onchange=draw
 canvas.onpointermove=e=>{if(plot){hover=plot.index(e.offsetX);draw()}}
 canvas.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();hover=Math.min(years.length-1,Math.max(0,hover+(e.key==='ArrowRight'?1:-1)));draw()}}
 tools.append(metric,act('Ask Grace',()=>{
  const fmt=v=>Number.isFinite(v)?Number(v.toFixed(2)):v??null
  const rows=group.map(x=>{const r=latest(x);return [x.ticker,x.industry?.sic,r.end,r.date,...keys.map(k=>fmt(r[k]))]})
  researchDraft(target.ticker,'Compare growth, profitability, valuation and the strongest counterargument for '+target.ticker+'. Annual 10-K snapshots, first available close after filing, split corrected. These prices are historical. Flag missing data and differing dates. Columns: ticker, SIC, fiscal end, price date, '+Object.values(peerMetrics).join(', ')+'. '+JSON.stringify(rows)+' '+guide.textContent,'',true)
 }),act('CSV',()=>{
  const rows=group.flatMap(x=>x.history.map(r=>[x.ticker,x.industry?.sic,r.end,r.filed,r.accn,r.date,r.price,r.factor,...keys.map(k=>r[k])]))
  const csv=[['Ticker','SIC','Fiscal end','Filed','SEC accession','Price date','Historical USD','Split factor',...Object.values(peerMetrics)],...rows].map(r=>r.join(',')).join('\r\n')
  downloadFinancial(new Blob([csv],{type:'text/csv'}),target.ticker+'-peers.csv')
 }))
 line.append(element('h3','History by filing year'),tools)
 root.append(line,guide,legend,canvas,readout,element('small','Original 10-K figures. Multiples use the first available Yahoo close within seven days after filing, reversing later splits. P/E uses diluted EPS. Other multiples estimate market value from period-end shares. N/M means a nonpositive denominator. Dashes indicate missing data. Each year plots the last filing available that year.'))
 peerObserver=new ResizeObserver(draw);peerObserver.observe(canvas);draw()
}
