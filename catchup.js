function thesisFor(t){return savedJSON('thesis.'+t,{support:'',challenge:'',on:false})}
function monitoredTheses(){
 return Object.keys(initialPrefs).filter(k=>k.startsWith('grace.thesis.')).map(k=>k.split('.')[2]).filter(t=>t&&thesisFor(t).on)
}
function reviewDay(date){return date.length===10?date:monitor.dateKey(new Date(date))}
function reviewStart(now,days){
 const d=new Date(now);d.setDate(d.getDate()-days+1);return monitor.dateKey(d)
}
function thesisMatches(title,rule){
 const norm=s=>' '+s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()+' '
 const words=norm(title),matches=[]
 for(const key of ['challenge','support']){
  const term=rule[key].split(',').map(x=>x.trim()).find(x=>norm(x).trim()&&words.includes(norm(x)))
  if(term)matches.push('Possible '+key+' · '+term)
 }
 return matches
}
function archiveScan(state,input,now){
 const start=reviewStart(now,30),at=now.toISOString(),hits=[],focus=new Set(input.focus)
 const bars=new Map((state.reviewBars||[]).filter(r=>r.bars.at(-1)?.date>=start).map(r=>[r.t,r]))
 const keep=e=>Number.isFinite(Date.parse(e.date))&&reviewDay(e.date)>=start&&Date.parse(e.date)<=+now
 const id=e=>JSON.stringify([e.t,e.kind,e.url||e.title,e.url?'':e.date])
 const records=new Map((state.archive||[]).filter(keep).map(e=>[id(e),e]))
 function add(e){
  if(!keep(e)||records.has(id(e)))return
  records.set(id(e),e)
  if(e.kind!=='Headline'||now-Date.parse(e.date)>72*3600000)return
  const rule=thesisFor(e.t)
  if(!rule.on)return
  const labels=thesisMatches(e.title,rule),key='thesis:'+id(e)
  if(!labels.length||state.items.some(h=>h.key===key))return
  hits.push({key,kind:'Thesis review',ticker:e.t,text:labels.join(' / ')+' · '+e.title+' · Verify context',source:e.source,asOf:e.date,url:e.url,at,read:false})
 }
 for(const {ticker:t,hist,news,filings} of input.samples){
  if(!focus.has(t))continue
  if(hist&&!hist.cached){
   const list=hist.value.filter(b=>b.date&&b.c>0&&b.date<=monitor.dateKey(now)).slice(-34).map(b=>({date:b.date,c:b.c}))
   if(list.length)bars.set(t,{t,bars:list})
  }
  if(news&&!news.cached)for(const n of news.value){
   if(!n.title||!/^https:\/\//i.test(n.url))continue
   if(n.related?.length&&!n.related.includes(t)&&!n.title.toUpperCase().split(/[^A-Z0-9-]+/).includes(t))continue
   add({t,kind:'Headline',title:n.title.slice(0,320),source:n.publisher||'Yahoo Finance',date:n.published||n.date,url:n.url})
  }
  if(state.settings.filings)for(const f of filings||[])if(/^https:\/\//i.test(f.url))add({t,kind:'Filing',title:f.form+' filed '+f.date,source:'SEC EDGAR',date:f.accepted||f.date,url:f.url})
 }
 for(const h of state.items){
  if(!focus.has(h.ticker)||!h.asOf||!['Rule','Volume','Move','Bullish setup','Bearish setup','Band breakout','Squeeze','Portfolio','Filing','Headline','Possible deal'].includes(h.kind)||h.frame==='minute')continue
  add({t:h.ticker,kind:h.kind==='Possible deal'?'Headline':h.kind,title:h.text,source:h.source||'Grace',date:h.asOf||h.at,url:['Filing','Headline','Possible deal'].includes(h.kind)?h.url:undefined,frame:h.frame})
 }
 state.archive=[...records.values()].sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)).slice(0,1800)
 state.reviewBars=[...bars.values()]
 state.items=[...hits,...state.items].slice(0,300)
 return hits
}
function reviewSymbols(){
 return [...new Set([...(alertBook.last?alertBook.brief?.focus||[]:[]),...symbols,...monitoredTheses(),...alertBook.rules.filter(r=>r.enabled).map(r=>r.ticker),...(wallet?.holdings||[]).filter(h=>h.qty>0).map(h=>h.ticker),selected,...Object.keys(initialPrefs).filter(k=>k.startsWith('grace.note.')&&JSON.parse(initialPrefs[k]).trim()).map(k=>k.split('.')[2])].filter(Boolean))]
}
function collectReview(scope,days,now=new Date()){
 const from=reviewStart(now,days),through=monitor.dateKey(now)
 const held=new Set((wallet?.holdings||[]).filter(h=>h.qty>0).map(h=>h.ticker))
 const decisions=allDecisions(),tracked=new Set([...symbols,...held,...monitoredTheses(),...alertBook.rules.filter(r=>r.enabled).map(r=>r.ticker)])
 const list=scope==='all'?[...tracked]:scope==='held'?[...held]:scope==='notes'?reviewSymbols().filter(t=>savedJSON('note.'+t,'').trim()||thesisFor(t).on):[scope]
 const archive=[...(alertBook.archive||[])]
 for(const r of savedJSON('videoNotes',[])){
  if(!list.includes(r.ticker)||!r.findings.length)continue
  const f=r.findings[0]
  archive.push({t:r.ticker,date:r.at,kind:r.medium==='podcast'?'Podcast review':'Video review',source:'Saved review date, unverified transcript',title:r.title+' - '+f.claim,url:videoLink(r.url,f.sec)||(/^https:\/\//.test(r.url)?r.url:undefined)})
 }
 const bySymbol=new Map((alertBook.reviewBars||[]).map(r=>[r.t,r.bars]))
 const entries=list.map(t=>{
  const rule=thesisFor(t),thesis=savedJSON('note.'+t,'')
  const events=archive.filter(e=>e.t===t&&reviewDay(e.date)>=from&&reviewDay(e.date)<=through).map(e=>({...e,flags:e.kind==='Headline'?thesisMatches(e.title,rule):[]}))
  events.sort((a,b)=>Number(!!b.flags.length)-Number(!!a.flags.length)||Date.parse(b.date)-Date.parse(a.date))
  const bars=bySymbol.get(t)||[],prior=bars.findLast(b=>b.date<from),last=bars.findLast(b=>b.date>=from&&b.date<=through)
  const price=prior&&last&&Date.parse(through)-Date.parse(last.date)<=(/-USD$/.test(t)?1:4)*86400000&&Date.parse(from)-Date.parse(prior.date)<=7*86400000?{from:prior.date,to:last.date,change:100*(last.c/prior.c-1)}:null
  const gaps=[...(alertBook.last?.errors||[]).filter(msg=>msg.startsWith(t+' ')),...((alertBook.last?.gaps||[]).includes(t)?['Price unavailable']:[])]
  const decision=decisions.find(d=>d.ticker===t)
  return {t,held:held.has(t),gaps,thesis,rule,price,events,decision:decision?{date:decision.date,note:decision.note,invalidate:decision.invalidate,result:decisionContext(decision).result,resultStatus:decisionContext(decision).resultStatus}:undefined}
 })
 entries.sort((a,b)=>Number(!!b.events[0]?.flags.length)-Number(!!a.events[0]?.flags.length)||Number(b.held)-Number(a.held)||Math.abs(b.price?.change||0)-Math.abs(a.price?.change||0))
 return {scope,from,through,scan:alertBook.last?.at,entries}
}
function reviewSummary(r){
 const leads=r.entries.flatMap(x=>x.events.filter(e=>e.flags.length)),moves=r.entries.filter(x=>x.price).sort((a,b)=>Math.abs(b.price.change)-Math.abs(a.price.change))
 if(!r.entries.length)return 'There are no symbols in this selection. Try all tracked symbols.'
 const count=r.entries.reduce((sum,x)=>sum+x.events.length,0),m=moves[0]
 const opening=(r.entries.length===1?'For '+r.entries[0].t:'Across '+r.entries.length+' symbols')+', I found '+count+' saved observation'+(count===1?'':'s')+' and '+leads.length+' headline '+(leads.length===1?'match':'matches')+' to review.'
 const move=m?'The largest available price move was '+m.t+', '+(m.price.change>=0?'up ':'down ')+Math.abs(m.price.change).toFixed(2)+' percent through '+m.price.to+'.':'I don’t have comparable prices for this period.'
 return opening+' '+move+(leads.length?' Check '+leads[0].t+' for '+leads[0].flags[0].replace('\u0020\u00b7\u0020', ' related to ')+'. A headline match needs verification.':' Coverage may be incomplete.')
}
function reviewForQuestion(q,subject=selected){
 if(!/\b(what (?:(?:did I|have I) miss(?:ed)?|I missed)|catch[ -]?up|catch me up|(?<!\b(?:chart|technical|setup|price) )thesis|invalidate[ds]? my|weekly recap|monthly recap)\b/i.test(q))return null
 const days=/30 days|month/i.test(q)?30:/today|1 day\b/i.test(q)?1:7
 const explicit=q.match(/\[Review (all|held|notes|[A-Z][A-Z0-9-]{0,12}) (1|7|30)\]/)
 const names=reviewSymbols().sort((a,b)=>b.length-a.length)
 const tokens=q.match(/[A-Za-z][A-Za-z0-9-]*/g)||[]
 const named=names.find(t=>tokens.includes(t))||names.find(t=>t.length>=2&&!['ALL','FOR','ARE','THE','NOW','ANY','MY','UP','ON','IS','TO','AT','IN','IT','ME','BY','OF','AS','OR','BE','DO','GO','SO','CAN','HIS','HAS','HOW','DID','WAS','WHAT'].includes(t)&&tokens.some(v=>v.toUpperCase()===t))
 const scope=explicit?.[1]||named||(/holdings|portfolio/i.test(q)?'held':/thesis|invalidate|this (stock|company)/i.test(q)?subject:'all')
 const r=collectReview(scope||'all',explicit?+explicit[2]:days)
 return {from:r.from,through:r.through,lastScan:r.scan,scope:r.scope,total:r.entries.length,selection:'Up to 8 symbols prioritized by matches, holdings and absolute move. Up to 3 observations per symbol, or 12 for a single symbol.',coverage:'Limited saved observations. Price changes use Yahoo daily bars and may include a partial session. Phrase matches require verification.',entries:r.entries.slice(0,8).map(x=>({...x,thesis:x.thesis.slice(0,r.entries.length===1?2400:400),events:x.events.slice(0,r.entries.length===1?12:3).map(({date,title,source,flags,kind})=>({date,title,source,flags,kind}))}))}
}

function openCatchup(scope='all',days=7){
 location.hash='alerts'
 $('catchPanel').open=true;$('catchDays').value=days
 renderCatchup(scope)
 requestAnimationFrame(()=>$('catchPanel').scrollIntoView({block:'start'}))
}
function askReview(scope,days){
 const single=!['all','held','notes'].includes(scope)
 researchDraft(single?scope:null,'[Review '+scope+' '+days+'] Catch me up on '+(single?scope:scope==='held'?'my manual holdings':scope==='notes'?'my saved theses':'my tracked symbols')+' over '+days+' calendar days. What changed? Check the strongest evidence for and against my reasoning. Identify gaps and the next thing to verify.')
}
function currentReview(){return collectReview($('catchScope').value,+$('catchDays').value)}
function renderCatchup(scope=$('catchScope').value){
 const picker=$('catchScope'),box=$('catchReport')
 while(picker.options.length>3)picker.remove(3)
 const options=reviewSymbols()
 if(scope&&!['all','held','notes'].includes(scope)&&!options.includes(scope))options.push(scope)
 for(const t of options.sort())picker.add(new Option(t,t))
 picker.value=scope||'all'
 const r=currentReview()
 box.replaceChildren()
 box.append(element('p',reviewSummary(r)),element('small',r.from+' → '+r.through+' · Last scan '+(r.scan?timeLabel(r.scan):'unavailable')+' · Up to 30 calendar days or 1,800 observations, whichever fills first. Coverage depends on completed scans. Current notes and latest decisions are context.'))
 for(const [i,x] of r.entries.entries()){
  const group=element('details'),summary=element('summary')
  const matches=x.events.filter(e=>e.flags.length).length
  summary.append(element('strong',x.t+(x.held?' · Held':'')),element('span',x.price?(x.price.change>0?'+':'')+fmt(x.price.change,2)+'%':'No comparable prices'),element('span',x.events.length+' observations'+(matches?' · '+matches+' to verify':'')))
  if(matches)summary.className='briefGold'
  group.open=i===0;group.append(summary)
  const line=element('div');line.className='briefHead'
  line.append(act('Chart',()=>openSignal(x.t)),act('Review with Grace',()=>askReview(x.t,+$('catchDays').value)),act('Edit thesis',()=>{if(selected!==x.t)choose(x.t);location.hash='memory';$('journal').focus()}))
  if(x.price)line.append(filingLink('Yahoo · '+x.price.from+' → '+x.price.to,'https://finance.yahoo.com/quote/'+x.t))
  group.append(line,element('p',x.thesis||'No written thesis saved.'))
  if(x.gaps.length)group.append(element('small','Last scan gaps '+x.gaps.join(', ')))
  if(x.decision)group.append(element('p','Decision · '+x.decision.date+' · '+x.decision.note+(x.decision.invalidate?' · Reconsider if '+x.decision.invalidate:'')))
  if(x.rule.on)group.append(element('small','Monitoring enabled · Support terms '+(x.rule.support||'—')+' · Challenge terms '+(x.rule.challenge||'—')))
  if(!x.events.length)group.append(element('small','No saved observations in this window. This does not establish that nothing changed.'))
  for(const [j,e] of x.events.entries()){
   const row=element('div');row.className='catchEvent'
   if(e.flags.length)row.append(element('strong',e.flags.join(' / ')+' · verify context'))
   row.append(element('small',timeLabel(e.date)+' · '+e.source+' · '+e.kind))
   row.append(/^https:\/\//i.test(e.url)?filingLink(e.title,e.url):element('span',e.title))
   if(['Video review','Podcast review'].includes(e.kind))row.append(act('Library',()=>{setVideoTicker(x.t);location.hash='videos';$('videoLibrary').scrollIntoView()}))
   if(e.frame)row.append(act('Inspect',()=>openPatternSignal({ticker:x.t,text:e.title,frame:e.frame,asOf:e.date})))
   group.append(row)
   if(j===4&&x.events.length>5){
    const extra=act('Show remaining '+(x.events.length-5),()=>{for(const n of group.querySelectorAll('.catchEvent'))n.hidden=false;extra.remove()})
    group.append(extra)
   }
   row.hidden=j>=5
  }
  box.append(group)
 }
 $('catchAsk').disabled=!r.entries.length
}
function initCatchup(){
 $('catchPanel').ontoggle=()=>{if($('catchPanel').open)renderCatchup()}
 $('catchScope').onchange=$('catchDays').onchange=()=>renderCatchup()
 $('catchAsk').onclick=()=>askReview($('catchScope').value,+$('catchDays').value)
 $('catchRead').onclick=()=>{
  if($('vMode').value==='silent'){vPanel(true);vStatus('Unmute to hear the catch-up.');return}
  vStopAll();vSpeak(reviewSummary(currentReview()))
 }
 $('catchStop').onclick=()=>{vStopAll();wakeReady()}
 function save(){
  if(selected)storeJSON('thesis.'+selected,{support:$('thesisFor').value,challenge:$('thesisAgainst').value,on:$('thesisOn').checked})
 }
 $('thesisFor').oninput=$('thesisAgainst').oninput=$('thesisOn').onchange=save
 $('thesisReview').onclick=()=>{if(selected)openCatchup(selected,7)}
}

