// News, policy and volume questions. A source can show that something happened. It rarely shows why a price moved.
import {metricsIn} from './claims.mjs'

// ---- Which event does the question mean?
const eventNoun='(bill|legislation|law|act|proposal|ruling|contract|deal)'
const vague=new RegExp('\\b(?:the|this|that)\\s+((?:[\\w’\'&.-]+\\s+){0,3}?)'+eventNoun+'\\b(?! (?:with|like|as|on|near|at|for|of)\\b)','i')
const generic=/^(?:china|chinese|u\.?s\.?a?|american?|senate|house|trade|tax|new|proposed|recent|latest|federal|congress\w*|european|eu|taiwan\w*|russian?|the|this|that|if|when|will|would|what|how|does|do|is|after|before|because|suppose|assume|i|mean|a|an|and)$/i
const proper=/\b((?:[A-Z][\w’'&-]*\s+(?:(?:and|of|for|the|on)\s+)?){1,8}(?:Act|Bill|Law|Treaty|Rule))\b/g
const cited=/\bH\.?\s?R\.?\s?\d+\b|\bS\.\s?\d+\b|\bSection \d+\b|https?:\/\/\S+/i
export function namedEvent(text){
 const link=String(text).match(cited)?.[0]
 if(link)return link
 for(const m of String(text).matchAll(proper)){
  const list=m[1].split(/\s+/)
  while(list.length>1&&generic.test(list[0])&&!/^(?:china|chinese|trade|tax)$/i.test(list[0]))list.shift()
  if(list.slice(0,-1).some(w=>!generic.test(w)&&!/^(?:and|of|for|on)$/i.test(w)))return list.join(' ')
 }
}
const family=noun=>/contract|deal/i.test(noun)?/\b(?:contracts?|deals?|agreements?|orders?)\b/i:/\b(?:bills?|acts?|legislation|laws?|proposals?|rulings?)\b/i
// Returns the event, or the vague phrase that needs a question to the user. Earlier replies are never a source.
export function whichEvent(question,{past=[],sources=[]}={}){
 const direct=namedEvent(question)
 if(direct)return {name:direct,by:'your question'}
 const m=question.match(vague)
 if(!m||/^an?\s/i.test(m[1])||/\b(?:to|will|would|not|can|could|should|may|might|must|don['’]t|doesn['’]t|does|do)\s+$/i.test(m[1])||/^act$/i.test(m[2])&&!/^(?:[\w-]+\s+){0,3}$/.test(m[1]))return
 const earlier=past.map(namedEvent).filter(Boolean).at(-1)
 if(earlier)return {name:earlier,by:'an earlier question'}
 // A filing that mentions legislation does not say which bill. Only a name or a headline can.
 const about=m[1].trim().split(/\s+/).filter(w=>w&&!/^(?:new|proposed|recent|latest|big|whole)$/i.test(w)),same=family(m[2])
 const hits=sources.filter(s=>same.test(s)&&(about.length||/contract|deal/i.test(m[2]))&&about.every(w=>s.toLowerCase().includes(w.toLowerCase().replace(/ese$|n$/,''))))
 const names=[...new Set(hits.map(s=>namedEvent(s)||(s.length<=200?s:'')).filter(Boolean))]
 if(names.length===1)return {name:names[0].slice(0,200),by:'a saved source'}
 return {phrase:m[0].trim(),noun:m[2].toLowerCase(),options:names.slice(0,3)}
}
export const eventQuestion=(e,symbol,looked)=>'Which '+e.noun+' do you mean by “'+e.phrase+'”? Send its name or a link'+(symbol?' and I can work through how it might affect '+symbol:'')+'.'+(e.options?.length?' Saved sources mention '+e.options.map(o=>'“'+o.slice(0,120)+'”').join(' and ')+'.':looked?' Nothing saved for '+symbol+' identifies it.':'')+' I do not want to guess.'

// ---- Volume
const day=86400000
export function volumeReading(rows){
 const bar=rows?.latestDaily
 if(!bar?.date||!Number.isFinite(bar.rvol))return
 return {date:bar.date,ratio:bar.rvol,text:'Volume on '+bar.date+' was **'+bar.rvol.toFixed(2)+'×** its prior 20-session average',open:Date.now()-Date.parse(bar.date)<day}
}
export const asksSpike=q=>/\b(?:sudden|spike|spiking|surge|surging|unusual|heavy|high|elevated|huge|big|jump\w*|so much|increase\w*)\b/i.test(q)
export function noSpike(reading,rows){
 const other=(rows?.alerts?.signals||[]).find(s=>/volume/i.test(s?.text||'')&&s.asOf&&String(s.asOf).slice(0,10)!==reading.date)
 return reading.text+', which is '+(reading.ratio<.95?'below':reading.ratio<=1.05?'about':'only slightly above')+' normal. That does not show a spike, so there is no surge to explain for that session.'+(reading.open?' The session may still be open, so this can rise.':'')+(other?' An earlier alert recorded “'+String(other.text).slice(0,100)+'” for '+String(other.asOf).slice(0,10)+'.':'')+' If you mean another date or interval, name it.'
}

// ---- Statements about cause
const stockWords=/\b(?:stock|shares?|share price|price|volume|market (?:cap|value)|trading|sell-?offs?|rally|slump|investors)\b/i
const moveWords=/\b(?:sell-?offs?|rall(?:y|ied|ies)|slump\w*|plung\w+|crash\w*|declin\w+|drop\w*|f[ae]ll(?:s|ing|en)?|slid(?:es?)?|sank|tumbl\w+|surg\w+|spik\w+|jump\w*|soar\w*|climb\w*|r[io]se[sn]?|gain\w*|los(?:t|s|ses)|mov(?:e|ed|es|ements?)|down|up|higher|lower|pullbacks?|rebound\w*|bounce\w*|weakness|strength|increase[sd]?|activity)\b/i
const market=new Set(['price','high','low','cap','volume','rvol','changePct','entry','level'])
const busy=/\b(?:heavy|heavier|elevated|unusual|high|higher|extra|strong)\s+(?:trading\s+)?(?:volume|activity)\b/i,crowd=/\b(?:investors|traders|buyers|sellers|the market)\b[^,;.]{0,40}\b(?:sold|bought|selling|buying|fled|reacted|responded|panicked|rushed)\b/i
// "The bill hit the stock" and "the market reacted to the bill" name a cause without a linking word.
const struck=/\b(?:hit|hits|hurt|hurts|lifted|lifts|boosted|boosts|weigh(?:ed|s|ing) on|pressured|pressures|moved|moves|helped|sank|dragged down)\s+(?:the\s+|its\s+|their\s+)?(?:stock|shares?|share price|price)\b/i,reacted=/\b(?:market|investors|traders|stock|shares?|price)\s+(?:has |have )?(?:react(?:ed|s)?|respond(?:ed|s)?)\s+to\b/i
// "Revenue fell because..." is about the business. This check covers prices and trading volume.
function priceEffect(part){
 // A share count is a company figure. It is not a price or trading volume.
 const count=/\bshares? (?:outstanding|count)\b/gi
 if(count.test(part)&&!stockWords.test(part.replace(count,' ')))return false
 part=part.replace(count,' ')
if(busy.test(part)||crowd.test(part))return true
 if(!moveWords.test(part))return false
 if(stockWords.test(part))return !/\b(?:rsi|macd|divergence|p\/?e|multiple)\b[^,;]{0,24}$/i.test(part)
 return !metricsIn(part).some(m=>m.ids.some(id=>!market.has(id)))
}
const eventThing=/\b(?:bills?|acts?|laws?|legislation|polic(?:y|ies)|tariffs?|sanctions?|restrictions?|contracts?|deals?|news|headlines?|announce\w*|rulings?|filings?|proposals?|approvals?|orders?|reports?)\b/i
const because=/\b(?:because(?: of)?|due to|owing to|thanks to|as a result of|caused by|driven by|triggered by|sparked by|fuel(?:l)?ed by|prompted by|led by|explained by|attributed to|attributable to|stems? from|stemmed from|on the back of|in response to|reacting to|reflects?|reflected|reflecting|comes? from|came from|linked to|tied to|connected to|associated with)\b/gi
const makes=/\b(?:caused|causes|causing|triggered|triggers|drove|drives|driving|sparked|led to|leads to|pushed|sent|knocked|dragged|fuel(?:l)?ed|resulted in|results in|contributed to|weighed on|explains?|explained|accounts? for|(?:is|was|were|are) (?:the )?(?:main |real |likely )?(?:cause|reason|driver|trigger)s? (?:of|for|behind)|(?:is|was|were|are) (?:largely |likely |mainly )?(?:behind|responsible for)|is why)\b/gi
const soft=/\b(?:may|might|could|can(?:not|['’]t)|would|if|whether|possib\w+|potential\w*|perhaps|unclear|unknown|unverified|unconfirmed|no (?:\w+ ){0,3}(?:evidence|source|proof|sign|indication)|(?:not|never|n['’]t)(?: \w+){0,2} (?:verified|confirmed|established|show\w*|known|supported|proven?|clear|say|state|mean|identify|explain\w*|cause\w*|due|because|link\w*)|(?:isn|wasn|doesn|don|didn)['’]t|speculat\w*|hypothe\w+)\b/i
const clauseAt=(s,i)=>{const cuts=[...s.matchAll(/[;,—]\s|\b(?:but|so|yet)\b/g)].map(m=>m.index);return s.slice(cuts.filter(c=>c<=i).at(-1)??0,cuts.find(c=>c>i)??s.length)}
// A hedge has to come before the causal word. "Reflects panic over potential rules" still states a cause.
const hedged=(s,m)=>{const clause=clauseAt(s,m.index),start=s.lastIndexOf(clause,m.index);return soft.test(s.slice(start,m.index+m[0].length))||/\b(?:unclear|unknown|unverified|unconfirmed|possibl[ey]|perhaps|not (?:verified|confirmed|clear|known))\b/i.test(s.slice(m.index+m[0].length,start+clause.length))}
// "Sudden volume likely reflects the contract news" explains trading by an event, without a word for a price move.
const traded=/\b(?:volume|rvol|trading|spike|activity)\b/i
export function claimsCause(s){
 for(const m of s.matchAll(because))if((priceEffect(s.slice(0,m.index))||traded.test(s.slice(0,m.index))&&eventThing.test(s.slice(m.index).split(/[;,]\s/)[0]))&&!hedged(s,m))return true
 for(const m of s.matchAll(makes)){if(m[0]==='explained'&&/^\s*by\b/.test(s.slice(m.index+9)))continue;if(priceEffect(s.slice(m.index+m[0].length))&&!hedged(s,m))return true}
 // Two things that line up are not cause and effect.
 const lined=s.match(/\b(?:aligns?|aligned|lines? up|fits?) with\b/i)
 if(lined&&priceEffect(s.slice(0,lined.index))&&eventThing.test(s.slice(lined.index))&&!soft.test(s))return true
 if(eventThing.test(s)&&!soft.test(s)&&(struck.test(s)||reacted.test(s)))return true
 // "After the bill was introduced, the stock fell" implies a cause from two dates.
 const timed=s.match(/\b(?:after|following|on (?:the )?(?:news|word|reports?|back)|amid|as|since|when|once)\b([^,;.]*)/i)
 if(timed&&eventThing.test(timed[0])&&!soft.test(s)){const rest=s.slice(0,timed.index)+' '+s.slice(timed.index+timed[0].length);if(stockWords.test(rest)&&priceEffect(rest))return true}
 return /\bthe (?:cause|reason|driver|trigger)\b(?: (?:of|for|behind)[^,;.]{0,50})? (?:is|was)\b/i.test(s)&&!soft.test(s)&&!/\b(?:is|was) (?:not|un\w+|still|never)\b/i.test(s)
}
const searched=/\b(?:i|we)(?:['’]ve| have)?\s+(?:just |also |recently |now )?(?:searched|checked|looked (?:up|at|through|for)|reviewed|scanned|browsed|researched)\b[^.]*\b(?:news|web|online|internet|headlines?|filings?|articles?|sources?)\b|\b(?:after|based on|from) (?:a |my )?(?:\w+ )?search\b/i
const certain=/\b(?:[Ss]tock|[Ss]hares?|[Pp]rice|[Ii]t|[Tt]his|[A-Z]{2,6})\s+(?:to|will|should|(?:is|are) (?:going|set|likely|expected|bound|poised) to)\s+(?:\w+ly\s+)?(?:go|rise|fall|drop|climb|surge|jump|decline|rally|recover|crash|increase|decrease|move|soar|plunge|sink|gain|lose)\b/
// "Could" or "likely" with a stated condition is a scenario. The same words alone are a forecast.
const scenario=/\b(?:if|unless|should the|were the|in that case|passage|failure)\b/i,likely=/\b(?:likely|probably|possibly)\b/i
const indicator=/\b(?:rsi|macd|divergences?|fib(?:onacci)?|overbought|oversold)\b/i
// Sentences to leave out of a reply, with the reason. `needs` comes from questionNeeds.
export function refusals(needs,{live=false,sources=[]}={}){
 const cited=sources.some(claimsCause),seen=new Set()
 const refuse=sentence=>{
  if(/\b(?:filings?|headlines?|market data|price action|financial data|chart data|supplied data|data provided)\b[^.!?]{0,80}\b(?:hypothetical|simulated|fictional|fabricated|from (?:a |the )?future)\b/i.test(sentence)&&!needs?.paper){
   seen.add('provenance')
   return true
  }
  const why=claimsCause(sentence)&&!(cited&&/\b(?:headlines?|articles?|filings?|reports?|excerpts?|according to)\b/i.test(sentence))?'cause'
   :!live&&searched.test(sentence)&&!/\b(?:not|n['’]t|never)\b/i.test(sentence)?'search'
   :needs?.catalyst&&!needs.technical&&(certain.test(sentence)&&!(scenario.test(sentence)&&likely.test(sentence))||indicator.test(sentence))?'forecast':null
  if(why)seen.add(why)
  return !!why
 }
 return {refuse,seen}
}

// ---- Sources that were available
export function coverage({news,filings,online,failed,symbol}){
 const parts=[]
 if(news.items.length)parts.push(news.live?'Headlines were refreshed for this question.':(failed.news?'News could not be refreshed. ':'')+'Saved headlines are from '+news.updated+'.')
 else parts.push(failed.news?'News could not be fetched and no saved headlines are available for '+symbol+'.':'There are no saved headlines for '+symbol+'.')
 if(filings.parts.length)parts.push('Filing excerpts are from '+[...new Set(filings.parts.map(p=>p.form+' '+p.date))].join(', ')+'.')
 else parts.push('No saved filing excerpts are available. Analyze filings adds them.')
 if(filings.recent.length)parts.push('Recent filings listed but not read: '+filings.recent.map(f=>f.form+' '+f.date).join(', ')+'.')
 else if(failed.filings)parts.push('Recent filings could not be checked.')
 if(!online)parts.push('Nothing was looked up online.')
 return '**Sources** '+parts.join(' ')
}

// Titles are quoted provider data. Keep them outside model prose and keep
// complete source links in Show evidence.
export function headlineList(news,depth){
 const clean=t=>String(t||'').replace(/[\r\n*]+/g,' ').trim()
 const ordered=[...news].sort((a,b)=>String(b.date).localeCompare(String(a.date)))
 const seen=new Set(),titles=ordered.filter(n=>{const key=n.ticker+' '+n.title;if(seen.has(key))return false;seen.add(key);return true})
 return '**Headlines** · titles only\n'+titles.slice(0,depth==='quick'?2:depth==='deep'?6:3).map(n=>'• '+n.ticker+' · '+clean(n.date)+' · '+(clean(n.publisher)||'Publisher unavailable')+' — '+clean(n.title)).join('\n')
}
// The verified part of an answer when a draft fails.
export function catalystLines({needs,reading,sources,event}){
 const out=[],plain=s=>s.replaceAll('**','')
 if(needs.volume&&reading)out.push(plain(reading.text)+'. The cause is not verified.')
 else out.push(event?'The saved evidence does not show how '+event.name+' would affect results, or what caused any past price move.':'The cause of the move is not verified in the saved evidence.')
 for(const n of (sources?.news||[]).slice(0,2))out.push('A headline from '+n.publisher+' on '+n.date+', “'+n.title.slice(0,160)+'”, is a possible catalyst, not a verified cause.')
 for(const p of (sources?.filings||[]).slice(0,2))out.push('A '+p.form+' filed '+p.date+' describes related exposure. Open Show evidence to read the excerpt.')
 if(event)out.push('To judge it, check which products and regions the text covers, how much revenue comes from them and any effective date.')
 return out
}
// Excerpts that share words with the question come first.
const topical=/\b(?:china|chinese|export|tariff|sanction|legislation|regulat|licen[cs]e|contract|customer|government|policy|act|bill)\w*/gi
export function relevantParts(docs,question,limit=3){
 const words=new Set((question.toLowerCase().match(/[a-z]{4,}/g)||[]))
 return (docs||[]).flatMap(d=>(d.parts||[]).map(text=>({form:d.form,date:d.date,url:d.url,text:String(text).slice(0,565),score:new Set((text.toLowerCase().match(/[a-z]{4,}/g)||[]).filter(w=>words.has(w))).size*2+new Set((text.match(topical)||[]).map(w=>w.toLowerCase())).size})))
  .filter(p=>p.score>1).sort((a,b)=>b.score-a.score).slice(0,limit).map(({score,...p})=>p)
}
export const catalystRule=' Lead with how the event or activity bears on the business. For a proposal, give conditional scenarios for it failing and passing, with plausible upside, downside or limited impact, and the evidence that would change your view. sources.news holds titles only. Take exposure only from sources.filings and credit the filing. Nothing supplied proves why the price or volume moved, so call any cause unverified and any link a possible catalyst. Do not predict direction from indicators or say you searched.'
