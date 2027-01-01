// Ordinary Ask Grace. Decides which checked answer a question needs before a model is called. No model is involved.
import {viewWords} from './company-views.mjs'
import {askedSpans,carriedSpans,periodQuestion} from './financial-answer.mjs'
import {chartWords,owedBills,everyday} from './evidence-route.mjs'
import {matchLessons,generalQuestion,conceptQuestion,madeUpQuestion} from './academy.mjs'
import {bare,topicOf} from './companies.mjs'
import {metricsIn} from './claims.mjs'

// Whether a figure is normal for an industry needs other companies' figures. One company's filing cannot say.
const norm=/\b(?:un)?(?:usual|usually|typical|typically|normal|normally|common|average|standard|in line|high|low|higher|lower|above|below|better|worse|stronger|weaker)\b[^.!?;]{0,40}\b(?:for|among|with|than|of|to|in|versus|against)\b (?:(?:a|an|the|its|other|most|many|similar|comparable) ){0,2}(?:[\w-]+ ){0,2}(?:peers?|industry|industries|sector|competitors?|rivals?|(?:tech\w*|software|growth|retail|biotech|semiconductor|energy|industrial|consumer|young|mature|public) (?:company|companies|firms?|business(?:es)?|stocks?))\b/i
// "Below sector average" says the same without a preposition.
const against=/\b(?:above|below|beats?|beating|exceeds?|exceeding|ahead of|behind|under|over|outpac\w+|trail\w*|lag\w*|match\w*|in line with|near|better than|worse than)\b[^.!?;]{0,20}\b(?:peers?|industry|sector|competitors?|rivals?)\b|\b(?:sector|industry|peer)(?:['’]s)?[- ](?:average|median|norm|typical|leading|standard)\b/i
export const normClaim=s=>(norm.test(s)||against.test(s)||past.test(s))&&!/\b(?:not (?:show|say|know|clear|available|possible)|cannot|can['’]t|unknown|unclear|no peer|without peer|needs?|would|whether|check|compare (?:it|them)|if)\b/i.test(s)
export const asksPeers=q=>/\b(?:peers?|competitors?|rivals?|industry|sector)\b/i.test(q)
// Nothing Grace sends holds a company's own past multiples, so an average of them is a guess.
const past=/\b(?:historical|historic|(?:five|ten|three|\d+)[- ]year) (?:average|median|norm|range)s?\b/i
// Whether a price is high or low. No single figure settles it.
export const judgesPrice=q=>/\b(?:over|under)(?:valued|priced)\b|\b(?:cheap|expensive|pricey)(?:er)?\b|\bfairly (?:valued|priced)\b|\bgood (?:price|deal|value)\b/i.test(q)&&!/\d/.test(q)&&q.length<160
// "Explain that simply" and "Give me the short version" ask for the answer before again.
export const restates=q=>q.length<70&&/^\W*(?:(?:ok(?:ay)?|so|and|now|please|can you|could you)[ ,]+)*(?:(?:give|tell) me |explain |say |put |make )?(?:(?:that|it|this|the) )*(?:again )?(?:the )?(?:(?:a )?(?:short(?:er)?|quick|simple|simpler)(?: version| answer| summary)?|simply|simplify(?: (?:that|it|this))?|in (?:plain|simple) (?:english|words|terms|language)|in (?:one|two|a) sentences?|tl;?dr|briefly)(?: please)?\W*$/i.test(q)
// ---- The last question again, for a company named now or for the one that is open
// Take the company out of "Same question for BRWK" or "And BRWK?" and no word with a subject of its own is left. So the words below are the small ones of the language, and a phrase needs no entry of its own.
const bag=s=>new Set(s.split(' ')),small=bag('and also so over now ok okay fine then but please what whats how about for on with to of at as well too next instead the a that it one do try'),open=bag('this here company stock chart screen ticker time same again question thing do i have my open')
const again=bag('same again repeat likewise ditto'),around=bag('question thing this do does did ask answer run try can could would will you we i me us mean meant let lets is are be true hold holds apply applies go goes give tell show check look here'),carries=bag('over about for and too also instead now next on with do try')
// Words for what is on screen. "Mine" after another company's chart is the chart the user has open.
const mineToo=/\b(?:mine|ours)\b|\bmy (?:own )?(?:chart|screen|one)\b|\b(?:the )?(?:one|chart|stock|company) (?:right )?in front of (?:me|us)\b|\b(?:the )?(?:one|chart) (?:that )?i (?:can see|see|opened|selected|picked)\b|\b(?:the )?(?:one|chart|stock|company) (?:that )?(?:i(?:['’]?m| am)(?: currently)? (?:looking at|viewing|on)|i(?:['’]ve| have)(?: got)? (?:open|up)|on (?:my|the) screen)\b/i
const onScreen=new RegExp(mineToo.source+'|\\bthis (?:chart|screen|stock|company|ticker|one|business)\\b|\\b(?:the )?(?:open|current) (?:chart|screen|stock|company|ticker|one)\\b|\\b(?:chart|stock|company|one)\\b[^?]{0,12}\\bopen\\b|\\bon (?:my |the )?screen\\b','i')
export function repeats(question,spans=[]){
 if(question.length>90)return
 let text=question;for(const s of [...spans].sort((a,b)=>b.start-a.start))text=text.slice(0,s.start)+' '+text.slice(s.end).replace(/^['’]s\b/,'')
 const left=text.toLowerCase().replace(/\b(?:that|which)(?:['’]s| is) (?=open\b)/g,' ').replace(/['’]/g,'').match(/[a-z0-9$%]+/g)||[],symbols=[...new Set(spans.map(s=>s.symbol))]
 // "Run that for BRWK" means the last question, and so does "Is that true for BRWK?" "What is it about BRWK?" does not.
 const firm=left.some(w=>again.has(w))||spans.length>0&&/\b(?:that|it|this)\b/i.test(question)&&/\b(?:for|at|with|on)\s+$/i.test(question.slice(0,Math.min(...spans.map(s=>s.start))))
 if(!spans.length){
  if(left.every(w=>small.has(w)||open.has(w))&&/\b(?:this|here|same|that one|open|my (?:chart|screen))\b/i.test(question))return {firm,symbols}
  // "Same question for Zephyr" names something that no saved company matches.
  const name=firm&&question.match(/\b(?:for|at|about|on|with)\s+([A-Z][\w.&-]*(?:\s+[A-Z][\w.&-]*)*)\W*$/)?.[1],words=name&&name.toLowerCase().match(/[a-z0-9$%]+/g)
  return words&&left.filter(w=>!words.includes(w)).every(w=>small.has(w)||again.has(w)||around.has(w))?{firm,symbols,unknown:name}:undefined
 }
 // A company's name and nothing else answers "which one?" or puts the last question to it.
 if(left.every(w=>/^(?:i|mean|meant|please|ok|okay|no|yes|sorry)$/.test(w)))return {firm,symbols}
 // "Switch to BRWK" and "Back to BRWK now" end on the company and say only where to go. A question, a comparison or a figure in front of it says more.
 const lead=question.slice(0,Math.min(...spans.map(s=>s.start))),tail=question.slice(Math.max(...spans.map(s=>s.end)))
 if(symbols.length===1&&/^\W*(?:[\w'’]+\s+){1,5}to\s+(?:the )?$/i.test(lead)&&/^\W*(?:(?:please|now|then|instead|next|again)\W*)*$/i.test(tail)&&!/^\W*(?:who|what|when|where|why|how|which|is|are|was|were|do|does|did|has|have|can|could|will|would|should)\b|\b(?:compar\w*|relative|close|next|similar|equal|add|sell\w*|sold|owe\w*|lend\w*|lent|happen\w*)\b/i.test(lead)&&!ownSubject(lead))return {firm:true,symbols}
 return left.every(w=>small.has(w)||firm&&(again.has(w)||around.has(w)))&&(firm||left.some(w=>carries.has(w)))?{firm,symbols}:undefined
}
// "Now do Zephyr" and "Try Zephyr next" are small words around one name. The name is then looked up as in "for Zephyr", so no verb needs an entry.
function spansIn(text,find){
 const spans=find(text);if(spans.length||text.length>90)return spans
 const words=[...text.matchAll(/[A-Za-z0-9$%][\w.&'’-]*/g)].map(m=>({text:m[0].replace(/[.'’-]+$/,''),at:m.index})).filter(w=>!small.has(w.text.toLowerCase())&&w.text.toLowerCase()!=='please')
 if(!words.length||words.length>4||!words.every(w=>/^[A-Z]/.test(w.text)))return spans
 const start=words[0].at,end=words.at(-1).at+words.at(-1).text.length,lead='Same question for ',hit=find(lead+text.slice(start,end))
 return hit.length===1&&hit[0].start===lead.length&&hit[0].end===lead.length+end-start?[{...hit[0],start,end}]:spans
}
export const sameAgain=q=>{const r=repeats(q);return !!r&&!r.unknown}
const joins=/^\W*(?:and|also|so|but|then|why|how come|what about|how about)\b/i,named=l=>l.length<2?l[0]||'':l.slice(0,-1).join(', ')+' and '+l.at(-1)
const lastAsked=(turns,chat)=>{const chain=[];for(const t of turns.filter(m=>m.role==='user').map(bare).filter(t=>!chat(t)).reverse()){chain.unshift(t);if(!leansOn(t)&&!yearBefore(t))break}return chain}
// The user's own last question and the follow-ups that lean on it, moved to other companies. Only questions move. No reply and no figure does.
// `find` gives the companies in a text with their places. `private` tells a question about the user's own account.
function moved(turns,symbols,{find,chat,private:mine,selected}){
 const chain=lastAsked(turns,chat)
 if(!chain.length||yearBefore(chain[0])||joins.test(chain[0]))return {why:'none'}
 // After "What is channel stuffing?" and "Is that happening here?", the second question is the one about a company.
 const idea=conceptQuestion(chain[0])||generalQuestion(chain[0])||madeUpQuestion(chain[0]),k=idea?1:0;if(!chain[k])return {why:'apart'}
 // "My cost in NMBL" moves to another company. "My cash" belongs to none.
 const spans=find(chain[k]);if(!spans.length&&mine(chain[k]))return {why:'apart'}
 const old=[...new Set(chain.flatMap(t=>find(t).map(s=>s.symbol)))];if(old.length>1)return {why:'several',old}
 const to=symbols.join(' and ');let text=chain[k]
 if(spans.length)for(const s of [...spans].sort((a,b)=>b.start-a.start))text=text.slice(0,s.start)+to+text.slice(s.end)
 else if(symbols.length>1||symbols[0]!==selected)text=/\bthis (?:company|stock|business|one)\b/i.test(text)?text.replace(/\bthis (?:company|stock|business|one)\b/i,to):text.replace(/[\s?.!]*$/,end=>' for '+to+(end.trim()||'?'))
 return {turns:chain.map((t,i)=>i===k?text:t)}
}
// Puts the question a repeat stands for in its place, in the history and for the message just sent. Returns the history and either a question to ask now or a reply that says what is unclear.
export function repeated(question,history,{selected,here=selected,...tools}){
 const settled=[],turn=(m,tag)=>({role:'user',content:tag+m})
 // "Is mine in it as well?" names no subject of its own, so it is the last question for the open chart.
 const own=text=>text.length<90&&mineToo.test(text)&&!ownSubject(text.replace(mineToo,' '))&&!spansIn(text,tools.find).length&&lastAsked(settled,tools.chat).some(t=>tools.find(t).some(s=>s.symbol!==selected))
 const read=(text,open)=>{const r=repeats(text,spansIn(text,tools.find))||(own(text)?{firm:true,symbols:[]}:undefined),symbols=r?.symbols.length?r.symbols.slice(0,3):open?[open]:[];return r&&{...r,symbols}}
 for(const m of history||[]){
  const text=bare(m),tag=m.content.slice(0,m.content.length-text.length),topic=tag.slice(1,-2),r=m.role==='user'&&read(text,topic||selected),to=r&&!r.unknown&&r.symbols.length&&moved(settled,r.symbols,{...tools,selected:topic||selected})
  if(to?.turns)settled.push(...to.turns.map(t=>turn(t,tag)));else settled.push(m)
 }
 const r=read(question,here);if(!r)return {history:settled}
 const no=answer=>({history:settled,answer})
 // Cash, shares and cost can be the company's or the user's. Chart questions cannot.
 if(mineToo.test(question)&&!/\b(?:chart|screen|open)\b/i.test(question)){const before=lastAsked(settled,tools.chat).join(' ');if(!chartWords.test(before)&&/\b(?:cash|shares?|positions?|cost|returns?|gains?|worth|dividends?|holdings?|money)\b/i.test(before)&&tools.find(before).length)return no('Do you mean '+selected+', which is open, or your own account? Name one, for example “the same for '+selected+'” or “how much cash do I have?”')}
 if(r.unknown)return no('I could not match '+r.unknown+' to a company in the saved SEC directory. Check the symbol, or refresh SEC to update the directory.'+(selected?' I did not use '+selected+' in its place.':''))
 if(!r.symbols.length)return {history:settled}
 const to=moved(settled,r.symbols,{...tools,selected}),who=named(r.symbols)
 if(to.turns)return {history:settled,ask:to.turns.at(-1),before:to.turns.slice(0,-1).map(t=>turn(t,selected?'['+selected+'] ':'')),symbols:r.symbols}
 // "What about BRWK?" can also open a new subject, so only plain words for a repeat lead to a question.
 if(!r.firm||!repeats(question,spansIn(question,tools.find)).symbols.length)return {history:settled}
 return no(to.why==='several'?'Your last question named '+named(to.old)+'. Which one should '+who+' replace, or should I compare all of them?':to.why==='apart'?'Your last question was not about one company, so I cannot repeat it for '+who+'. What would you like to know about it?':'I have no earlier question to repeat for '+who+'. Ask it in full, for example “What was free cash flow at '+r.symbols[0]+' last year?”')
}
// Facts about a company that no statement figure holds, with the public document that does.
const outside=[
 [/\b(?:who (?:runs|leads|founded|owns|manages)|ceo|cfo|founders?|management team|executives?|board of directors|insiders?)\b|\bmanagement\b[^?]{0,20}\b(?:any good|good|bad|competent|capable|trustworthy|honest|track record)\b|\b(?:good|bad|competent|capable|honest) management\b/i,'who runs or owns the company','The latest proxy statement (DEF 14A) covers management and ownership'],
 [/\bmoats?\b|\bcompetitive (?:advantage|position|edge)\b/i,'its competitive position','The business and risk sections of the latest 10-K are the place to start'],
 [/\bhow (?:does|do) (?:they|it|the (?:company|business)|[A-Z]{1,5}) (?:actually )?make (?:its |their )?money\b|\bwhat (?:does|do|is)\b[^?]{0,40}\b(?:do|make|sell|business)\b|\bbusiness model\b|\b(?:main |key |its )?(?:products?|customers)\b(?![^?]{0,30}\b(?:pay|pays|paying|paid|owe|owes|late)\b)/i,'what the business does','Item 1 of the latest 10-K describes its products and customers']
]
export function outsideFigures(question){const o=outside.find(([re])=>re.test(question));return o&&!(o===outside[2]&&askedSpans(question).length)&&{what:o[1],where:o[2]}}
const coin=/^(?:BTC|ETH)-USD$/,news=/\b(?:news|headlines?|announce\w*|lawsuits?|tariffs?|bills?|congress)\b/i
// Estimates, guidance and report dates are not in the filed statements.
const elsewhere=/\b(?:estimates?|guidance|outlook|analysts?|consensus|price targets?|earnings (?:date|call|day|season|release)|report(?:s|ing)? (?:its )?(?:earnings|results)|when (?:does|do|is|are|will))\b/i
// "And is that a problem?" and "Why?" have no subject of their own.
const leaning=/^\W*(?:and|also|so|but|then|which (?:of (?:those|these|them)|ones?)|ok(?:ay)?|what about|how about|why|how come|is (?:that|this|it)|was (?:that|this|it)|does (?:that|this|it)|did (?:that|this|it)|how much of (?:that|this|it)|(?:did|do|does|have|has) (?:they|it|the (?:company|business)) (?:ever |also )?(?:do|done|have|had|make|made|pay|paid) (?:one|any|that|this|so|it)\b|(?:how )?(?:has|had|have|did|does|is|was|were|are|will|would|could) (?:that|those|these)|(?:compared|versus|vs))\b/i
// A question made only of small words, a judgement and a time has no subject of its own: "Better or worse a year later?", "Did it pick up after that?" The classes are closed, so a new sentence needs no entry.
const plainWords=bag('a an the and or but so then also is are was were be been being do does did has have had will would could can it its they them their that this these those there things any much many more most less least how what which when about for in on at of to by from with than as at all too very really quite even still just not no yes if same one ones'),judging=bag('better worse best worst good bad great poor fine ok okay healthy unhealthy normal unusual high higher low lower big bigger small smaller large larger strong stronger weak weaker enough lot improve improved improvement improving worsen worsened worsening progress rise rose risen fall fell fallen grow grew grown shrink shrank drop dropped change changed increase increased decrease decreased pick picked recover recovered recovery turn turned around get got gotten getting go went gone up down steady flat'),timing=bag('full fiscal twelve months year years quarter quarters later after afterwards earlier before since following next previous prior then ago time two three over')
const judges=w=>judging.has(w)||/ier$/.test(w)&&!/^(?:supplier|carrier|courier|barrier)$/.test(w)
// "A year later", "two years on", "the following year".
const counted={two:2,three:3},ahead=/\b(?:(two|three)|a|one|the) (?:fiscal |full )?years? (?:later|on|after)\b|\b(?:twelve|12) months (?:later|on|after)\b|\bafter (?:(two|three)|a|one|the) (?:fiscal |full )?years?\b(?! of\b)|\bafter (?:twelve|12) months\b(?! of\b)|\b(?:the )?(?:following|subsequent) (?:fiscal )?year\b|\bthe next (?:fiscal )?year\b|\byear after\b/i,stated=t=>[...new Set(t.match(/\b(?:19|20)\d\d\b/g)||[])]
const noSubject=q=>{const words=q.toLowerCase().replace(/['’](?:s|re|ve|d|ll)\b/g,'').replace(/n['’]t\b/g,' not').match(/[a-z]+/g)||[];const odd=words.filter(w=>!plainWords.has(w)&&!judges(w)&&!timing.has(w)),did=q.match(/\bdid (?:it|they|that|this|those|these) (\w+)/i)?.[1].toLowerCase()
 // One unfamiliar word is the verb in "Did they climb the next year?".
 return q.length<90&&words.length>1&&(odd.length?odd.length===1&&odd[0]===did&&ahead.test(q):words.some(judges)||ahead.test(q))}
// "And the year before?" asks the last question again for the period before the one just answered.
export const yearBefore=q=>q.length<60&&/^\W*(?:(?:ok(?:ay)?|and|so|now|then|what about|how about|what (?:was|were) (?:it|they|that)|in|for)[ ,]+)*(?:the )?(?:year before(?: (?:that|then|this))?|(?:previous|prior|preceding) (?:fiscal )?year|(?:a )?year earlier)\W*$/i.test(q)
export const leansOn=question=>(leaning.test(question)||noSubject(question))&&question.length<160&&!askedSpans(question).length
// ---- The year a follow-up is about
// Words that set a period of their own, and the present tense, which asks about now.
const ownPeriod=/\b(?:last|past|this (?:year|quarter|month)|since|ttm|trailing|quarter\w*|Q[1-4]|now|today|current(?:ly)?|latest|recent(?:ly)?|still|ever|always|historical\w*|trend\w*|over time|years|months|next|so far)\b/i,present=/\b(?:is|are|isn['’]t|aren['’]t|does|do|don['’]t|doesn['’]t|has|have|can|will)\b/i
export const step=t=>{const m=t.match(ahead);return m?counted[(m[1]||m[2])?.toLowerCase()]||1:yearBefore(t)?-1:0},inYear=(t,year)=>stated(t).length===1?t.replace(stated(t)[0],String(year)):t.replace(/[\s?.!]*$/,end=>' in '+year+(end.trim()||'?'))
const ideas=t=>conceptQuestion(t)||generalQuestion(t)||madeUpQuestion(t)
// The fiscal year the user's questions have reached, or nothing when they are about the latest one.
export function yearInPlay(turns,{selected,find,chat}){
 let year,tag
 for(const m of turns){
  if(m.role!=='user')continue
  const t=bare(m),topic=topicOf(m);if(topic&&topic!==tag){if(tag!==undefined)year=undefined;tag=topic}
  if(chat(t)||ideas(t))continue
  const own=stated(t),spans=spansIn(t,find)
  if(own.length)year=own.length===1&&!/\b(?:since|after|before|until)\b/i.test(t)?+own[0]:undefined
  else if(step(t))year&&=year+step(t)
  else if(leansOn(t)||repeats(t,spans))continue
  // A full question with its own company, its own period or the present tense leaves the year behind.
  else if(spans.length||ownPeriod.test(t)||present.test(t)&&ownSubject(t))year=undefined
 }
 return tag===undefined||tag===selected?year:undefined
}
// "Operating cash flow?" after a question about 2024 is about 2024. Only a filed figure takes the year.
// Part of a year. The follow-up keeps its own rule in claims.mjs and is never widened to the whole year.
const partYear=/\b(?:Q[1-4]|[1-4]Q|H[12]|quarter\w*|half|month\w*|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b|\b(?:in|of|since) may\b|\b(?:19|20)\d\d-\d\d/i
export const inPlayYear=(question,year,turns=[])=>year&&!stated(question).length&&ahead.test(question)&&!leansOn(question)&&askedSpans(everyday(question)).length?inYear(question.replace(ahead,' ').replace(/\s+/g,' ').replace(/ (?=[?.!])/g,''),year+step(question)):!year||partYear.test(turns.filter(m=>m.role==='user').map(bare).findLast(t=>stated(t).length)||'')||stated(question).length||step(question)||ownPeriod.test(question)||present.test(question)||leansOn(question)||chartWords.test(question)||viewWords(question)||!askedSpans(everyday(question)).length?question:inYear(question,year)
// What a follow-up without a figure of its own asks, in which year, and the question it leans on.
export function carriedPeriod(question,earlier,year){
 if(!earlier)return {text:question}
 const base=year?inYear(earlier,year):earlier,by=step(question)
 if(!year||!by||stated(question).length)return {text:periodQuestion(question,base),earlier:base}
 const at=inYear(earlier,year+by),rest=question.replace(ahead,' ').replace(/\s+/g,' ')
 // Over one year the comparison on file answers "better or worse?". Over two it would be against the wrong year, so the figures speak for themselves.
 return by===1&&/[a-z]/i.test(rest.replace(/^\W*(?:and|or|so|then|but|what about|how about|that|in|for|now)\b/i,''))?{text:at,year:year+by,said:rest,earlier:at}:{text:at,year:year+by,said:at,earlier:''}
}
// "The following year" can only follow a question that stated a year, so a lesson asked in between does not take its place.
export const datedBefore=(question,asked)=>ahead.test(question)&&leansOn(question)?asked.findLast(t=>!leansOn(t)&&!ideas(t)&&(stated(t).length===1||carriedSpans(t).length)):undefined
// ---- The company a question is about when it names none
// A definite word, or no subject at all, keeps the company under discussion.
const pointing=/\b(?:it|its|they|them|their|that|those|these|this(?! (?:year|quarter|month|week)\b)|the (?:company|business|firm|stock|shares))\b|(?<!\b(?:is|are|was|were|be|been|has|have) )\bthere\b(?! (?:is|are|was|were|has|have|any|a|an|no)\b)|^\W*(?:and|also|but|so|then|or|why|how come|same|what about|how about)\b/i
const ownSubject=q=>{const t=everyday(q);return askedSpans(t).length>0||metricsIn(t).length>0||chartWords.test(t)||news.test(t)||elsewhere.test(t)||health.test(t)||review.test(t)||!!viewWords(t)||judgesPrice(t)}
// Read from the user's own questions only, oldest first. "turns" may reach further back than the history a model gets.
// Returns the company, the word that the open one is meant, or the companies to choose from. Nothing means that the open company was never left.
export function companyInPlay(question,turns,{selected,find,chat,private:mine}){
 const names=t=>[...new Set(spansIn(t,find).map(s=>s.symbol))],idea=t=>conceptQuestion(t)||generalQuestion(t)||madeUpQuestion(t)
 let at=[],run=0,open=false,tag,last='',seen=[]
 // A full question after one mention of another company could go back to the open one. After two in a row, or when the open one never came up, it does not. A chart question after filed figures could mean the chart on screen.
 const unsure=(q,before)=>!pointing.test(q)&&ownSubject(q)&&(chartWords.test(q)?!chartWords.test(before):open&&run<2)
 for(const m of turns){
  if(m.role!=='user')continue
  const text=bare(m),topic=topicOf(m);if(topic&&topic!==tag){if(tag!==undefined){at=[];run=0;open=false;seen=[]}tag=topic}
  if(chat(text))continue
  const found=names(text)
  if(found.length){run=found.length===1&&at.length===1&&at[0]===found[0]?run+1:1;at=found;open||=found.includes(selected)}
  else if(mine(text)||idea(text))continue
  else if(onScreen.test(text)){at=[selected];run=1;open=true}
  else if(!at.length||at[0]===selected&&at.length===1)open=true
  else if(!unsure(text,last))run++
  last=text;for(const s of at.length?at:[selected])seen=[...seen.filter(x=>x!==s),s]
 }
 // "Which of the two?" after a question about each.
 if((tag===undefined||tag===selected)&&seen.length>1&&/\b(?:(?:of )?the two(?: of them)?|both|either (?:one|of them)|which (?:one|of them|of these|of those|company))\b/i.test(question)&&!mine(question)&&!idea(question))return {both:seen.slice(-2)}
 if(tag!==undefined&&tag!==selected||!at.length||at.length===1&&at[0]===selected||mine(question)||idea(question))return {}
 if(onScreen.test(question))return {here:true}
 if(at.length>1)return {choose:at}
 return unsure(question,last)?{choose:[at[0],selected]}:{symbol:at[0]}
}
export const chooseCompany=(list,open)=>'Do you mean '+list.map(s=>'**'+s+'**'+(s===open?', which is open':'')).join(list.length>2?', ':' or ')+'? Your question names no company, and the conversation covers more than one. Reply with the name, and I will answer it for that company.'
// Amounts someone makes up are theirs, not the company's. "Suppose revenue falls 30%" still asks about the company.
const madeUp=/\b(?:suppose|imagine|assume|say|pretend|hypothetical\w*|fictional)\b[^?]*(?:\$\s?\d|\b\d[\d,.]*\s?(?:thousand|million|billion|trillion|[kmb])\b)/i
// Words about the health of a business or the honesty of its books. Its filings answer them, whatever chart is open.
const health=/\b(?:red flags?|warning signs?|accounting|earnings quality|quality of (?:its |the )?earnings|cook\w* the books|manipulat\w*|(?:solid|sound|strong|weak|shaky|stable|healthy) (?:are|is) (?:the |its |their )?(?:finances|financials|books|accounts)|(?:is|are) (?:the |its |their )?(?:finances|financials)\b|financial(?:ly)? (?:health\w*|shape|position|strength|strong|condition|sound|stable)|main risks?|biggest risks?|key risks?|weakness(?:es)?|how healthy|(?:how(?:['’]s| is) (?:it|the (?:company|business)) (?:doing|performing))|in good shape|in trouble|(?:is|are) (?:it|they|this|that|the (?:company|business))\b[^?]{0,20}\bsafe\b|safe (?:company|business)|should (?:i|we|anyone|investors?) (?:be )?(?:worr\w+|concerned)|(?:scar|frighten|alarm)(?:e|es|ed|s|y|ing)?\b(?= (?:me|you|us|investors?|people|anyone|owners?|shareholders?)\b)|(?:anything|something) (?:to worry|wrong|concerning)|hid(?:e|ing) (?:any|some)thing)\b/i
// "What changed most last year?" and "Summarize the last two years" ask for the figures as a whole.
const review=/\b(?:better|worse|best|worst) (?:year|quarter)\b|\b(?:overall|big|whole|general) picture\b|\bwhere (?:does|do) (?:it|they|things|the (?:company|business)) stand\b|\b(?:year|quarter)\b[^?]{0,12}\b(?:go|gone|went) (?:well|badly|wrong)\b|\b(?:good|bad|strong|weak|decent|rough) (?:last )?(?:year|quarter)\b|\bwhat(?:['’]s| has| have)? changed\b[^?]{0,30}\b(?:years?|quarters?|20\d\d)\b|\b(?:summar\w+|overview|recap)\b[^?]{0,40}\b(?:years?|quarters?|results|financials|finances|business|company|performance)\b/i
// How a share trades, what is on screen and what the user should do are not in a filing.
const priced=/\b(?:looks?|looking|screen|see|seeing|volatil\w*|swing\w*|price[ds]?|pricing|trad(?:e|es|ed|ing)|beta|momentum|rall(?:y|ies|ied|ying)|dips?|dipped|peak\w*|bottom\w*|bounc\w*|sell-?off|crash\w*|squeeze|short(?:ed|ing| interest| sellers?)?|liquid to trade|spread|gap(?:s|ped)?|run(?:ning)? up|(?:go(?:ing)?|went|gone) (?:up|down)|up or down|down today|up today|today|tomorrow|this (?:week|month)|entry|exit|stop[- ]loss|target|buy|sell|hold|own)\b/i
// "Did the shares crash?" asks about the price. "Did the share count rise?" does not.
const quoted=q=>/\b(?:shares?|stock)\b[^?]{0,20}\b(?:crash\w*|plung\w*|tumbl\w*|soar\w*|surg\w*|rall\w*|jump\w*|f[ae]ll\w*|drop\w*|slid\w*|sink\w*|sank|climb\w*|(?:go|going|went|gone) (?:up|down))\b/i.test(q)&&!/\b(?:outstanding|count|number of|how many|dilut\w*|issu\w*|buybacks?|repurchas\w*|compensation|pay|per share)\b/i.test(q)&&askedSpans(q).every(m=>m.key==='shares')
// Returns how the saved statements should answer, or nothing. `earlier` is the user's own last question about the same company.
export function statementAsk(question,{needs,symbols=[],supplied='',earlier=''}={}){
 if(!needs||supplied||needs.ledger||symbols.length!==1||coin.test(symbols[0]))return
 if(madeUp.test(question))return
 question=everyday(question)
 const view=viewWords(question)
 // A chart word settles it. Loose words such as "signs" do not.
 if(chartWords.test(question)||news.test(owedBills(question)))return
 if(view)return {view:true,earlier:''}
 if(needs.valuation||needs.events||needs.personal||needs.paper||elsewhere.test(question))return
 if(needs.technical&&!needs.statements)return
 // A short follow-up keeps the subject of the question before it, including a lesson such as channel stuffing.
 if(earlier&&leansOn(question)&&(carriedSpans(earlier).length||stated(earlier).length||viewWords(earlier)||matchLessons(earlier).length)&&!chartWords.test(earlier))return {earlier}
 if(quoted(question))return
 if(needs.statements||askedSpans(question).length||health.test(question)||review.test(question))return {earlier:''}
 // Any other question about the open company starts from its filings too. A free draft on it is where small models invent a trend. One that speaks to Grace or about the user is left alone.
 if(needs.general&&question.length<200&&!generalQuestion(question)&&!priced.test(question)&&(/\b(?:walk|take|talk|run) me through\b/i.test(question)||/\b(?:it|its|it['’]s|they|them|their|this|here|the (?:company|business|stock|firm))\b/i.test(question)||question.includes(symbols[0])||!/\b(?:i|i['’]m|me|my|you|your|we|us|our)\b/i.test(question)))return {earlier:'',open:true}
}