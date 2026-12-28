const isCoin=t=>t==='BTC-USD'||t==='ETH-USD'
const coinName=t=>t==='BTC-USD'?'Bitcoin':'Ethereum'
let wallet=null,editing=null,bookBusy=false
const units=n=>n.toLocaleString('en-US',{maximumFractionDigits:8})
const money=n=>Number.isFinite(n)?(n<-.004999?'−':'')+usd(Math.abs(n)):'—'
const positionCost=()=>wallet?.holdings.find(h=>h.ticker===selected)?.avg
const bookColors=['#68e8bf','#71baff','#e7ae64','#cb9cff','#ff899b']
function walletContext(){
 if(!wallet?.entries.length)return {status:'No recorded holdings'}
 const {contributed,total,pnl,realized,unrealized,dividends,cash,allocation,holdings,curve}=wallet
 return {priceWarnings:wallet.issues?.slice(0,12),contributed,total,pnl,realized,unrealized,dividends,cash,allocation,benchmarkProfit:total===null?null:curve.at(-1),holdingCount:holdings.filter(h=>h.qty).length,
 positions:holdings.filter(h=>h.qty).sort((a,b)=>Number(b.ticker===selected)-Number(a.ticker===selected)||b.value-a.value).slice(0,16),
 latestJournal:wallet.entries.filter(e=>e.note&&e.ticker===selected).slice(-3).map(e=>({date:e.date,note:e.note.slice(0,300)}))}
}
function drawCurve(mouse){
 const canvas=$('returnsChart'),ctx=canvas.getContext('2d'),w=canvas.clientWidth,h=canvas.clientHeight,scale=devicePixelRatio||1
 if(!w)return
 canvas.width=w*scale;canvas.height=h*scale;ctx.scale(scale,scale)
 const points=wallet?.total===null?[]:wallet?.curve||[]
 const fields=['grace','SPY','QQQ'],names=['Grace','SPY','QQQ']
 $('legend').replaceChildren()
 fields.forEach((key,i)=>{const span=element('span','  '+names[i]+' '+money(points.at(-1)?.[key]));span.style.color=bookColors[i];$('legend').append(span)})
 ctx.font='12px Segoe UI';ctx.fillStyle='#a1bad1'
 if(!points.length){ctx.fillText(wallet?.entries.length?'Refresh prices to plot available history.':'Record a purchase to start tracking.',10,h/2);$('bookHover').textContent='';return}
 const nums=points.flatMap(p=>fields.map(k=>p[k])).filter(Number.isFinite)
 const low=Math.min(0,...nums),high=Math.max(0,...nums),dx=(w-84)/Math.max(1,points.length-1)
 const x=i=>i*dx+4,y=v=>h-25-(v-low)*(h-45)/(high-low||1)
 for(let i=0;i<=4;i++){
  const n=low+(high-low||1)*i/4
  ctx.fillStyle='#26394d';ctx.fillRect(0,y(n),w-78,1)
  ctx.fillStyle='#9bb0c7';ctx.fillText(Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:2}).format(n),w-72,y(n)+4)
 }
 fields.forEach((k,j)=>{
  ctx.strokeStyle=bookColors[j];ctx.lineWidth=j===0?2.5:1.5;ctx.beginPath()
  points.forEach((p,i)=>{if(Number.isFinite(p[k]))ctx.lineTo(x(i),y(p[k]))})
  ctx.stroke()
 })
 ctx.fillText(points[0].date,2,h-3);ctx.fillText(points.at(-1).date,w-145,h-3)
 const idx=mouse==null?points.length-1:Math.min(points.length-1,Math.max(0,Math.round((mouse-4)/dx)))
 const p=points[idx];ctx.fillStyle='#829db680';ctx.fillRect(x(idx),10,1,h-32)
 fields.forEach((k,j)=>{if(Number.isFinite(p[k])){ctx.fillStyle=bookColors[j];ctx.beginPath();ctx.arc(x(idx),y(p[k]),3,0,Math.PI*2);ctx.fill()}})
 $('bookHover').textContent=p.date+' · '+fields.map((k,j)=>names[j]+' '+money(p[k])).join('  /  ')
}
function bookRows(){
 const filter=$('filterBook').value.toUpperCase()
 $('bookRows').replaceChildren()
 for(const e of [...wallet.entries].reverse().sort((a,b)=>b.date.localeCompare(a.date))){
  if(!(e.ticker+' '+e.type+' '+e.note).toUpperCase().includes(filter))continue
  const row=element('div');row.className='bookRow'
  const text=element('div',e.qty?units(e.qty)+' × '+money(e.price)+' · fee '+money(e.fee):e.type==='Dividend'?money(e.price):'')
  text.append(element('small',e.note))
  const controls=element('div')
  controls.append(act('Edit',()=>openEntry(e)),act('Delete',()=>{
   if(confirm('Remove '+e.type+' for '+e.ticker+' on '+e.date+' and recalculate the ledger?'))loadBook({operation:'delete',id:e.id})
  }))
  row.append(element('small',e.date),element('b',e.type+' · '+e.ticker),text,controls);$('bookRows').append(row)
 }
}
function showBook(){
 if(!wallet)return
 const {total,contributed,cash,realized,dividends,unrealized,pnl,allocation,holdings,issues}=wallet
 $('bookStats').replaceChildren()
 for(const [label,n] of [['Total value',total],['Net gain',pnl],['Unrealized',unrealized],['Realized',realized],['Dividends',dividends],['Cash',cash]]){
  const cell=element('div');cell.append(element('small',label),money(n))
  if(['Net gain','Unrealized','Realized'].includes(label)&&Number.isFinite(n))cell.style.color=color(n)
  $('bookStats').append(cell)
 }
 const open=holdings.filter(h=>h.qty)
 $('bookStatus').textContent=wallet.entries.length?'Contributions '+money(contributed)+' · '+open.length+' open · '+(contributed&&pnl!==null?pct(100*pnl/contributed)+' gain on contributions':'Return unavailable')+' · Daily prices may lag. '+issues.join(' / '):'No entries yet. Add a purchase or journal note. Watchlist symbols are not assumed holdings.'
 $('sectors').replaceChildren()
 allocation.forEach((s,i)=>{
  const row=element('div');row.append(s.name,element('span',pct(s.weight)));row.style.setProperty('--weight',s.weight+'%');row.style.setProperty('--tint',bookColors[i%5]);$('sectors').append(row)
 })
 const flags=[...open.filter(h=>h.weight>=25).map(h=>h.ticker+' '+pct(h.weight)),...allocation.filter(a=>a.name!=='Cash'&&a.weight>=40).map(a=>a.name+' '+pct(a.weight))]
 $('concentration').textContent=total===null?'Missing prices. Refresh before comparing allocations.':flags.length?'Review concentration · '+flags.join(' / ')+' · Flags at 25% per asset or 40% per group.':'Review thresholds · 25% per asset or 40% per group.'
 $('positions').replaceChildren()
 for(const p of [...holdings].sort((a,b)=>b.value-a.value)){
  if(!p.qty&&!$('closed').checked)continue
  const row=$('positions').insertRow()
  row.insertCell().append(act(p.ticker,()=>{choose(p.ticker);location.hash='desk'}))
  for(const v of [units(p.qty),p.qty?money(p.avg):'—',money(p.price),p.date||'—',money(p.value),pct(p.weight),money(p.unrealized),money(p.realized),money(p.dividends)])row.insertCell().textContent=v
 }
 drawCurve();bookRows();paint()
}
async function loadBook(opts={}){
 if(bookBusy)return
 bookBusy=true
 const buttons=['priceBook','addBook','saveBook','logTrade']
 buttons.forEach(k=>$(k).disabled=true)
 $('bookStatus').textContent=opts.refresh?'Updating daily prices…':'Reading local ledger…'
 try{
  wallet=await api({kind:'portfolio',revision:wallet?.revision,...opts})
  if(opts.operation)$('bookDialog').close()
  showBook()
 }catch(e){$('bookStatus').textContent=e.message;$('bookError').textContent=e.message}
 finally{bookBusy=false;buttons.forEach(k=>$(k).disabled=false)}
}
function formType(){
 const t=$('bookType').value
 for(const [line,id,hide] of [['qtyLine','bookQty',['Note','Dividend'].includes(t)],['feeLine','bookFee',['Note','Dividend'].includes(t)],['priceLine','bookPrice',t==='Note']]){
  $(line).hidden=hide;$(id).disabled=hide
 }
 $('priceLabel').textContent=t==='Dividend'?'Total cash received · USD':'Unit price · USD'
 $('bookNote').required=t==='Note'
}
function openEntry(e){
 editing=e?.id;$('bookTitle').textContent=editing?'Edit entry':'Add entry'
 $('bookType').value=e?.type||'Buy'
 $('bookSymbol').value=e?.ticker||selected||''
 $('bookDate').max=new Date().toISOString().slice(0,10)
 $('bookDate').value=e?.date||$('bookDate').max
 $('bookQty').value=e?.qty||'';$('bookPrice').value=e?.price||'';$('bookFee').value=e?.fee||0
 $('bookNote').value=e?.note||'';$('bookError').textContent=''
 $('assetList').replaceChildren(...[...new Set([...symbols,'BTC-USD','ETH-USD',...(wallet?.holdings.map(h=>h.ticker)||[])])].map(t=>new Option(t,t)))
 formType();$('bookDialog').showModal()
}
function exportLedger(){
 const fields=['date','type','ticker','qty','price','fee','note']
 const esc=v=>'"'+String(v).replace(/^(?=\s*[=+@-])/,"'").replaceAll('"','""')+'"'
 const csv=[fields.join(','),...wallet.entries.map(e=>fields.map(k=>esc(e[k])).join(','))].join('\r\n')
 const a=element('a');a.download='Grace-ledger.csv';a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function initWallet(){
 for(const [key,t] of [['bitcoin','BTC-USD'],['ether','ETH-USD']])$(key).onclick=()=>{choose(t);location.hash='desk'}
 $('closed').onchange=showBook;$('filterBook').oninput=bookRows
 $('priceBook').onclick=()=>loadBook({refresh:true})
 $('addBook').onclick=$('logTrade').onclick=()=>openEntry()
 $('bookType').onchange=formType
 $('pickBTC').onclick=()=>$('bookSymbol').value='BTC-USD'
 $('pickETH').onclick=()=>$('bookSymbol').value='ETH-USD'
 $('cancelBook').onclick=()=>$('bookDialog').close()
 $('bookForm').onsubmit=async e=>{
  e.preventDefault()
  const entry={ticker:$('bookSymbol').value.trim().toUpperCase(),type:$('bookType').value,date:$('bookDate').value,qty:+$('bookQty').value,price:+$('bookPrice').value,fee:+$('bookFee').value,note:$('bookNote').value}
  if(['BTC','ETH'].includes(entry.ticker)&&confirm('Use '+entry.ticker+'-USD for the cryptocurrency? Choose Cancel to keep the fund ticker '+entry.ticker+'.'))entry.ticker+='-USD'
  await loadBook({operation:editing?'edit':'add',entry,id:editing})
  if(!$('bookDialog').open){location.hash='portfolio';if($('online').checked&&entry.type!=='Note')loadBook({refresh:true})}
 }
 $('reviewBook').onclick=()=>{
  location.hash='desk';panel('Chat')
  $('q').value='Review my manual portfolio. Explain concentration, cash, realized and unrealized results, dividends and comparisons to SPY and QQQ. Challenge my assumptions and identify incomplete data.'
  $('q').focus({preventScroll:true})
 }
 $('returnsChart').onpointermove=e=>drawCurve(e.offsetX);$('returnsChart').onpointerleave=()=>drawCurve()
 new ResizeObserver(()=>drawCurve()).observe($('returnsChart'))
 $('exportBook').onclick=exportLedger
 loadBook().then(()=>{if(wallet?.entries.length&&$('online').checked)loadBook({refresh:true})})
 setInterval(()=>{if(!gamingPaused&&wallet?.entries.length&&$('online').checked&&!$('bookDialog').open&&!document.hidden)loadBook({refresh:true})},900000)
}
