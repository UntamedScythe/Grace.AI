// Questions about one saved financial period. The dashboard sends which company and period, never the amounts.
// Code finds the figures, the local model explains them, and every sentence is checked against that period and the one a year earlier.
import finance from './financial-facts.js'
import {figuresIn,periodsIn,inPeriod,fiscalOf,askedPeriods,splitSentences,maskFigures} from './claims.mjs'
import {resolveCompanies,findCompanies} from './companies.mjs'
import {questionNeeds} from './evidence-route.mjs'
import {refusals} from './catalyst.mjs'
import {finalReply} from './inference.mjs'
import {valuationQuestion} from './finance-skills.mjs'
import {gather,cashMoves} from './statement-evidence.mjs'
import {companyView,writeView,basis,yearsAsked,premisesIn} from './company-views.mjs'
import {brief,matchLessons} from './academy.mjs'
const {finNames,finBalances,finIntervals,finPeriodName,finAmount,finPrior,finCompare,finDelta,finReadings,finObservations,finLimit,finFocus,finRatio}=finance

// ---- The selection
const isDay=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)
// The shape is checked here and the company and period in the saved filings. Anything else in the request is ignored.
export function readSelection(value){
 const {ticker,interval,end,focus='overview',compare}=value||{}
 if(typeof ticker!=='string'||!/^[A-Z][A-Z0-9-]{0,12}$/.test(ticker)||!Object.hasOwn(finIntervals,interval)||!isDay(end)||typeof focus!=='string'||!Object.hasOwn(finFocus,focus)&&!Object.hasOwn(finNames,focus)||compare!==undefined&&!isDay(compare))throw Error('That financial selection is not valid. Choose the period again in Financials.')
 return {ticker,interval,end,focus,...(compare&&{compare})}
}
// The saved rows for a selection. A period that is no longer there is an error. The newest one never takes its place.
export function resolveSelection(selection,report){
 const {ticker,interval,end,focus,compare}=selection
 if(!report||report.ticker!==ticker)throw Error('No saved SEC financials for '+ticker+'. Refresh SEC in Financials.')
 const row=report[interval].find(r=>r.end===end)
 if(!row)throw Error('The '+finPeriodName(interval,end)+' is not in the saved '+ticker+' filings. Choose another period in Financials.')
 const prior=finPrior(report,interval,row)
 if(compare&&prior?.end!==compare)throw Error('The saved '+ticker+' filings no longer pair these two periods. Choose the period again in Financials.')
 return {...selection,report,row,prior,company:report.company,newest:row===report[interval].at(-1),label:ticker+' '+finPeriodName(interval,end),compare:key=>finCompare(report,interval,row,key,prior),focus}
}
const factFor=(s,row)=>({metric:'net',period:finIntervals[s.interval]==='trailing twelve months'?'TTM':finIntervals[s.interval],end:row.end,fiscal:fiscalOf(row.end,(s.report.annual.find(a=>Date.parse(a.end)>=Date.parse(row.end)-20*86400000)||s.report.annual.at(-1))?.end)})
// A year can also name the fiscal year a quarter or a trailing period belongs to.
const names=(s,row,p)=>!!row&&(p.size==='day'&&p.from===p.to?p.from===row.end:inPeriod(factFor(s,row),p,'TTM'))
// "In 2025" is a whole year. It fits a quarter or trailing period only when the words say which one.
const wholeYear=(s,p,text)=>p.size==='year'&&s.interval!=='annual'&&!/\b(?:quarter\w*|Q[1-4]|three months|ttm|trailing|(?:twelve|12) months|end(?:ed|ing))\b/i.test(text)
const suggest=(s,interval,row)=>row&&({interval,end:row.end,label:finPeriodName(interval,row.end)})

// ---- The question
const setAside="(?:\\b(?:not|instead of|rather than|as opposed to|other than|except(?: for)?|excluding|exclude|ignor(?:e|ing)|skip(?:ping)?|forget(?: about)?|leav(?:e|ing) out|without|never mind)|\\b(?:do not|don['’]t)\\s+(?:want|use|mean|need|show(?: me)?|include|give(?: me)?))\\s+(?:(?:using|showing|for|in|from|at|during|about|the|on|figures?|numbers?|results?|of|fiscal|trailing|quarter|year|period|three|twelve|months|ended)\\s+)*"
const setAsidePeriod=/^(?:(?:this|these)(?=\s*(?:[?.,;!)]|$))|(?:(?:this|these)\s+(?:(?:(?:currently\s+)?(?:selected|attached|shown|displayed|current|present|open))\s+)?|(latest|newest|most recent)\s+|(last|previous|prior|preceding)\s+(?=quarter)|(?:currently\s+)?(?:selected|attached|shown|displayed|current|present|open)\s+)(?:(?:fiscal|trailing)\s+)?(?:(quarter|year)|period|one|figures?|numbers?|results?|selection)\b(?:['’]s)?)/i
// "Q1 2024, not this quarter" sets a period aside. It is no longer one side of a comparison. `dropped` says the selected period was the one left out.
function leftOut(s,own){
 // "Why was it stronger in Q1 2024 but not this quarter?" still compares the two.
 const contrasts=/\bwhy\b|^\W*(?:how come|did|does|do|was|were|is|are|has|have|explain)\b/i.test(own),dates=periodsIn(own);let text=own,dropped=false
 for(const m of own.matchAll(new RegExp(setAside,'gi'))){
  if(contrasts&&/\b(?:but|and|yet|though)\s+$/i.test(own.slice(0,m.index)))continue
  const at=m.index+m[0].length,shown=own.slice(at).match(setAsidePeriod),day=dates.find(d=>d.start===at)
  if(!shown&&!day)continue
  const [,latest,previous,unit]=shown||[]
  if(day?names(s,s.row,day):latest?s.newest:!previous&&(!unit||(unit.toLowerCase()==='quarter')===(s.interval==='quarter')))dropped=true
  const end=day?day.end:at+shown[0].length;text=text.slice(0,m.index)+' '.repeat(end-m.index)+text.slice(end)
 }
 if(periodsIn(text).some(d=>names(s,s.row,d)))dropped=false
 return {text,dropped}
}
const counts=Object.fromEntries('one two three four five six seven eight nine ten eleven twelve'.split(' ').map((w,i)=>[w,i+1]))
// "Two years ago", "three quarters back" and "a few years earlier", with the distance in months when the words give one.
const agoWords=/(?<![\w.])(?:half\s+an?\s+year|an?\s+(?:year|quarter)\s+or\s+(?:two|so|more)|(?:(\d+(?:\.\d+)?|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|(?:a\s+)?couple(?:\s+of)?|(?:a\s+)?few|several|some|many)[\s-]*)?(?:(?:fiscal|full|calendar|financial)\s+)?(years?|yrs?|quarters?|qtrs?|months?))[\s-]+(?:ago|earlier|back|previously|prior|before)(?=\s*(?:[?.,;:!)]|$)|['’]s\b|\s+(?:and|or|but|in|for|was|is|with|to|than|versus|vs)\b)|\b(?:the\s+)?(year|quarter)\s+before\s+last\b/gi
function distances(text){
 return [...text.matchAll(agoWords)].map(m=>{
  const count=m[1]?.toLowerCase(),unit=(m[2]||m[3]||'').toLowerCase(),size=/^y/.test(unit)?12:/^q/.test(unit)?3:1
  const n=m[3]?2:count?/couple/.test(count)?2:/^an?$/.test(count)?1:counts[count]??Number(count):/s$/.test(unit)||!unit?NaN:1,months=n*size
  return {start:m.index,end:m.index+m[0].length,words:m[0].trim(),months:Number.isInteger(months)&&months%3===0?months:undefined}
 })
}
// The saved period that many months before the selected one.
function periodBack(s,months){
 const kind=s.interval==='annual'&&months%12?'quarter':s.interval,day=new Date(s.row.end);day.setUTCMonth(day.getUTCMonth()-months,15)
 return suggest(s,kind,s.report[kind].find(r=>Math.abs(Date.parse(r.end)-day)<25*86400000))
}

// A duration is different from a point in time. The attached pair supports
// year-over-year comparisons, but cannot stand in for an entire range.
function asksRange(text,interval){
 const span=/\b(\d+|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|several|multiple|few|multi)[ -]*(?:fiscal\s+|calendar\s+)?(years?|yrs?|quarters?|qtrs?|months?)\b(?!\s+(?:ago|back|earlier|before|prior)\b)/gi
 for(const m of text.matchAll(span)){
  const n=counts[m[1].toLowerCase()]??Number(m[1]),unit=m[2].toLowerCase()[0]
  if(n<=1||unit==='m'&&n===12&&interval==='ttm')continue
  if(n===2&&unit==='y'&&interval==='annual'&&/\bcompare\b/i.test(text)&&!/\b(?:sum|total|combined|cumulative|average)\b/i.test(text))continue
  if(/\b(?:past|last|previous|trailing|over|across|during|for|in|throughout|total|sum|combined|cumulative|average|trend|history|range|growth|cagr)\b/i.test(text)||m[0].includes('-'))return true
 }
 return false
}
// The year-earlier period can be one side of a comparison, or all that was asked. "What was it in Q1 2024?" needs that quarter's own figures.
function asksPriorOnly(s,own,dropped,yearBack=[]){
 let dates=periodsIn(own);const years=dates.filter(d=>d.size==='year'),bare=dates.filter(d=>d.quarter&&!d.year)
 // "First quarter revenue in 2024" splits one period in two.
 if(years.length===1&&bare.length===1)dates=dates.filter(d=>d!==bare[0]&&d!==years[0]).concat({...bare[0],year:years[0].year,start:years[0].start,end:years[0].end})
 const again=[...own.matchAll(new RegExp('\\b'+back+"(?:['’]s)?",'gi'))].map(m=>({start:m.index,end:m.index+m[0].length})).filter(a=>!yearBack.some(b=>a.start<b.end&&a.end>b.start)).concat(yearBack),older=dates.filter(d=>!names(s,s.row,d)&&names(s,s.prior,d))
 if(!older.length&&!again.length)return false
 if(dropped)return true
 if(dates.some(d=>names(s,s.row,d))||new RegExp('\\b(?:this|these|the selected|the attached) (?:fiscal |trailing )?(?:quarter|year|period|figures?|results?)\\b(?!\\s+'+back+')','i').test(own))return false
 // "In Q1 2024, how did it compare with a year earlier?" reaches back another year.
 if(older.length&&again.some(a=>older.every(d=>!/^[\s,(:-]*$/.test(own.slice(Math.min(a.end,d.end),Math.max(a.start,d.start))))))return true
 const first=[...older,...again].sort((a,b)=>a.start-b.start)[0],before=own.slice(0,first.start),lead='\\s+(?:(?:in|on|it was|was|the|its|for|during|at|that of|those of|fiscal|trailing|reported|quarter|year|period|twelve|months|ended)\\s+)*$'
 if(/\bcompar/i.test(own))return metricSpans(own).length>1&&!new RegExp('\\b(?:with|to|and|against|versus|vs\\.?|than)'+lead,'i').test(before)
 if(new RegExp('\\b(?:than|versus|vs\\.?|against|relative to|between|above|below)'+lead,'i').test(before))return false
 if(new RegExp('\\b(?:from|since|over|on)'+lead,'i').test(before)&&(/\b(?:chang\w*|mov(?:e[ds]?|ing)|differ\w*|better|worse)\b/i.test(before)||before.match(moveWords)))return false
 return !/\b(?:higher|lower|better|worse|greater|smaller|larger|stronger|weaker)\b/i.test(own)
}
// Decides whether the user's own words still fit the selection. A mismatch goes back to the user. It is never resolved silently.
export function questionScope(s,question,supplied,{directory,known=[]}={}){
 // The label Grace put in front of a drafted question is not something the user asked for.
 const own=(supplied&&question.includes(supplied)?question.replace(supplied,' '):question).replace(s.label+':',' ')
 if(!own.trim())return {}
 const named=resolveCompanies(own,{directory,selected:s.ticker,known:[s.ticker,...known],history:[]}),others=named.targets.filter(t=>t!==s.ticker)
 if(others.length)return {issue:'company',tickers:others,text:'Your question names '+others.join(' and ')+', but the attached figures are for '+s.label+'.'}
 // The attached company may be newer than the saved directory. Its own name is never unknown.
 named.unmatched=named.unmatched.filter(u=>!nameSpans(u,s).some(([a,b])=>a===0&&!/\w/.test(u.slice(b).replace(/\b(?:incorporated|inc|corporation|corp|company|co|ltd|limited|plc|holdings?|group)\b/gi,''))))
 if(named.unmatched.length||named.ambiguous.length)return {issue:'company',tickers:named.ambiguous.map(c=>c.ticker),text:'I could not tell which company you mean by '+(named.unmatched.length?named.unmatched:named.ambiguous.map(c=>c.ticker)).join(' or ')+'. The attached figures are for '+s.label+'.'}
 const needs=questionNeeds(own.replace(new RegExp('(?<![\\w-])'+s.ticker+'(?![\\w-])','g'),' '))
 if(needs.technical)return {issue:'chart',text:'That asks about a price chart. The attached figures are for '+s.label+'.'}
 if(needs.ledger||needs.paper||needs.personal)return {issue:'account',text:'That asks about your account. The attached figures are for '+s.label+'.'}
 if(valuationQuestion(own))return {issue:'valuation',text:'Valuation uses a share price with the latest trailing year, not '+s.label+'.'}
 const rows=s.report[s.interval],at=rows.indexOf(s.row),wrong=(text,...options)=>({issue:'period',text,options:options.filter(Boolean).filter((o,i,a)=>a.findIndex(x=>x.interval===o.interval&&x.end===o.end)===i).slice(0,3)}),sameEnd=k=>suggest(s,k,s.report[k].find(r=>r.end===s.row.end))
 const {text:kept,dropped}=leftOut(s,own),back=distances(kept),far=back.find(d=>d.months!==12)
 if(asksRange(kept,s.interval))return wrong('That asks for a range of periods. This view covers '+s.label+(s.prior?' and its year-earlier comparison':'')+'. Choose one period or ask for a year-over-year comparison. For the full range, open Statements and select the history you need.')
 const words=kept.replace(/\bcurrent (?:assets|liabilities|ratio|portion)\b/gi,' '),spans=back.reduce((t,d)=>t.slice(0,d.start)+' '.repeat(d.end-d.start)+t.slice(d.end),kept)
 const asked=askedPeriods(kept),periods=[...asked.periods,...asked.quoteDates]
 for(const p of periods)if(wholeYear(s,p,kept)||!names(s,s.row,p)&&!names(s,s.prior,p)){
  const first=p.size==='year'?'annual':s.interval,found=[first,...Object.keys(finIntervals).filter(k=>k!==first)].flatMap(k=>s.report[k].filter(r=>names({...s,interval:k},r,p)).map(r=>suggest(s,k,r)))
  return wrong('Your question names a period other than '+s.label+'.'+(found.length?'':' It is not in the saved filings.'),...found)
 }
 // The attached figures reach back one year. Any other distance is counted from the selected period and offered, never answered from it.
 if(far){
  const found=far.months&&periodBack(s,far.months)
  return wrong('Your question asks about “'+far.words+'”. '+(found?'Counted back from '+s.label+', that is the '+found.label+'.':far.months?'Counted back from '+s.label+', that period is not in the saved filings.':'Name the period you mean.')+' The attached figures are for '+s.label+'.',found)
 }
 if(asksPriorOnly(s,kept,dropped,back))return !s.prior?wrong('Your question asks about the period a year earlier. It is not in the saved filings. The attached figures are for '+s.label+'.'):wrong('Your question asks about the '+finPeriodName(s.interval,s.prior.end)+' on its own. The attached figures are for '+s.label+'.',suggest(s,s.interval,s.prior),!dropped&&s.interval==='annual'&&/\blast year\b/i.test(own)&&suggest(s,s.interval,s.row))
 if(dropped)return wrong('Your question leaves out '+s.label+', which is the attached period. Name the period you mean.',s.prior&&suggest(s,s.interval,s.prior),!s.newest&&suggest(s,s.interval,rows.at(-1)))
 if(!s.newest&&!periods.length&&/\b(?:latest|newest|most recent|right now|now|today|current(?:ly)?)\b/i.test(words))return wrong('The attached figures are for '+s.label+', which is not the latest.',suggest(s,s.interval,rows.at(-1)))
 if(/\b(?:previous|prior|preceding|last) quarter\b|\bquarter[- ]over[- ]quarter\b|\bsequential/i.test(kept)&&!/\bsame quarter\b/i.test(kept))return wrong('Grace compares '+s.label+' with the same period a year earlier.',s.interval==='quarter'&&at>0&&suggest(s,'quarter',rows[at-1]))
 if(s.interval!=='quarter'&&/\bquarter(?:ly|s|['’]s)?\b/i.test(spans)&&!/\bfour quarters\b/i.test(spans))return wrong('The attached figures are for '+s.label+', not one quarter.',sameEnd('quarter'))
 if(s.interval!=='ttm'&&/\bttm\b|\btrailing\b|\b(?:twelve|12) months\b/i.test(spans))return wrong('The attached figures are for '+s.label+', not a trailing year.',sameEnd('ttm'))
 if(s.interval!=='annual'&&/\b(?:annual(?:ly)?|full[- ]year|fiscal year|yearly)\b/i.test(spans))return wrong('The attached figures are for '+s.label+', not a fiscal year.',sameEnd('annual'),suggest(s,'annual',s.report.annual.filter(r=>r.end<=s.row.end).at(-1)))
 return {}
}
// The saved period an ordinary question is about. Without a date it is the latest fiscal year. Nothing is returned when the words name a period that is not on file.
// "Was that an improvement?" is about the year the question before it named. Words about later or about now are not.
const later=/\b(?:since|after|afterwards?|later|now|today|current(?:ly)?|latest|recent(?:ly)?|lately|still|these days|next|19\d\d|20\d\d|quarter\w*|Q[1-4]|ttm|trailing|months?)\b/i
export const periodQuestion=(question,earlier='')=>earlier&&!later.test(question)?earlier:question
export function fitPeriod(report,question){
 // "Since 2023" counts back from the latest year, and "next quarter" is not a filed one.
 question=question.replace(/\b(?:next|coming|upcoming|following)\s+(?:few\s+|two\s+|three\s+)?(?:quarter|year)s?\b/gi,' ')
 const latest=report.annual.at(-1),from=question.match(/\bsince\s+(?:the end of\s+)?(?:fiscal\s+(?:year\s+)?|FY ?)?(20\d\d)\b/i);if(from&&latest&&Number(latest.end.slice(0,4))>Number(from[1]))return {ticker:report.ticker,interval:'annual',end:latest.end,focus:'overview'}
 const {periods,quoteDates=[]}=askedPeriods(question),dates=[...periods,...quoteDates],quarterly=/\b(?:quarter(?:ly|s|['’]s)?|Q[1-4]|three months)\b/i.test(question)&&!/\bfour quarters\b/i.test(question),trailing=/\bttm\b|\btrailing\b|\b(?:twelve|12) months\b/i.test(question)
 const kinds=trailing?['ttm']:quarterly?['quarter']:dates.length?['annual','quarter','ttm']:['annual','ttm','quarter'],pick=(interval,row)=>({ticker:report.ticker,interval,end:row.end,focus:'overview'})
 for(const interval of kinds){
  const rows=report[interval];if(!rows.length)continue
  if(!dates.length)return pick(interval,rows.at(-1))
  for(const row of [...rows].reverse()){
   const s={interval,report},prior=finPrior(report,interval,row)
   if(dates.some(p=>names(s,row,p))&&dates.every(p=>!wholeYear(s,p,question)&&(names(s,row,p)||names(s,prior,p))))return pick(interval,row)
  }
 }
 // "Since 2022" counts back from the latest year.
 const last=report.annual.at(-1);if(last&&yearsAsked(question,{row:last})&&dates.every(p=>p.size==='year'))return pick('annual',last)
}
const topics=[['downside',/\b(?:risk\w*|downside|undermine\w*|wrong|concern\w*|weak\w*|worr\w*|threat\w*|challenge\w*)\b/i],['liquidity',/\b(?:liquid\w*|flexib\w*|solven\w*|debt|borrow\w*|leverage|balance sheet|afford|cash position|runway)\b/i],['conversion',/\b(?:cash|fcf|capex|capital (?:spending|expenditures?)|conver(?:t\w*|sion)|working capital)\b/i],['margins',/\b(?:margins?|profitab\w*|efficien\w*)\b/i],['growth',/\b(?:grow\w*|sales|revenue|expand\w*)\b/i]]
// A question the user typed picks its own figures. A drafted one keeps the focus it was made for.
const focusOf=(s,question,supplied)=>{const own=supplied&&question.includes(supplied)?question.replace(supplied,' '):question;const hit=topics.filter(([,re])=>re.test(own)).map(([k])=>k),only=hit.filter(k=>k!=='growth')
 // Margins already carry revenue. Any other pair of subjects needs the wider set.
 return !hit.length?s.focus:hit.length===1||hit[0]==='downside'?hit[0]:only.length===1&&only[0]==='margins'?'margins':'overview'}

// ---- Evidence
const link=(report,ref)=>/^\d{10}-\d\d-\d{6}$/.test(ref?.accn||'')?'https://www.sec.gov/Archives/edgar/data/'+Number(report.cik)+'/'+ref.accn.replaceAll('-','')+'/'+ref.accn+'-index.html':undefined
const keysFor=focus=>finNames[focus]?[...new Set([focus,...(finFocus[finBalances.includes(focus)?'liquidity':/^(?:ocf|capex|fcf|fcfMargin)$/.test(focus)?'conversion':focus.endsWith('Margin')?'margins':'growth'])])]:finFocus[focus]
const line=c=>c.name.replace(' + ',' and ').replace(' & ',' and ')+' '+finAmount(c.now,c.key)+(Number.isFinite(c.was)?' (a year earlier '+finAmount(c.was,c.key)+', change '+finDelta(c)+')':'')
export const selectionEvidence=(s,focus,also=[])=>evidenceFor(s,[...keysFor(focus),...also])
function evidenceFor(s,keys){
 return [...new Set(keys.filter(k=>finNames[k]))].map(s.compare).filter(c=>c.now!==undefined).map(c=>{
  const refs=[...new Set([...c.ids,...(c.priorIds||[])])].map(i=>s.report.refs[i]),sources=[...new Map(refs.map(r=>[r.accn,{source:'SEC '+r.form+' · filed '+r.filed,...(link(s.report,r)&&{url:link(s.report,r)})}])).values()]
  return {symbol:s.ticker,text:c.name+' · '+(c.point?'at '+c.end:finPeriodName(s.interval,c.end))+' · '+finAmount(c.now,c.key)+(Number.isFinite(c.was)?' · '+finAmount(c.was,c.key)+' '+(c.point?'at ':'for the period ended ')+c.priorEnd+' · change '+finDelta(c):' · '+c.why)+' · '+(c.note||'Reported by the company'),...sources[0],...(sources.length>1&&{more:sources.slice(1,6)})}
 })
}

// ---- Checks on the written reply
// Longer names come first. Each phrase names exactly one figure, so equal amounts under two names stay apart.
const phrases=[
 ['totalDebt',/\btotal (?:debt|borrowings?)\b|\bdebt[- ]free\b|\bno debt\b|\bnet (?:cash|debt)\b/gi],
 ['conversion',/\bcash conversion(?: ratio)?\b/gi],['currentRatio',/\bcurrent ratio\b/gi],
 ['cover',/\b(?:cash )?(?:after|less|net of) long[- ]term debt\b/gi],
 ['fcfMargin',/\b(?:free cash flow|fcf) margins?\b/gi],['grossMargin',/\bgross (?:profit )?margins?\b/gi],['operatingMargin',/\boperating (?:profit |income )?margins?\b/gi],['netMargin',/\b(?:net|profit)(?: profit| income)? margins?\b/gi],
 ['fcf',/\bfree cash flows?\b|\bfcf\b/gi],['ocf',/\boperating cash(?: flows?)?\b|\bcash (?:flows? )?(?:generated )?(?:from|by|used (?:in|by)) (?:its |the )?(?:operations|operating activities)\b|\bocf\b/gi],['invest',/\binvesting cash flows?\b/gi],['finance',/\bfinancing cash flows?\b/gi],['cashFlow',/\bcash flows?\b|\bcash (?:generation|conversion|production)\b|\bcash generated\b/gi],
 ['capex',/\bcapital (?:spending|expenditures?|investment)\b|\bcapex\b/gi],
 ['liquid',/\bcash(?: and equivalents)?,? (?:and|plus|&|\+) (?:short[- ]term|marketable) (?:investments?|securities)\b|\bliquid(?:ity| assets)\b/gi],['securities',/\bshort[- ]term investments?\b|\bmarketable securities\b/gi],
 ['debtCurrent',/\bcurrent portion of long[- ]term debt\b|\blong[- ]term debt due (?:soon|within (?:a|one) year)\b/gi],['debtNon',/\bnon-?current long[- ]term debt\b/gi],['short',/\bshort[- ]term (?:borrowings?|debt)\b/gi],['debt',/\b(?:long[- ]term )?debt\b/gi],
 ['current',/\bcurrent assets\b/gi],['due',/\bcurrent liabilities\b/gi],['assets',/\btotal assets\b/gi],['liabilities',/\b(?:total )?liabilities\b/gi],['equity',/\b(?:(?:share|stock)holders?[’'] |book )?equity\b/gi],['shares',/\b(?:common )?shares(?: outstanding)?\b|\bshare count\b/gi],
 ['receivables',/\b(?:accounts )?receivables?\b/gi],['inventory',/\binventor(?:y|ies)\b/gi],['payables',/\b(?:accounts )?payables?\b/gi],['cost',/\bcosts? of (?:sales|revenues?|goods sold)\b/gi],
 ['basicEPS',/\bbasic (?:eps|earnings per share)\b/gi],['eps',/\b(?:diluted )?(?:eps|earnings per share)\b/gi],['operating',/\boperating (?:income|profit|loss(?:es)?|earnings)\b/gi],['gross',/\bgross profit\b/gi],['net',/\bnet (?:income|profit|earnings|loss(?:es)?)\b|\bprofits?\b|\bearnings\b|\bloss(?:es)?\b/gi],
 ['interest',/\binterest expense\b/gi],['tax',/\bincome tax(?:es)?(?: expense)?\b/gi],['comp',/\b(?:share|stock)(?:[- ]based)? (?:compensation|pay)\b/gi],['research',/\bresearch (?:and|&) development\b|\bR&D\b/gi],['admin',/\bselling,? general(?:,? (?:and|&) admin\w*)?(?: (?:costs?|expenses?))?\b|\bSG&A\b(?: (?:costs?|expenses?)\b)?/gi],['buybacks',/\b(?:share )?(?:buybacks?|repurchases?)\b/gi],['dividends',/\bdividends?(?: paid)?\b/gi],
 ['capex',/\bspending\b/gi],['revenue',/\brevenues?\b|\bsales\b/gi],['profitability',/\bprofitability\b/gi],['margin',/\bmargins?\b/gi],['cash',/\bcash(?: (?:and|&)(?: cash)? equivalents)?\b/gi]
]
// "Operating and net margins" names two margins.
const shared=[[/\b(gross|operating|net|free cash flow|fcf)(?=(?:\s*,?\s*(?:and|&|or|,)\s*(?:the\s+)?(?:gross|operating|net|free cash flow|fcf))+\s+margins?\b)/gi,w=>({gross:'grossMargin',operating:'operatingMargin',net:'netMargin'})[w]||'fcfMargin'],[/\boperating(?=\s*(?:,|and|&|or)\s*free cash flows?\b)/gi,()=>'ocf'],[/\boperating(?=\s*(?:and|&)\s*net (?:income|loss)\b)/gi,()=>'operating']]
const blankFigures=text=>{let out=text;for(const f of figuresIn(text,[],true))out=out.slice(0,f.start)+' '.repeat(f.end-f.start)+out.slice(f.end);return out}
// Casual names for one figure, used only to understand a question. The checks on a reply keep to the full names.
const casual=[['net',/\b(?:did|does|do|has|have|had|was|were|much|what|it|they|company|business)\b[^?]{0,30}\bearn(?:s|ed|ing)?\b(?!\s+(?:interest|on|from|back|out|call|per|a share|each|for)\b)/i],['eps',/\b(?:earn\w*|made|makes?|profits?|income)\b[^?]{0,14}\b(?:per|a|each|for each|for every) share\b/i],['interest',/\binterest (?:burden|costs?|bill|payments?|charges?)\b|\b(?:pay\w*|paid|spend\w*|spent|costs?|much)\b[^?]{0,12}\b(?:in|on|of)? ?interest\b(?! rates?)/i],['research',/\b(?:research|r ?& ?d)\b(?: and development)?(?: (?:spending|spend|budget|costs?|bill|expenses?))?/i],['buybacks',/\b(?:buy|buys|buying|bought)\b(?: \w+){0,3} back\b[^?]{0,16}\b(?:stock|shares?)\b|\b(?:buy|buys|buying|bought) back\b[^?]{0,12}\b(?:stock|shares?)\b|\b(?:buy|buys|buying|bought)\b[^?]{0,20}\b(?:stock|shares?) back\b|\brepurchas\w*\b/i],['netMargin',/\b(?:each|every|per|a|one)\b(?: \w+){0,2} dollar\b(?: of (?:sales|revenue))?[^?]{0,20}\b(?:left|keeps?|kept|remains?|profit)\b|\b(?:keeps?|left|remains?|profit)\b[^?]{0,16}\b(?:each|every|per|a|one)\b(?: \w+){0,2} dollar\b(?: of (?:sales|revenue))?/i],['net',/\bbottom[- ]line\b|\b(?:closer|nearer|near|path|way|track)\b[^?]{0,20}\b(?:mak\w+ money|profitab\w*|(?:a )?profit|break\w* even)\b/i],['fcf',/\b(?:beyond|within) (?:its|their) means\b|\bspend\w* more than (?:it|they) (?:earns?|makes?|brings? in|takes? in)\b/i],['revenue',/\btop[- ]line\b/i],['capex',/\b(?:spend\w*|spent|invest\w*|pay\w*|paid)\b[^?]{0,20}\b(?:on|in|for) (?:new |its |more |better )*(?:equipment|machin\w+|factor(?:y|ies)|plants?|facilities|buildings?|property)\b|\bcapital (?:projects?|investments?)\b/i],['inventory',/(?<!\b(?:key|price|support|resistance|chart) )\bstock levels\b/i],['receivables',/\bcustomers?\b[^?]{0,30}\b(?:pay|pays|paying|paid|owe|owes|late)\b|\b(?:collect\w*|paid) (?:cash |money )?(?:from (?:its |their )?customers|by (?:its |their )?customers)\b/i],['comp',/\bpay\w* (?:its |their |the )?(?:staff|employees|workers|people|team) (?:in|with) (?:stock|shares|equity)\b|\b(?:stock|shares) (?:given|handed|paid|granted) (?:out )?to (?:staff|employees|workers)\b/i],['revenue',/\b(?:is|are|has|have) (?:it|they|this(?: one)?|the (?:company|business|firm))\b[^?]{0,20}\b(?:growing|shrinking|expanding|grown|shrunk)\b/i],['inventory',/\b(?:unsold|stock of|stocks of|piles? of) (?:goods|products|stock|units|items)\b/i],['comp',/\b(?:stock|share)[- ]comp\b|\bSBC\b/i],['shares',/\bdilut(?:e|es|ed|ing)\b(?! (?:eps|earnings))/i],['debt',/\b(?:who|which)\b[^?]{0,20}\bowes?\b|\b(?:it|they|company|business)\b[^?]{0,20}\bowe\b|\bhow much (?:is|are) \w+ owed\b|\bborrow(?:ing|ings|ed|s)?\b|\bleverage[d]?\b(?! ratio)|\bindebted\w*\b/i],['grossMargin',/^\W*(?:the )?gross\b(?! (?:profit|margin))/i],['operatingMargin',/^\W*(?:the )?(?:(?:gross|net) (?:or|and|vs\.?|versus) )?operating\W*$/i]]
// "Why is cash slower than profit?" compares two flows, not a flow with a balance.
const flows=/\bcash\b[^?]{0,30}\b(?:com(?:e|es|ing) in|slower|faster|behind|follow\w*|keep\w* up|match\w*|lag\w*)\b|\b(?:turn\w*|convert\w*|show\w* up) (?:in|into|as)\b[^?]{0,12}\bcash\b|\bbacked (?:up )?by\b[^?]{0,10}\bcash\b/i
// The figures a follow-up inherits. Everyday names count unless the question before it was about a lesson.
export const carriedSpans=text=>{const own=metricSpans(text),list=own.length||matchLessons(text).length?own:askedSpans(text);return cashMoves.test(text)?list.map(m=>m.key==='cash'?{...m,key:'ocf'}:m):list}
export const askedSpans=text=>{const list=namedSpans(text);return list.some(m=>m.key==='net')&&flows.test(text)?list.map(m=>m.key==='cash'?{...m,key:'ocf'}:m):list}
const namedSpans=text=>{const every=metricSpans(text),paid=text.match(casual.find(([k,re])=>k==='comp'&&re.test(text))?.[1]||/$^/),apart=['eps','interest','research','netMargin','buybacks'].flatMap(key=>{const m=text.match(casual.find(([k])=>k===key)[1]);return m?[m]:[]}),own=[paid,...apart].filter(Boolean).reduce((list,m)=>list.filter(o=>o.start<m.index||o.end>m.index+m[0].length),every),said=casual.flatMap(([key,re])=>{const m=text.match(re);return m?[{key,start:m.index,end:m.index+m[0].length}]:[]});return own.length?[...own,...said.filter(x=>['inventory','comp','receivables','eps','interest','research','netMargin','buybacks'].includes(x.key)&&!own.some(o=>o.key===x.key))].sort((a,b)=>a.start-b.start):said}
export function metricSpans(text){
 const out=[]
 for(const [re,key] of shared)for(const m of text.matchAll(re))if(!out.some(x=>m.index<x.end&&m.index+m[0].length>x.start))out.push({key:key(m[0].toLowerCase()),start:m.index,end:m.index+m[0].length})
 for(const [key,re] of phrases)for(const m of text.matchAll(re)){const start=m.index,end=start+m[0].length;if(!out.some(x=>start<x.end&&end>x.start))out.push({key,start,end,loss:/\bloss/i.test(m[0]),profit:key!=='gross'&&/\bprofits?$/i.test(m[0])})}
 return out.sort((a,b)=>a.start-b.start)
}
const up='rose|rises?|rising|increas(?:e[sd]?|ing)|grew|grow(?:s|n|ing|th)?|climb(?:s|ed|ing)?|gain(?:s|ed)?|jump(?:s|ed)?|expand(?:s|ed|ing)?|improv(?:e[sd]?|ing|ement)|higher|more|up|widen(?:s|ed|ing)?|strengthen(?:s|ed|ing)?|surg(?:e[sd]?|ing)|doubled|tripled',down='fell|falls?|falling|declin(?:e[sd]?|ing)|decreas(?:e[sd]?|ing)|drop(?:s|ped|ping)?|shr[aiu]nk\\w*|lower(?:ed|s)?|less|down|contract(?:s|ed|ion)?|narrow(?:s|ed|ing)?|weaken(?:s|ed|ing)?|reduc(?:e[sd]?|ing|tion)|slid|slipped|compress(?:ed|ion)|halved|deteriorat(?:e[sd]?|ion)'
const moveWords=new RegExp('\\b(?:('+up+')|('+down+'))\\b','gi')
const some='(?:(?:about|around|roughly|nearly|approximately|almost|just|only|over|a|an|the|its|another|by|of|some|total|\\$)\\s+)*'
const movedBefore=new RegExp('\\b(?:('+up+')|('+down+')|chang(?:e[sd]?)|differ(?:ed|ence))\\s+'+some+'$','i')
const movedAfter=new RegExp('^\\s*(?:(?:year[- ]over[- ]year|yoy|annual)\\s+)?(?:('+up+')|('+down+')|change)\\b','i')
// A number right after "fell" or "rose by" is the size of the move.
const directMove=new RegExp('\\b(?:'+up+'|'+down+')\\s+(?:(?:by|about|around|roughly|nearly|almost|just|only)\\s+)*$','i')
// "Fell less sharply than revenue" compares two moves. It says nothing about which figure is larger.
const briskly='(?:quickly|rapidly|sharply|steeply|strongly|significantly|substantially|markedly|severely|heavily)',gently='(?:slowly|modestly|slightly|gently|gradually|mildly)',pacer='(?:pace|rate|percentage|percent)'
const pacing=new RegExp('\\b(?:(faster|quicker|outpac(?:ed|es|ing)|more '+briskly+'|less '+gently+'|(?:at|by) an? (?:faster|quicker|higher|larger|greater|bigger) '+pacer+')|(slower|lagged|lags|less '+briskly+'|more '+gently+'|(?:at|by) an? (?:slower|lower|smaller) '+pacer+'))(?:\\s+than)?\\s+(?:(?:the|its)\\s+)*|(?<=\\b(?:'+up+'|'+down+')\\s+(?:by\\s+)?)(?:(more)|(less)) than\\s+(?:(?:the|its)\\s+)*','gi')
const strictlyPrior=/\b(?:from|than|versus|vs\.?|against|compared (?:to|with)|over)\s+(?:(?:about|around|roughly|nearly|the|its|a|an|net|just)\s+)*$/i
const back='(?:(?:a|one|the)\\s+)?(?:(?:twelve|12) months (?:ago|earlier|before)|year[- ](?:earlier|ago|before|prior)|(?:prior|previous|preceding|last) (?:fiscal )?(?:year|period)|(?:prior|previous)[- ]year|(?:same|comparable) (?:quarter|period|months) (?:a|one|the|last|of the) (?:year|prior|previous)(?: earlier| ago| year)?|earlier (?:year|period))'
const priorAfter=new RegExp('^[\\s,(]*(?:(?:in|for|during|at|reported|of)\\s+)*'+back+'\\b','i'),priorWords=new RegExp('\\b'+back+'\\b','i')
// "$34 million, a year earlier $32 million" gives the older amount second.
const olderNext=new RegExp('^[\\s,(]*(?:in\\s+)?'+back+'\\s+(?:(?:it\\s+)?(?:was|were|had|at|of)\\s+)?-?[$\\d]','i'),priorTo=after=>priorAfter.test(after)&&!olderNext.test(after)
// "$14 million (a year earlier $10 million)" names the period before its amount.
const priorLead=new RegExp('(?:^|[(,;:]\\s*|\\band\\s+)(?:in\\s+)?(?:the\\s+)?'+back+'[\\s,:]*(?:(?:it|this|that)\\s+)?(?:(?:was|were|had|at|of)\\s+)?$','i')
const breaks=/[;:,]\s|\s[-–—]\s|\b(?:while|but|whereas|although|though|even as|as|and|yet|despite)\b/gi
const clauseAt=(text,at)=>{const cuts=[0,...[...text.matchAll(breaks)].map(m=>m.index),text.length],i=cuts.findLastIndex(c=>c<=at);return [cuts[i],cuts[i+1]??text.length]}
const blank=(s,re)=>s.replace(re,m=>' '.repeat(m.length))
// Words that carry no claim of their own. Anything left after a causal phrase would be a business reason.
const plain=new Set('a an the its it their this that these those of in on for to from by with and or but as at than then so both each also which was were is are be been has have had did does do not no more less higher lower rose fell rise fall rises falls grew grow growth increase increased increases increasing decrease decreased decreases decline declined declines drop dropped up down change changed changes larger smaller greater stronger weaker faster slower same year years earlier prior previous period quarter fiscal annual trailing twelve months million billion thousand percent percentage points point usd dollars compared versus while against combined combination mainly mostly largely primarily partly entirely only alone company figures amount spending spent spend part reported'.split(' '))
const causal=/\b(?:because(?: of)?|due to|driven by|caused by|as a result of|resulting from|result(?:ed)? from|thanks to|owing to|attribut(?:ed|able) to|stem(?:s|med)? from|fuell?ed by|boosted by|helped by|hurt by|led by|reflect(?:s|ed|ing)?|explained by|comes? from|came from|on the back of|after (?=management|the company|customers?|it (?:lost|won|launched|opened|closed)))\b/i
const hedged=/\b(?:could|might|may|possibly|perhaps|whether|if|unknown|not (?:established|explained|disclosed|stated|say|show|give|known)|do(?:es)? not (?:say|show|give|explain|establish|identify)|cannot|can['’]t|unclear|would need|check)\b/i
// The figures each result is made of. A cause must be one of them and move the right way.
const parts={fcf:{ocf:1,capex:-1},operatingMargin:{operating:1,revenue:-1},netMargin:{net:1,revenue:-1},grossMargin:{gross:1,revenue:-1,cost:-1},fcfMargin:{fcf:1,ocf:1,capex:-1,revenue:-1},gross:{revenue:1,cost:-1},liquid:{cash:1,securities:1},cover:{liquid:1,cash:1,debt:-1}}
const versus=/\b(?:exceed(?:s|ed|ing)?|trail(?:s|ed)?|outpaced|above|below|ahead of|behind|outpaced|greater than|less than|more than|higher than|lower than|larger than|smaller than|short of)\b/i
// Two periods cannot show a record, a streak or a habit.
const streak=/\b(?:record|all[- ]time|highest|lowest|best|worst|consecutive|straight|in a row|consistent(?:ly)?|steadily|historical(?:ly)?|always|(?:several|many|few|two|three|four|five|\d+) years)\b/i
// Statements hold totals. They never mention the people, products or plans behind them.
const business=/\b(?:customers?|clients?|demand|pricing|competit\w*|suppl(?:y|ier)\w*|management|executives?|factor(?:y|ies)|plants?|facilit(?:y|ies)|headcount|hiring|layoffs?|products?|launch\w*|acquisitions?|merger|economy|inflation|tariffs?|weather|contracts?|strateg\w*|marketing|expansion|expanding|invest(?:ed|ing) in|initiatives?|restructuring|market share)\b/i
const absent=/\b(?:not|unknown|unclear|n['’]t|unavailable|missing|cannot|no (?:figure|comparable|data)|excludes?|without a|absent)\b/i
// ---- Grounding
// No list of forbidden phrases can cover every false claim, so this works the other way round. A sentence stays only when each word is
// a filed figure, a period, a direction, sign or comparison that was checked, or a word from these lists. The lists hold no claim about a company.
const words=list=>new Set(list.split(/\s+/))
const neutral=words(`a an the its it their they them this that these those there here such of in into on onto for to from by with without and or but nor as at than then so both either each also which
 what how why when where whether if is are was were be been being has have had having do does did not no yes can cannot could may might would about around roughly nearly approximately almost just only even still yet however
 although though while whereas despite because due between across within during after before beside alongside against versus vs compared comparing compare relative per overall meanwhile all any some most much other another
 year years quarter quarters quarterly month months period periods fiscal annual trailing twelve day end ended ending earlier ago one two prior previous preceding last current latest recent comparable
 company business firm issuer filing filings filed sheet statement statements figure figures data number numbers amount amounts balance balances level levels ratio total dollar dollars usd million billion trillion thousand percent percentage point points
 report reports reported reporting posted showed shows show showing shown stood came reached amounted totaled totalled represents appears appear seems seem change changes changed changing difference measure measures measured based calculated
 mainly mostly largely primarily partly entirely combination combined operations operating activities spent paid held holds define defined differently saved available`)
// What a limitation may say is missing, and what a next step may look up.
const openTopics=words(`reason reasons cause causes explain explains explained explaining explanation explanations behind underlying driver drivers detail details detailed breakdown context information more full complete picture whole outlook future performance sustainability sustainable
 continue continues persist recover trend trends timing season seasonal seasonality payment payments collection collections customer customers demand pricing price prices volume mix competition management plans plan strategy decisions decision credit undrawn facility facilities line lines leases
 commitments obligations maturity maturities terms borrowing borrowings lending needs ability capacity meet repay pay manage liquidity risk risks magnitude direction effect effects impact affect specific operational factor factors events one-time items item capital working investment investments segment segments
 geography products product units cost costs composition quality long-term short-term long short term next later beyond fully directly exactly alone separately given provided disclosed disclose stated state say says identify identified specify establish established unknown unclear unavailable missing separate
 include includes included exclude excludes lack lacks cannot determine determined judge assess understand see find note notes footnote footnotes section sections schedule table tables discussion mda check review read look examine confirm verify track growth further additional new sustain health financial strategic strategies insight efficiency conditions market potential expectations absolute exact depreciation status mentioned listed`)
// What may follow "could" or "may". These are ordinary readings of a statement, not events.
const possible=words(`reflect affect limit support ease help mean explain indicate suggest signal continue persist reverse timing seasonal seasonality payment payments collection collections slower capacity inventory building working capital needs one-off one-time temporary investment investing reinvesting
 growth opportunities flexibility equipment maintenance future new more spending constrain offset short-term long-term short long term available if funding`)
// "Over the period" is about time. "Over $7 million" is a claim, so these two words need a reason to stay.
const timeWords=/(?<!\b(?:was|were|is|are|stood|remained)\s)\b(over)(?=\s+(?:(?:the|this|that|these|those|its|both|a|an|one|two|three|four|twelve|12|same|full|entire|whole|past|last|prior|previous|selected|reported|fiscal|trailing|comparable|next|coming|several|multiple|longer|future|later)\s+)*(?:years?|quarters?|periods?|months?|time|term|year[- ](?:ago|earlier))\b)|(?<=\b(?:year|quarter|period|month)[- ])(over)(?=[- ](?:year|quarter|period|month)\b)|\b(under)(?=\s+(?:this|that|the)\s+measures?\b)/gi
const timeSpans=(text,dates)=>[...text.matchAll(timeWords)].map(m=>[m.index,m.index+m[0].length]).concat(dates.map(d=>text.slice(0,d.start).match(/(?<!\b(?:was|were|is|are|stood|remained)\s)\bover\s+(?:(?:the|fiscal|trailing|quarter|year|period|twelve|months|ended)\s+)*$/i)).filter(Boolean).map(m=>[m.index,m.index+4]))
// The words that put a figure under, over, at most, at least or just short of an amount.
const limitWords=/(?:\b(?:(just|slightly|barely)\s+)?(?:(under|below|beneath|(?:less|lower|smaller|fewer) than)|(over|above|(?:more|greater|higher|larger) than|exceed(?:s|ed|ing))|(at most|no (?:more|higher|greater) than|not more than)|(at least|no (?:less|lower|fewer) than|not less than)|(nearly|almost)|(within))|(<=|≤)|(>=|≥)|(<)|(>))\s*$/i
function limitBefore(text){
 const m=text.match(limitWords);if(!m)return
 const kind=m[2]||m[10]?'under':m[3]||m[11]?'over':m[4]||m[8]?'most':m[5]||m[9]?'least':m[6]?'near':'within'
 return {start:m.index,end:text.length,word:m[0].trim().toLowerCase(),kind,close:!!m[1]}
}
// Compares the filed figure before rounding. A size is compared without its sign.
function meets(limit,v,amount,size){
 const x=size?Math.abs(v):v,t=size?Math.abs(amount):amount,gap=Math.abs(x-t)<=Math.max(1,Math.abs(t))*1e-9?0:x-t
 return !(limit.close&&Math.abs(gap)>Math.abs(t)*.05)&&({under:gap<0,over:gap>0,most:gap<=0,least:gap>=0}[limit.kind]??false)
}
const contrast=/;|\b(?:while|but|whereas|although|though|yet|despite|however)\b/gi
const missingFrom=/\b(?:(?:filings?|statements?|figures?|data|numbers?|balances?|reports?|analysis|comparison|evidence|information|this|these|periods?|quarter|year)\s+(?:alone\s+)?(?:(?:(?:do|does|did|can|could)\s+not|don['’]t|doesn['’]t|didn['’]t|can['’]t|cannot)\s+(?:\w+ly\s+)?(?:show|say|explain|establish|identify|reveal|give|provide|state|disclose|specify|tell|describe|indicate|include|cover|capture|address|separate|report|detail|contain|list)|excludes?|omits?|lacks?)|(?:is|are|was|were|remains?)\s+(?:not\s+(?:\w+ly\s+)?(?:explained|shown|disclosed|reported|provided|available|mentioned|listed|clear|known|established|stated|given|included|specified|identified|calculated)|unknown|unclear|unavailable|missing)|cannot\s+be\s+(?:calculated|determined|explained|established|identified|compared)|no\s+(?:\w+\s+)?(?:explanations?|reasons?|details?|breakdown|information|context|comparable)|(?:statements?|figures?|filings?|data)\s+(?:do|does)\s+not\s+say)\b/i
const lookUp=/^\W*(?:next,?\s+)?(?:check|review|read|compare|look (?:at|for)|see|examine|confirm|verify|find|track)\b/i
const negated=/(?:\b(?:not|never|no longer|without|no|hardly|barely|neither)|n['’]t)\s+(?:(?!and\b|or\b|but\b)[\w-]+\s+){0,3}$/i
const priorLink=/\b(?:from|than|versus|vs\.?|against|compared (?:to|with)|relative to|over|since|between)\s+(?:(?:about|around|roughly|nearly|the|its|a|an|in|for|of|that|those|it|was|were|level|levels|fiscal|trailing|twelve|months|year|quarter|period|ended|same|at|reported|figure)\s+)*$/i
const allMargins=['grossMargin','operatingMargin','netMargin','fcfMargin']
// More of these is neither better nor worse without a reason, and the statements give none.
const mixed=['capex','debt','debtNon','debtCurrent','short','liabilities','due','cost','receivables','inventory','payables','interest','tax','comp','research','admin','buybacks','dividends','shares']
const smallMove='slight(?:ly)?|marginal(?:ly)?|modest(?:ly)?',largeMove='sharp(?:ly)?|significant(?:ly)?|substantial(?:ly)?|dramatic(?:ally)?|steep(?:ly)?|strong(?:ly)?|solid|robust'
// The words left over once checked ranges are removed, with their positions.
const loose=(text,used)=>{let rest=text;for(const [a,b] of used)rest=rest.slice(0,a)+' '.repeat(Math.max(0,b-a))+rest.slice(b);return [...rest.matchAll(/[a-z][a-z'’]*/gi)].map(m=>({at:m.index,word:m[0].toLowerCase().replace(/n['’]t$/,'').replace(/['’]s?$/,'')})).filter(w=>w.word&&w.word!=='s')}
const nameSpans=(text,s)=>{const full=String(s.company||'').replace(/[.,]/g,''),core=full.replace(/\s+(?:inc|corp|corporation|co|company|ltd|limited|llc|plc|holdings?|group|com|nv|sa|ag|the|de|new)\b.*$/i,''),first=core.split(/\s+/)[0]
 return [full,core,first.length>3?first:'',s.ticker].filter(Boolean).flatMap(n=>[...text.matchAll(new RegExp('(?<![\\w-])'+n.replace(/[^\w\s-]/g,'\\$&').replace(/\s+/g,'[\\s.,]+')+'(?![\\w-])','gi'))].filter(m=>/^[A-Z]/.test(m[0])).map(m=>[m.index,m.index+m[0].length]))}
// Returns the reason a sentence cannot stay, or nothing.
export function checkSentence(sentence,s,ctx={}){
 const text=sentence.replaceAll('**','').replace(/−/g,'-').replace(/^\s*[•*-]\s+/,'')
 // Amounts in an earlier question are masked before a model sees them. A draft that repeats the mask says nothing.
 if(/\[figure\]/i.test(text))return 'unsupported'
 const mentions=findCompanies(text,{directory:ctx.directory,selected:s.ticker,known:[s.ticker],strict:true}).found
 if(mentions.some(m=>m.symbol!==s.ticker))return 'company'
 // Periods
 const dates=periodsIn(text)
 if(dates.some(p=>wholeYear(s,p,text)||!names(s,s.row,p)&&!names(s,s.prior,p)))return 'period'
 const said=text.replace(/\bcurrent (?:assets|liabilities|ratio|portion)\b/gi,' ')
 if(!s.newest&&/\b(?:latest|newest|most recent|today|now|current(?:ly)?)\b/i.test(said))return 'period'
 if(/\b(?:previous|prior|preceding|last) quarter\b|\bquarter[- ]over[- ]quarter\b|\bsequential/i.test(text))return 'period'
 if(s.interval!=='quarter'&&/\bquarter(?:ly|s|['’]s)?\b/i.test(text)&&!/\bfour (?:\w+ )?quarters\b/i.test(text)||s.interval!=='ttm'&&/\bttm\b|\btrailing\b|\b(?:twelve|12) months\b/i.test(text)||s.interval!=='annual'&&/\b(?:annual(?:ly)?|full[- ]year|fiscal year|for the year)\b/i.test(text))return 'period'
 // Named here for a clear retry. The word check at the end would refuse these as well.
 if(/\b(?:rsi|macd|moving average|fibonacci|support level|resistance|breakout|chart pattern|bullish|bearish)\b/i.test(text))return 'chart'
 if(/\?\s*$/.test(text)||ctx.loaded&&/^\W*(?:yes|no)\b/i.test(text))return 'unsupported'
 const metrics=metricSpans(text),spent=m=>/\b(?:used|uses|using|burn(?:s|ed|ing)?|consum(?:es|ed|ing))\s+(?:(?:up|more|less|some|its|the)\s+)*$/i.test(text.slice(0,m.start))
 // Cash that is generated or used is a flow. Cash that is held is a balance.
 for(const m of metrics)if(m.key==='cash'&&/\boperations\s+(?:used|uses|burned|consumed)\s+(?:(?:about|around|roughly|nearly)\s+)?\$?[\d.,]+\s*(?:million|billion|[MB])?\s+(?:(?:of|in)\s+)?$/i.test(text.slice(0,m.start)))m.key='ocf'
  else if(m.key==='cash'&&(spent(m)||/\b(?:generat|produc)(?:e[sd]?|ing)\s+(?:(?:more|less|some|its|the|enough|any)\s+)*$/i.test(text.slice(0,m.start))))m.key='cashFlow'
 const ahead=text.search(/\b(?:will|(?:is|are) (?:going|set|likely|expected) to|should (?:recover|improve|continue|grow|rise|fall))\b/i)
 const cuts=[...text.matchAll(contrast)].map(m=>m.index),segment=at=>[cuts.filter(c=>c<=at).at(-1)??0,cuts.find(c=>c>at)??text.length]
 // Inside "whether" or after "could", nothing is asserted. "Why" and "what caused" still take the claim for granted.
 const modalAt=at=>{const [low]=segment(at),m=[...text.slice(low,at).matchAll(/\b(?:whether|if|could|may|might|possibly|perhaps)\b(?!\s+have\b)/gi)].at(-1);return m&&!/\b(?:why|what|how|reasons?|because)\b/i.test(text.slice(low+m.index,at))?m[0].toLowerCase():''}
 const open=at=>!!modalAt(at),gapAt=at=>{const [low,high]=segment(at);return missingFrom.test(text.slice(low,high))},looking=lookUp.test(text)
 if(ahead>=0&&!/\bwhether\b/i.test(text.slice(0,ahead)))return 'unsupported'
 if(metrics.some(m=>m.key==='totalDebt')||/\b(?:half|thirds?|twice|a quarter of|double the|triple the)\b/i.test(text))return 'metric'
 if(streak.test(text.replace(/\bboth (?:fiscal )?years\b/gi,' ')))return 'period'
 if(business.test(text)&&![...text.matchAll(new RegExp(business.source,'gi'))].every(m=>open(m.index)||gapAt(m.index)||looking))return 'cause'
 // The "and" inside "cash and equivalents" does not start a new clause.
 const clauseIn=(line,at)=>{const joins=[0,...[...line.matchAll(breaks)].map(m=>m.index).filter(i=>!metrics.some(m=>i>m.start&&i<m.end)),line.length],i=joins.findLastIndex(c=>c<=at);return [joins[i],joins[i+1]??line.length]}
 const value=key=>s.compare(key),known=key=>Object.hasOwn(finNames,key)
 const used=[...metrics,...dates,...mentions].map(m=>[m.start,m.end]).concat(nameSpans(text,s),timeSpans(text,dates));let made=0
 const claim=(a,b)=>{used.push([a,b]);made++},pass=(a,b)=>{used.push([a,b])},isNegated=at=>negated.test(text.slice(clauseIn(text,at)[0],at).replace(/^\W*no,/i,' '))
 // "Not available for the period ended 2024-12-31" speaks about the older period alone.
 const isOlder=m=>{const rest=text.slice(m.end,segment(m.start)[1]),near=dates.filter(d=>d.start>=m.end&&d.start<segment(m.start)[1]);return near.length?near.every(d=>!names(s,s.row,d)):new RegExp('\\b(?:in|for|during)\\s+(?:the\\s+)?'+back+'\\b','i').test(rest)}
 for(const m of metrics)if(known(m.key)){
  const c=value(m.key),after=text.slice(m.end),before=text.slice(0,m.start)
  if(c.now===undefined&&!absent.test(text)&&!open(m.start))return 'missing'
  if(/\b(?:no|zero|without(?: any)?)\s+$/i.test(before)&&!m.loss&&!m.profit&&c.now!==0)return 'figure'
  // A figure that is on file cannot be called missing.
  const of=isOlder(m)?c.was:c.now
  if(of!==undefined&&(/^\s+(?:is|are|was|were)\s+(?:not\s+(?:available|reported|shown|included|disclosed|provided|calculated|known|mentioned|listed)|unavailable|missing|unknown)\b/i.test(after)||/^\s+cannot be (?:calculated|determined)\b/i.test(after)||!m.loss&&!m.profit&&/\bnot\s+(?:include|report|provide|show|contain|cover|give|disclose|list)\s+(?:(?:the|its|any|a)\s+)*$/i.test(before)&&/^\s*(?:[.,;)]|$|(?:and|or|for|in)\b)/i.test(after)))return 'figure'
 }

 // ---- Which period a claim describes
 const flat=blankFigures(text),isBack=new RegExp('^\\s*,?\\s*(?:(?:in|for|during|at)\\s+)?'+back+'\\b','i')
 const priorDate=d=>!names(s,s.row,d)&&!priorLink.test(flat.slice(0,d.start).replace(/\s+/g,' '))
 // "In 2024, net income was..." and "A year earlier, ..." cover the words up to the next contrast.
 const opener=text.match(new RegExp('^\\W*(?:(?:in|for|during|at)\\s+)?(?:the\\s+)?(?:(?:fiscal|trailing|quarter|year|period|twelve|months|ended)\\s+)*(?:'+back+'\\b|$)\\s*,?','i'))
 const firstDate=dates.find(d=>/^\W*(?:(?:in|for|during|at)\s+)?(?:(?:the|fiscal|trailing|quarter|year|period|twelve|months|ended)\s+)*$/i.test(text.slice(0,d.start))),ledBy=firstDate?priorDate(firstDate)&&/^\s*,?/.test(text.slice(firstDate.end)):!!opener?.[0].trim()
 const led=at=>ledBy&&segment(at)[0]===0
 // Every period a state such as "a net loss" is said to cover.
 const covers=(a,b)=>{
  const [low,high]=segment(a),rest=flat.slice(b,high).replace(/^\s*(?:of|at)\s+/,' ')
  if(isBack.test(rest))return ['was']
  const near=dates.filter(d=>d.start>=low&&d.start<high&&!priorLink.test(flat.slice(0,d.start).replace(/\s+/g,' '))),out=new Set(near.map(d=>names(s,s.row,d)?'now':'was'))
  if(!near.length)out.add(led(a)||/\b(?:from|after|following)\s+(?:an?\s+)?(?:net\s+|operating\s+)?$/i.test(text.slice(low,a))||new RegExp('\\b'+back+"['’]s\\s+$",'i').test(text.slice(low,a))?'was':'now')
  if(/\b(?:still|again|another|remain\w*|continu\w*|stay\w*|both (?:fiscal )?(?:years|periods|quarters))\b/i.test(text.slice(low,high))&&out.has('now'))out.add('was')
  return [...out]
 }
 // A state holds only when it holds for every figure and period it names.
 const state=(keys,a,b,test,not=isNegated(a))=>{
  if(!keys.length)return 'missing'
  for(const k of keys)for(const when of covers(a,b)){const v=value(k)[when];if(!Number.isFinite(v))return 'missing';if(test(v)===not)return 'direction'}
  claim(a,b)
 }
 const joined=/^\s*(?:(?:of|at|\(|\))\s*)*(?:,|,?\s*(?:and|&|or|as well as))\s*(?:(?:the|its|both|all)\s+)*$/i
 // "Revenue, net income and free cash flow all rose" makes three claims.
 const groupTo=m=>{const out=[m];for(let i=metrics.indexOf(m);i>0&&joined.test(flat.slice(metrics[i-1].end,metrics[i].start));i--)out.unshift(metrics[i-1]);return out}
 const groupFrom=m=>{const out=[m];for(let i=metrics.indexOf(m)+1;i<metrics.length&&joined.test(flat.slice(metrics[i-1].end,metrics[i].start))&&!new RegExp('^\\s*(?:(?:both|all|also)\\s+)*(?:'+up+'|'+down+'|was|were|did|is|are)\\b','i').test(text.slice(metrics[i].end));i++)out.push(metrics[i]);return out}
 // A bare "margins" or "cash flow" speaks for every figure of that kind, so all of them have to agree.
 const spared=metrics.filter(m=>/\b(?:except(?: for)?|excluding|apart from|other than|aside from)\s+(?:the\s+)?$/i.test(text.slice(0,m.start)))
 const every=m=>(m.key==='profitability'?['grossMargin','operatingMargin','netMargin'].filter(k=>value(k).now!==undefined):m.key==='margin'?m.like&&!/s$/i.test(text.slice(m.start,m.end))?[m.like]:allMargins:m.key==='cashFlow'?['ocf','fcf']:known(m.key)?[m.key]:[]).filter(k=>m.key!=='margin'&&m.key!=='cashFlow'||value(k).now!==undefined&&!spared.some(x=>x.key===k))
 for(const x of spared){const m=text.slice(0,x.start).match(/\b(?:except(?: for)?|excluding|apart from|other than|aside from)\s+(?:the\s+)?$/i);pass(m.index,x.start)}
 const own=metrics.filter(m=>!spared.includes(m))
 // A bare "margin" or "cash flow" beside an amount takes its meaning from the specific one already named.
 for(const m of metrics)if(m.key==='margin'||m.key==='cashFlow'){const like=[...new Set([...metrics.filter(x=>x.start<m.start).map(x=>x.key),ctx.metric].filter(k=>m.key==='margin'?k?.endsWith('Margin'):['ocf','fcf','invest','finance'].includes(k)))];if(like.length)m.like=like.at(-1)}
 const nameOf=m=>m?.like||m?.key

 // ---- Words that state a sign
 // "The business is growing" is a statement about revenue. A loss does not make it false.
 const subject=[s.ticker,'business','company','firm',...(!ctx.metric||ctx.metric==='revenue'?['it']:[])].map(w=>w.replace(/[^\w-]/g,'')).join('|'),expand=text.match(new RegExp('\\b(?:'+subject+')\\s+(?:(?:is|was|has|have|been|did|does|still|also|clearly)\\s+)*(?:(not|no longer|never|isn[\'’]t|wasn[\'’]t|didn[\'’]t|hasn[\'’]t)\\s+)?(?:(?:been|\\w+ly)\\s+)*(?:(grow(?:ing|n|s)?|grew|expanding)|(shrinking|shrank|shrunk|contracting))\\b(?!\\s+(?:its|their|the)\\b)','i'))
 if(expand){
  const end=expand.index+expand[0].length
  if(!open(end-1)){
   const move=value('revenue').change,want=!!expand[1]!==!!expand[3]
   if(!Number.isFinite(move))return 'missing'
   if(want?move>0:move<=0)return 'direction'
   if(covers(expand.index,end).includes('was'))return 'period'
  }
  claim(expand.index,end)
 }
 for(const m of metrics)if((m.loss||m.profit)&&known(m.key)&&!/^\s*(?:margin|per share)/i.test(text.slice(m.end))){
  const wrong=state([m.key],m.start,m.end,v=>m.loss?v<0:v>0);if(wrong)return wrong
  if(m.loss&&/\b(?:widen|narrow|bigger|larger|smaller)/i.test(text)&&!(value(m.key).was<0))return 'direction'
 }
 for(const [re,test,keys] of [
  [/\b(?:loses|losing|lost)\s+(?:some\s+)?money\b/gi,v=>v<0,['net']],[/\b(?:(?:makes|making|made|earns|earning|earned)\s+(?:some\s+)?money|turned a (?:net )?profit)\b/gi,v=>v>0,['net']],
  [/\b(?:(?:remain(?:s|ed)|stay(?:s|ed)) )?(?:unprofitable|loss[- ]making)\b/gi,v=>v<0,['net']],[/\b(?:(?:remain(?:s|ed)|stay(?:s|ed)) )?(?:profitable|in profit)\b/gi,v=>v>0,['net']]])for(const m of text.matchAll(re)){
   const wrong=state(keys,m.index,m.index+m[0].length,test);if(wrong)return wrong
  }
 // "Turned profitable" and "swung to a loss" need the opposite sign a year earlier.
 for(const m of text.matchAll(/\b(?:(?:swung|turned|returned|moved|went|switched)\s+(?:back\s+)?(?:from\s+(?:an?\s+)?(?:net\s+)?(?:loss|profit)\s+)?(?:(?:in)?to\s+)?(?:an?\s+)?|became\s+)(?:net\s+)?(loss|profit|unprofitable|profitable|profitability)\b/gi)){
  if(/^turned a (?:net )?profit$/i.test(m[0]))continue
  const {now,was}=value('net'),want=/^(?:loss|unprof)/i.test(m[1])?-1:1
  if(!Number.isFinite(was))return 'missing'
  if(Math.sign(now)!==want||Math.sign(was)===want)return 'direction'
  claim(m.index,m.index+m[0].length)
 }
 for(const m of text.matchAll(/\b(?:(turned |became |went )|remain(?:s|ed)? |stay(?:s|ed)? )?(negative|positive)\b/gi)){
  const end=m.index+m[0].length,next=own.find(x=>/^\s+$/.test(text.slice(end,x.start))),last=own.filter(x=>x.end<=m.index).at(-1),list=next?groupFrom(next):last?groupTo(last):[],want=/negative/i.test(m[2])?-1:1
  if(!list.length)continue
  if(open(m.index)){pass(m.index,end);continue}
  const keys=list.flatMap(every),wrong=state(keys,m.index,end,v=>Math.sign(v)===want);if(wrong)return wrong
  if(m[1]&&keys.some(k=>!(Math.sign(value(k).was)===-want)))return 'direction'
 }
 // Cash that was generated is positive, and cash that was used or burned is negative.
 for(const m of text.matchAll(/\b(?:(generat(?:e[sd]?|ing)|produc(?:e[sd]?|ing))|(used|uses|using|burn(?:s|ed|ing)?|consum(?:e[sd]?|ing)))\b/gi)){
  const end=m.index+m[0].length;if(metrics.some(x=>m.index<x.end&&end>x.start))continue
  const thing=own.find(x=>x.start>=end&&/^\s*(?:(?:of|in|less|more|lower|higher|positive|negative|the|its|some|any|about|enough|over|under|above|below|than|at|least|most|nearly|almost)\s+)*$/i.test(flat.slice(end,x.start)))
  if(!thing)continue
  if(open(m.index)){pass(m.index,end);continue}
  const keys=thing.key==='cash'?['ocf','fcf'].filter(k=>value(k).now!==undefined):groupFrom(thing).flatMap(every)
  // "Positive" and "negative" were checked above.
  const wrong=/\b(?:positive|negative)\s+$/i.test(flat.slice(end,thing.start))?claim(m.index,end):state(keys,m.index,end,v=>m[1]?v>0:v<0);if(wrong)return wrong
 }
 // Profit is backed by cash, or turns into it, when operating cash covers it.
 for(const m of text.matchAll(/\bbacked by (?:operating )?cash(?: flow)?\b|\b(?:turn(?:s|ed|ing)?|convert(?:s|ed|ing)?)\s+(?:(?:about|its)\s+)?(?:[^;]{0,45}?\s)?into\b/gi)){
  const end=m.index+m[0].length;if(m[0].startsWith('turn')&&!own.some(x=>['ocf','cash','cashFlow'].includes(x.key)&&x.start>=end))continue
  if(open(m.index)){pass(m.index,end);continue}
  const [profit,cash]=[value('net').now,value('ocf').now]
  if(!Number.isFinite(profit)||!Number.isFinite(cash))return 'missing'
  if(!(profit>0)||cash>=profit===isNegated(m.index))return 'direction'
  claim(m.index,m.index+(m[0].match(/^\w+/)[0].length));if(/^backed/i.test(m[0]))claim(m.index,end)
 }

 // ---- Amounts
 const found=figuresIn(text,[],true),list=found.filter(f=>!(f.kind==='number'&&Number.isInteger(f.n)&&f.n<=20&&!/\./.test(text.slice(f.start,f.end))&&!/\$\s*$/.test(text.slice(0,f.start))))
 if(found.some(f=>!list.includes(f)&&directMove.test(text.slice(0,f.start))))return 'unit'
 const single=s.report?new Map([['conversion',row=>finRatio(row?.d.ocf?.v,row?.d.net?.v)],['currentRatio',row=>finRatio(row?.d.current?.v,row?.d.due?.v)],['cashDebt',row=>finRatio(row?.d.liquid?.v,row?.d.debt?.v)]]):new Map()
 // Bind each figure to one name, then to the period it is said to describe.
 const bound=[],each=/\brespectively\b/i.test(text)&&metrics.length===list.length
 if(each)pass(text.search(/\brespectively\b/i),text.search(/\brespectively\b/i)+12)
 for(const [i,f] of list.entries()){
  if(f.foreign)return 'unit'
  const after=text.slice(f.end),from=list[i-1]?.end??0;let before=text.slice(0,f.start),limit=limitBefore(before)
  // "$7 million, under $12 million a year earlier" and "lower than $12 million a year earlier" compare two periods. They set no limit.
  if(limit&&/than$|^(?:over|above|under|below|beneath)$/.test(limit.word)){
   const last=bound.at(-1),clear=/^(?:lower|higher|greater|smaller|larger)/.test(limit.word),older=priorTo(after)&&!/^[\s,]*\(/.test(after),date=dates.find(d=>d.start>=f.end&&/^\s*(?:(?:in|for|during|at|the|fiscal|trailing|quarter|year|period|ended)\s+)*$/i.test(text.slice(f.end,d.start)))
   if((older||date&&!names(s,s.row,date))&&(older&&clear||last?.role==='now'||last?.role==='change'&&limit.word==='over')){
    if(!/than$/.test(limit.word)){
     const c=value(last.key)
     if(last.role==='now'&&!(Number.isFinite(c.was)&&meets(limit,c.now,c.was,c.now<0&&f.value>=0)))return 'direction'
     claim(limit.start,limit.end);before=before.slice(0,limit.start)+' '.repeat(limit.end-limit.start)
    }
    limit=undefined
   }
  }
  if(limit?.kind==='within')return 'figure'
  if(limit){claim(limit.start,limit.end);before=before.slice(0,limit.start)+' '.repeat(limit.end-limit.start)}
  // An amount after a limit is tested against the filed figure. Any other amount has to be that figure.
  const holds=(v,size,exact)=>limit&&limit.kind!=='near'?meets(limit,v,f.value,size):exact(v)&&!(limit&&!meets({kind:'under'},v,f.value,true))
  if(/\bnot\s+(?:\w+\s+)?$/i.test(before))return 'figure'
  claim(f.start,f.end)
  const stated=after.match(new RegExp('^\\s*(?:'+up+'|'+down+'|change)?\\s*(?:(?:of|in|for|from|as)\\s+)?(?:(?:the|its|total|additional|extra)\\s+)*','i'))[0].length,next=metrics.find(m=>m.start===f.end+stated||m.start===f.end+1)
  // "Operating cash flow exceeded net income by $1 million" states a difference between two figures.
  if(f.kind==='money'&&/\bby\s+(?:about |around |roughly |nearly )?$/i.test(before)){
   const pair=metrics.filter(m=>m.end<=f.start).slice(-2)
   if(pair.length===2&&versus.test(text.slice(pair[0].end,pair[1].start))){
    const [a,b]=pair.map(m=>known(m.key)?value(m.key).now:undefined)
    if(!Number.isFinite(a)||!Number.isFinite(b))return 'missing'
    if(!holds(a-b,true,d=>Math.abs(Math.abs(d)-Math.abs(f.value))<=f.step+1))return 'figure'
    bound.push({key:pair[0].key,role:'gap'});continue
   }
  }
  const [low]=clauseIn(text,f.start),prev=metrics.filter(m=>m.end<=f.start).at(-1)
  // "Revenue was $5 million, $4 million of operating cash" binds forward only when the words after the figure say so.
  const forward=next&&/^\s*(?:of|in|for|more|less|higher|lower|additional|extra|increase|decrease|decline|drop|rise|fall|reduction)\b/i.test(after)||next&&!prev
  const m=each?metrics[i]:forward?next:prev||metrics.find(x=>x.start>=f.end&&x.start-f.end<40)
  const share=f.kind==='percent'&&/^\s*of (?:its |total )?(?:revenues?|sales)\b/i.test(after)
  let key=nameOf(m)||(/\b(?:it|this|that)\b/i.test(before)?ctx.metric:undefined)
  if(share)key={net:'netMargin',operating:'operatingMargin',gross:'grossMargin',fcf:'fcfMargin'}[key]
  if(f.kind==='multiple'){
   // 1.33 times as much is not "more by 1.33 times".
   if(/\bby\s+(?:about |around |roughly |nearly )?$/i.test(before)||directMove.test(before))return 'figure'
   const pair=[...new Set(metrics.map(x=>x.key))],read=key==='conversion'||pair.includes('ocf')&&pair.includes('net')?'conversion':key==='currentRatio'||pair.includes('current')&&pair.includes('due')?'currentRatio':pair.includes('liquid')&&pair.includes('debt')?'cashDebt':null
   if(!read)return 'metric'
   const wasPrior=strictlyPrior.test(before.slice(from))&&i>0||priorTo(after)||led(f.start),v=single.get(read)(wasPrior?s.prior:s.row)
   if(!Number.isFinite(v)||!holds(v,false,x=>Math.abs(x-f.value)<=f.step+1e-9))return 'figure'
   // "Net income was 1.07× operating cash" turns the ratio over.
   const top=metrics.filter(x=>x.end<=f.start&&({conversion:['ocf','net'],currentRatio:['current','due'],cashDebt:['liquid','debt']})[read].includes(x.key)).at(-1)?.key
   if(top==={conversion:'net',currentRatio:'due',cashDebt:'debt'}[read]&&metrics.some(x=>x.start>=f.end&&x.key!==top))return 'figure'
   bound.push({key:read,role:'level'});continue
  }
  if(!key||!known(key))return 'metric'
  // "$36 million above net income" and "67% above net income" give the size of a gap between two figures, not a level or a yearly change.
  // With a comma, "$90 million, above net income", the amount is a level and the comparison is checked below.
  const past=after.match(/^\s+(?:(above|over|ahead of|(?:more|higher|greater|larger) than)|(below|under|behind|short of|(?:less|lower|smaller) than))\s+(?:(?:the|its|reported)\s+)*/i),other=past&&metrics.find(x=>x.start===f.end+past[0].length)
  if(other&&m?.end<=f.start&&other.key!==key&&known(other.key)&&!limit){
   const [a,b]=[value(key).now,value(other.key).now],gap=f.kind==='percent'?100*(a/b-1):a-b
   if(!Number.isFinite(a)||!Number.isFinite(b)||f.kind==='percent'&&!(b>0))return 'missing'
   if(f.kind==='percent'&&value(key).unit!==value(other.key).unit||movedBefore.test(before)||Math.abs(Math.abs(gap)-Math.abs(f.value))>f.step+Math.abs(gap)*1e-9)return 'figure'
   if(past[1]?gap<=0:gap>=0)return 'direction'
   bound.push({key,role:'gap'});continue
  }
  // A single amount applies to the whole noun list. With "respectively"
  // the amounts have already been paired in order. Stop at an earlier amount.
  const group=each||!m?[]:m.end<=f.start?groupTo(m):list.length===1?groupFrom(m):[]
  const shared=group.filter(x=>x!==m&&x.start>=from).flatMap(every)
  const c=value(key)
  if(c.now===undefined)return 'missing'
  // "Rose above $13 million" gives the level it passed. "Rose over $4 million" gives the change.
  const crossed=!!limit&&/^(?:just |slightly |barely )?(?:under|below|beneath|above)$/.test(limit.word)&&!/\bby\s+$/i.test(before)&&movedBefore.test(before)
  const moved=crossed?null:(each?before.replace(/\s*-?\$?[\d.,]+\s*(?:%|percentage points?|points?|pp|thousand|million|billion|trillion|[KMBT]\b)?\s*(?:,|and)\s*$/i,' '):before.slice(from)).replace(/\+\s*$/,'').match(movedBefore),tail=/\bto\s+(?:about |around |roughly |nearly |just )?$/i.test(before)?null:/^\s*(?:\w+ed|rose|fell|grew|slid|shrank)\b/i.test(after)?null:after.match(movedAfter),points=/pp|point/i.test(text.slice(f.start,f.end)),paced=f.kind==='percent'&&!key.endsWith('Margin')&&m?.end<=f.start&&/\b(?:faster|slower|(?:more|less) \w+ly) than\s+(?:the\s+|its\s+)?$/i.test(text.slice(0,m.start))&&/^\s*(?:growth\s+)?(?:at|of)\s+$/i.test(text.slice(m.end,f.start)),change=!!(moved||tail)||points||paced
  const clause=clauseIn(text,f.start),dated=dates.filter(d=>d.start>=clause[0]&&d.start<clause[1]).sort((a,b)=>Math.min(Math.abs(a.start-f.end),Math.abs(f.start-a.end))-Math.min(Math.abs(b.start-f.end),Math.abs(f.start-b.end)))[0]
  const wasPrior=priorTo(after)&&!/^[\s,]*\(/.test(after)||priorLead.test(before.slice(from))||strictlyPrior.test(before.slice(from))&&(!i||bound.at(-1)?.key===key||/\bfrom\s+(?:\w+\s+)?$/i.test(before.slice(from)))||priorWords.test(text.slice(...clause))&&!list.some((g,j)=>j!==i&&g.start>=clause[0]&&g.end<=clause[1])||(dated?!names(s,s.row,dated):led(f.start)&&!/\b(?:to|with|by|than|against|versus)\s+$/i.test(before))
  // "Rose $4 million (40%)" and "rose $4 million, or 40%" give one change twice. "Revenue growth was 12%" names the change first.
  const again=f.kind==='percent'&&!key.endsWith('Margin')&&!moved&&!tail&&(bound.at(-1)?.key===key&&bound.at(-1).role==='change'&&/^\s*,?\s*\(?\s*(?:or\s+|about\s+|a\s+)*$/i.test(before.slice(from))?bound.at(-1):[...before.slice(low).matchAll(moveWords)].map(x=>({sign:x[1]?1:-1})).at(-1))
  const same=(v,n=Math.abs(f.value))=>Number.isFinite(v)&&Math.abs(Math.abs(v)-n)<=f.step+Math.abs(v)*1e-9&&!(f.scaled&&Math.abs(Math.abs(v)-n)>Math.abs(v)*.06)
  if(key.endsWith('Margin')!==(f.kind==='percent')&&!(f.kind==='percent'&&(change||again)&&!points)&&!(each&&key.endsWith('Margin')&&moved))return 'unit'
  if(f.kind==='number'&&key!=='shares'&&!each||f.kind==='money'&&key==='shares')return 'unit'
  if((change||again)&&!(wasPrior&&!moved&&!tail&&!again)){
   const sign=again?again.sign:paced?1:(moved?.[1]||tail?.[1])?1:(moved?.[2]||tail?.[2])?-1:f.value<0?-1:/\+\s*\$?$/.test(before)||text[f.start]==='+'?1:0,want=points||key.endsWith('Margin')?c.change:f.kind==='percent'?c.pct:c.change
   // A margin that moves from 12% to 15% rose 3 points, not 3%.
   if(!each&&points!==(key.endsWith('Margin'))||each&&key.endsWith('Margin')&&!/\bpoints?\b|\bpp\b/i.test(text))return 'unit'
   if(!Number.isFinite(want))return 'missing'
   if(!holds(want,true,same))return 'figure'
   for(const k of shared){
    if(points!==k.endsWith('Margin')||f.kind==='money'&&k==='shares')return 'unit'
    const delta=f.kind==='percent'&&!points?value(k).pct:value(k).change
    if(!Number.isFinite(delta)||!holds(delta,true,same))return 'figure'
    if(sign&&Math.sign(delta)!==sign)return 'direction'
   }
   const loss=m?.loss&&c.now<0
   if(sign&&Math.sign(want)!==(loss?-sign:sign))return 'direction'
   bound.push({key,role:'change',sign});continue
  }
  const v=wasPrior?c.was:c.now
  if(wasPrior&&!Number.isFinite(c.was))return 'missing'
  for(const k of [key,...shared]){
   const other=value(k),x=wasPrior?other.was:other.now
   if(other.unit!==c.unit)return 'unit'
   if(!Number.isFinite(x)||!holds(x,f.value>=0&&x<0,same))return 'figure'
   if(!limit&&x!==0&&Math.sign(x)!==Math.sign(v))return 'direction'
   if(crossed&&!(Number.isFinite(other.was)&&!meets(limit,other.was,f.value,f.value>=0&&other.was<0)))return 'figure'
  }
  const negative=f.value<0||m?.loss||/\b(?:loss(?:es)?|negative|outflows?|used|burn(?:ed)?|deficit|minus)\b[^,;]*$/i.test(before.slice(from))&&!/\bnot\b/i.test(before.slice(from))
  if(v!==0&&(v<0)!==negative&&key!=='capex')return 'direction'
  if(key==='capex'&&f.value<0)return 'direction'
  bound.push({key,role:wasPrior?'prior':'now',limit})
 }
 // "From $14 million to $10 million" turns the comparison around even when both amounts are right.
 for(let i=1;i<list.length;i++){
  const a=bound[i-1],b=bound[i],gap=text.slice(list[i-1].end,list[i].start)
  if(a.key===b.key&&/^\s*to\s+(?:\w+\s+)?$/i.test(gap)&&a.role!=='change'&&!(a.role==='prior'&&b.role==='now')&&value(a.key).was!==value(a.key).now)return 'direction'
 }

 // "Over the $10 million a year earlier" points at the older amount.
 for(const [i,f] of list.entries())if(bound[i]?.role==='prior'){const m=text.slice(0,f.start).match(/\bover\s+(?:(?:the|its|a|an|about|around|roughly)\s+)+$/i);if(m)pass(m.index,m.index+4)}

 // ---- Comparisons
 let stated=text;const settle=(a,b)=>{claim(a,b);stated=stated.slice(0,a)+' '.repeat(b-a)+stated.slice(b)}
 // "Higher than a year earlier" compares one figure with itself.
 for(const m of text.matchAll(/\b(?:(higher|greater|larger|more|above|stronger|up|(?<=\b(?:was|were|is|are|stood|remained)\s)over)|(lower|smaller|less|below|weaker|down|(?<=\b(?:was|were|is|are|stood|remained)\s)under))(?:\s+(?:than|from|on))?\s+(?:(?:in|it was|the|its|for|during|that of)\s+)*/gi)){
  const end=m.index+m[0].length,rest=text.slice(end),old=rest.match(new RegExp('^'+back+'\\b','i'))
  if(!old&&!dates.some(d=>d.start===end&&!names(s,s.row,d)))continue
  const past=own.filter(x=>x.end<=m.index),last=past.filter(x=>x.start>=segment(m.index)[0]).at(-1)||(/^\W*(?:(?:but|yet|though|although|still|was|were|is|are|also|it)\W+)*$/i.test(text.slice(segment(m.index)[0],m.index))?past.at(-1):undefined),after=own.find(x=>x.start>=end),list=last?groupTo(last):after?[after]:[],keys=list.length?list.flatMap(every):ctx.metric?[ctx.metric]:[],not=isNegated(m.index)
  if(!keys.length)return 'unsupported'
  if(/^(?:stronger|weaker)/i.test(m[0])&&keys.some(k=>mixed.includes(k)))return 'unsupported'
  for(const k of keys){const c=value(k),sign=(m[1]?1:-1)*(list.some(x=>x.loss)&&c.now<0?-1:1);if(!Number.isFinite(c.change))return 'missing';if((Math.sign(c.change)===sign)===not)return 'direction'}
  settle(m.index,end)
 }
 // "Worse than $18 million a year earlier" gives the older amount.
 for(const m of text.matchAll(/\b(?:(higher|greater|larger|more|better|stronger)|(lower|smaller|less|worse|weaker)) than\s+(?:(?:the|its)\s+)?(?=[-$\d])/gi)){
  const b=bound[list.findIndex(f=>f.start>=m.index&&f.start<=m.index+m[0].length+1)]
  if(b?.role!=='prior'||b.limit||/^(?:better|worse|stronger|weaker)/i.test(m[0])&&mixed.includes(b.key))continue
  const c=value(b.key),loss=metrics.some(x=>x.loss&&x.key===b.key)&&c.now<0&&!/^(?:better|worse)/i.test(m[0])
  if((Math.sign(c.change)===(m[1]?1:-1)*(loss?-1:1))===isNegated(m.index))return 'direction'
  settle(m.index,m.index+m[0].length)
 }
 // Compares the size of two moves. Every figure named on either side has to fit.
 const target=x=>/\b(?:than|outpac\w+|lagged)\s+(?:(?:the|its)\s+)*$/i.test(text.slice(0,x.start))
 for(const m of text.matchAll(pacing)){
  const end=m.index+m[0].length,a=own.filter(x=>x.end<=m.index).at(-1),b=own.find(x=>x.start>=end&&/^(?:(?:the|its|a|an|in|of|for|-?[\d.,]+%|growth|rise|increase|gain|fall|decline|drop|decrease)\s+)*$/i.test(text.slice(end,x.start)))
  if(new RegExp('^'+back+'\\b','i').test(text.slice(end)))return 'period'
  if(!a||!b||!known(a.key)||!known(b.key))continue
  const faster=!!(m[1]||m[3]),bare=!!(m[3]||m[4]),not=isNegated(m.index),fell=new RegExp('\\b(?:'+down+')\\b','i').test(text.slice(a.end,m.index))
  for(const k of groupTo(a).filter(x=>x===a||!target(x)).flatMap(every))for(const t of groupFrom(b).filter(x=>x===b||!/^\s+(?:faster|slower|quicker|more|less|at|by)\b/i.test(text.slice(x.end))).flatMap(every)){
   if(k===t)continue
   const [p,q]=[value(k),value(t)],margins=[k,t].filter(x=>x.endsWith('Margin')).length;if(margins===1)return 'unit'
   const [x,y]=margins?[p.change,q.change]:[p.pct,q.pct]
   if(!Number.isFinite(x)||!Number.isFinite(y))return 'missing'
   // "Outpaced" says that the first figure moved.
   if(faster&&!x&&y<0)return 'direction'
   // Something that rose did not fall less. The two have to move the same way when the sentence says they fell.
   if((fell||bare)&&x<0!==y<0)return 'direction'
   if(((faster?1:-1)*(x<0&&y<0?-1:1)*Math.sign(x-y)>0)===not)return 'direction'
   // Without "sharply" or "faster", dollars and percent have to agree.
   if(bare&&(Math.sign(Math.abs(p.change)-Math.abs(q.change))===(faster?1:-1))===not)return 'direction'
  }
  settle(m.index,end)
 }
 // "Operating cash exceeded net income" compares two figures from the same period.
 for(const m of text.matchAll(/\b(?:(exceed(?:s|ed|ing)?|covers?|covered|(?:was|were|is|are|stood|remained)?\s*(?:above|more than|greater than|higher than|larger than|ahead of|over))|(trail(?:s|ed|ing)?|(?:fell |falls )?short of|(?:was|were|is|are|stood|remained)?\s*(?:below|less than|lower than|smaller than|behind|under)))\s+(?:the\s+|its\s+|reported\s+)*/gi)){
  const a=own.filter(x=>x.end<=m.index).at(-1),b=own.find(x=>x.start===m.index+m[0].length)
  if(!a||!b||a.key===b.key||used.some(([x,y])=>x<=m.index+m[0].search(/\S/)&&y>=m.index+m[0].length))continue
  const not=isNegated(m.index+m[0].search(/\S/)),to=every(b);if(to.length!==1)return 'metric'
  for(const k of groupTo(a).flatMap(every))for(const when of covers(b.start,b.end)){
   const [x,y]=[value(k)[when],value(to[0])[when]]
   if(!Number.isFinite(x)||!Number.isFinite(y))return 'missing'
   if((m[1]?x>y:x<y)===not)return 'direction'
  }
  settle(m.index,m.index+m[0].length)
 }

 // ---- Directions stated in words
 for(const m of stated.matchAll(/\bmore (?:detail|details|information|context|periods|data)\b|\bas well as\b|\bup to\b|\bdown to\b/gi))if(/^(?:more|as)/i.test(m[0]))pass(m.index,m.index+m[0].length)
 stated=blank(stated,/\bmore (?:detail|details|information|context|periods|data)\b|\b(?:more than|less than|higher than|lower than|more or less|no more|further down)\b/gi)
 const moves=[...stated.matchAll(moveWords)]
 // Checks one move for one figure. A loss that grows makes net income fall.
 const moveCheck=(key,m,near,loss)=>{
  const sign=m[1]?1:-1,c=value(key),word=m[0].toLowerCase()
  if(!Number.isFinite(c.change))return 'missing'
  if(/^(?:improv|strengthen|weaken|deteriorat)/.test(word)&&mixed.includes(key))return 'unsupported'
  const want=loss&&c.now<0&&!/^(?:improv|strengthen|weaken|deteriorat)/.test(word)?-sign:sign
  if(near.not)return Math.sign(c.change)===want?'direction':undefined
  if(Math.sign(c.change)!==want)return 'direction'
  // "Slightly" and "sharply" have to fit the size of the move.
  const size=key.endsWith('Margin')?Math.abs(c.change)*7.5:c.was?100*Math.abs(c.change/c.was):NaN
  if(near.small&&!(size<15)||near.large&&!(size>=7.5))return 'figure'
  if(/^(?:doubled|tripled|halved)$/.test(word)){const times={doubled:2,tripled:3,halved:.5}[word];if(!(c.was>0)||Math.abs(c.now/c.was/times-1)>.05)return 'figure'}
 }
 let lastMove
 for(const m of moves){
  const start=m.index,end=start+m[0].length,[low,high]=clauseIn(stated,start)
  if(used.some(([a,b])=>start>=a&&end<=b))continue
  const follows=own.find(x=>x.start>=end&&x.start<high+1&&/^\s*(?:(?:in|of|the|its|for|total|overall|company['’]s|reported|both|all)\s+)*$/i.test(stated.slice(end,x.start))),pronoun=/^\W*(?:(?:it|they|both|all|then|also|and|but|while|which|that)\W+)*$/i.test(stated.slice(low,start)),earlier=own.filter(x=>x.end<=start)
  const leads=earlier.filter(x=>x.start>=low).at(-1)||(!follows&&pronoun?earlier.at(-1):undefined)
  // "Lower operating cash" and "a decline in revenue" describe what follows. "Revenue fell" describes what comes before.
  const behind=follows&&(!leads||/^(?:higher|lower|more|less|rising|falling|increased|decreased|reduced|lowered|increas|decreas|declin|drop|rise|fall|grow|gain|reduc|improvement)/i.test(m[0]))
  const target=behind?follows:leads
  const list=!target?[]:behind?groupFrom(target):/\bboth\s+$/i.test(stated.slice(low,start))&&!joined.test(flat.slice(earlier.at(-2)?.end??0,target.start))?earlier.slice(-2):groupTo(target)
  let keys=list.flatMap(every)
  if(!target&&ctx.metric&&/^\W*(?:it|this|that)\s+(?:\w+\s+)?$/i.test(stated.slice(0,start)))keys=[ctx.metric]
  // Size words belong to the move beside them.
  const nearby=stated.slice(Math.max(low,start-60),start),beforeSize=nearby.match(new RegExp('\\b(?:('+smallMove+')|('+largeMove+'))\\s+$','i')),afterSize=stated.slice(end).match(new RegExp('^\\s+(?:only\\s+)?(?:('+smallMove+')|('+largeMove+'))\\b','i'))
  // "Strong revenue growth" puts the figure between the two.
  const apart=!behind&&target&&stated.slice(Math.max(0,list[0]?.start-14),list[0]?.start).match(new RegExp('\\b('+largeMove+')\\s+(?:both\\s+)?$','i'))
  const near={small:beforeSize?.[1]||afterSize?.[1],large:beforeSize?.[2]||afterSize?.[2]||apart,not:/(?:\b(?:did not|not|never|without|no)|n['’]t)\s+(?:\w+\s+)?$/i.test(stated.slice(low,start))}
  const settleMove=()=>{claim(start,end);if(beforeSize)pass(start-beforeSize[0].length,start);if(afterSize)pass(end,end+afterSize[0].length);if(apart)pass(list[0].start-apart[0].length,list[0].start)}
  if(!keys.length){
   if(target)return 'missing'
   // "The reasons for the increase are not explained" points back to the reply. "Whether growth will continue" asserts nothing.
   const loose=/\b(?:the|this|that|these|any)\s+$/i.test(stated.slice(low,start))&&!/^\s+(?:in|of|to)\b/i.test(stated.slice(end))||/^(?:growth|improvement)$/i.test(m[0])
   if(open(start)||(gapAt(start)||looking)&&loose){pass(start,end);continue}
   return 'unsupported'
  }
  if(open(start)&&!/\b(?:higher|lower)$/i.test(m[0])){pass(start,end);continue}
  // The filing's comparison ends at the selected period. It says nothing about how the older one moved.
  const later=flat.slice(end,segment(start)[1]).replace(/^\s*(?:(?:by|to|of)\s+)+/,' '),ownDate=dates.filter(d=>d.start>=low&&d.start<high)
  if(isBack.test(later)||ownDate.length&&ownDate.every(priorDate)||!ownDate.length&&led(start))return 'period'
  for(const k of keys){const wrong=moveCheck(k,m,near,list.some(x=>x.loss&&x.key===k||spent(x)));if(wrong)return wrong}
  for(const x of spared)if(moveCheck(x.key,m,{},false)===undefined)return 'direction'
  settleMove();lastMove=m
 }
 // "But free cash flow did not" and "so did net income" lean on the move before them.
 for(const m of text.matchAll(/\b(?:did|does|do|has|have)(?:\s+(not|too|also|as well|the same|so)|(n['’]t))(?=\s*(?:[.,;]|$))/gi)){
  const target=own.filter(x=>x.end<=m.index).at(-1)
  if(!target||!lastMove)return 'unsupported'
  const keys=groupTo(target).flatMap(every);if(!keys.length)return 'missing'
  for(const k of keys){const wrong=moveCheck(k,lastMove,{not:!!m[2]||/^not$/i.test(m[1]||'')},false);if(wrong)return wrong}
  claim(m.index,m.index+m[0].length)
 }
 for(const m of text.matchAll(/\b(?:did not change|no change|(?:(?:remain|stay|h[eo]ld)(?:s|ed)? )?(?:unchanged|flat|stable|steady)|held steady|the same)\b/gi)){
  const end=m.index+m[0].length
  if(/^the same (?:quarter|period|year|day|time|filing)/i.test(text.slice(m.index))){pass(m.index,end);continue}
  const target=own.filter(x=>x.end<=m.index).at(-1)||own.find(x=>/^\s+(?:in|to|for)\s+(?:the\s+|its\s+)?$/i.test(text.slice(end,x.start)))
  if(!target)continue
  const keys=groupTo(target).flatMap(every);if(!keys.length)return 'missing'
  for(const k of keys){const c=value(k);if(!Number.isFinite(c.change))return 'missing';if(Math.abs(c.change)>Math.abs(c.was)*.01||/\bnot\s+$/i.test(text.slice(0,m.index)))return 'direction'}
  claim(m.index,end)
 }

 // "Cash generation was mixed" is true when the figures it covers did not move together.
 for(const m of text.matchAll(/\bmixed\b/gi)){
  const target=own.find(x=>x.start===m.index+6)||own.filter(x=>x.end<=m.index).at(-1),signs=target?every(target).map(k=>Math.sign(value(k).change)):[]
  if(signs.length<2||signs.some(Number.isNaN))return 'unsupported'
  if(new Set(signs).size===1)return 'direction'
  claim(m.index,m.index+5)
 }

 // ---- Causes
 // A cause has to be one of the figures the result is made of, and it has to push the right way.
 const pushes=(reason,result)=>{const part=parts[result]?.[reason];return !!part&&Math.sign(value(reason).change)*part===Math.sign(value(result).change)}
 for(const cause of text.matchAll(new RegExp(causal.source,'gi'))){
  const end=cause.index+cause[0].length
  if(open(cause.index)||gapAt(cause.index)&&!own.some(x=>x.start>=end)){pass(cause.index,end);continue}
  const reason=text.slice(end),named=metricSpans(reason),effect=metrics.filter(m=>m.end<=cause.index),aside=[...text.slice(0,cause.index).matchAll(/\b(?:despite|although|even though|though)\b/gi)].at(-1)?.index,main=aside>0&&!parts[nameOf(effect.at(-1))]?effect.filter(m=>m.end<=aside).at(-1):undefined,result=nameOf(main||effect.at(-1))||ctx.metric
  let rest=reason.toLowerCase();for(const m of [...named].reverse())rest=rest.slice(0,m.start)+' '+rest.slice(m.end)
  for(const f of figuresIn(reason,[],true).reverse())rest=rest.slice(0,f.start)+' '+rest.slice(f.end)
  if((rest.match(/[a-z][a-z'’-]+/g)||[]).some(w=>!plain.has(w)&&!w.match(moveWords)))return 'cause'
  if(!named.length||!result||!parts[result]||named.some(m=>!Object.hasOwn(parts[result],m.key)&&m.key!==result))return 'cause'
  const effectMove=Math.sign(value(result).change)
  if(!named.some(m=>Math.sign(value(m.key).change)*(parts[result][m.key]||0)===effectMove))return 'cause'
  pass(cause.index,end)
 }
 // "Which reduced free cash flow" and "so margins rose" are causes as well.
 for(const m of text.matchAll(/\b(?:which|that|so|therefore|thus|hence)\b/gi)){
  const a=metrics.filter(x=>x.end<=m.index).at(-1),b=metrics.find(x=>x.start>m.index)
  if(!a||!b||gapAt(m.index)||open(b.start)||!moves.some(x=>x.index>m.index))continue
  if(/^(?:which|that)$/i.test(m[0])&&!moves.some(x=>x.index>m.index&&x.index<b.start))continue
  if(!groupTo(a).some(x=>pushes(x.key,b.key)))return 'cause'
 }
 if(ctx.refuse?.(text))return 'cause'

 // ---- Every word has to be accounted for
 for(const {at,word} of loose(text,used)){
  if(neutral.has(word))continue
  if((looking||gapAt(at))&&openTopics.has(word))continue
  if(modalAt(at)&&(possible.has(word)||modalAt(at)==='whether'&&(word==='will'||openTopics.has(word))))continue
  return 'unsupported'
 }
 // A sentence that claims nothing checkable and names no gap adds nothing.
 if(!made&&!looking&&!missingFrom.test(text))return 'unsupported'
 if(metrics.length)ctx.metric=metrics.find(m=>known(m.key))?.key||ctx.metric
}
// Line numbers belong to the prompt. A reader never sees them.
const unnumbered=t=>String(t).replace(/\s*[([](?:lines? )?F\d{1,2}(?:\s*(?:,|and|&)\s*F\d{1,2})*[)\]]/gi,'').replace(/,?\s+(?:as per|per|see|from) (?:lines? )?F\d{1,2}\b/gi,'')
// Where a sentence stops reporting and starts to interpret. What comes before is checked as a sentence of its own, with every rule.
const turn=/[,;]?\s+(?:(?:which|and|this|that)\s+)?(?:(?:may|might|could)\s+)?(?:suggest(?:s|ing)?|indicat(?:es?|ing)|impl(?:y|ies|ying)|signal(?:s|l?ing)?|reflect(?:s|ing)?|rais(?:es|ing)|highlight(?:s|ing)?|mean(?:s|ing)|point(?:s|ing) to|boost(?:s|ing)?|show(?:s|ing)|rest(?:s|ing)? on|based on|as (?:shown|evidenced|supported) by|due to|because|driven by|thanks to|so)\b|,\s+(?:and\s+)?(?:not|which|made up|made|close to|the (?:largest|biggest|main|sharpest)|its (?:largest|biggest))\b/gi
// Where a report begins after "Yes,", a judgement and a colon, or "is improving as".
const begins=/^\W*(?:yes|no)\b[,:;.\s]+|[:;]\s+|\s+(?:as|because|since)\s+(?=[a-z])/gi
function reported(sentence,s,ctx){
 if(/^\W*(?:if|whether|unless|although|though|while|whereas|despite|even|because|since|suppose|when)\b/i.test(sentence))return ''
 // The longest piece that passes as a complete sentence wins. The start moves first, because the end carries the figures.
 const starts=[0,...[...sentence.matchAll(begins)].map(m=>m.index+m[0].length)],ends=[sentence.length,...[...sentence.matchAll(turn)].map(m=>m.index).reverse()]
 for(const [a,b] of starts.flatMap(a=>ends.filter(b=>b>a&&(a||b<sentence.length)).map(b=>[a,b])).sort((x,y)=>y[1]-y[0]-(x[1]-x[0]))){
  const piece=sentence.slice(a,b).replace(/[\s,;:.!–-]+$/,''),part=piece.charAt(0).toUpperCase()+piece.slice(1),trial={...ctx}
  if(part.split(/\s+/).length<(/\d/.test(part)?3:4)||!metricSpans(part).length||a&&/^(?:it|its|this|that|these|those|they|their|both|so|and|or|but|not|if|whether|when|while|although|though|despite|even|because|as)\b/i.test(part)||/\b(?:and|or|but|while|as|with|by|to|of|from|than|the|a|an|its|not|is|are|was|were|no|if|although|though|despite)$/i.test(part)||checkSentence(part+'.',s,trial))continue
  ctx.metric=trial.metric;return part+'.'
 }
 return ''
}
// Without an amount, a shortened conclusion still answers when it sets two things against each other. "Free cash flow fell." does not.
const setsApart=/\b(?:but|while|whereas|although|despite|not)\b/i
// Keeps the sentences that pass, and the report inside one that does not. Returns the first problem as well.
function checkPart(text,s,ctx){
 const kept=[];let why,lost=false
 for(const sentence of splitSentences(unnumbered(text).replace(/\s+/g,' ').trim())){
  if(!sentence)continue
  // "It fell too" loses its meaning with the sentence it leaned on.
  const leans=lost&&/^\W*(?:it|this|that|these|those|they|both|so)\b/i.test(sentence),bad=leans?why:checkSentence(sentence,s,ctx);lost=!!bad
  if(bad){why??=bad;const part=leans?'':reported(sentence,s,ctx);if(part)kept.push(part);continue}
  // "Cash also rose" has nothing left to add to when the sentence before it went.
  kept.push(why&&!kept.length?sentence.replace(/\balso\s+/i,''):sentence)
 }
 return {text:kept.join(' '),why}
}

// ---- The reply
// The model writes one conclusion and chooses the lines under it by number. Code renders those lines, so a chosen amount is never copied by hand.
const text={type:'string'}
const shape=(ids,plan)=>({type:'object',additionalProperties:false,required:['conclusion','observations',...(plan.counter?['counterpoint']:[])],properties:{conclusion:text,observations:{type:'array',items:{type:'string',enum:ids},minItems:Math.min(plan.pick[0],ids.length),maxItems:Math.min(plan.pick[1],ids.length)},...(plan.counter&&{counterpoint:text})}})
const plans={
 quick:{tokens:150,pick:[2,2],shown:2,ask:'Use at most 20 words for "conclusion". "observations" holds the numbers of the two most useful lines.'},
 analyst:{tokens:190,pick:[2,3],shown:3,ask:'Use at most 30 words for "conclusion". "observations" holds the numbers of the two or three most useful lines, best first.'},
 deep:{tokens:360,pick:[3,4],shown:4,counter:true,ask:'Use at most 50 words for "conclusion". "observations" holds the numbers of the three or four most useful lines, best first. "counterpoint" is one sentence with the figure that speaks most against the conclusion.'}
}
const reasons={company:'named another company',period:'used another period',chart:'used chart signals',unsupported:'said something these figures cannot confirm',metric:'named a figure that was not supplied',missing:'used a figure that is unavailable',unit:'mixed up units',figure:'used a figure that does not match the filing',direction:'reversed a comparison',cause:'gave a business cause the filings do not establish'}
const ending=s=>/[.!?]$/.test(s)?s:s.replace(/[\s,;:]+$/,'')+'.',same=s=>String(s).toLowerCase().replace(/[\s.!?]+$/,'').replace(/\s+/g,' ')
// Code writes this reading of one subject. It leads when the question names no figure of its own.
export function filedReading(s,focus,depth){
 const reading=finReadings(s.report,s.interval,s.row),lead=reading.find(r=>r.focus===focus),notes=finObservations(s.report,s.interval,s.row,focus),count=depth==='deep'?4:2
 const first=lead&&!finNames[focus]?lead.text:notes.shift()||s.compare(finNames[focus]?focus:'revenue').why||'No matching figures are saved for this period.'
 return {conclusion:first,observations:notes.filter(n=>!first.includes(n)).slice(0,count),limitation:finLimit(s.report,s.interval,s.row,focus)}
}
const write=p=>[ending(p.conclusion),p.observations.map(o=>'• '+ending(o)).join('\n'),p.counterpoint&&'**Counterpoint** '+ending(p.counterpoint),p.limitation&&'**Keep in mind** '+ending(p.limitation),p.next&&'**Next check** '+ending(p.next)].filter(Boolean).join('\n\n')
// The amounts in a text, without their sign. A line that only repeats amounts already shown adds nothing.
const amounts=t=>figuresIn(t,[],true).filter(f=>f.kind!=='number'||/×/.test(t)).map(f=>({v:Math.abs(f.value),step:f.step}))
const repeats=(line,shown,part=1)=>{const mine=amounts(line),theirs=amounts(shown);return shown.includes(line)||mine.length>0&&mine.filter(a=>theirs.some(b=>Math.abs(a.v-b.v)<=Math.max(a.step,b.step)*.51)).length>=mine.length*part}
// `auto` is an ordinary question. Grace chose the period, so a question that needs more than it holds goes back to the caller. `earlier` is the question a short follow-up leans on.
export async function financialReply(request,report,{directory,chat,signal,emit,auto=false,earlier=''}){
 const s=resolveSelection(readSelection(request.financial),report),question=String(request.question),supplied=typeof request.supplied==='string'&&request.supplied&&question.includes(request.supplied)?request.supplied:''
 const depth=Object.hasOwn(plans,request.depth)?request.depth:'analyst',plan=plans[depth],challenge=typeof request.challenge==='string'?maskFigures(request.challenge.slice(0,700)):'',focus=challenge?'downside':focusOf(s,question,supplied)
 const about={kind:'financial',symbols:[s.ticker],depth,label:s.label+(s.prior?' against '+s.prior.end:' · no comparison saved')+' · SEC figures',financial:{ticker:s.ticker,interval:s.interval,end:s.end,focus:s.focus,...(s.prior&&{compare:s.prior.end})}}
 const scope=auto?{}:questionScope(s,question,supplied,{directory})
 if(scope.issue)return {answer:scope.text+' Change the period or remove the attached figures, then ask again.',instant:true,context:{...about,evidence:[]}}
 // The label in front of a drafted question is not part of what was asked.
 const asked=(supplied?question.replace(supplied,supplied.replace(/^[^:]{0,80}: /,'')):question).replace(s.label+':',' ').trim()
 // A question that the filing settles by arithmetic needs no model.
 // "Is it making money?" beside an attached period is a plain question, and the model answers it from checked lines.
 const plain=!auto&&/^\W*(?:is|are|was|were|does|do|did|has)\b/i.test(asked)&&premisesIn(asked).length===1,found=!challenge&&!supplied&&companyView(s,asked,{depth,spans:auto?askedSpans:metricSpans}),view=plain&&found?.id==='premises'?undefined:found
 if(view){
  const keys=[...(view.keys||[]),...view.lines.flatMap(l=>l.keys||[])],far=view.base&&view.base!==s.prior,evidence=[...(far?evidenceFor({...s,compare:k=>finCompare(report,s.interval,s.row,k,view.base)},keys):[]),...evidenceFor(s,keys)]
  return {answer:writeView(s,view,{auto}),instant:true,direct:true,context:{...about,view:view.id,more:depth!=='deep',evidence,...(far&&{label:s.label+' against '+view.base.end+' · SEC figures'})}}
 }
 // "Last year" is the latest fiscal year on file, and "last quarter" the latest quarter. The basis line names its date.
 if(auto&&['period','valuation'].includes(questionScope(s,question.replace(/\b(?:(?:in|over|during) )?(?:the )?last (?:fiscal |full )?(?:year|quarter)\b/gi,' '),'',{directory}).issue))return
 const spans=q=>{const own=(auto&&q===asked?askedSpans:metricSpans)(q);return own.length||q!==asked||!earlier?own:carriedSpans(earlier).map(m=>({...m,start:-1,end:-1}))}
 const own=[...new Set([...keysFor(focus),...(challenge?keysFor(finFocus[s.focus]||finNames[s.focus]?s.focus:'overview'):[])])],figures=own.map(s.compare),have=figures.filter(c=>c.now!==undefined),gaps=figures.filter(c=>c.why).map(c=>c.why)
 const filed=filedReading(s,focus,depth),facts=gather(s,{question:asked,topic:earlier&&!metricSpans(asked).length?earlier+' '+asked:'',focus,depth,challenge:!!challenge,spans,moves:moveWords,reading:filed.conclusion}),{lines,opening,lead}=facts,byId=Object.fromEntries(lines.map(l=>[l.id,l]))
 const evidence=used=>[...new Map([...selectionEvidence(s,focus,used),...(challenge?selectionEvidence(s,s.focus):[])].map(e=>[e.text,e])).values()]
 const context=(used,more)=>({...about,evidence:evidence(used.flatMap(l=>l.keys||[])),...(facts.lessons.length&&{lessons:facts.lessons.map(l=>l.id)}),...more})
 // A question about a reason is told that the statements hold none, whatever else is missing.
 const reasoned=t=>/^\W*(?:why|how come|what (?:caused|drove|explains|is behind))\b/i.test(asked)&&!/business reason|do not show which|cause\b/i.test(t)?t+' The statements do not give the business reason.':t
 // Fills the space under a conclusion. The user asked for the first kind of line, the model chose the second and code ranked the rest.
 function compose(conclusion,picked,extra=[]){
  // A checked line that begins with the conclusion and says more takes its place.
  const fuller=lines.find(l=>l.text.startsWith(conclusion.replace(/\.$/,'')+','))
  if(fuller)conclusion=fuller.text
  const used=[],shown=[conclusion]
  for(const l of [...lines.filter(l=>l.must),...picked,...lines]){
   if(used.length>=plan.shown||used.includes(l)||!l.must&&!picked.includes(l)&&used.length>=(facts.signs&&l.relation?.tone==='watch'?3:2))continue
   // Two margins can both move 0.1 points. A line repeats another only if it is about the same figure.
   const told=shown.join(' '),single=!l.relation&&l.keys?.length===1
   if(told.includes(l.text)||(!single||metricSpans(told).some(m=>m.key===l.keys[0]))&&repeats(l.text,told,l.relation?1:.5)||!l.must&&!l.relation&&l.keys?.length===1&&used.some(u=>u.relation?.figures[0].key===l.keys[0]))continue
   used.push(l);shown.push(l.text)
  }
  // A line can end with the sentence the reply opened with. Once is enough.
  const once=t=>{const all=splitSentences(t);while(all.length>1&&splitSentences(conclusion).some(x=>same(x)===same(all.at(-1))))all.pop();return all.join(' ')}
  const bullets=[...extra.filter(t=>!shown.some(x=>repeats(t,x))),...used.map(l=>once(l.text))].slice(0,plan.shown)
  return {used,parts:{conclusion,observations:bullets,limitation:reasoned(facts.limitation(used)),next:depth==='quick'?'':facts.next(used)}}
 }
 const written=p=>write(p)+(auto?'\n\n'+basis(s,undefined,{auto}):'')
 if(!have.length&&!lines.length){const {parts,used}=compose(opening||filed.conclusion,[]);return {answer:written(parts),instant:true,context:context(used)}}
 const prompt=['Company: '+s.ticker+', '+s.company,'Period: '+finPeriodName(s.interval,s.end)+(s.prior?', compared with '+finPeriodName(s.interval,s.prior.end):', with no earlier period to compare'),'Figures:\n'+have.map(c=>'- '+line(c)).join('\n'),'Checked lines:\n'+lines.map(l=>l.id+' '+l.text).join('\n'),gaps.length&&'Not available:\n'+[...new Set(gaps)].slice(0,4).map(g=>'- '+g).join('\n'),facts.lessons.length&&'Background, not about this company: '+facts.lessons.map(brief).join(' '),challenge&&'Earlier answer to challenge, not evidence: '+challenge,opening&&'Already told the reader: '+opening,earlier&&'Question before it: '+maskFigures(earlier.slice(0,300)),'Question: '+asked].filter(Boolean).join('\n')
 const system='You are Grace, a candid investment research partner. The figures and checked lines come from SEC filings and are correct. '+(challenge?'Give the strongest evidence against the earlier answer. ':'')+(opening?'The reader already has the direct answer. "conclusion" adds the one filed fact that matters most next to it. ':'"conclusion" answers the question in your own plain words. If the question assumes something these figures contradict, say what they show. ')+'Say which named figure rose, fell or is above or below another. Copy any amount exactly, with its name. Say "a year earlier" for the comparison. A margin change is in percentage points. Debt here is long-term debt only. Never give a reason for a change, a judgement of health, strength or risk, a forecast or advice. Return JSON only. '+plan.ask
 const ask=(extra='',limit)=>chat({think:false,format:shape(lines.map(l=>l.id),plan),options:{num_ctx:4096,num_predict:plan.tokens},messages:[{role:'system',content:system+extra},{role:'user',content:prompt}]},limit)
 const {refuse}=refusals(null,{})
 // "Yes" to a question about bankruptcy would be a claim of its own.
 const typed=supplied?question.replace(supplied,' ').replace(s.label+':',' '):asked,loaded=loose(typed,[...metricSpans(typed),...periodsIn(typed)].map(m=>[m.start,m.end]).concat(nameSpans(typed,s),timeSpans(typed,periodsIn(typed)))).some(({word})=>!neutral.has(word)&&!openTopics.has(word)&&!word.match(moveWords)&&!/^(?:who|generate|generating|turning|turn|into|profitable|profitability|undermine|well|good|cash|money)$/.test(word)),fresh=metric=>({directory,refuse,loaded,metric})
 const supplies=t=>lines.find(l=>same(l.text)===same(t))
 // A line number, a copy of a checked line, or the model's own words, which have to pass every check.
 function take(value,ctx){
  const known=byId[String(value).trim().toUpperCase()]||supplies(value)
  return known?{text:known.text,line:known}:checkPart(value,s,ctx)
 }
 function read(result){
  let data
  try{data=JSON.parse(finalReply(result))}catch{return {why:'unfinished'}}
  if(typeof data?.conclusion!=='string'||!data.conclusion.trim()||!Array.isArray(data.observations))return {why:'unfinished'}
  const ctx=fresh(facts.only),conclusion=take(data.conclusion,ctx),failed=!conclusion.text||conclusion.why?conclusion.why||'unfinished':''
  if(failed)ctx.metric=undefined
  const checked=data.observations.filter(o=>typeof o==='string'&&o.trim()).slice(0,plan.shown).map(o=>take(o,ctx)),picked=checked.map(o=>o.line).filter(Boolean),extra=checked.filter(o=>o.text&&!o.line).map(o=>o.text)
  const counter=plan.counter&&typeof data.counterpoint==='string'&&data.counterpoint.trim()?take(data.counterpoint,fresh()):{text:''}
  return {conclusion:failed?'':conclusion.text,part:failed&&metricSpans(conclusion.text).length&&(amounts(conclusion.text).length||setsApart.test(conclusion.text))?conclusion.text:'',failed,picked,extra,counter:failed?'':counter.text,lost:checked.some(o=>o.why),dropped:!failed&&!!counter.why}
 }
 let draft,offline=false
 const started=Date.now()
 try{
  draft=read(await ask())
  // Only an unfinished draft is asked for again. A refused conclusion gives way to a checked line, which is faster and never worse than a second guess.
  if(draft.why&&Date.now()-started<60000){emit?.({stage:'Checking figures'});draft=read(await ask(' Answer now without planning.',AbortSignal.timeout(110000)))}
 }catch(e){
  signal?.throwIfAborted()
  if(e.name==='AbortError')throw e
  offline=true;draft=undefined
 }
 const ready=draft&&!draft.why,picked=ready?draft.picked:[],extra=ready?draft.extra:[]
 // Where the filing itself settles the question, that comes first. The model's sentence follows only when it adds a figure.
 // A conclusion that passed only in part leads if it speaks of what was asked. Otherwise it follows the plain reading, unless the lines below already say it.
 const said=ready?draft.conclusion||draft.part:'',first=picked.find(l=>l.must)||(lead?undefined:picked[0]),base=opening||lead||first?.text||lines[0]?.text||filed.conclusion
 const leads=said&&!opening&&(draft.conclusion||facts.covers(said)),below=compose(base,picked,extra),told=below.parts.observations.join(' ');let before=false
 // After a direct answer, a further sentence has to be about a figure the reply already deals with.
 const near=new Set([...metricSpans(base+' '+question).map(m=>m.key),...below.used.flatMap(l=>l.keys||[])])
 const adds=!said||leads?'':splitSentences(said).filter(x=>before=!!amounts(x).length&&(before||!/^\W*(?:it|this|that|these|those|they|both|so)\b/i.test(x))&&!repeats(x,base,.5)&&!repeats(x,told,.6)&&(!opening||metricSpans(x).some(m=>near.has(m.key)))).join(' ')
 const conclusion=leads?said:base+(adds?' '+ending(adds):'')
 const {parts,used}=compose(conclusion,picked,extra);if(ready&&draft.counter&&!repeats(draft.counter,[conclusion,...parts.observations].join(' ')))parts.counterpoint=draft.counter
 const parted=ready&&draft.part&&(leads||adds),replaced=ready&&draft.failed&&!opening&&!parted
 const note=offline?'The local model did not answer, so this is a plain reading of the filed figures.':!ready?'The model did not finish a clear answer, so this is a plain reading of the filed figures.':replaced?picked.length||extra.length?'I replaced the model’s conclusion because it '+(reasons[draft.failed]||'could not be checked')+'. The first line is a plain reading of the filed figures.':'I left out the model’s draft because it '+(reasons[draft.failed]||'could not be checked')+'. This is a plain reading of the filed figures.':parted?'I left out part of the model’s conclusion because it '+(reasons[draft.failed]||'could not be checked')+'.':draft.lost?'I replaced a line that I could not check against the filing.':draft.dropped?'I left out a line that I could not check against the filing.':''
 return {answer:written(parts)+(note?'\n\n'+note:''),context:context(used,{...((offline||!ready||replaced)&&{retry:true})}),...(opening&&{direct:true})}
}
