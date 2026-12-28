// Prices and Greeks are per share, with theta per calendar day and vega/rho per percentage point.
function optionModel(type,s,k,t,v,r,q){
 const sign=type==='Call'?1:-1
 const intrinsic=Math.max(0,sign*(s-k))
 if(t<=0)return {price:intrinsic}
 const a=Math.exp(-q*t),b=Math.exp(-r*t)
 if(s===0)return {price:sign===1?0:k*b}
 const root=Math.sqrt(t),d1=(Math.log(s/k)+(r-q+v*v/2)*t)/(v*root),d2=d1-v*root
 const pdf=x=>Math.exp(-x*x/2)/Math.sqrt(2*Math.PI)
 function cdf(x){
  const h=1/(1+.2316419*Math.abs(x))
  const tail=pdf(x)*h*(.319381530+h*(-.356563782+h*(1.781477937+h*(-1.821255978+h*1.330274429))))
  return x>=0?1-tail:tail
 }
 const n1=cdf(sign*d1),n2=cdf(sign*d2)
 return {price:Math.max(0,sign*(s*a*n1-k*b*n2)),Delta:sign*a*n1,Gamma:a*pdf(d1)/(s*v*root),
  Theta:(-s*a*pdf(d1)*v/(2*root)+sign*(q*s*a*n1-r*k*b*n2))/365,Vega:s*a*root*pdf(d1)/100,Rho:sign*k*t*b*n2/100}
}
function optionTime(ms=Date.now()){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(ms)
 const p=Object.fromEntries(parts.map(i=>[i.type,i.value]))
 return p.year+'-'+p.month+'-'+p.day+'T'+p.hour+':'+p.minute
}
function optionDays(time,expiration){
 return (Date.parse(expiration+'T00:00Z')-Date.parse(time.slice(0,10)+'T00:00Z'))/86400000
}
function optionMinutes(time,expiration){
 return optionDays(time,expiration)*1440+960-Number(time.slice(11,13))*60-Number(time.slice(14))
}
function optionSummary(row,spot,entry,qty,account){
 const sign=row.type==='Call'?1:-1,debit=100*entry*qty,be=row.strike+sign*entry
 const intrinsic=Math.max(0,sign*(spot-row.strike))
 return {debit,be,move:100*(be/spot-1),intrinsic,extrinsic:entry-intrinsic,exposure:100*debit/account,
  spread:row.ask-row.bid,payoff:s=>(Math.max(0,sign*(s-row.strike))-entry)*100*qty}
}
const optColumns=['expiration','type','strike','bid','ask','iv','volume','oi']
function validateOptions(book){
 if(!/^[A-Z]{1,6}$/.test(book.ticker)||!Number.isFinite(book.spot)||book.spot<=0||book.spot>1e7)throw Error('Use a US stock ticker and a positive stock price.')
 const validDate=s=>/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s
 if(!/^\d{4}-\d\d-\d\dT([01]\d|2[0-3]):[0-5]\d$/.test(book.time)||!validDate(book.time.slice(0,10))||book.time>optionTime())throw Error('Use the actual Eastern quote date and time, no later than now.')
 if(!book.rows.length||book.rows.length>500)throw Error('Supply 1 to 500 contracts.')
 const seen=new Set()
 for(const [i,b] of book.rows.entries()){
  const bad=s=>{throw Error('Contract '+(i+1)+' · '+s)}
  if(!validDate(b.expiration)||optionMinutes(book.time,b.expiration)<=0)bad('Expiration must be YYYY-MM-DD and after the quote.')
  if(!['Call','Put'].includes(b.type))bad('Choose Call or Put.')
  if(![b.strike,b.bid,b.ask].every(n=>Number.isFinite(n)&&n<=1e7)||b.strike<=0||b.bid<0||b.ask<=0||b.bid>b.ask)bad('Check strike and bid / ask. Blank or crossed quotes are unsupported.')
  if(b.iv!=null&&!(Number.isFinite(b.iv)&&b.iv>=.01&&b.iv<=1000))bad('IV must be 0.01 to 1000 percent, or blank.')
  if([b.volume,b.oi].some(n=>n!=null&&(!Number.isSafeInteger(n)||n<0)))bad('Use whole contracts for volume and open interest.')
  const id=b.expiration+b.type+b.strike
  if(seen.has(id))bad('Duplicate contract.')
  seen.add(id)
 }
 return book
}
function optionTable(text,meta){
 if(text.length>500000)throw Error('Limit imports to 500 KB.')
 const lines=text.trim().split(/\r?\n/).filter(l=>l.trim())
 if(lines.length<2||lines.length>501)throw Error('Include a header and up to 500 rows.')
 const sep=lines[0].includes('\t')?'\t':','
 const columns=l=>l.split(sep).map(s=>s.trim().replace(/^"|"$/g,''))
 const header=columns(lines.shift()).map(s=>s.toLowerCase().replace(/[% _-]/g,'').replace(/openinterest$/,'oi').replace(/impliedvolatility$/,'iv').replace(/^expiry$/,'expiration').replace(/vol$/,'volume'))
 if(new Set(header).size!==header.length||!header.includes('expiration')||!header.includes('strike'))throw Error('Check header names. Use the template for the required columns.')
 const rows=[]
 for(const [i,l] of lines.entries()){
  const cells=columns(l)
  if(cells.length!==header.length)throw Error('Column mismatch at line '+(i+2)+'. Remove thousands separators in CSV.')
  const x=Object.fromEntries(header.map((h,j)=>[h,cells[j]]))
  if(x.multiplier&&x.multiplier!=='100'||x.adjusted&&!['false','no','0'].includes(x.adjusted.toLowerCase()))throw Error('Only standard contracts are supported.')
  if(x.ticker||x.symbol||x.spot||x.time){
   const record={ticker:(x.ticker||x.symbol||meta.ticker).toUpperCase(),spot:x.spot?Number(x.spot):meta.spot,time:x.time||meta.time}
   if(i&&Object.keys(record).some(k=>record[k]!==meta[k]))throw Error('Use one ticker, price and quote time per snapshot.')
   meta=record
  }
  for(const side of header.includes('type')?['']:['call','put']){
   if(side&&!x[side+'bid']&&!x[side+'ask'])continue
   const num=k=>{
    const raw=x[side+k]
    if(!raw||raw==='—'||raw==='-')return null
    return Number(raw.replace(/^\$/,'').replaceAll(',','').replace(k==='iv'?/%$/:/$/,''))
   }
   const type=({call:'Call',c:'Call',put:'Put',p:'Put'})[(side||x.type).toLowerCase()]
   rows.push({expiration:x.expiration,type,strike:Number(x.strike.replace(/^\$/,'').replaceAll(',','')),bid:num('bid'),ask:num('ask'),iv:num('iv'),volume:num('volume'),oi:num('oi')})
  }
 }
 return validateOptions({...meta,rows})
}
function exampleOptions(){
 const time=optionTime(),rows=[]
 for(const n of [5,21,45,75]){
  const day=new Date(Date.parse(time.slice(0,10))+n*86400000)
  day.setUTCDate(day.getUTCDate()+5-day.getUTCDay())
  const expiration=day.toISOString().slice(0,10)
  for(let i=-4;i<=4;i++)for(const type of ['Call','Put']){
   const strike=50+i*2.5,iv=38+Math.abs(i)*2
   const mid=optionModel(type,50,strike,optionMinutes(time,expiration)/525600,iv/100,.04,0).price
   rows.push({type,strike,expiration,iv,bid:Math.max(0,+((mid-.04).toFixed(2))),ask:+((mid+.04).toFixed(2)),volume:Math.round(1900/(1+i*i)*(type==='Call'?1:.75)),oi:Math.round(5500/(1+Math.abs(i)))})
  }
 }
 return {ticker:'DEMO',spot:50,time,rows,demo:true}
}
function initOptions(){
 const el=k=>$('opt'+k),num=k=>el(k).valueAsNumber
 const dollars=n=>Number.isFinite(n)?n.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:Math.abs(n)<1?4:2}):'—'
 const pct=n=>Number.isFinite(n)?n.toFixed(1)+'%':'—'
 const minutes=n=>n>=1440?(n/1440).toFixed(2)+' days':Math.floor(n/60)+'h '+Math.round(n%60)+'m'
 const meta=()=>({ticker:el('Ticker').value.trim().toUpperCase(),spot:num('Spot'),time:el('Time').value})
 let book,contract,draw=null
 const showError=e=>{el('Import').open=true;el('Error').textContent=e.message}
 function use(data,preferred){
  book=validateOptions(data)
  el('Error').textContent='';el('Status').textContent=book.demo?'Practice only · all prices, dates and activity are synthetic · no orders':'Imported snapshot · verify against your broker before use · no live quotes or orders'
  el('Save').disabled=el('Export').disabled=!!book.demo
  el('Name').textContent=book.ticker+'  '+dollars(book.spot)
  el('Stamp').textContent=(book.demo?'Illustrative snapshot':'Quote snapshot')+' · '+book.time.replace('T',' ')+' ET · '+book.rows.length+' contracts'
  el('Bucket').value='all';el('Limit').value=''
  if(!book.demo){
   el('Ticker').value=book.ticker;el('Time').value=book.time;el('Spot').value=book.spot
  }
  expiries(preferred)
 }
 function expiries(preferred){
  const select=el('Expiry'),bucket=el('Bucket').value
  const dates=[...new Set(book.rows.map(b=>b.expiration))].sort()
  select.replaceChildren()
  for(const date of dates){
   const d=optionDays(book.time,date),key=d===0?0:d<=7?1:d<=30?8:d<=60?31:d<=90?61:91
   if(bucket==='all'||bucket===String(key))select.add(new Option(date+' · '+d+' DTE',date))
  }
  if(preferred)select.value=preferred.expiration
  else if(book.demo&&bucket==='all')select.selectedIndex=1
  chain(preferred)
 }
 function chain(preferred){
  const rows=book.rows.filter(b=>b.expiration===el('Expiry').value&&(!el('Limit').value||b.ask*100<=num('Limit')+1e-8))
  const box=el('Chain')
  box.replaceChildren()
  el('Sim').hidden=el('Model').hidden=!rows.length
  if(!rows.length){contract=null;draw=null;box.textContent='No contracts in this filter. Try another expiry or debit limit.';return}
  const table=element('table'),head=table.createTHead(),groups=head.insertRow()
  for(const [name,n] of [['CALLS',5],['',1],['PUTS',5]]){
   const th=element('th',name);th.colSpan=n;groups.append(th)
  }
  const labels=head.insertRow()
  for(const name of ['OI','Vol','IV','Bid','Ask','Strike','Ask','Bid','IV','Vol','OI'])labels.append(element('th',name))
  const body=table.createTBody(),buttons=new Map()
  function pick(b){
   contract=b
   for(const [r,btn] of buttons)btn.setAttribute('aria-pressed',r===b)
   el('PremiumSlide').max=Math.max(b.ask*2,.1);el('Entry').value=b.ask;el('Qty').value=1
   el('Contract').textContent=book.ticker+' · '+dollars(b.strike)+' '+b.type+' · '+b.expiration
   el('Quote').textContent='Bid '+dollars(b.bid)+' · Ask '+dollars(b.ask)+' · Spread '+dollars(b.ask-b.bid)+' ('+pct(200*(b.ask-b.bid)/(b.ask+b.bid))+' of midpoint) · IV '+(b.iv==null?'unavailable':pct(b.iv))
   reset()
  }
  const nearest=rows.reduce((a,b)=>Math.abs(b.strike-book.spot)<Math.abs(a.strike-book.spot)?b:a)
  for(const k of [...new Set(rows.map(b=>b.strike))].sort((a,b)=>a-b)){
   const tr=body.insertRow()
   if(k===nearest.strike)tr.className='optNear'
   for(const type of ['Call','Put']){
    if(type==='Put')tr.insertCell().textContent=String(k)
    const b=rows.find(x=>x.strike===k&&x.type===type)
    for(const field of type==='Call'?['oi','volume','iv','bid','ask']:['ask','bid','iv','volume','oi']){
     const cell=tr.insertCell()
     if(!b){cell.textContent='—';continue}
     if(field==='ask'){
      const button=act(String(b.ask),()=>pick(b));buttons.set(b,button)
      button.setAttribute('aria-label',type+' '+k+' ask '+b.ask)
      cell.append(button)
     }else cell.textContent=field==='iv'?pct(b.iv):b[field]?.toLocaleString()??'—'
    }
   }
  }
  box.append(table)
  pick(preferred&&rows.includes(preferred)?preferred:nearest)
 }
 function reset(){
  const t=optionMinutes(book.time,contract.expiration)
  el('T').max=t;el('T').value=t/2
  el('V').max=Math.max(300,(contract.iv||30)*1.5);el('V').min=.01;el('V').step='any';el('V').value=contract.iv||30
  el('S').min=0;el('S').max=Math.max(book.spot*1.4,(contract.strike+contract.ask)*1.2)
  el('S').value=book.spot
  solve()
 }
 const help={
  Delta:'Estimated premium change per $1 increase in the stock, all else equal.',
  Gamma:'Estimated change in delta per $1 increase in the stock.',
  Theta:'Estimated premium change per calendar day. Multiply by 100 per standard contract.',
  Vega:'Estimated premium change for a one percentage point increase in volatility.',
  Rho:'Estimated premium change for a one percentage point increase in the interest rate.'
 }
 function solve(){
  if(!contract)return
  const b=contract,qty=num('Qty'),entry=num('Entry'),account=num('Account'),r=num('R')/100,q=num('Q')/100
  const t=num('T'),s=num('S'),iv=num('V'),initial=optionMinutes(book.time,b.expiration)
  const stats=el('Stats'),greeks=el('Greeks'),warning=el('Warnings'),explain=el('Explain')
  stats.replaceChildren();greeks.replaceChildren();explain.textContent='';el('PL').textContent=''
  el('Chat').disabled=true;draw=null;el('Plot').hidden=true
  if(!(entry>0&&entry<=1e7&&Number.isInteger(qty)&&qty>0&&qty<=1000&&account>=1&&r>=-.05&&r<=.5&&q>=0&&q<=1)){
   warning.textContent='Check entry premium, 1–1,000 whole contracts, account value, rate (−5 to 50%) and yield (0 to 100%).';return
  }
  el('PremiumSlide').max=Math.max(entry,b.ask*2,.1)
  el('PremiumSlide').value=entry;el('QtySlide').max=Math.max(10,qty);el('QtySlide').value=qty
  const z=optionSummary(b,book.spot,entry,qty,account)
  const stat=(name,value)=>{const cell=element('div');cell.append(element('small',name),element('strong',value));stats.append(cell)}
  stat('Debit / max option loss',dollars(z.debit));stat('Account at risk',pct(z.exposure))
  stat('Expiry breakeven',z.be<0?'Unreachable':dollars(z.be));stat('Move to break even',z.be<0?'—':pct(z.move))
  stat('Intrinsic / share',dollars(z.intrinsic));stat('Time value at entry',dollars(z.extrinsic))
  const flags=[]
  if(!book.demo&&optionTime()>=b.expiration+'T16:00')flags.push('Expired · historical replay only.')
  else if(!book.demo&&book.time.slice(0,10)<optionTime().slice(0,10))flags.push('Older quote · historical snapshot.')
  if(initial<=960)flags.push('0DTE at quote time · full premium at risk.')
  if(!b.bid)flags.push('No positive bid.')
  if(2*z.spread/(b.bid+b.ask)>.15)flags.push('Spread exceeds 15% of midpoint.')
  if(entry<b.bid||entry>b.ask)flags.push('Entry outside quoted spread.')
  if(z.extrinsic<-.001)flags.push('Entry below intrinsic value. Recheck dates and price.')
  if(z.exposure>100)flags.push('Debit exceeds account.')
  if(!b.iv)flags.push('IV missing · 30% starting assumption.')
  warning.textContent=flags.join(' ')
  const model=(price,left,vol)=>optionModel(b.type,price,b.strike,left/525600,vol/100,r,q)
  const g=model(book.spot,initial,b.iv||30)
  for(const [name,text] of Object.entries(help)){
   const show=()=>{explain.textContent=name+' · '+text}
   const button=act('',show)
   button.title=text;button.onfocus=button.onmouseenter=show
   button.append(element('small',name),element('strong',g[name].toFixed(4)))
   greeks.append(button)
  }
  explain.textContent='Snapshot model '+dollars(g.price)+' · Greeks per share at '+pct(b.iv||30)+' volatility. Hover or tap for definitions.'
  el('SLabel').textContent=dollars(s);el('TLabel').textContent=minutes(t);el('VLabel').textContent=pct(iv)
  const pl=x=>(model(x,t,iv).price-entry)*qty*100
  el('PL').textContent='Expiration P/L '+dollars(z.payoff(s))+'   ·   Modeled P/L '+dollars(pl(s))+'   ·   Modeled exit '+dollars(model(s,t,iv).price)
  const canvas=el('Plot')
  canvas.hidden=false
  const range=Math.max(.08*book.spot,Math.abs(z.be-book.spot)*1.4,entry*3)
  const low=el('Full').checked?0:Math.max(0,book.spot-range)
  const high=el('Full').checked?Math.max(book.spot*1.5,b.strike+entry*2):book.spot+range
  el('S').min=low;el('S').max=high
  if(s<low||s>high){el('S').value=book.spot;return solve()}
  draw=()=>drawOptions(canvas,z,pl,s,book.spot,b.strike,low,high)
  draw()
  el('Chat').disabled=false
  el('Chat').onclick=()=>researchDraft(book.demo?selected:book.ticker,'Explain this '+(book.demo?'fictional practice example independent of the stock chart':'manually imported historical snapshot')+' in beginner language. Challenge the assumptions, discuss liquidity, volatility crush, theta and exercise risk. Do not assume live data. '+JSON.stringify({ticker:book.ticker,spot:book.spot,quoteET:book.time,...b,entry,qty,debit:z.debit,account,breakeven:z.be<0?null:z.be,scenarioSpot:s,minutesRemaining:t,scenarioVolPct:iv,ratePct:r*100,yieldPct:q*100,expiryPL:z.payoff(s),estimatedPL:pl(s),flags}))
 }
 el('Time').value=optionTime()
 el('New').onclick=()=>{el('Import').open=true;el('Ticker').focus()}
 el('Chart').onclick=()=>{
  const last=series.at(-1)
  if(!last||isCoin(selected)||!last.asOf){showError(Error('Choose a stock with dated prices on Overview first.'));return}
  el('Ticker').value=selected;el('Spot').value=last.c.toFixed(2);el('Time').value=optionTime(Date.parse(last.asOf))
  el('Origin').textContent='Yahoo daily · verify time matches the option quote.'
 }
 el('Form').onsubmit=e=>{
  e.preventDefault()
  try{
   const info=meta(),optional=k=>el(k).value===''?null:num(k)
   const b={expiration:el('Date').value,type:el('Type').value,strike:num('Strike'),bid:num('Bid'),ask:num('Ask'),iv:optional('Volatility'),volume:optional('Volume'),oi:optional('OI')}
   const same=!book.demo&&Object.keys(info).every(k=>book[k]===info[k])
   const rows=same?book.rows.filter(r=>r.type!==b.type||r.strike!==b.strike||r.expiration!==b.expiration):[]
   use({...info,rows:[...rows,b]},b)
  }catch(err){showError(err)}
 }
 el('Parse').onclick=()=>{try{use(optionTable(el('Rows').value,meta()))}catch(e){showError(e)}}
 el('File').onchange=async()=>{
  const f=el('File').files[0]
  if(!f)return
  if(f.size>500000)return showError(Error('File exceeds 500 KB.'))
  el('Rows').value=await f.text()
 }
 const csv=(lines,name)=>downloadFinancial(new Blob([lines.map(r=>r.join(',')).join('\r\n')],{type:'text/csv'}),name+'.csv')
 el('Template').onclick=()=>csv([optColumns],'Grace-options-template')
 el('Export').onclick=()=>csv([['ticker','spot','time',...optColumns],...book.rows.map(b=>[book.ticker,book.spot,book.time,...optColumns.map(k=>b[k])])],book.ticker+'-options')
 el('Save').onclick=async()=>{
  if(book.demo)return
  try{
   if(savedJSON('optionBook',null)&&!confirm('Replace the previously saved options snapshot?'))return
   storeJSON('optionBook',book);await flushPrefs();el('Status').textContent='Snapshot saved locally · quotes do not auto-update.'
  }catch(e){showError(e)}
 }
 el('Restore').onclick=()=>{
  try{const data=savedJSON('optionBook',null);if(!data)throw Error('No saved snapshot yet.');use(data)}catch(e){showError(e)}
 }
 el('Demo').onclick=()=>use(exampleOptions())
 el('Bucket').onchange=()=>expiries()
 el('Expiry').onchange=()=>chain()
 el('Limit').oninput=()=>chain()
 el('Reset').onclick=reset
 el('Full').onchange=solve
 el('PremiumSlide').oninput=()=>{el('Entry').value=Math.max(.01,num('PremiumSlide')).toFixed(2);solve()}
 el('QtySlide').oninput=()=>{el('Qty').value=num('QtySlide');solve()}
 for(const id of ['Entry','Qty','Account','R','Q','S','T','V'])el(id).oninput=solve
 el('Plot').onpointermove=e=>{
  const w=e.currentTarget.clientWidth
  if(w<120)return
  const low=+el('S').min,price=low+Math.max(0,Math.min(1,(e.offsetX-78)/(w-100)))*(numMax()-low)
  el('S').value=price;solve()
 }
 function numMax(){return +el('S').max}
 new ResizeObserver(()=>draw?.()).observe(el('Plot'))
 const visit=()=>{
  if(location.hash!=='#options')return
  if(!book){try{use(savedJSON('optionBook',null)||exampleOptions())}catch(e){use(exampleOptions());showError(e)}}
  else draw?.()
 }
 window.addEventListener('hashchange',visit);visit()
}
function drawOptions(canvas,z,model,s,spot,k,min,max){
 const w=canvas.clientWidth,h=canvas.clientHeight,ratio=Math.min(devicePixelRatio||1,2)
 if(w<120||h<100)return
 canvas.width=w*ratio;canvas.height=h*ratio
 const c=canvas.getContext('2d');c.scale(ratio,ratio)
 const x=v=>78+(v-min)/(max-min)*(w-100)
 const samples=Array.from({length:241},(_,i)=>min+i*(max-min)/240).concat(k,s,spot).filter(v=>v>=min&&v<=max).sort((a,b)=>a-b)
 const all=samples.flatMap(v=>[z.payoff(v),model(v)])
 const lo=Math.min(...all,0),hi=Math.max(...all,0),y=v=>24+(hi-v)/(hi-lo||1)*(h-61)
 function line(x1,y1,x2,y2,color){c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.strokeStyle=color;c.stroke()}
 c.font='12px Segoe UI';c.lineWidth=1;c.textAlign='right'
 for(let i=0;i<=4;i++){
  const v=lo+(hi-lo)*i/4
  line(x(min),y(v),x(max),y(v),'#233649');c.fillStyle='#9db1c8';c.fillText('$'+v.toFixed(0),70,y(v)+4,66)
 }
 c.textAlign='center'
 for(let i=0;i<=5;i++)c.fillText('$'+(min+(max-min)*i/5).toFixed(2),x(min+(max-min)*i/5),h-12,Math.min(62,(w-100)/5))
 line(x(min),y(0),x(max),y(0),'#8095ad')
 c.setLineDash([4,4])
 if(z.be>=min&&z.be<=max){line(x(z.be),20,x(z.be),h-37,'#ffbd68');c.fillStyle='#ffbd68';c.fillText('Breakeven',Math.min(w-34,x(z.be)),14)}
 c.setLineDash([])
 line(x(s),20,x(s),h-37,'#bccbe1')
 for(const [fn,col] of [[z.payoff,'#64e2b7'],[model,'#68adff']]){
  c.beginPath();c.lineWidth=2.4;c.strokeStyle=col
  samples.forEach(v=>c.lineTo(x(v),y(fn(v))))
  c.stroke();c.beginPath();c.arc(x(s),y(fn(s)),4,0,Math.PI*2);c.fillStyle=col;c.fill()
 }
}