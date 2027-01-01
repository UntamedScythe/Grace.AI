// Decide which saved evidence a question needs, and describe what was sent. No model call is involved.
import {accountDates,accountsAsked,amount,balance,balancePeriods,fiscalOf,followUp,inPeriod,labels,lastClose,metricsIn,paperCheck,pickFacts,relativeYear,snapshotCovers,snapshotDay,splitSentences,undatedText} from './claims.mjs'
import {valuationQuestion} from './finance-skills.mjs'
import {pocketWords} from './chart-answer.mjs'

// chart-answer.mjs answers the golden pocket. Both files share its words, so such a question is never sent to the filings.
const chartTerms=/\b(?:rsi|macd|divergences?|fib(?:onacci)?s?|retracements?|resistance|charts?|candle\w*|moving averages?|[se]ma ?\d*|\d+[- ]day average|breakouts?|overbought|oversold|bollinger|vwap|technicals?|price action|trend ?lines?|golden cross|death cross|ichimoku|stochastic|uptrend|downtrend|support (?:levels?|zones?|areas?|lines?)|support and)\b/i
export const chartWords=new RegExp(chartTerms.source+'|'+pocketWords.source,'i')
// These words describe a chart only when the question is not about financial statements, as in "debt levels" or "the revenue trend".
const looseChart=/\b(?:setups?|patterns?|support|momentum|trend\w*|levels?|signals?|indicators?|drawings?|invalidat\w*|stretched|extended)\b/i
const statementWords=/\b(?:revenues?|sales|income|profits?|profitab\w*|margins?|cash flows?|fcf|ocf|capex|capital (?:spending|expenditures?)|balance sheets?|inventor(?:y|ies)|liabilit(?:y|ies)|equity|assets?|debt|owe[sd]?|owing|borrow\w*|receivables?|payables?|earnings|eps|dividends?|buybacks?|repurchases?|fundamentals?|financials?|statements?|shares outstanding|dilution|book value|working capital|solvency|liquidity|r&d|growth|grow(?:s|ing|n)?|cagr)\b/i
const valueWords=/\b(?:cheap(?:er)?|expensive|over-?valued|under-?valued|valued|fair value|multiples|(?:earnings|sales|book|valuation|price|cash flow|p\/?e|ev|a|the|its|this|that|low|high|fair|current) multiple(?! \w+ (?:divergences?|signals?|patterns?|times))|ev\/\w+|enterprise value|dcf)\b/i
const paperWords=/\b(?:simulat\w*|paper(?! (?:loss|gain|profit))|practice (?:account|trad\w*)|your (?:trades|account|cash|positions?|portfolio|holdings))\b/i
const ledgerWords='(?:portfolio|positions?|holdings?|allocations?|cost basis|ledger|account|cash|balance|gains?|loss(?:es)?|returns?|shares|stocks?|investments?|entry|average|p&l|exposure|trades?|money)'
const mineWords=[new RegExp('\\b(?:my|our) (?:\\w+ ){0,3}'+ledgerWords+'\\b','i'),/\b(?:do|did|am|are|can|should|could|have) (?:i|we)\b[^.?!]*\b(?:own|have|hold|bought|sold|sell|buy|add|trim|cash|invested|exposed)\b/i,/\b(?:i|we)(?:['’](?:ve|m|d))? (?:own|hold|have|bought|sold|paid|invested)\b/i]
const ledgerOnly=/\b(?:portfolio|holdings|cost basis|ledger|diversification)\b/i
const eventWords=/\b(?:bills?|legislat\w*|laws?|congress|senate|polic(?:y|ies)|tariffs?|sanctions?|embargo\w*|export (?:\w+ )?(?:controls?|restrictions?|bans?|licen[cs]\w*|rules?|curbs?)|regulat(?:ion|ions|ors?)|geopolit\w*|trade war|subsid(?:y|ies)|contracts?|news|headlines?|announce\w*|catalysts?|lawsuits?|ruling|approvals?|fda|mergers?|acquisitions?|takeovers?|(?<!\b(?:big|good|great|bad|real|better) )deals?(?! with))\b|\b(?:the|this|that)\s+(?:[\w’'-]+\s+){0,6}Act\b/
const eventAny=new RegExp(eventWords.source.split('|\\b(?:the|this')[0],'i')
const volumeWords=/\b(?:volume|rvol)\b/i
const priceMove=/\b(?:stock|shares?|price|it|this|market)\b[^?]*\b(?:f[ae]ll\w*|drop\w*|down|up|r[io]s(?:e|ing)|rall\w+|jump\w*|spik\w+|mov(?:e|ed|ing)|surg\w+|crash\w*|sell(?:ing)?[- ]?off|plung\w*|slid\w*)\b/i

// The user's most recent question can carry the topic of a short follow-up.
// Bills to pay are not bills before Congress.
// "The bottom line" is profit and "stock levels" are goods. Neither is about a chart.
export const everyday=q=>String(q).replace(/\b(who|which(?: (?:of )?(?:the |these |those )?\w+)?)\s+owes?\b/gi,'$1 has debt').replace(/\bbottom[- ]line\b/gi,'net income').replace(/\btop[- ]line\b/gi,'revenue').replace(/\b(r ?& ?d|research|interest|tax|wage|pay) bills?\b/gi,'$1 cost').replace(/\b(?<!\b(?:key|price|support|resistance|chart) )stock levels\b(?![^?]*\b(?:support|resistance|chart|price)\b)/gi,'inventory')
export const owedBills=q=>everyday(q).replace(/\b(pay|cover|meet|afford|settle|with)(\w*)\s+((?:its|their|the|all|any|these|those)\s+)*bills\b/gi,'$1$2 what is owed')
export function questionNeeds(question,{past=[],reply='',named=false}={}){
 // A pretend shop is an example. Pretend money is the paper account.
 const q=owedBills(question).replace(/\bpretend\b(?! (?:accounts?|money|cash|portfolio|trad\w*|positions?|holdings|balance))/gi,'made-up')
 // "My paper account" is Grace's account. The user's own ledger is added only when the question names it as well.
 const accounts=accountsAsked(q),paper=accounts.includes('paper')||paperWords.test(q)&&!accounts.includes('own'),own=accounts.includes('own')||!paper&&mineWords.some(re=>re.test(q)),company=/\b(?:company|its|their)\b/i.test(q)
 const personal=own||!paper&&ledgerOnly.test(q)
 const cash=/\bcash\b/i.test(q)&&(!paper&&!personal||company)
 const valuation=valuationQuestion(q)||valueWords.test(q)
 const statements=statementWords.test(paper||personal?q.replace(/\bbalance\b(?! sheet)/gi,' '):q)||cash
 const technical=chartWords.test(q)||!statements&&!valuation&&looseChart.test(q)
 const volume=volumeWords.test(q),told=q.replace(/\baccounting polic(?:y|ies)\b/gi,' '),catalyst=eventWords.test(told)||eventAny.test(told)
 const cause=!(statements&&!volume)&&(/\bwhat (?:caused|drove|moved|triggered)\b/i.test(q)||/\b(?:why|what happened)\b/i.test(q)&&(volume||priceMove.test(q)))
 const needs={technical,statements,valuation,personal,paper,catalyst,volume,cause}
 // A decision draws on everything known about the company and the user's own position.
 const decision=/\b(?:should|shall|would you|can|could|time to|worth|when (?:do|should|would))\b[^.?!]*\b(?:buy|sell|hold|add|trim|exit|enter|own|short|average down|take profits?)\b/i.test(q)
 needs.general=!Object.entries(needs).some(([k,v])=>v&&!(decision&&k==='personal'))
 // "What would invalidate it?" keeps the topic of the question before it. So does the answer to "Which bill do you mean?"
 if(past.length&&(needs.general&&/^\W*(?:and|also|same|then|what about|how about|why\b)|\b(?:invalidat\w*|confirm\w*)\b/i.test(q)||needs.general&&/^Which \w+ do you mean/.test(reply)))return {...questionNeeds(past.at(-1),{past:past.slice(0,-1)}),inherited:true}
 // An amount in one account needs no company figures unless the question also asks about the company.
 needs.ledger=!needs.general&&(personal||paper)&&!statements&&!valuation&&!technical&&/\b(?:cash|balance|how (?:much|many)|cost basis|average (?:cost|entry)|p&l|realized|unrealized)\b/i.test(q)
 // "And in my paper account?" asks for the amount in the question before it.
 if(!needs.ledger&&!named&&(personal||paper)&&!statements&&!valuation&&!technical&&!catalyst&&!cause&&!volume&&past.length&&followUp.test(q)&&questionNeeds(past.at(-1),{past:past.slice(0,-1)}).ledger)needs.ledger=true
 needs.figures=!needs.ledger&&(statements||valuation||needs.general||(personal||paper)&&named)
 needs.chart=technical||needs.general
 needs.events=catalyst||cause||volume
 return needs
}

const several=/\b(?:compare|versus|vs|both|these|watchlist|screen|scan|all|rank|stocks|companies|peers|them|best|worst|which)\b/i
// Remove what the question did not ask about. Anything new the dashboard sends stays out until it is listed here.
// Bar positions inside the chart mean nothing to a reader. The dates and prices stay.
const slim=e=>{if(!e||typeof e!=='object')return e;const {start,at,known,field,...rest}=e;return rest}
// ---- A chart scrolled back shows the past. Its drawings, signals and prices end at its last candle.
function candleOf(date,frame){
 const day=String(date).slice(0,10)
 if(frame==='month')return day.slice(0,7)
 if(frame!=='week')return day
 const d=new Date(day+'T00:00Z');if(Number.isNaN(+d))return day
 d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);return d.toISOString().slice(0,10)
}
function isLater(date,end,frame){
 if(typeof date!=='string'||!/^\d{4}-\d\d-\d\d/.test(date)||!end)return false
 // Four-hour candles on one date are told apart by their time.
 return frame==='fourHour'&&date.length>10&&end.length>10?date.slice(0,16)>end.slice(0,16):candleOf(date,frame)>candleOf(end,frame)
}
// Remove anything made with later candles from the evidence. The caller's copy and the saved drawings do not change.
function upToView(rows){
 const {end,interval:frame,selected:f}=rows.chart||{}
 if(!end)return rows
 const later=(...dates)=>dates.some(d=>isLater(d,end,frame)),out={...rows}
 if(Array.isArray(rows.marks))out.marks=rows.marks.filter(m=>!later(m?.a?.date,m?.b?.date,...(m?.path||[]).map(p=>p?.date)))
 if(f&&(later(f.date)||[f.from?.date,f.to?.date].some(d=>isLater(d,f.date||end,frame)||later(d)))){const {selected,...chart}=rows.chart;out.chart=chart}
 const p=rows.patterns
 if(p&&later(p.asOf))delete out.patterns
 else if(p){
  const fresh=x=>x&&!later(x.atDate,x.knownDate,x.from?.date,x.to?.date)
  out.patterns={...p}
  for(const k of ['events','autoAtSignal','nearestAuto','nearestDrawn'])if(Array.isArray(p[k]))out.patterns[k]=p[k].filter(fresh)
  for(const k of ['focus','displayedSwing'])if(p[k]&&!fresh(p[k])){out.patterns[k]=null;if(k==='focus')delete out.patterns.note}
 }
 return out
}
const presentWords=/\b(?:now|current(?:ly)?|today|latest|at present|right now|still|these days|live)\b/i
// Set when the question is only about the chart on screen and that chart ends before the latest candle. `now` keeps today's readings beside it.
export function pastView(rows,needs,question,supplied=''){
 const c=rows?.chart
 if(!needs?.technical||!c?.end||!(c.historical||isLater(c.latestCandle,c.end,c.interval)))return null
 if(needs.valuation||needs.statements||needs.events||needs.personal||needs.paper)return null
 return {date:c.end,now:presentWords.test(supplied?question.replace(supplied,' '):question)}
}
export function selectEvidence(rows,needs,question,symbols=[],view=null){
 rows=upToView(rows)
 if(view){
  const {chart}=rows,late=d=>isLater(d,view.date,chart.interval)
  rows={...rows}
  if(late(rows.entryDate)){delete rows.entryPrice;delete rows.entryDate}
  if(!view.now){
   for(const k of ['latestDaily','quotes','priceCoverage'])delete rows[k]
   if(rows.alerts)rows.alerts={signals:(rows.alerts.signals||[]).filter(s=>s.asOf&&!late(s.asOf))}
  }
 }
 if(rows.patterns)rows={...rows,patterns:{...rows.patterns,...(rows.patterns.focus&&{focus:slim(rows.patterns.focus)}),...(Array.isArray(rows.patterns.events)&&{events:rows.patterns.events.map(slim)})}}
// The watchlist tables cover other companies. Send them only for a question about several.
 const narrow=out=>{if(!several.test(question)&&!needs.personal&&!needs.paper&&symbols.length)for(const k of ['companies','quotes'])if(Array.isArray(out[k]))out[k]=out[k].filter(r=>symbols.includes(r.ticker));return out}
 if(needs.general){
  // A broad company question keeps the user's position in that company, not the rest of the ledger or Grace's paper account.
  const {simulation,...own}=rows
  if(needs.personal||!symbols.length)return needs.personal?own:{...rows}
  const held=(own.portfolio?.positions||[]).filter(p=>symbols.includes(p.ticker))
  if(held.length)own.portfolio={positions:held};else delete own.portfolio
  return narrow(own)
 }
 const keep=new Set(['selected','mode','profile','screenBelongsTo'])
 const add=(when,...keys)=>{if(when)for(const k of keys)keep.add(k)}
 add(needs.technical,'chart','marks','patterns','latestDaily','priceCoverage','entryPrice','alerts','thesis','quotes')
 add(needs.volume||needs.cause||needs.catalyst,'chart','latestDaily','alerts','observations','headlines')
 add(needs.valuation,'quotes','companies','latestDaily','priceCoverage')
 add(needs.statements,'companies')
 add(needs.personal,'portfolio');add(needs.paper,'simulation')
 add((needs.personal||needs.paper)&&!needs.ledger,'quotes','companies')
 add(/\b(?:thesis|decisions?|notes?|journal)\b/i.test(question),'thesis','pastDecisions')
 add(/\b(?:alerts?|briefing|notifications?)\b/i.test(question),'alerts')
 add(/\b(?:thresholds?|limits?|screen\w*|scores?)\b/i.test(question),'limits','companies')
 const out=Object.fromEntries(Object.entries(rows).filter(([k])=>keep.has(k)))
 if(!needs.technical){
  // A cause or a policy question needs the price and volume reading, not the drawings or signals.
  if(out.chart){const {interval,start,end,visibleRangeChangePct:priceChangePct}=out.chart;out.chart={interval,start,end,...(Number.isFinite(priceChangePct)&&{priceChangePct})}}
  if(out.latestDaily){const {date,asOf,c,v,rvol}=out.latestDaily;out.latestDaily={date,...(asOf&&{asOf}),c,...(needs.events&&{v,rvol})}}
 }
 return narrow(out)
}

// ---- Saved statement figures for one question
const quarterTag=f=>f.period==='point'&&f.close?' · fiscal year-end':f.fiscal?.quarter&&(f.period==='quarter'||f.period==='point')?' · fiscal Q'+f.fiscal.quarter:''
const nameOf=(p,sheet)=>p.quarter?'Q'+p.quarter+(p.year?' '+p.year:''):p.size==='year'?(p.byCalendar?'calendar year':'fiscal year')+(sheet?'-end ':' ')+p.year:p.size==='close'?'the fiscal year ended '+p.to:p.size==='day'?p.to:p.size==='month'?p.from.slice(0,7):'the period ended '+p.to
export function statementFigures(figures,question,asked,needs){
 question=everyday(question)
 const ids=new Set(metricsIn(question).flatMap(m=>m.ids)),sheet=[...ids].every(known),periods=sheet?asked.balances||balancePeriods(asked,question):asked.periods
 if(!periods.length||!ids.size)return {facts:[...new Set([...pickFacts(figures,question,16,3),...(needs.general?pickFacts(figures,''):[])])]}
 const wanted=figures.filter(f=>ids.has(f.metric)&&f.text)
 // Quarters named without a year match each saved year. Show the newest unless the question compares periods.
 const inside=periods.flatMap(p=>{const all=wanted.filter(f=>inPeriod(f,p)&&f.period!=='TTM');return p.quarter&&!p.year?[...ids].flatMap(id=>all.filter(f=>f.metric===id).slice(0,1)):all})
 // A quarter inside a year is not that year's total, unless the question asks for quarters.
 const whole=(f,p)=>p.size!=='year'||f.period!=='quarter'||/\bquarter/i.test(question)
 const missing=periods.filter(p=>!wanted.some(f=>inPeriod(f,p)&&f.period!=='TTM'&&whole(f,p))).map(p=>nameOf(p,sheet))
 // Offer the newest reported period next to a gap, labelled with its own date.
 const latest=missing.length||!inside.length?[...ids].flatMap(id=>['quarter','fiscal year','point'].flatMap(period=>wanted.filter(f=>f.metric===id&&f.period===period).slice(0,1))):[]
 const facts=[...new Set([...inside,...(asked.trailing?wanted.filter(f=>f.period==='TTM').slice(0,ids.size):[]),...latest])].slice(0,16)
 const what=[...ids].map(id=>labels[id]).filter(Boolean)
 return {facts,...(missing.length&&what.length&&{gap:what.slice(0,3).join(' and ')+' for '+[...new Set(missing)].join(' and ')+' '+(what.length>1?'are':'is')+' not in the saved filings.'})}
}
export const figureLine=f=>f.text+quarterTag(f)

// ---- Balances and changes in equity
const known=k=>balance.includes(k)&&k!=='shares'
const monthNames='jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?'
const lookupFiller=new RegExp('^(?:'+monthNames+'|fy(?:20)?\\d\\d|from|to|by|between|through|since|versus|vs|compared?|with|difference|calendar|financial|close|closing|ended|ending|previous|prior|past|most|recent(?:ly)?|completed?|full|both|each|respectively|increased?|decreased?|gr[eo]wn?|r[io]sen?|f[ae]ll(?:en)?|go|gone|went|up|down|'+/^(?:what|is|was|are|were|the|its|their|how|much|many|does|do|did|have|has|had|hold|holds|owe|owes|for|of|on|in|at|as|and|or|a|an|this|that|stock|company|give|tell|show|me|please|can|you|latest|last|current|currently|reported|total|totals|balance|balances|sheet|now|right|today|about|changes?|changed|statement|fiscal|fy|quarter|quarterly|year|annual|end|usd|dollars?|q[1-4]|(?:19|20)\d\d|\d{1,2})$/.source.slice(4,-2)+')$','i')
const money=n=>(n>0?'+':'')+amount(n)
const link=(report,ref)=>/^\d{10}-\d\d-\d{6}$/.test(ref?.accn||'')?'https://www.sec.gov/Archives/edgar/data/'+Number(report.cik)+'/'+ref.accn.replaceAll('-','')+'/'+ref.accn+'-index.html':undefined
const from=(report,ids)=>{const ref=report?.refs?.[ids?.[0]];return ref?{source:'SEC '+ref.form+' · filed '+ref.filed,...(link(report,ref)&&{url:link(report,ref)})}:{}}
// Exact balances from saved filings. A balance belongs to one date and is never read from another period.
export function balanceLookup(question,symbol,report,asked={periods:[]}){
 const found=metricsIn(question),ids=[...new Set([...found.flatMap(m=>m.ids),...(/\bcash\b/i.test(question.replace(/\bcash flows?\b/gi,' '))&&!found.some(m=>/cash/i.test(question.slice(m.start,m.end)))?['cash']:[])])]
 if(!ids.length||!ids.every(known))return
 let rest=question;for(const m of [...found].reverse())rest=rest.slice(0,m.start)+' '+rest.slice(m.end)
 rest=rest.replace(/[’']s\b/g,'').replace(/\bcash(?: and (?:cash )?equivalents)?\b/gi,' ')
 if(rest.split(/[\s?!.,:;/()&-]+/).some(w=>w&&w.toUpperCase()!==symbol&&!lookupFiller.test(w)))return
 // Every date is read from the question. One that was not understood is left to the model and its checks.
 const dates=balancePeriods(asked,question),relative=relativeYear(question),base=Number(question.match(/\b(?:since|from)\s+(?:the )?(?:end of )?(?:fiscal |calendar |FY ?)?((?:19|20)\d\d)\b/i)?.[1])
 const since=relative==='since'||base&&!dates.some(p=>p.year===base),seenYears=new Set(dates.map(p=>p.year||Number(p.to?.slice(0,4))))
 if([...question.matchAll(/\b(?:19|20)\d\d\b/g)].some(m=>!seenYears.has(Number(m[0]))&&!(since&&Number(m[0])===base))||/\bsince\b/i.test(question)&&!since)return
 const moving=since||/\b(?:chang(?:e|es|ed)|statement of|increased?|decreased?|gr[eo]wn?|r[io]sen?|f[ae]ll(?:en)?|difference|compared?|versus|vs)\b/i.test(question)||/\bfrom\b.*\bto\b/i.test(question)||/\b(?:go|gone|went) (?:up|down)\b/i.test(question),evidence=[],lines=[]
 const ends=(report?.annual||[]).map(r=>r.end).sort(),newestClose=lastClose(report),day=86400000
 const info=end=>{const fiscal=fiscalOf(end,ends.find(a=>Date.parse(a)>=Date.parse(end)-20*day)||newestClose);return {period:'point',end,fiscal,close:ends.includes(end)||fiscal?.quarter===4}}
 const close={size:'close',from:newestClose,to:newestClose}
 const periods=since?[relative==='since'?close:{size:'year',year:base}]:relative==='last'&&newestClose&&!dates.length?[close]:dates
 const missingYear=!periods.length&&(relative==='last'?'The saved filings do not include a completed fiscal year for '+symbol+'.':relative==='this'?'The current fiscal year has not closed in the saved filings.':'')
 if(missingYear)lines.push(missingYear)
 else if(periods.includes(close)){
  lines.push('The latest completed fiscal year in the saved filings ended '+newestClose+'.')
  if(Date.now()-Date.parse(newestClose)>440*day)lines.push('A later year may have ended since. Refresh SEC financials to check.')
 }
 for(const id of ids){
  const stored=[...(report?.quarter||[]),...(report?.annual||[])].filter(r=>Number.isFinite(r.d[id]?.v))
  const rows=[...new Map(stored.map(r=>[r.end,r])).values()].sort((a,b)=>b.end.localeCompare(a.end)),shown=[]
  if(!rows.length){lines.push('**'+labels[id]+'** is unavailable for '+symbol+' in saved SEC data.');continue}
  const say=(r,tag=info(r.end).close?'fiscal year-end':'')=>{
   if(shown.includes(r))return
   shown.push(r)
   const f=from(report,r.d[id].ids);evidence.push({symbol,text:labels[id]+' · '+r.end+(tag?' ('+tag+')':'')+' · '+amount(r.d[id].v),...f})
   lines.push('• '+labels[id]+' on '+r.end+(tag?' ('+tag+')':'')+' **'+amount(r.d[id].v)+'**'+(f.source?' ('+f.source.replace(/^SEC /,'')+')':'')+'.')
  }
  const within=p=>rows.filter(r=>inPeriod({metric:id,...info(r.end)},p)),found=[]
  let gaps=0,unclear=false
  for(const p of periods){
   let hits=within(p)
   if(p.size==='year'&&!p.byCalendar&&hits.length>1){unclear=true;lines.push('Fiscal '+p.year+' can mean either of these year-ends for '+symbol+'.')}
   // One date, or a quarter named without its year, means one balance.
   else if(p.size!=='year')hits=hits.sort((a,b)=>p.size==='day'?Math.abs(Date.parse(a.end)-Date.parse(p.to))-Math.abs(Date.parse(b.end)-Date.parse(p.to)):b.end.localeCompare(a.end)).slice(0,1)
   if(!hits.length){gaps++;lines.push('**'+labels[id]+'** at '+nameOf(p,true)+' is not in the saved filings.')}
   for(const r of hits.reverse())say(r)
   if(hits.length===1)found.push(hits[0])
   // "The end of 2025" can also mean December for a company with another fiscal year.
   if(p.closing)for(const r of within({...p,byCalendar:true}))if(!hits.includes(r))say(r,'calendar year-end')
  }
  if(since){say(rows[0]);if(!found.includes(rows[0]))found.push(rows[0])}
  if(!shown.length){
   const latest=rows[0]
   if(periods.length||missingYear)lines.push('The latest saved balance is from '+(info(latest.end).close?'a fiscal year-end':'a quarter, not a year-end')+'.')
   say(latest)
   if(!periods.length&&!missingYear)found.push(latest)
  }
  // A change compares the two requested ends. One requested date is compared with the period before it.
  let before,now
  if(periods.length>1||since){
   if(!moving)continue
   if(gaps||unclear||found.length<2){lines.push('The change cannot be calculated without '+(unclear?'knowing which year-ends to use':'both balances')+'.');continue}
   [before,now]=[...found].sort((a,b)=>a.end.localeCompare(b.end)).filter((r,i,all)=>!i||i===all.length-1)
  }else if(found.length&&(moving||!periods.length)){
   now=found[0]
   const annual=periods.length&&['year','close'].includes(periods[0].size)
   before=annual?rows.find(r=>{const days=(Date.parse(now.end)-Date.parse(r.end))/day;return days>=350&&days<=381}):rows.find(r=>r.end<now.end)
   if(annual&&!before)lines.push('The year-end before it is not in the saved filings, so no change is calculated.')
  }
  if(!before||before===now)continue
  say(now);say(before)
  const change=now.d[id].v-before.d[id].v
  lines.push('• Change '+(shown.length>2?'from '+before.end+' to '+now.end:'between those dates')+' **'+money(change)+'**, calculated by Grace.')
  if(id==='equity')lines.push(...equityFlows(report,symbol,before,now,change,evidence))
 }
 if(!evidence.length)return {text:lines.join('\n')+' Refresh SEC financials for '+symbol+' to check the latest filings.',evidence}
 return {text:'**'+symbol+' balance sheet** · saved SEC filings, USD\n'+lines.join('\n')+'\nA balance is the amount on one date. A flow, such as net income, covers a period.',evidence}
}
// Reported flows that cover exactly the time between two equity balances. Never estimate the rest.
function equityFlows(report,symbol,before,now,change,evidence){
 const day=86400000,year=report.annual.find(r=>r.end===now.end&&Math.abs(Date.parse(r.start)-Date.parse(before.end)-day)<=day*3),periods=year?[year]:report.quarter.filter(r=>r.end>before.end&&r.end<=now.end)
 let edge=Date.parse(before.end),whole=periods.length>0
 for(const p of periods){if(Math.abs(Date.parse(p.start)-edge-day)>day*3)whole=false;edge=Date.parse(p.end)}
 const rest='The saved filings do not itemize share issuance, other comprehensive income or reclassifications, so this is not a full statement of changes in equity.'
 if(!whole||periods.at(-1).end!==now.end)return ['• Flows between those dates are not complete in the saved filings. '+rest]
 let sum=0;const missing=[]
 const lines=[['net',1],['comp',1],['buybacks',-1],['dividends',-1]].flatMap(([id,sign])=>{
  if(periods.some(p=>!Number.isFinite(p.d[id]?.v))){missing.push(labels[id].toLowerCase());return []}
  const value=sign*periods.reduce((n,p)=>n+p.d[id].v,0);sum+=value
  evidence.push({symbol,text:labels[id]+' · '+(before.end+' to '+now.end)+' · '+amount(Math.abs(value)),...from(report,periods.at(-1).d[id].ids)})
  return ['• '+labels[id]+' over the same period **'+money(value)+'**.']
 })
 return [...lines,'• These explain '+money(sum)+' of the '+money(change)+' change, which leaves '+money(change-sum)+' unexplained.'+(missing.length?' Not found in saved data: '+missing.join(', ')+'.':''),rest]
}

// ---- Cash in an account
const cashFiller=/^(?:what|whats|is|are|was|there|how|much|many|does|do|did|have|has|hold|holds|got|the|a|an|and|or|of|in|on|at|for|to|with|within|inside|between|i|we|my|our|me|you|your|it|its|grace|cash|money|balances?|amounts?|total|accounts?|portfolios?|ledgers?|right|now|today|current|currently|latest|left|available|show|tell|give|please|can|could|compare|compared|compares|versus|vs|than|more|less|higher|lower|bigger|larger|which|difference|both|each|separately|respectively|one|not|counting|including|excluding|except|without|ignoring|outside|paper|simulat(?:ed|ion)|practice|virtual|manual|actual|real|own|personal|brokerage|trading)$/i
// A plain cash question is read from the account it names. No model is needed, and each amount keeps its own label.
export function cashLookup(question,rows,needs,{past=[],dates=accountDates(question,past)}={}){
 // A short follow-up keeps the subject of the question before it.
 const about=q=>/\b(?:cash|money|balances?)\b/i.test(q),earlier=!about(question)&&followUp.test(question)&&past.findLast(about),text=dates.past.length||dates.now?undatedText(question):question
 if(!needs?.ledger||!(/\bcash\b/i.test(question+' '+(earlier||''))||dates.past.length&&(about(question)||earlier))||text.split(/[\s?!.,:;()/&-]+/).some(w=>w&&!cashFiller.test(w.replace(/['’](?:s|ve|m|d)$/i,''))&&!((dates.past.length||dates.now||earlier)&&/^(?:as|over|fiscal|position|by|during|since|from|back|early|late|about|also|same|then|chang(?:e|ed|es)|differen(?:t|ce)|grow|grown|grew)$/i.test(w))))return
 const usd=n=>n.toLocaleString('en-US',{style:'currency',currency:'USD'}),evidence=[],lines=[],own=rows?.portfolio?.cash,paper=rows?.simulation?.cash
 if(dates.past.length&&!((!needs.personal||snapshotCovers(dates,snapshotDay(new Date().toISOString())))&&(!needs.paper||snapshotCovers(dates,snapshotDay(rows?.simulation?.asOf)))))return pastCash(question,rows,needs,dates)
 if(needs.personal){
  if(Number.isFinite(own)){lines.push('Cash in your manual ledger is **'+usd(own)+'**, from the entries you recorded.');evidence.push({symbol:'You',text:'Manual ledger · cash '+usd(own),source:'Entered by you'})}
  else lines.push('Your manual ledger has no recorded cash balance.')
 }
 if(needs.paper){
  const {day,label}=paperCheck(rows.simulation)
  if(Number.isFinite(paper)){
   lines.push('Cash in Grace’s paper account '+(day?'was **'+usd(paper)+'** at its last check on '+day:'was **'+usd(paper)+'** in the saved snapshot (check date unavailable)')+'. This is a simulation.')
   evidence.push({symbol:'Paper',text:'Paper account · cash '+usd(paper)+' · '+label,source:'Simulation only'})
  }
  else lines.push('Grace’s paper account has no saved cash balance.')
 }
 if(needs.personal&&needs.paper&&evidence.length===2)lines.push(Math.abs(own-paper)<.005?'The amounts are equal, but the accounts are separate.':'The '+(own>paper?'manual ledger':'paper account')+' holds **'+usd(Math.abs(own-paper))+'** more. The accounts are separate.')
 return {text:lines.length>1?lines.map(l=>'• '+l).join('\n'):lines[0],evidence,label:[needs.personal&&'Your portfolio ledger',needs.paper&&'Grace’s paper account'].filter(Boolean).join(' · ')}
}

// Only the present balance is saved. A request for another date says so and keeps the current amount apart.
function pastCash(question,rows,needs,dates){
 const usd=n=>n.toLocaleString('en-US',{style:'currency',currency:'USD'}),lines=[],evidence=[],check=paperCheck(rows?.simulation)
 const names=[needs.personal&&'your manual ledger',needs.paper&&'Grace’s paper account'].filter(Boolean)
 for(const name of names)lines.push('The historical cash balance in '+name+' cannot be verified. Grace saves only the current balance.')
 if(needs.personal){
  const n=rows?.portfolio?.cash
  if(Number.isFinite(n)){lines.push('Current cash in your manual ledger is **'+usd(n)+'**, from the entries you recorded.');evidence.push({symbol:'You',text:'Manual ledger · current cash '+usd(n),source:'Entered by you'})}
  else lines.push('Your manual ledger has no recorded cash balance.')
 }
 if(needs.paper){
  const n=rows?.simulation?.cash
  if(Number.isFinite(n)){
   lines.push((check.current?'Current':'Last saved')+' cash in Grace’s paper account is **'+usd(n)+'**, '+check.label+'. This is a simulation.')
   evidence.push({symbol:'Paper',text:'Paper account · '+(check.current?'current':'saved')+' cash '+usd(n)+' · '+check.label,source:'Simulation only'})
  }
  else lines.push('Grace’s paper account has no saved cash balance.')
 }
 if(dates.now||dates.past.some(t=>t.since)||/\b(?:chang\w*|compar\w*|differen\w*|than|versus|vs|more|less|higher|lower|gr[eo]w\w*)\b/i.test(question))lines.push(names.length>1?'The accounts cannot be compared on that date.':'The change cannot be calculated without both balances.')
 return {text:lines.map(l=>'• '+l).join('\n'),evidence,label:[needs.personal&&'Your portfolio ledger',needs.paper&&'Grace’s paper account'].filter(Boolean).join(' · ')}
}

// ---- Chart readings that need no model
const words={day:'daily',week:'weekly',month:'monthly',fourHour:'four-hour'}
export function missingChart(question,rows,symbols){
 const absent=symbols.filter(s=>s!==rows?.selected||!rows.chart&&!rows.latestDaily)
 const asked=question.match(/\b(weekly|monthly|daily|4[- ]?hour|four[- ]hour)\b(?=\s+(?:charts?|rsi|macd|candles?|bars?|setups?|timeframe|trend|divergence|support|resistance|signals?|patterns?))/i)?.[1].toLowerCase()
 const frame=asked&&{weekly:'week',monthly:'month',daily:'day'}[asked]||(asked?'fourHour':undefined),open=rows?.chart?.interval
 if(absent.length)return {symbols:absent,frame:frame||'day'}
 if(frame&&open&&frame!==open&&!(frame==='day'&&rows.latestDaily)&&!JSON.stringify(rows.patterns?.comparison||'').includes('"'+frame+'"'))return {symbols:[symbols[0]],frame,open}
}
export function missingChartText({symbols,frame,open},rows){
 const names=symbols.join(' and ')
 if(open)return 'The '+words[frame]+' '+names+' chart is not open, so I cannot read its signals. The open chart is '+(words[open]||open)+'. Open the '+words[frame]+' chart and ask again.'
 return 'The '+names+' chart is not open, so I have no '+names+' bars, drawings or signals to read.'+(rows?.selected&&!symbols.includes(rows.selected)?' '+rows.selected+' is open. I did not use its chart.':'')+' Open the '+names+' '+words[frame]+' chart and ask again.'
}
const times=n=>n.toFixed(2)+'×'
// The current setup in the dashboard's own words, for when a draft cannot be verified.
export function technicalLines(rows){
 const past=rows.chart?.historical&&rows.chart.endBar
 const out=[],p=rows.patterns||{},e=p.focus||p.events?.at(-1)
 const signal=p.autoAtSignal?.[0]
 const f=signal||(p.nearestAuto||[]).find(x=>x?.touch)
 if(e?.name){
  out.push(e.name+' · '+(words[p.frame]||'chart')+' · '+(e.developing?'developing, not confirmed':'confirmed '+e.knownDate)+(e.why?'. '+e.why:''))
  const level=String(p.note||'').match(/A close (?:above|below) \$[\d,.]*\d would challenge this reading\./)?.[0]
  if(level)out.push(level)
 }
 if(Number.isFinite(f?.price)){
  const when=signal?(p.focus?.knownDate||p.asOf):p.asOf
  const reaction=!f.dir?' No directional confirmation.':signal&&p.focus?.dir?f.dir===p.focus.dir?' This agrees with the signal.':' This conflicts with the signal.':''
  out.push('Fibonacci '+f.ratio+' '+String(f.kind).toLowerCase()+' at '+amount(f.price)+(when?' on '+when:'')+' · '+f.check+'.'+reaction)
 }
 const bar=rows.latestDaily||past
 if(Number.isFinite(bar?.rsi))out.push('RSI · '+bar.date+' · '+bar.rsi.toFixed(1))
 if(Number.isFinite(bar?.rvol))out.push('Volume · '+bar.date+' · '+times(bar.rvol)+' its prior 20-session average')
 return out
}

// The selected item, then the lines and zones on the open chart, at the candle they were read from.
function chartLines(chart){
 const out=[],f=chart.selected,value=v=>v.name+' · '+(Number.isFinite(v.price)?amount(v.price):v.missing||'no value')
 if(f?.kind==='indicator')for(const v of f.values||[])out.push(['Selected '+value(v)+' · '+f.date,'Open chart'])
 if(f?.kind==='drawing'){
  out.push(['Selected '+String(f.type).toLowerCase()+' · '+amount(f.from.price)+' on '+f.from.date+' to '+amount(f.to.price)+' on '+f.to.date,'Your drawing'])
  if(f.nearest)out.push([f.nearest.level+' level · '+amount(f.nearest.price),'Your drawing'])
 }
 if(f?.kind==='zone')out.push(['Selected zone · '+amount(f.low)+' to '+amount(f.high)+' · '+f.levels.map(l=>l.name).join(', ')+' · '+f.date,'Open chart'])
 for(const v of chart.lines||[])if(Number.isFinite(v.price))out.push([value(v)+' · '+chart.end,'Open chart'])
 for(const z of chart.zones||[])out.push(['Zone · '+amount(z.low)+' to '+amount(z.high)+' · '+z.levels.length+' levels · '+chart.end,'Open chart'])
 return out.slice(0,12)
}

// ---- What the reply was given
export function suppliedContext({rows={},needs,symbols,companies=[],figures={},depth,dated}){
 const label=[],evidence=[],one=symbols[0],add=(symbol,text,source,url)=>{if(evidence.length<24)evidence.push({symbol,text,...(source&&{source}),...(url&&{url})})}
 const end=list=>list.map(f=>f.end).filter(Boolean).sort().at(-1)
 if(rows.review)label.push('Saved review '+[rows.review.from,rows.review.through].filter(Boolean).join(' to '))
 if(rows.chart&&(!needs||needs.chart)&&rows.chart.start)label.push(rows.selected+' '+(words[rows.chart.interval]||'')+' chart '+rows.chart.start+' to '+rows.chart.end)
 else if(rows.latestDaily?.date&&(rows.chart||needs?.events))label.push(rows.selected+' price and volume to '+rows.latestDaily.date)
 // The last candle of a chart that is scrolled back, under its own date.
 const past=rows.chart?.historical&&rows.chart.endBar
 if(past&&(!needs||needs.chart)&&Number.isFinite(past.c))add(rows.selected,'Close · '+past.date+' · '+amount(past.c),'Open chart')
 if(rows.latestDaily&&(rows.chart||needs?.events)){
  const bar=rows.latestDaily
  if(Number.isFinite(bar.c))add(rows.selected,'Close · '+bar.date+' · '+amount(bar.c),'Yahoo daily prices')
  if(Number.isFinite(bar.rvol))add(rows.selected,'Volume · '+bar.date+' · '+times(bar.rvol)+' prior 20-session average','Yahoo daily volume')
 }
 if(needs?.chart&&rows.patterns)for(const line of technicalLines({patterns:rows.patterns}))add(rows.selected,line,'Open chart')
 if(needs?.chart&&rows.chart)for(const [text,source] of chartLines(rows.chart))add(rows.selected,text,source)
 for(const m of needs?.chart&&Array.isArray(rows.marks)?rows.marks.slice(-4):[])if(Number.isFinite(m.a?.p))add(rows.selected,'Your '+String(m.type).toLowerCase()+' · '+amount(m.a.p),'Your drawing')
 for(const {symbol,report} of companies){
  const list=figures[symbol]||[],sec=list.filter(f=>f.period!=='point'||balance.includes(f.metric)),quote=list.filter(f=>!sec.includes(f))
  if(sec.length)label.push(symbol+' SEC figures to '+end(sec))
  if(quote.length)label.push(symbol+' valuation '+end(quote))
  for(const f of list){const s=sec.includes(f)?from(report,f.ids):{source:'Saved quote and SEC inputs'};add(symbol,figureLine(f),s.source,s.url)}
 }
 const news=rows.sources?.news||[],parts=rows.sources?.filings||[]
 if(news.length||rows.headlines?.length&&(!needs||needs.events||needs.general))label.push((news.length||rows.headlines.length)+' headline'+((news.length||rows.headlines.length)>1?'s':''))
 for(const n of news)add(n.ticker,n.title,n.publisher+' · '+n.date+' · headline only',n.url)
 if(!news.length&&(!needs||needs.events||needs.general))for(const h of rows.headlines||[])add(rows.selected,String(h),'Headline only')
 if(parts.length)label.push(parts.length+' filing excerpt'+(parts.length>1?'s':''))
 for(const p of parts)add(p.ticker,p.text.slice(0,240)+(p.text.length>240?'…':''),'SEC '+p.form+' · filed '+p.date+' · excerpt',p.url)
 if(rows.portfolio?.positions||Number.isFinite(rows.portfolio?.cash)){label.push('Your portfolio ledger');add('You','Manual ledger · '+(rows.portfolio.positions?.length||0)+' positions'+(Number.isFinite(rows.portfolio.cash)?(dated?' · current cash ':' · cash ')+amount(rows.portfolio.cash):''),'Entered by you')}
 if(rows.simulation){
  label.push('Grace’s paper account')
  const check=paperCheck(rows.simulation)
  if(Number.isFinite(rows.simulation.cash))add('Paper','Paper account · '+(dated&&check.current?'current cash ':'cash ')+amount(rows.simulation.cash)+' · '+check.label,'Simulation only')
 }
 if(rows.thesis||rows.pastDecisions?.length)label.push('Your notes')
 return {symbols:symbols.length?symbols:one?[one]:[],label:label.join(' · '),evidence,depth}
}

// ---- Concise final text
const offer=/^(?:[•*-]\s*)?(?:would you like|let me know|shall i|want me to|do you want me to|feel free|if you(?:['’]d| would)? like)\b/i
const empty=new Set('a an the and or but of to in on at is are was were be been has have it its this that these those with for from by as not still also very more than so which while there their they you your i we'.split(' '))
const content=s=>new Set((s.toLowerCase().replace(/[*•]/g,' ').match(/[a-z]+(?:['’-][a-z]+)*|\d[\d,.]*\d|\d/g)||[]).filter(w=>!empty.has(w)))
// Drop closing offers and points that only repeat what was already said.
export function tidy(text,limit){
 const kept=[],seen=new Set();let opened=false
 for(const line of text.split('\n')){
  const bullet=/^\s*[•*-]\s/.test(line),said=splitSentences(line).filter(s=>!offer.test(s.trim())).join(' ')
  if(line.trim()&&!said.trim())continue
  const here=content(said),fresh=[...here].filter(w=>!seen.has(w)),numbers=[...here].filter(w=>/^\d/.test(w)),turns=/\b(?:above|below|invalidat\w*|challenge\w*|confirm\w*|conflict\w*|not|no)\b/i
  // A changed condition or a new figure always stays.
  if(bullet&&opened&&here.size&&!fresh.some(w=>/^\d/.test(w)||turns.test(w))&&(numbers.length?fresh.length<=4:fresh.length/here.size<=.2))continue
  for(const w of here)seen.add(w)
  if(said.trim())opened=true
  kept.push(line.trim()?said:line)
 }
 let out=kept.join('\n').replace(/\n{3,}/g,'\n\n').trim()||text
 if(limit){const all=out.split('\n').flatMap(l=>splitSentences(l)).map(s=>s.replace(/^\s*[•*-]\s+/,'').trim()).filter(Boolean);if(all.length>limit||/\n/.test(out))out=all.slice(0,limit).map(s=>/[.!?:…]\W*$/.test(s)?s:s+'.').join(' ')}
 return out
}
