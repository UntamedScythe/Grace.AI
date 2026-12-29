let sim=null,paperTab='Positions',paperBusy=false
function paperContext(){
 if(!sim)return
 const {cash,positions,realized,total,drawdown,wins,losses}=sim
 return {type:'Grace simulation only',cash,positions,realized,total,drawdown,wins,losses,asOf:sim.last?.at,strategy:sim.comparison.current,recent:sim.orders.slice(-3),reviews:sim.reviews.slice(-2)}
}
async function updatePaper(operation,extra={}){
 const result=await api({kind:'paper',operation,revision:sim?.revision,...extra})
 if(!sim||result.revision>=sim.revision){sim=result;syncPredictions(sim.orders);renderPaper()}
}
async function scanPaper(samples,valid){
 if(paperBusy||!valid())return
 paperBusy=true
 try{
  await updatePaper()
  if(!sim.active||!valid())return
  const rev=sim.revision,universe=[...new Set([...symbols,...candidates.slice(0,5).map(x=>x.ticker)])].filter(t=>!isCoin(t))
  const required=new Set(['SPY','QQQ',...sim.comparison.required,...sim.positions.map(h=>h.t),...sim.orders.filter(o=>o.status==='Waiting').map(o=>o.t)])
  const fresh=new Set(samples.filter(x=>x.hist&&!x.hist.cached).map(x=>x.ticker))
  for(const t of required){
   if(!valid()||sim.revision!==rev)return
   if(fresh.has(t))continue
   const h=await query('history',t).catch(()=>null)
   if(h&&!h.cached)fresh.add(t)
  }
  if(valid()&&sim.revision===rev)await updatePaper('scan',{symbols:universe,fresh:[...fresh]})
 }catch(e){$('pState').textContent=e.message}
 finally{paperBusy=false}
}
function paperChart(i){
 if(!sim)return
 const canvas=$('pChart'),w=canvas.clientWidth,h=canvas.clientHeight,dpr=devicePixelRatio||1
 if(!w)return
 const c=canvas.getContext('2d')
 canvas.width=w*dpr;canvas.height=h*dpr;c.scale(dpr,dpr)
 const data=sim.points,keys=['total','SPY','QQQ'],colors=['#69edc0','#75adff','#ffc273']
 const current=data[i]||data.at(-1)
 $('pLegend').replaceChildren()
 keys.forEach((k,j)=>{
  const label=element('span',(j?k:'Grace')+'  '+money(current?.[k]??(j?null:sim.total)))
  label.style.color=colors[j];$('pLegend').append(label)
 })
 const values=data.flatMap(d=>keys.map(k=>d[k])),low=Math.min(15000,...values)-10,high=Math.max(15000,...values)+10
 const x=n=>10+n*(w-96)/Math.max(1,data.length-1),y=v=>12+(high-v)*(h-34)/(high-low)
 c.font='12px Segoe UI';c.fillStyle='#aabed2'
 for(let n=0;n<=4;n++){
  const v=low+n*(high-low)/4
  c.beginPath();c.moveTo(8,y(v));c.lineTo(w-76,y(v));c.strokeStyle='#24394c';c.stroke();c.fillText(money(v),w-73,y(v)+4)
 }
 keys.forEach((k,j)=>{
  c.beginPath();c.strokeStyle=colors[j];c.lineWidth=j?1.4:2.4
  data.forEach((p,n)=>c.lineTo(x(n),y(p[k])));c.stroke()
  if(current){c.beginPath();c.arc(x(data.indexOf(current)),y(current[k]),3,0,Math.PI*2);c.fillStyle=colors[j];c.fill()}
 })
 if(data.length<2){c.fillStyle='#afc2d5';c.fillText(data.length?'Tracking started · next session adds a point':'Waiting for aligned benchmark prices',14,45)}
 $('pHover').textContent=current?'Session '+current.date+' · observed '+timeLabel(current.at):'No simulated fills before a later market observation.'
}
function renderPaper(){
 if(!sim)return
 renderTrials(sim)
 const s=sim,pending=s.orders.filter(o=>o.status==='Waiting')
 $('pPause').textContent=s.active?'Pause simulation':'Resume simulation'
 $('pScan').disabled=gamingPaused||!s.active||!$('online').checked
 $('pState').textContent=(gamingPaused?'Gaming pause':!s.active?'Simulation paused':!$('online').checked?'Auto research is off · enable on Overview':'Scanning with Auto research while open')+' · '+(s.last?'Last check '+timeLabel(s.last.at)+' · '+s.last.checked+' screened'+(s.last.asOf?' · SPY quote '+timeLabel(s.last.asOf):' · SPY unavailable'):'Waiting for first scan')+' · '+pending.length+' pending'+(s.last&&!s.last.complete?' · Incomplete data, comparison held':'')
 $('pStats').replaceChildren()
 for(const [k,v] of [['Account value',money(s.total)],['Cash',money(s.cash)],['Return',s.total==null?'—':pct(100*(s.total/s.capital-1))],['Realized',money(s.realized)],['Unrealized',money(s.unrealized)],['Max drawdown',pct(s.drawdown)],['Wins / losses / flat',[s.wins,s.losses,s.flat].join(' / ')]]){
  const cell=element('div');cell.append(element('small',k),element('strong',v));$('pStats').append(cell)
 }
 $('pRanks').replaceChildren()
 for(const r of (s.last?.ranking||[]).slice(0,5)){
  const line=element('div');line.className='line';line.append(act(r.t,()=>openSignal(r.t)),element('small','SMA spread '+pct(r.score)+' · RSI '+r.rsi),watchButton(r.t));$('pRanks').append(line)
 }
 if(!$('pRanks').childElementCount)$('pRanks').textContent='No qualifying trends yet. Grace can stay in cash.'
 $('pRules').textContent=s.versions.map(v=>v.version+' · '+v.rules).join('\n')
 $('pIssues').textContent=s.last?.issues.join(' · ')||'No reported coverage gaps.'
 const tabs=$('pTabs'),box=$('pRows');tabs.replaceChildren();box.replaceChildren()
 for(const name of ['Positions','Decisions','Reviews']){
  const b=act(name+(name==='Decisions'?' · '+s.orders.length:''),()=>{paperTab=name;renderPaper()})
  b.classList.toggle('active',name===paperTab);tabs.append(b)
 }
 if(paperTab==='Positions'){
  for(const h of s.positions){
   const row=element('article');row.append(act(h.t,()=>openSignal(h.t)),'  '+h.qty+' shares · Entry '+money(h.entry)+' · Mark '+money(h.price)+' · Open P/L '+money(h.pnl),element('small',h.asOf?'Quote '+timeLabel(h.asOf):'Price unavailable'));box.append(row)
  }
  for(const o of pending)box.append(element('article','Waiting · '+o.side+' '+o.qty+' '+o.t+' · '+o.reason))
  if(!box.childElementCount)box.textContent='No open positions. Cash stays available until an order qualifies.'
 }else if(paperTab==='Decisions'){
  for(const o of [...s.orders].reverse()){
   const row=element('article'),a=filingLink('Yahoo chart','https://finance.yahoo.com/quote/'+o.t)
   row.append(act(o.t,()=>openSignal(o.t)),'  '+o.side+' '+o.qty+' · '+o.status+' · '+timeLabel(o.at)+' · '+o.version,element('p',o.reason+' '+o.confidence+' · '+o.horizon+' · '+o.exit),
   element('small','Reference '+money(o.reference)+' · exposure '+money(o.exposure)+' · '+o.source+' as of '+timeLabel(o.observed)+' · received '+timeLabel(o.received)),a)
   if(o.fill)row.append(element('p','Filled '+timeLabel(o.fill.at)+' at '+money(o.fill.price)+' · raw '+money(o.fill.raw)+' as of '+timeLabel(o.fill.asOf)+' · fee '+money(o.fill.fee)))
   if(o.closed)row.append(element('p',timeLabel(o.closed)+' · '+(o.cancelReason||'Order expired')))
   box.append(row)
  }
 }else for(const r of [...s.reviews].reverse()){
  const row=element('article')
  row.append(element('strong',r.t+' · '+money(r.pnl)+' · '+timeLabel(r.at)),element('p',r.thesis+' Exit · '+r.reason),element('p',r.days+' days · net '+pct(r.netPct)+' · SPY '+pct(r.spyPct)+' · QQQ '+pct(r.qqqPct)+' · exit fill vs signal '+money(r.exitGap)),element('p',r.lesson),act('Review with Grace',()=>researchDraft(r.t,'Review this closed simulated position and challenge the thesis. Separate process and outcome. '+JSON.stringify(r))))
  box.append(row)
 }
 if(!box.childNodes.length)box.textContent=paperTab==='Reviews'?'Closed trades will appear here.':'No simulated decisions yet.'
 paperChart()
}
function optionReplay(q){
 const a=Date.parse(q.time0),b=Date.parse(q.time1)
 if(!(a<b&&b<=Date.now()&&q.time1.slice(0,10)<q.expiry&&+q.strike>0))throw Error('Use two historical times in order before the expiration date.')
 for(const i of [0,1]){
  const bid=+q['bid'+i],ask=+q['ask'+i]
  if(!(bid>0&&ask>=bid&&(ask-bid)/ask<=.15&&+q['size'+i]>=1))throw Error('Both quotes need positive bids, valid sizes and spreads up to 15% of ask.')
 }
 const debit=100*q.ask0+1
 if(debit>300)throw Error('Entry exceeds the $300 simulation cap.')
 return {debit,pnl:100*q.bid1-1-debit}
}
function initPaper(){
 const fail=e=>{$('pState').textContent=e.message}
 updatePaper().catch(fail)
 $('pLock').onclick=()=>updatePaper('strategyLock').catch(fail)
 $('pBaseline').onclick=()=>updatePaper('baseline').catch(fail)
 $('pCompareAsk').onclick=()=>{
  const {current,count,reason,rows}=sim.comparison
  researchDraft('','Compare my separate simulated strategy trials. Discuss drawdown, trade counts and uncertainty. Do not infer future returns or change any settings. '+JSON.stringify({current,count,reason,rows:rows.map(({recent,...r})=>r)}))
 }
 $('pPause').onclick=()=>updatePaper('toggle').catch(fail)
 $('pScan').onclick=async()=>{$('pScan').disabled=true;$('pState').textContent='Running research…';await runResearch(true);$('pScan').disabled=!sim?.active||!$('online').checked}
 $('pAsk').onclick=()=>researchDraft('','Review your simulated $15,000 paper account only. Explain your decisions, risks and counterarguments using the supplied simulation data.')
 const visit=()=>{if(location.hash==='#paper'){updatePaper().catch(fail);if(!$('pSymbol').value)$('pSymbol').value=selected}}
 window.addEventListener('hashchange',visit)
 window.addEventListener('resize',()=>paperChart())
 $('pChart').onmousemove=e=>paperChart(Math.max(0,Math.round((e.offsetX-10)*(sim.points.length-1)/Math.max(1,e.target.clientWidth-96))))
 $('pChart').onmouseleave=()=>paperChart()
 $('pReplay').onsubmit=async e=>{
  e.preventDefault()
  const box=$('pResult')
  try{
   const r=await api({kind:'paper',operation:'replay',ticker:$('pSymbol').value.trim().toUpperCase()})
   box.textContent=r.t+' · saved '+timeLabel(r.updated)
   for(const [label,x] of [['Earlier · RSI ≤70',r.early],['Earlier · RSI ≤65',r.trial],['Later · RSI ≤70',r.later],['Later · RSI ≤65',r.laterTrial]])box.append(element('p',label+' · '+x.from+' to '+x.to+' · '+money(x.total)+' · '+x.wins+'/'+x.trades+' closed trades won · '+x.open+' open shares · drawdown '+pct(x.drawdown)))
  }catch(e){box.textContent=e.message}
 }
 for(const i of [0,1])for(const [key,title] of [['time',i?'Exit':'Entry'],['bid','Bid'],['ask','Ask'],['size',i?'Bid size':'Ask size']]){
  const l=element('label',title),input=element('input')
  input.name=key+i;input.type=key==='time'?'datetime-local':'number';input.required=true
  if(key!=='time')input.step=input.min=key==='size'?'1':'0.01'
  l.append(input);$('pQuotes').append(l)
 }
 $('pOption').onsubmit=e=>{
  e.preventDefault()
  const q=Object.fromEntries(new FormData(e.target))
  try{const r=optionReplay(q);$('pOptionResult').textContent=q.ticker.toUpperCase()+' '+q.strike+' '+q.type+' · '+q.expiry+' · debit '+money(r.debit)+' · simulated P/L '+money(r.pnl)}
  catch(err){$('pOptionResult').textContent=err.message}
 }
}

function renderTrials(s){
 const c=s.comparison,box=$('pTrialRows'),log=$('pChanges')
 box.replaceChildren();log.replaceChildren()
 $('pLock').textContent=c.locked?'Show leader notes':'Hide leader notes'
 $('pBaseline').hidden=c.current==='Trend 1.0'
 $('pTrialState').textContent=c.current+' active · '+(c.promote?c.promote+' leads, not applied':'Strategy never changes automatically')+' · '+c.count+' shared sessions'+(c.from?' · '+c.from+' to '+c.to:'')
 $('pTrialStatus').textContent=(s.active?c.status:'Simulation paused')+' · '+c.reason
 for(const r of c.rows){
  const col=element('div'),head=element('div'),stats=element('div')
  head.className=stats.className='line'
  if(r.name===c.current)col.className='pCurrent'
  head.append(element('b',r.name),element('small','RSI '+r.min+'–'+r.max))
  stats.append(element('strong',money(r.total)),element('b',pct(r.gain)))
  col.append(head,stats,element('small','Max drawdown '+pct(r.drawdown)+' · '+r.closed+' closed · '+r.wins+' won'),element('p',(r.holdings.join(', ')||'Cash')+(r.pending.length?' · pending '+r.pending.join(', '):'')))
  for(const o of r.recent)col.append(element('small',o.at.slice(0,10)+' · '+o.side+' '+o.t+' · '+o.status))
  box.append(col)
 }
 for(const v of [...s.versions].reverse()){
  log.append(element('p',v.at?timeLabel(v.at)+' · '+v.previous+' → '+v.version+' · '+v.reason:'Starting rules · '+v.version))
  if(Array.isArray(v.evidence))for(const r of v.evidence)log.append(element('div',r.name+' · '+pct(r.gain)+' return · '+pct(r.drawdown)+' drawdown · '+r.closed+' closed'))
 }
}
