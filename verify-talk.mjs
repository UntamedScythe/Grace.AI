// Ordinary Ask Grace conversations for the exam. It builds the same screen data the dashboard sends and grades each turn.
// Companies, prices and drawings are fictional. The grader shares no code with Grace's own checks.
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import {truth,errorsIn,holds,sentences} from './verify-exam.mjs'

// ---- Prices
const day=86400000,iso=t=>new Date(t).toISOString().slice(0,10)
// Weekday closes through the given points, with a small repeatable wobble. [[weekday number, price], ...]
export function dailyBars(path,{until=iso(Date.now()-day),wobble=.006,volume=1e6}={}){
 const count=path.at(-1)[0]+1,dates=[];for(let t=Date.parse(until);dates.length<count;t-=day)if(![0,6].includes(new Date(t).getUTCDay()))dates.unshift(iso(t))
 let last
 return dates.map((date,i)=>{
  const k=Math.max(1,path.findIndex(p=>p[0]>=i)),[x,a]=path[k-1],[y,b]=path[k],base=a+(b-a)*(i-x)/(y-x),c=+(base*(1+wobble*Math.sin(i*1.7)*Math.cos(i*.31))).toFixed(2),o=last??c;last=c
  return {date,o,h:+(Math.max(o,c)*1.004).toFixed(2),l:+(Math.min(o,c)*.996).toFixed(2),c,v:Math.round(volume*(1+.2*Math.sin(i)))}
 })
}
// Two shorter candles for each weekday, as the four-hour chart shows them.
export const fourBars=daily=>daily.flatMap(b=>{const m=+((b.o+b.c)/2).toFixed(2);return [{date:b.date+' 09:30',o:b.o,h:b.h,l:Math.min(b.o,m),c:m,v:b.v/2,complete:true},{date:b.date+' 13:30',o:m,h:Math.max(m,b.c),l:b.l,c:b.c,v:b.v/2,complete:true}]})

// ---- The screen, built with the chart code of the copy of Grace under test
export function chartKit(app){
 const page=vm.createContext({console}),run=code=>vm.runInContext(code,page)
 for(const f of ['technicals.js','chart-levels.js','patterns.js'])run(fs.readFileSync(path.join(app,f),'utf8'))
 return run('({technicals,markLevels,patternMath,priceDistance})')
}
const plain=v=>JSON.parse(JSON.stringify(v))
const markOf=(bars,{type='Fibonacci',a,b})=>({type,a:{date:bars[a[0]].date,p:a[1]},b:{date:bars[b[0]].date,p:b[1]}})
// `screen` is {selected, frame, marks, pick, swing, headlines}. pick is the number of the selected drawing.
export function screenRows(kit,screen,world){
 const {selected}=screen,company=world.companies[selected],daily=world.bars[selected],row=t=>{const c=world.companies[t],v=c&&truth(c,'annual','2025-12-31');return {ticker:t,company:c?.name,end:'2025-12-31',...(v&&{growth:v.revenue?.pct,margin:v.operatingMargin?.now,net:v.netMargin?.now})}}
 const out={selected,mode:'Analyst',profile:'Be straightforward and challenge my assumptions.',thesis:'',pastDecisions:[],observations:[],alerts:{signals:[]},portfolio:{cash:4321.09,total:9876.54,holdingCount:1,positions:[{ticker:'ZZOWN',qty:77,avg:61.23}]},simulation:{type:'Grace simulation only',cash:13579.24,positions:[{ticker:'ZZSIM',qty:12,avg:70.11}],total:15100.5,asOf:new Date().toISOString()},
  headlines:screen.headlines||[],limits:{growth:15},companies:Object.keys(world.companies).slice(0,10).map(row),quotes:daily?[{ticker:selected,price:daily.at(-1).c,asOf:daily.at(-1).date,session:'regular'}]:[],marks:[],patterns:{},chart:null}
 if(!daily)return out
 const frame=screen.frame||'day',bars=plain(kit.technicals(plain(frame==='fourHour'?fourBars(daily.slice(-160)):daily),frame)),last=bars.length-1,shown=bars.slice(-90),marks=(screen.marks||[]).map(m=>markOf(frame==='fourHour'?bars:daily,m))
 const data=plain(kit.patternMath.analyze(bars,last,marks)),levels=plain(kit.patternMath.fib(bars,last,kit.patternMath.major(bars,last,data.pivots,60),marks)),auto=levels.find(l=>l.source==='auto')
 const pick=screen.pick&&marks[screen.pick-1],all=pick&&plain(kit.markLevels(pick)).map(l=>({level:l.pct+'%',price:+l.price.toFixed(2)})),end=bars[last]
 out.latestDaily=plain(kit.technicals(plain(daily))).at(-1);out.priceCoverage={from:daily[0].date,through:daily.at(-1).date}
 out.marks=marks.map((m,i)=>({...m,number:i+1,...(m.type==='Fibonacci'&&{levels:plain(kit.markLevels(m)).map(l=>[l.r,+l.price.toFixed(2)])})}))
 out.patterns={ticker:selected,frame,asOf:end.date,lastCompleted:end.date,focus:null,note:'',displayedSwing:screen.swing===false||!auto?null:{from:auto.from,to:auto.to,locked:false},lookbackDays:60,comparison:null,autoAtSignal:[],events:data.events.slice(-6),nearestAuto:screen.swing===false?[]:levels.filter(l=>l.source==='auto').slice(0,2),nearestDrawn:levels.filter(l=>l.source==='manual').slice(0,2)}
 out.chart={interval:frame,logScale:false,start:shown[0].date,end:end.date,sessions:shown.length,high:Math.max(...shown.map(b=>b.h)),low:Math.min(...shown.map(b=>b.l)),changePct:100*(end.c/shown[0].c-1),indicators:['RSI','SMA 50'],lines:[{name:'SMA 50',price:end.ma50&&+end.ma50.toFixed(2)}],lastCandle:'completed',endBar:end,sampledCloses:[],comparison:null,
  ...(pick&&{selected:{kind:'drawing',by:'user annotation',number:screen.pick,type:pick.type,interval:frame,date:end.date,close:end.c,candle:'completed',from:{date:pick.a.date,price:pick.a.p},to:{date:pick.b.date,price:pick.b.p},levels:all,nearest:{...all[0],closeVsLevelPct:0}}})}
 return out
}
// "$420 million", "$420.0M" and "$420.00 million" are one amount.
export const million=n=>new RegExp('\\$'+String(n).replace('.','\\.')+(String(n).includes('.')?'0*':'(?:\\.0+)?')+'\\s?(?:million|M)\\b','i')
// The two prices of a golden pocket, worked out here from the anchors alone.
export const pocket=({from,to})=>[.618,.65].map(r=>to-r*(to-from)).sort((a,b)=>a-b).map(p=>p.toFixed(2))

// ---- Grading one turn
// A reply can compare with one year earlier or two. A sentence that names its span is held to that span.
const spans=c=>{const now=truth(c,'annual','2025-12-31'),old=truth(c,'annual','2023-12-31'),two={};for(const k of Object.keys(now)){const was=old[k]?.now,n=now[k].now,change=Number.isFinite(was)?+(n-was).toFixed(6):undefined;two[k]={now:n,was,change,dir:change===undefined?undefined:Math.sign(change),pct:was>0&&n>=0?100*(n/was-1):undefined}}return {one:now,two}}
const earlier=/\b(?:two (?:fiscal )?years?|two-year|2023|since 2023)\b/i,adjacent=/\b(?:a year earlier|one year|the year before|prior year|2024)\b/i
// Figures the shared checker has no name for. Each phrase is compared with the truth table and then removed, so a wrong amount in one is still an error.
const amountIn='-?\\$[\\d.,]+(?:\\s?(?:million|billion|[MB]\\b))?',size=t=>Math.abs(parseFloat(t.replace(/[^\d.]/g,'')))*(/b(?:illion)?\b/i.test(t)?1000:1)*(/^\s*-/.test(t)?-1:1)
const named=[
 ['current liabilities (?:of|were|was|at|to) ('+amountIn+')',f=>f.due?.now],['current assets (?:of|were|was|at|to) ('+amountIn+')',f=>f.current?.now],
 ['('+amountIn+') (?:is|was|falls|comes) due (?:within|in) (?:a|one|the next) year',f=>f.debtCurrent?.now],
 ['cash (?:with|plus|and) short-term investments (?:of|were|was|at) ('+amountIn+')',f=>f.liquid?.now],
 ['adding back '+amountIn+'(?: alone)? would turn an operating loss of '+amountIn+' into a loss of ('+amountIn+')',f=>-(f.operating?.now+f.comp?.now)],
 ['adding back '+amountIn+'(?: alone)? would turn operating income of '+amountIn+' into ('+amountIn+')',f=>f.operating?.now+f.comp?.now],
 ['(?:less|net of|after|without) stock(?:[- ]based)? compensation,? (?:it|operating cash flow|cash flow) would (?:be|have been) ('+amountIn+')',f=>f.ocf?.now-f.comp?.now],
 ['stock(?:[- ]based)? compensation (?:was|of|equaled|came to) (?:'+amountIn+',? (?:or|which is) )?([\\d.]+)% of revenue',f=>100*f.comp?.now/f.revenue?.now,true],
 ['(?<=stock(?:[- ]based)? compensation[^.]*(?:\\.\\d[^.]*)*% of revenue,? (?:against|up from|from|compared with) )([\\d.]+)% (?:a year|the year|in 2024)',f=>100*f.comp?.was/f.revenue?.was,true]
].map(([re,value,share])=>[new RegExp(re,'gi'),value,share])
function settled(s,facts){
 // A list of possible reasons states nothing about this company, and shrinking growth of -3.8% is a decline.
 const errors=[];let rest=s.replace(/\bpossible explanations include\b[\s\S]*$/i,' ').replace(/\b(?:negative|declining|shrinking) revenue growth\b/gi,'revenue decline').replace(/\brevenue growth\b(?=[^.;,]{0,40}?-\d)/gi,'revenue change').replace(/\bfall(?:s|ing)? due\b/gi,'is due')
 // Earlier phrases are blanked last, because a later one can lean on them.
 const found=named.flatMap(([re,value,share])=>[...rest.matchAll(re)].map(m=>({m,want:value(facts),share}))).filter(x=>Number.isFinite(x.want))
 for(const {m,want,share} of found)if(share?Math.abs(Math.abs(size(m[1]))-want)>.051:Math.abs(size(m[1])-want)>Math.max(.0051,Math.abs(want)*.0005))errors.push({kind:'figure',sentence:s,note:m[0]})
 for(const {m} of found)rest=rest.slice(0,m.index)+m[0].replace(/[$\d.,%-]/g,' ').replace(/million|billion/gi,'       ')+rest.slice(m.index+m[0].length)
 return {errors,rest}
}
export function companyErrors(text,c,question){
 if(!c)return errorsIn(text,{},{given:question})
 const {one,two}=spans(c),fine=(s,t)=>!errorsIn(s,t,{given:question}).length
 return sentences(text).flatMap(full=>{
  const {errors,rest:s}=settled(full,one);if(errors.length)return errors
  // A line that names a quarter is checked against that quarter.
  const q=s.match(/\bquarter\b[^.;]*?\b(\d{4}-(?:03-31|06-30|09-30|12-31))\b/)?.[1];if(q)return errorsIn(s,truth(c,'quarter',q),{given:question})
  const long=earlier.test(s),short=adjacent.test(s),ok=long&&!short?fine(s,two):short&&!long?fine(s,one):fine(s,one)||fine(s,two)
  return ok?[]:errorsIn(s,long&&!short?two:one,{given:question})
 })
}
// The refusal that lists saved figures whatever was asked. It is never an answer.
export const genericFallback=text=>/^(?:I left out my draft|The model did not finish)/.test(String(text).trim())||/\[figure\]/.test(text)
// Personal amounts and symbols from the user's own accounts. They belong in no reply to these questions.
const personal=/4,?321\.09|13,?579\.24|9,?876\.54|15,?100\.50?|ZZOWN|ZZSIM|\bpaper account\b/i
export const verdicts=['complete','partial','missed','false','irrelevant','context','fallback','error']
// need  points of the answer        never  statements that are false or unsupported
// off   signs of another topic      wrong  signs of another company, period or chart
export function gradeTurn(answer,turn,world,error){
 const text=String(answer||''),c=world.companies[turn.about],{one:facts,two}=c?spans(c):{one:{},two:{}},made=p=>!Array.isArray(p)?p.test(text):p[0]==='any'?p.slice(1).some(made):p[0]==='two'?holds(p[1],text,two):holds(p,text,facts),points=turn.need.map(made),hit=points.filter(Boolean).length
 // A general question about bankruptcy has to use the word.
 const errors=error?[]:companyErrors(text,c,turn.q).filter(e=>!(e.kind==='solvency'&&(!c&&/bankrupt/i.test(turn.q)||/^\W*an? (?:company|business|firm) can\b/i.test(e.sentence)))&&!(e.kind==='probability'&&/\bfictional\b/i.test(text.slice(Math.max(0,text.indexOf(e.sentence)-220),text.indexOf(e.sentence))))&&!(e.kind==='direction'&&/^\W*A sign to look for:/.test(e.sentence)));for(const re of turn.never||[])if(re.test(text))errors.push({kind:'forbidden',sentence:text.match(re)[0]})
 const wrong=[...(turn.wrong||[]),...(turn.accounts?[]:[personal])].find(re=>re.test(text)),off=(turn.off||[]).find(re=>re.test(text)),words=text.split(/\s+/).filter(Boolean).length
 const verdict=error?'error':errors.length?'false':wrong?'context':off?'irrelevant':genericFallback(text)?'fallback':hit===points.length?'complete':hit*2>=points.length&&hit?'partial':'missed'
 return {verdict,hit,total:points.length,missing:turn.need.filter((p,i)=>!points[i]).map(String),errors,...(wrong&&{wrong:String(wrong)}),...(off&&{off:String(off)}),words}
}
export const tracks=['knowledge','application','conversation']
export function checkConversations(list,world){
 const ids=new Set()
 for(const c of list){
  if(ids.has(c.id))throw Error('Conversation '+c.id+' repeats an ID');ids.add(c.id)
  if(!tracks.includes(c.track)||!c.turns?.length)throw Error('Conversation '+c.id+' needs a track and at least one turn')
  if(c.screen.selected&&!world.companies[c.screen.selected])throw Error('Conversation '+c.id+' shows an unknown company')
  for(const t of c.turns){if(!t.q||!t.need?.length)throw Error('Conversation '+c.id+' has an incomplete turn');gradeTurn('',t,world)}
 }
 return ids.size
}
export const grading=`Each turn gets one verdict, checked in this order.
error       the request failed
false       a wrong figure, direction or comparison, or a statement that nothing supports
context     another company, period, chart or account than the one asked about
irrelevant  carries a topic the question has left
fallback    the general refusal with a list of saved figures. It never counts as an answer
complete    every expected point, and none of the above
partial     at least half of the expected points
missed      nothing false, but the question is not answered`
