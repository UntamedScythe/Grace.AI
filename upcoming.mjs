// "What are its plans?" and "Any events coming up?" Sorts saved sources into dated announcements, guidance and speculation. No model is involved.
// Titles and excerpts are quoted, never obeyed. A source that says nothing is not evidence that nothing is planned.
const ahead=/\b(?:upcoming|coming up|scheduled?|on the calendar|what['’]?s next|(?:announced|planned|future|any) events?|next (?:event|announcement|launch|report|earnings)|press (?:events?|conferences?|releases?)|investor (?:day|conference|presentation)s?|(?:product )?launch(?:es)? (?:planned|coming)|earnings (?:date|call|day)|report(?:s|ing)? (?:its )?(?:earnings|results)|when (?:does|do|is|are|will)\b[^?]{0,50}\b(?:earnings|report\w*|results|launch\w*|announce\w*|event|split|dividend))\b/i
const plans=/\b(?:future|long[- ]term|expansion|growth|business|company|strategic)? ?\bplans?\b(?: (?:for|to|in|over|this|next|ahead|are|is|does)\b)?|\b(?:planning|intends?|roadmap|future (?:projects?|products?|direction))\b/i
// A year that has not begun, unless the question wants a figure for it. A fiscal year can end before the calendar one does, so what happened in it is not ahead.
const figures=/\b(?:revenue|sales|eps|earnings|margins?|profits?|income|cash|debt|worth|value|price|growth|grow|rates?|happened|was|were|went|Q[1-4]|quarters?|fiscal|FY)\b/i
const yearAhead=q=>[...q.matchAll(/\b20\d\d\b/g)].some(m=>Number(m[0])>new Date().getFullYear())&&!figures.test(q)
// "Is the April 28 date confirmed?" asks how firm an announced day is.
const firm=q=>/\b(?:confirmed|official|firm|final|certain|tentative)\b/i.test(q)&&(/\bdates?\b/i.test(q)||new RegExp('\\b(?:'+months+')\\.? \\d{1,2}\\b','i').test(q))&&!figures.test(q)
const coming=/\b(?:new|next|upcoming) (?:products?|services?|models?|stores?|factor(?:y|ies)|plants?|deals?)\b[^?]{0,25}\b(?:coming|planned|soon|on the way|expected|launching)\b|\b(?:anything|something) (?:coming|planned)\b|\bwhat(?:['’]s| is| are| do| does| have| has)?\b[^?]{0,30}\b(?:planned|in the (?:pipeline|works)|lined up|in store|coming up|on the horizon|have planned)\b/i,guiding=/\bguidance\b|\b(?:company|management)(?:['’]s)? (?:outlook|forecasts?)\b/i
// The user's own plan, a trading plan or a pension plan is something else.
const others=/\b(?:my|our|your|trad(?:e|ing)|entry|exit|risk|pension|retirement|401\w*|benefit|option|incentive|stock) plans?\b|\bplans? (?:for|to) (?:this|the|my|a) (?:trade|entry|exit|position)\b|\b(?:should|do|can|could|would) (?:i|we) plan\b|\bi(?:['’]m| am)? plan(?:ning)?\b/i
export function asksAhead(question){
 if(question.length>600||others.test(question)||/\b(?:my|our) planned\b|\bplanned (?:sales|exit|entry|trade)\b/i.test(question))return
 const events=ahead.test(question)||firm(question)||/\b(?:which|what|any|key|important)\b[^?]{0,20}\bdates\b/i.test(question)&&!figures.test(question)&&!/\b(?:filings?|filed|maturit\w*|expir\w*|balance)\b/i.test(question)||/\b(?:takeover|merger|buyout|acquisition)\b[^?]{0,20}\b(?:talks?|rumou?rs?|real|true|confirmed|likely|coming)\b|\brumou?rs?\b/i.test(question),next=yearAhead(question)||coming.test(question),guidance=guiding.test(question),plan=next||plans.test(question)&&/\bplans?\b|\bplanning\b|\broadmap\b|\bfuture\b/i.test(question)
 return events||plan||guidance?{events,plans:plan,...(guidance&&{guidance})}:undefined
}

const months='jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?',names=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec']
const dateRe=new RegExp('\\b(?<iso>20\\d\\d-\\d\\d-\\d\\d)\\b|\\b(?<m>'+months+')\\.? (?<d>\\d{1,2})(?:st|nd|rd|th)?\\b(?:,? (?<y>20\\d\\d))?|\\b(?<d2>\\d{1,2}) (?<m2>'+months+')\\b(?:,? (?<y2>20\\d\\d))?','gi')
const iso=(y,m,d)=>{const t=new Date(Date.UTC(y,m-1,d));return t.getUTCMonth()===m-1&&t.getUTCDate()===d?t.toISOString().slice(0,10):undefined}
// Dates written in a title. One without a year is the next such day after the title was published. That year is a guess, so the date is never listed as confirmed.
export function datesIn(text,published){
 const out=[];for(const {groups:g} of String(text).matchAll(dateRe)){
  if(g.iso){out.push({date:g.iso});continue}
  const month=names.indexOf((g.m||g.m2).slice(0,3).toLowerCase())+1,day=Number(g.d||g.d2),year=Number(g.y||g.y2)
  if(year){const date=iso(year,month,day);if(date)out.push({date});continue}
  if(!/^\d{4}-\d\d-\d\d/.test(published||''))continue
  const from=published.slice(0,10),y=Number(from.slice(0,4)),date=[iso(y,month,day),iso(y+1,month,day)].find(d=>d&&d>=from);if(date)out.push({date,guessed:true})
 }
 return out
}
const loose=/\b(?:may|might|could|would|reportedly|rumou?r\w*|speculat\w*|sources? sa(?:y|id)|said to|believed|likely|possibl[ey]|potential\w*|considering|weigh(?:s|ing)|mull\w*|explor(?:es|ing)|analysts?|predict\w*|hopes?|bets?|what if|here['’]?s (?:why|what)|should)\b|\?/i
const guides=/\b(?:guidance|outlook|forecasts?|reaffirm\w*|(?:expects?|sees|projects?|targets?) (?:\w+ ){0,4}(?:revenue|sales|earnings|eps|margins?|growth|profit|cash flow))\b/i
const announces=/\b(?:announc\w*|to (?:report|host|hold|present|launch|release|open|participate|webcast|discuss|acquire|build|expand|begin|start|ship|unveil)|will (?:report|host|hold|present|launch|release|open|webcast|begin|start|ship|unveil|pay)|schedul\w*|sets? (?:date|the date)|declares?|unveils?|plans? to|launch\w*)\b/i
// One title, sorted by what it can support. Guessing words win over announcing words. "May 5" is a date and not a guess.
export function sortTitle(title,published){
 const text=String(title||''),dates=datesIn(text,published),plain=text.replace(dateRe,' ').replace(/\bMay\b(?=\s+\d)/g,' ')
 return {kind:loose.test(plain)?'speculation':guides.test(plain)?'guidance':dates.length||announces.test(plain)?'announced':'other',dates}
}
// Sentences in which the company states its own plan in a filing.
const stated=/\b(?:we|the company) (?:currently |also )?(?:plans?|intends?|expects?|anticipates?|aims?|are planning|is planning)\b[^.]{10,}/i
export function plansIn(parts){return parts.flatMap(p=>String(p.text||'').replace(/\s+/g,' ').split(/(?<=[.!?])\s+(?=[A-Z])/).filter(s=>stated.test(s)&&/[.!?]$/.test(s)&&s.length<=260&&!/\b(?:do|does) not (?:currently )?(?:plan|intend|expect|anticipate)\b/i.test(s)).slice(0,1).map(s=>({text:s,form:p.form,date:p.date,url:p.url})))}

const clean=t=>String(t||'').replace(/[\r\n*\[\]]+/g,' ').replace(/\s+/g,' ').trim(),long=d=>new Date(d+'T00:00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',month:'long',day:'numeric',year:'numeric'})
// `news` items are {title,publisher,date,url}. `estimate` is Nasdaq's guess at the next report date.
export function aheadReply(question,ask,symbol,{news=[],parts=[],recent=[],estimate,live=false,today=new Date().toISOString().slice(0,10),depth='analyst'}={}){
 const only=ask.guidance&&!ask.events&&!ask.plans,seen=new Set(),items=news.filter(n=>{const k=clean(n.title).toLowerCase();return k&&!seen.has(k)&&seen.add(k)}).map(n=>({...n,title:clean(n.title).slice(0,180),date:String(n.date||'').slice(0,10),...sortTitle(n.title,String(n.date||''))}))
 const most=depth==='quick'?1:depth==='deep'?5:3,dated=only?[]:items.filter(n=>n.kind==='announced'&&n.dates.some(d=>d.date>=today)).map(n=>({...n,next:n.dates.find(d=>d.date>=today&&!d.guessed)||n.dates.find(d=>d.date>=today)})).sort((a,b)=>!!a.next.guessed-!!b.next.guessed||a.next.date.localeCompare(b.next.date)),sure=dated.filter(n=>!n.next.guessed)
 const undated=only?[]:items.filter(n=>n.kind==='announced'&&!n.dates.length),guided=items.filter(n=>n.kind==='guidance'),guesses=only?[]:items.filter(n=>n.kind==='speculation'),own=ask.plans?plansIn(parts):[],year=question.match(/\b20\d\d\b/)?.[0]||(/\bnext year\b/i.test(question)?String(Number(today.slice(0,4))+1):undefined)
 const est=!only&&estimate?.date>=today&&!sure.some(n=>/\b(?:results|earnings|quarter)\b/i.test(n.title))?estimate:undefined,credit=n=>(clean(n.publisher)||'publisher unavailable')+', '+n.date,line=n=>'“'+n.title+'” · '+credit(n)
 const lines=[],evidence=[],add=n=>evidence.push({symbol,text:n.title+' · '+credit(n),source:'Headline only',...(/^https:\/\//.test(n.url||'')&&{url:n.url})})
 for(const n of dated.slice(0,most)){lines.push(n.next.guessed?'• **'+long(n.next.date).replace(/, \d{4}$/,'')+', year not stated** · '+line(n)+'. The next such day after it was published is in '+n.next.date.slice(0,4)+', which is my reading and not a confirmed date.':'• **'+long(n.next.date)+'** · '+line(n));add(n)}
 if(est){lines.push('• **'+long(est.date)+'** · next earnings report, estimated by Nasdaq and not confirmed by the company');evidence.push({symbol,text:'Estimated report date '+est.date+' · saved '+String(est.updated||'').slice(0,10),source:'Nasdaq estimate'})}
 for(const p of own.slice(0,most)){lines.push('• **Stated in a filing** · “'+clean(p.text)+'” · '+p.form+', '+p.date);evidence.push({symbol,text:p.form+' filed '+p.date+' · '+clean(p.text),source:'Filing',...(/^https:\/\//.test(p.url||'')&&{url:p.url})})}
 for(const n of undated.slice(0,Math.max(0,most-lines.length))){lines.push('• **Announced, no date given** · '+line(n));add(n)}
 const after=[];if(guided.length){after.push('**Guidance** '+guided.slice(0,2).map(line).join('. ')+'. A title alone does not give the terms.');guided.slice(0,2).forEach(add)}
 if(guesses.length){after.push('**Speculation, not confirmed** '+guesses.slice(0,2).map(line).join('. ')+'.');guesses.slice(0,2).forEach(add)}
 const events=sure.length+(est?1:0),wanted=[ask.guidance&&!guided.length?'guidance from the company':'',ask.plans&&!own.length&&!undated.length?'stated plans'+(year?' for '+year:''):'',ask.events&&!events?'a confirmed date for an event':''].filter(Boolean)
 const head=only?guided.length?'The saved headlines mention guidance for '+symbol+'.':'I found no guidance for '+symbol+' in the saved sources.':sure.length?'The saved sources give '+(sure.length>1?sure.length+' dated announcements':'one dated announcement')+' for '+symbol+'.'+(year&&!sure.some(n=>n.next.date.startsWith(year))?' None of them is in '+year+'.':''):dated.length?'The saved sources give no confirmed date for '+symbol+'. '+(dated.length>1?dated.length+' announcements name a day':'One announcement names a day')+' without a year.':est?'No announcement with a date is saved for '+symbol+', only an estimated report date.':own.length?'A saved filing describes plans at '+symbol+'.':undated.length?'The saved sources mention announcements for '+symbol+', but no dates.':'I found no dated announcement for '+symbol+' in the saved sources.'
 const days=items.map(n=>n.date).filter(Boolean).sort(),checked=[items.length?items.length+(live?' refreshed':' saved')+' headline'+(items.length>1?'s':'')+(days.length?days[0]===days.at(-1)?' from '+days[0]:' from '+days[0]+' to '+days.at(-1):''):'no saved headlines',parts.length?parts.length+' filing excerpt'+(parts.length>1?'s':''):'no filing excerpts'].join(' and ')
 after.push('**What I checked** '+checked[0].toUpperCase()+checked.slice(1)+'.'+(wanted.length?' They do not show '+wanted.join(' or ')+'. That does not mean there is none.':'')+(recent.length?' Recent filings listed but not read: '+recent.map(f=>f.form+' '+f.date).join(', ')+'.':''))
 after.push('**Where to confirm** The company’s investor relations page and its latest 8-K filings give event dates first.')
 return {answer:[head,lines.join('\n'),...after].filter(Boolean).join('\n\n'),instant:true,context:{kind:'catalyst',depth,symbols:[symbol],label:symbol+' '+(items.length?items.length+' headline'+(items.length>1?'s':''):'no headlines')+(parts.length?' · '+parts.length+' filing excerpt'+(parts.length>1?'s':''):'')+(live?'':' · saved'),evidence}}
}
