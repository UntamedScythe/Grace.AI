import {cacheDir} from './locations.mjs'
import {paperPrediction,validPrediction} from './forecast.mjs'
import fs from 'node:fs'
const capital=15000,fee=1,slip=.001,day=86400000,version='Trend 1.0'
const rules='Price > 50-day > 200-day average, RSI 45–70, $5 minimum, $5M average daily turnover. One entry per session date, up to five positions at 18% each. Exit below the 50-day average, at −8%, or after 90 calendar days. $1 per fill plus 0.10% adverse slippage.'
const round=n=>Math.round(n*100)/100
const age=(a,b)=>Date.parse(a)-Date.parse(b)
const symbol=t=>typeof t==='string'&&/^[A-Z][A-Z0-9-]{0,12}$/.test(t)&&!['BTC-USD','ETH-USD','SPY','QQQ'].includes(t)
const numeric=n=>Number.isFinite(n)&&n>0
const clock=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
function session(at){
 const [d,hm]=clock.format(new Date(at)).split(/,?\s+/)
 return !['Sun','Sat'].includes(d)&&hm>='09:30'&&hm<'16:00'
}
export function newPaper(){
 return {active:true,capital,revision:0,versions:[{version,rules}],orders:[],points:[],reviews:[],last:null,base:null,peak:capital,drawdown:0}
}
const strategies=[
 {name:version,min:45,max:70},
 {name:'Pullback 1.0',min:45,max:60},
 {name:'Momentum 1.0',min:55,max:70}
]
const policy=name=>strategies.find(x=>x.name===name)||strategies[0]
const eligible=(b,p)=>b?.rsi>=p.min?rate(b,p.max):0
function ledger(s){
 let cash=capital,realized=0
 const open=new Map(),wins=[]
 for(const o of [...s.orders].sort((a,b)=>(a.fill?.at||a.at).localeCompare(b.fill?.at||b.at))){
  if(!symbol(o.t)||!['Buy','Sell'].includes(o.side)||!Number.isSafeInteger(o.qty)||o.qty<1||!Number.isFinite(Date.parse(o.at))||!['Waiting','Filled','Expired','Cancelled'].includes(o.status))throw Error('Invalid simulation decision')
  if(o.status!=='Filled')continue
  const f=o.fill,h=open.get(o.t)
  if(!numeric(f.price)||!(age(f.asOf,o.at)>0)||!(age(f.at,f.asOf)>=0)||!Number.isFinite(f.fee)||f.fee<0)throw Error('Invalid simulation fill')
  const gross=round(f.price*o.qty)
  if(o.side==='Buy'){
   const basis=round(gross+f.fee)
   if(h||cash<basis||open.size>=5)throw Error('Invalid paper exposure')
   cash=round(cash-basis)
   open.set(o.t,{t:o.t,qty:o.qty,basis,entry:f.price,since:f.at,strategy:o.version,reason:o.reason,entrySPY:f.SPY,entryQQQ:f.QQQ})
  }else{
   if(h?.qty!==o.qty)throw Error('Invalid paper sale')
   cash=round(cash+gross-f.fee)
   const pnl=round(gross-f.fee-h.basis)
   realized=round(realized+pnl);wins.push(pnl);open.delete(o.t)
  }
 }
 return {cash,realized,positions:[...open.values()],wins:wins.filter(x=>x>0).length,losses:wins.filter(x=>x<0).length,flat:wins.filter(x=>!x).length}
}
export function validatePaper(s){
 if(!s||s.capital!==capital||!Number.isSafeInteger(s.revision)||typeof s.active!=='boolean'||!['orders','points','versions','reviews'].every(k=>Array.isArray(s[k])&&s[k].every(x=>x&&typeof x==='object'))||!numeric(s.peak)||!Number.isFinite(s.drawdown))throw Error('Invalid paper account')
 if(s.orders.some(o=>o.prediction&&(!validPrediction(o.prediction)||o.prediction.source!=='paper'||typeof o.prediction.note!=='string')))throw Error('Invalid paper prediction')
 if(s.base&&!['SPY','QQQ'].every(k=>numeric(s.base[k])))throw Error('Invalid paper benchmark')
 if(s.last&&(!Array.isArray(s.last.issues)||!Array.isArray(s.last.ranking)))throw Error('Invalid paper snapshot')
 ledger(s)
 if(s.trials!==undefined)validateTrials(s.trials)
}
export function paperView(s){
 const book=ledger(s)
 for(const h of book.positions){
  const b=s.last?.marks?.[h.t]
  h.price=b?.c;h.asOf=b?.asOf;h.pnl=b?round(h.qty*b.c-h.basis):null
 }
 const unrealized=book.positions.every(h=>h.pnl!==null)?round(book.positions.reduce((n,h)=>n+h.pnl,0)):null
 const total=unrealized===null?null:round(capital+book.realized+unrealized)
 const {trials,...account}=s
 return {...account,...book,total,unrealized,comparison:comparison(trials||newTrials())}
}
function rate(b,threshold=70){
 if(!b||![b.c,b.ma50,b.ma200,b.turnover,b.rsi].every(numeric)||b.turnover<5e6||b.c<5||b.c<=b.ma50||b.ma50<=b.ma200||b.rsi<45||b.rsi>threshold)return 0
 return round(100*(b.ma50/b.ma200-1))
}
function exit(h,b,now){
 return b.c<=h.entry*.92?'8% downside threshold':b.c<b.ma50?'Below 50-day average':age(now,h.since)>=90*day?'90-day review exit':''
}
function valueAt(price,side){return round(price*(side==='Buy'?1+slip:1-slip))}
function liquid(b){return numeric(b.v)&&b.v*b.c>=1e6&&b.turnover>=5e6}
function makeOrder(t,b,side,qty,reason,at,budget,version){
 return {version,t,at,side,qty,status:'Waiting',reason,budget,exposure:round(qty*b.c),reference:b.c,source:'Yahoo daily',observed:b.asOf,date:b.date,received:b.received,ma50:b.ma50,ma200:b.ma200,rsi:b.rsi,turnover:b.turnover,confidence:side==='Buy'?(rate(b)>=10?'Strong trend':'Moderate trend'):'Rule triggered',horizon:side==='Buy'?'Up to 90 days':'Next eligible quote',exit:'−8%, below SMA 50, or day 90'}
}
function mark(s,book,marks,now){
 const {SPY,QQQ}=marks
 if(!SPY||!QQQ||SPY.date!==QQQ.date||!book.positions.every(h=>marks[h.t]?.date===SPY.date))return
 if(!s.base)s.base={SPY:SPY.c,QQQ:QQQ.c,at:now,asOf:SPY.asOf}
 const total=round(book.cash+book.positions.reduce((sum,h)=>sum+marks[h.t].c*h.qty,0))
 s.peak=Math.max(s.peak,total);s.drawdown=Math.max(s.drawdown,round(100*(1-total/s.peak)))
 const p={date:SPY.date,at:now,total,SPY:round(capital*SPY.c/s.base.SPY),QQQ:round(capital*QQQ.c/s.base.QQQ)}
 if(s.points.at(-1)?.date===p.date)s.points.pop()
 s.points.push(p)
}
export function step(s,feeds,candidates,now,p=policy(s.trials?.current)){
 const version=p.name
 const marks={},issues=[],ranking=[]
 for(const [t,b] of Object.entries(feeds)){
  if(!b||!numeric(b.c)||!(age(now,b.asOf)>=0&&age(now,b.asOf)<96*3600000)||b.date!==b.asOf.slice(0,10)||!(age(now,b.received)>=0&&age(now,b.received)<10*60000)){
   issues.push(t+' missing, stale or unsupported');continue
  }
  marks[t]=b
  if(candidates.includes(t)&&symbol(t)&&eligible(b,p)>0)ranking.push({t,score:eligible(b,p),rsi:round(b.rsi)})
 }
 ranking.sort((a,b)=>b.score-a.score||a.t.localeCompare(b.t))
 const live=b=>b&&session(now)&&session(b.asOf)&&age(now,b.asOf)<=20*60000&&liquid(b)
 const synced=marks.SPY&&marks.QQQ&&marks.SPY.date===marks.QQQ.date
 let book=ledger(s)
 for(const o of s.orders.filter(x=>x.status==='Waiting')){
  const b=marks[o.t]
  if(age(now,o.at)>5*day){o.status='Expired';o.closed=now;continue}
  if(!synced||!live(b)||!live(marks.SPY)||!live(marks.QQQ)||age(b.asOf,o.at)<=0||age(b.received,o.at)<=0)continue
  const price=valueAt(b.c,o.side)
  if(o.side==='Buy'&&book.positions.some(h=>!live(marks[h.t])))continue
  if(o.side==='Buy'&&(!eligible(b,policy(o.version))||price*o.qty+fee>Math.min(book.cash,o.budget,.18*(book.cash+book.positions.reduce((n,h)=>n+h.qty*marks[h.t].c,0)))||book.positions.length>=5)){
   o.status='Cancelled';o.closed=now;o.cancelReason='Entry or funding check failed';continue
  }
  if(price*o.qty<=fee||o.qty>b.v*.001)continue
  o.fill={at:now,asOf:b.asOf,price,raw:b.c,fee,volume:b.v,SPY:marks.SPY.c,QQQ:marks.QQQ.c};o.status='Filled'
  if(o.side==='Sell'){
   const h=book.positions.find(x=>x.t===o.t),pnl=round(price*h.qty-fee-h.basis)
   const netPct=round(100*pnl/h.basis),spyPct=round(100*(marks.SPY.c/h.entrySPY-1)),qqqPct=round(100*(marks.QQQ.c/h.entryQQQ-1))
   const exitGap=round((price-o.reference)*h.qty)
   s.reviews.push({t:o.t,at:now,pnl,netPct,spyPct,qqqPct,exitGap,days:round(age(now,h.since)/day),thesis:h.reason,reason:o.reason,entryVersion:h.strategy,lesson:exitGap<-.01*h.basis?'Exit timing cost over 1% of entry capital. Test sensitivity to delayed fills.':netPct<spyPct?'This trade lagged SPY. Test whether a stricter momentum filter improves later results.':'The result matched or beat SPY. Check more trades and downside before changing sizing.',version})
  }
  book=ledger(s)
 }
 const pending=()=>s.orders.filter(x=>x.status==='Waiting')
 for(const h of book.positions){
  const b=marks[h.t]
  if(!b||pending().some(o=>o.t===h.t)||b.asOf<=h.since)continue
  const reason=exit(h,b,now)
  if(reason)s.orders.push(makeOrder(h.t,b,'Sell',h.qty,reason,now,0,version))
 }
 const reserved=pending().filter(o=>o.side==='Buy')
 const available=book.cash-reserved.reduce((n,o)=>n+o.budget,0)
 const complete=synced&&book.positions.every(h=>marks[h.t]?.date===marks.SPY.date)
 if(complete&&book.positions.length+reserved.length<5&&!s.orders.some(o=>o.side==='Buy'&&o.date===marks.SPY.date)){
  const budget=round(Math.min(available,.18*(book.cash+book.positions.reduce((n,h)=>n+h.qty*marks[h.t].c,0))))
  for(const {t,score} of ranking){
   const b=marks[t],qty=Math.floor((budget-fee)/(b.c*1.02))
   if(qty<1||!liquid(b)||b.date!==marks.SPY.date||book.positions.some(h=>h.t===t)||pending().some(o=>o.t===t)||s.orders.some(o=>o.t===t&&o.fill?.asOf.slice(0,10)===b.date))continue
   s.orders.push(makeOrder(t,b,'Buy',qty,'Price above SMA 50. SMA 50 exceeds SMA 200 by '+score+'%. RSI '+round(b.rsi)+'. Trend reversal is the main risk.',now,budget,version));break
  }
 }
 mark(s,book,marks,now)
 s.last={at:now,asOf:marks.SPY?.asOf,marks,issues,ranking,checked:candidates.length,complete:!!complete}
 s.revision++
 return s
}
function history(t){
 if(!symbol(t)&&!['SPY','QQQ'].includes(t))return null
 try{return JSON.parse(fs.readFileSync(cacheDir+'history-'+t+'.json','utf8'))}catch{return null}
}
function turnover(a,i){
 const prev=a.slice(i-20,i)
 return i>=20&&prev.every(x=>numeric(x.v)&&numeric(x.c))?prev.reduce((n,b)=>n+b.c*b.v,0)/20:0
}
export function paper(req,store){
 const s=store.paper()
 if(req.operation==='replay')return replay(req.ticker)
 if(!req.operation)return paperView(s)
 store.guard(req.epoch)
 if(s.revision!==req.revision)throw Error('Paper account updated elsewhere. Reload the account.')
 if(req.operation==='strategyLock'){
  const lab=s.trials??=newTrials()
  lab.locked=!lab.locked;s.revision++
 }else if(req.operation==='baseline'){
  const lab=s.trials??=newTrials()
  lab.locked=true
  if(lab.current!==version)changeStrategy(s,version,'Manual return to baseline and lock',new Date().toISOString())
  s.revision++
 }else if(req.operation==='toggle') {s.active=!s.active;s.revision++}
 else if(req.operation==='scan'&&s.active){
  const now=new Date().toISOString()
  const candidates=[...new Set(req.symbols.filter(symbol))].slice(0,60)
  const feeds={}
  for(const t of new Set([...candidates,...required(s.trials),...ledger(s).positions.map(h=>h.t),...s.orders.filter(o=>o.status==='Waiting').map(o=>o.t),'SPY','QQQ'])){
   const d=history(t),b=d?.value.at(-1)
   feeds[t]=b&&b.usStock&&req.fresh.includes(t)?{...b,received:d.updated,turnover:turnover(d.value,d.value.length-1)}:null
  }
  step(s,feeds,candidates,now)
  for(const o of s.orders)if(o.side==='Buy'&&o.fill?.at===now){
   o.prediction=paperPrediction(o,history(o.t)?.value||[])
  }
  runTrials(s,feeds,candidates,now)
 }else throw Error('Paper account paused or invalid request')
 validatePaper(s);store.savePaper(s)
 return paperView(s)
}

// Isolated single-symbol replay. Signals only see the close of the previous session.
export function historical(bars,threshold=70,start=200,end=bars.length){
 let cash=capital,h=null,next=null,trades=0,wins=0,peak=capital,drawdown=0,total=capital
 for(let i=start;i<end;i++){
  const b=bars[i],prev=bars[i-1]
  if(![b.o,b.c].every(numeric))throw Error('Invalid historical prices')
  if(next==='Buy'){
   const p=valueAt(b.o,'Buy'),qty=Math.floor((cash*.18-fee)/p)
   if(qty>0&&qty<=prev.v*.001){
    const basis=round(p*qty+fee)
    h={entry:p,qty,since:b.date,basis};cash-=basis
   }
  }else if(next==='Sell'){
   const proceeds=round(valueAt(b.o,'Sell')*h.qty-fee)
   if(proceeds>h.basis)wins++
   trades++;cash+=proceeds;h=null
  }
  const q={...b,turnover:turnover(bars,i)}
  next=!liquid(q)?null:h?(exit(h,q,b.date)?'Sell':null):rate(q,threshold)?'Buy':null
  total=round(cash+(h?h.qty*b.c:0));peak=Math.max(peak,total);drawdown=Math.max(drawdown,100*(1-total/peak))
 }
 return {from:bars[start].date,to:bars[end-1].date,total,trades,wins,open:h?.qty||0,drawdown:round(drawdown)}
}
function replay(t){
 if(!symbol(t))throw Error('Choose a US stock with a saved chart.')
 const data=history(t),bars=data?.value.filter(b=>b.date<new Date().toISOString().slice(0,10))
 if(!bars||bars.length<280)throw Error('Open this chart first. At least 280 completed daily bars required.')
 const split=200+Math.floor((bars.length-200)*.65)
 return {t,updated:data.updated,early:historical(bars,70,200,split),trial:historical(bars,65,200,split),later:historical(bars,70,split),laterTrial:historical(bars,65,split)}
}

function newTrials(){
 return {current:version,locked:false,since:0,books:strategies.map(()=>newPaper()),status:'Waiting for a synchronized market scan.'}
}
function validateTrials(lab){
 const invalid=()=>{throw Error('Invalid strategy comparison')}
 if(!lab||!Array.isArray(lab.books)||lab.books.length!==strategies.length||typeof lab.locked!=='boolean'||typeof lab.status!=='string'||policy(lab.current).name!==lab.current||!Number.isSafeInteger(lab.since)||lab.since<0)invalid()
 for(const [i,b] of lab.books.entries()){
  if(!b||b.trials!==undefined)invalid()
  validatePaper(b)
  if(b.orders.some(o=>o.version!==strategies[i].name)||b.points.length!==lab.books[0].points.length||lab.since>b.points.length||b.drawdown<0)invalid()
  for(const [j,p] of b.points.entries()){
   if(!numeric(p.total)||!/^\d{4}-\d\d-\d\d$/.test(p.date)||p.date!==lab.books[0].points[j].date||j&&p.date<=b.points[j-1].date)invalid()
  }
 }
}
function required(lab){
 return [...new Set((lab?.books||[]).flatMap(b=>[...ledger(b).positions,...b.orders.filter(o=>o.status==='Waiting')].map(o=>o.t)))]
}
function comparison(lab){
 const points=lab.books[0].points
 const rows=lab.books.map((b,i)=>{
  const book=ledger(b),p=strategies[i],total=b.points.at(-1)?.total??capital
  return {...p,total,gain:round(100*(total/capital-1)),drawdown:b.drawdown,closed:book.wins+book.losses+book.flat,wins:book.wins,
   holdings:book.positions.map(h=>h.t),pending:b.orders.filter(o=>o.status==='Waiting').map(o=>o.t),recent:b.orders.slice(-3).reverse().map(({t,side,at,status})=>({t,side,at,status}))}
 })
 const current=rows.find(r=>r.name===lab.current),sessions=points.length-lab.since
 const winner=rows.filter(r=>r.closed>=10&&r.total-current.total>=capital*.02&&r.drawdown<=Math.min(10,current.drawdown)).sort((a,b)=>b.total-a.total)[0]
 const reason=lab.locked?'Strategy locked. Trials continue.':sessions<30?'Collecting evidence · '+sessions+' / 30 sessions since start or last change.':current.closed<10?'Active trial needs 10 closed trades.':!winner?'No alternative clears all performance and risk checks.':'Eligible for review on a fresh scan.'
 return {current:lab.current,locked:lab.locked,status:lab.status,required:required(lab),rows,count:points.length,from:points[0]?.date,to:points.at(-1)?.date,reason,
  promote:!lab.locked&&sessions>=30&&current.closed>=10&&winner?winner.name:null}
}
function changeStrategy(s,name,reason,at){
 const lab=s.trials,p=policy(name),before=comparison(lab)
 s.versions.push({version:name,previous:lab.current,at,reason,sessions:before.count,
  evidence:before.rows.map(({name,gain,closed,drawdown})=>({name,gain,closed,drawdown})),
  rules:rules.replace('45–70',p.min+'–'+p.max)})
 lab.current=name;lab.since=before.count
}
export function runTrials(s,feeds,candidates,now){
 if(!s.active)return
 const lab=s.trials??=newTrials(),date=now.slice(0,10)
 const usable=b=>b&&numeric(b.c)&&b.date===date&&b.asOf?.slice(0,10)===date&&age(now,b.asOf)>=0&&age(now,b.asOf)<=1200000&&age(now,b.received)>=0&&age(now,b.received)<600000&&session(b.asOf)&&liquid(b)
 for(const b of lab.books)for(const o of b.orders){
  if(o.status==='Waiting'&&age(now,o.at)>5*day){o.status='Expired';o.closed=now}
 }
 const needed=['SPY','QQQ',...required(lab)]
 const missing=needed.filter(t=>!usable(feeds[t]))
 if(!session(now)||missing.length){
  lab.status=!session(now)?'Waiting for regular US market hours.':'Trials held together · missing fresh liquid quotes for '+missing.join(', ')
  return
 }
 const eligibleNames=candidates.filter(t=>symbol(t)&&usable(feeds[t])&&[feeds[t].rsi,feeds[t].ma50,feeds[t].ma200].every(numeric))
 if(!eligibleNames.length&&!required(lab).length){lab.status='Waiting for fresh stock quotes.';return}
 const shared=Object.fromEntries([...needed,...eligibleNames].map(t=>[t,feeds[t]]))
 const last=lab.books[0].points.at(-1)
 if(last&&last.at>=now)return
 lab.books.forEach((book,i)=>step(book,shared,eligibleNames,now,strategies[i]))
 lab.status=eligibleNames.length+' stocks screened together · '+date
 const result=comparison(lab)
 if(result.promote&&eligibleNames.length&&s.last?.complete){
  changeStrategy(s,result.promote,'Automatic · at least 2 percentage points ahead after costs with equal or lower observed drawdown',now)
 }
}
