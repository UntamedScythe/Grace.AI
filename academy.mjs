// Grace Finance Academy. Small lessons that ship with the app and explain how to read a figure or a gap between two figures.
// A module is a list of lessons in its own file. Adding one means importing it here. Chat code does not change.
// Lessons are reference text chosen by plain rules. Nothing is trained, nothing is learned from the user and nothing is fetched.
import finance from './financial-facts.js'
import {formulas as ratios} from './forensic.mjs'
import {formulas as sums,workout} from './valuation-math.mjs'
import {module as accounting} from './academy-accounting.mjs'
import {module as valuation} from './academy-valuation.mjs'

const formulas={...ratios,...sums}
export const modules=[accounting,valuation]
export const knowledgeVersion=modules.map(m=>m.id+'@'+m.version).join(' ')
export const lessons=modules.flatMap(m=>m.lessons.map(l=>({...l,module:m.id,version:m.version})))
const byId=Object.fromEntries(lessons.map(l=>[l.id,l]))
export const lesson=id=>byId[id]

// Every field a lesson needs. A missing one stops the tests, not the user.
// `example` is a worked example with fictional numbers. `general` marks questions that are about the idea even when they say "its". `yes` marks questions whose answer is yes.
const texts=['id','subject','category','title','explain','counter','confidence'],lists=['asks','evidence','relations','formulas','steps','reading','signs','ordinary','limits','needs','sources','cases','wrong','over']
export function checkModule(m){
 const problems=[],ids=new Set(),say=(l,why)=>problems.push(m.id+'/'+l.id+' '+why)
 if(!/^\d+\.\d+\.\d+$/.test(m.version)||!/^\d{4}-\d\d-\d\d$/.test(m.reviewed)||!/^\d{4}-\d\d-\d\d$/.test(m.review))problems.push(m.id+' needs a version, a review date and the next review date')
 for(const l of m.lessons){
  if(ids.has(l.id))say(l,'repeats an ID');ids.add(l.id)
  for(const k of texts)if(typeof l[k]!=='string'||!l[k].trim())say(l,'has no '+k)
  for(const k of lists)if(!Array.isArray(l[k]))say(l,'has no list of '+k)
  for(const k of ['asks','steps','ordinary','limits','needs','sources'])if(!l[k]?.length)say(l,'has an empty list of '+k)
  for(const k of l.evidence)if(!Object.hasOwn(finance.finNames,k))say(l,'names an unknown figure '+k)
  for(const k of ['general','yes'])if(l[k]!==undefined&&!(Array.isArray(l[k])&&l[k].every(re=>re instanceof RegExp)))say(l,'has a bad list of '+k)
  if(l.example!==undefined&&!(/fictional/i.test(l.example)&&/\d/.test(l.example)))say(l,'needs fictional numbers in its example')
  for(const s of l.sources)if(!m.sources[s])say(l,'names an unknown source '+s)
  for(const [,,fn] of l.formulas)if(fn&&!formulas[fn])say(l,'names an unknown formula '+fn)
  if(l.shows&&(!l.relations.includes(l.shows)||m.lessons.some(x=>x!==l&&x.shows===l.shows)))say(l,'must be the one lesson for '+l.shows)
  if(l.explain.split(/\s+/).length>50)say(l,'explains in more than 50 words')
 }
 for(const l of m.lessons)for(const id of l.over)if(!m.lessons.some(x=>x.id===id))say(l,'replaces an unknown lesson '+id)
 return problems
}
// Rules change. A lesson past its review date says so instead of sounding current.
export const stale=(l,today=new Date().toISOString().slice(0,10))=>modules.find(m=>m.id===l.module).review<today

// ---- Choosing lessons
// A specific lesson replaces the general one it covers, so two lessons never give rival advice on one question.
const settle=list=>list.filter(l=>!list.some(o=>o!==l&&o.score>=l.score&&o.lesson.over.includes(l.lesson.id)))
export function matchLessons(question){
 const text=String(question).slice(0,1200)
 return settle(lessons.map((lesson,order)=>({lesson,order,score:lesson.asks.filter(re=>re.test(text)).length})).filter(l=>l.score)).sort((a,b)=>b.score-a.score||a.order-b.order)
}
// A new wording can miss every pattern above. The lesson is then found by the words it shares with the question. A word counts more the fewer lessons use it.
// One shared word is never enough, and neither is a near tie. No lesson is better than the wrong one.
const filler=new Set('and between instead move moves moving let lets quick quickly bad high low sign tell'.split(' ').concat('about above after again all also always another any anything are because been before being both business businesses but can cannot case change changes come companies company could did does doing done each else even ever example explain fact figure firm firms first for from generally get gets give given good great happen happens have having help how into its just keep kind know less like long look lot made make makes making many matter matters mean means might more most much must need needs never new nor not nothing now number numbers off often one only other others our out over own part people person really reason right same say says see seem should show simple some someone something sometimes still such take takes tell than that the their them then there these they thing things this those through time times too two under use used uses using usually very want was way well were what when where whether which while who whole why will with without work works would wrong year years you your'.split(' ')))
const alike={bust:'bankrup',broke:'bankrup',insolvent:'bankrup',insolvency:'bankrup',worth:'value',worthy:'value',valuation:'value',valued:'value',valuing:'value',values:'value',shareholder:'owner',shareholders:'owner',stockholders:'owner',holders:'owner',shares:'share',sharing:'share',stocks:'stock',employees:'staff',workers:'staff',faster:'grow',growth:'grow',grows:'grow',growing:'grow',expanding:'grow',expands:'grow',expand:'grow',comparison:'peer',compare:'peer',comparing:'peer',unprofitable:'unprofit',lossmaking:'unprofit',borrowed:'debt',borrowing:'debt',loans:'debt',owed:'debt',owes:'debt',owe:'debt',rivals:'peer',competitors:'peer',peers:'peer',similar:'peer',comparable:'peer',sales:'revenue',unsold:'inventory',stockpile:'inventory',perpetual:'forever',perpetuity:'forever',eternity:'forever',endlessly:'forever',indefinitely:'forever',economy:'economy',buyers:'customer',clients:'customer',customers:'customer',vendors:'supplier',suppliers:'supplier'}
const root=w=>alike[w]||w.replace(/(?:ations?|ments?|ings?|ed|ies|es|s|ly|ity)$/,'').slice(0,7)
const termsOf=text=>[...new Set((String(text).toLowerCase().replace(/interest rates?/g,' discount rates ').replace(/\b(?:share|stock) prices?\b/g,' price ').replace(/loss[- ]making|never (?:earned|made|turned) (?:a )?profit|no (?:profits?|earnings)|not (?:yet )?profitable|los(?:es|ing) money/g,' lossmaking ').match(/[a-z]{3,}/g)||[]).filter(w=>!filler.has(w)).map(root))]
const shelf=lessons.map(l=>{const at=new Map(),put=(text,w)=>{for(const t of termsOf(text))at.set(t,Math.max(at.get(t)||0,w))};for(const t of [...l.steps,...l.reading,...l.signs,...l.ordinary,...l.limits,l.counter,l.example||''])put(t,1);put(l.explain,2);put(l.asks.map(re=>re.source.replace(/\\[a-z]|\W/gi,' ')).join(' '),2);put(l.title,3);return {lesson:l,at}})
const spread=new Map();for(const {at} of shelf)for(const [t,w] of at)if(w>1)spread.set(t,(spread.get(t)||0)+1)
const rare=t=>Math.log(1+lessons.length/(spread.get(t)||.5))
export function nearestLesson(question){
 const terms=termsOf(String(question).slice(0,600));if(!terms.length)return
 const total=terms.reduce((n,t)=>n+rare(t),0),ranked=shelf.map(({lesson,at})=>{const hit=terms.filter(t=>at.has(t));return {lesson,hit:hit.filter(t=>at.get(t)>1).length,score:hit.reduce((n,t)=>n+rare(t)*at.get(t)/3,0)/total}}).sort((a,b)=>b.score-a.score),[one,two]=ranked
 // One word is enough when it is the whole subject of the question and names a single lesson.
 if(terms.length===1)return shelf.filter(({at})=>at.get(terms[0])===3).length===1&&ranked.length?shelf.find(({at})=>at.get(terms[0])===3).lesson:undefined
 return one.hit>=2&&one.score>=.33&&(one.score>=.6||one.score>=two.score*1.12)?one.lesson:undefined
}
// The lesson for a general question. A pattern written for it comes first.
// Whether something is good or bad is a judgement, and a question with amounts wants a sum. Shared words cannot show that a lesson gives either.
export const lessonOn=question=>matchLessons(question)[0]?.lesson||(/\b(?:always|necessarily|automatically|inherently) (?:an? )?(?:good|bad|harmful|dangerous|healthy|unhealthy)\b|\$\s?\d/i.test(question)?undefined:nearestLesson(question))
// With figures attached, a lesson must match the question or explain a relationship that stands out. `found` lists those relationships, most important first.
export function lessonsFor(question,{found=[],limit=2}={}){
 const asked=matchLessons(question).map(l=>l.lesson),shown=found.flatMap(id=>lessons.filter(l=>l.shows===id).slice(0,1)),out=[]
 for(const l of [...asked,...shown])if(!out.includes(l)&&!out.some(o=>o.over.includes(l.id)))out.push(l)
 return out.slice(0,limit)
}
// The part of a lesson a model sees. Small models lose the question in a long prompt, so this stays short.
export const briefLimit=460
export function brief(l){
 const parts=[l.explain,l.limits[0]],extra='Ordinary reasons include '+l.ordinary.slice(0,2).join(' or ')+'.'
 const text=parts.join(' ')
 return text.length+extra.length<briefLimit?text+' '+extra:text
}

// ---- Questions about an idea rather than a company
// Words that point at one company or period. A question with any of them needs figures, not a lesson.
// "Why is cash coming in slower than profit?" describes something under way, so it is about the open company. "Why is a company growing" is not.
const underway=text=>/\b(?:is|are) (?:the |net |operating |free )*(?:cash|profits?|sales|revenues?|margins?|debt|inventory|receivables|earnings|customers|suppliers|costs)\b(?: flows?)? (?:\w+ )?(?:com|fall|ris|grow|shrink|declin|slow|gett|tak|build|pay|increas|decreas|dropp|go)\w*ing\b/i.test(text)&&!/\b(?:an?|any) [a-z]|\b(?:companies|firms|businesses)\b/i.test(text)
const specific=/\b(?:this|these|that|those) (?:company|business|firm|stock|quarter|year|period|filing|figures?|numbers?|chart|report|earnings|profits?|accounts?|results?)\b|\b(?:rose|fell|jumped|dropped|grew|went|did|was|were|last|happened)\b|\b(?:here|my|mine|our|portfolio|today|latest|current(?:ly)?)\b/i
// "A stock with a low P/E but its cash flow falls" speaks of any stock. "Is it growing?" speaks of one.
const pointsBack=text=>{const at=text.search(/\b(?:its|it|they|their|them|the (?:company|business|firm|stock|quarter|year|period|filing|figures?|numbers?|chart|report|earnings|profits?|accounts?|results?))\b/i),any=text.search(/\b(?:a|an|any) [a-z]/i),many=text.search(/\b(?:companies|firms|businesses|investors|analysts|customers|suppliers|receivables|payables|inventories|costs|sales|profits|earnings)\b/i)
 return at>=0&&!(any>=0&&any<at)&&!(many>=0&&many<at&&/^(?:they|their|them)\b/i.test(text.slice(at)))}
const general=/^\W*(?:explain|describe|define|teach me)\b|\b(?:meaning|difference between|a real (?:cost|expense)|in general|generally|always|usually|typically|ways? to)\b|\b(?:a|an|any|another|some) (?:[\w-]+ )?(?:company|business|firm|stock|investor|analyst)\b|\b(?:companies|businesses|firms|investors|analysts|stocks)\b|^\W*(?:what (?:does|is|are|do)|why (?:do|does|is|are|would|might|can|should)|how (?:do|does|can|could|would|should|is|are)|when (?:do|does|is|are|should|can) )/i
// Words that say the numbers are made up. "Suppose sales fall, can it pay its debt?" is still about the open company.
// "Forget the stock for a moment" lets go of the open company, and so does "in general".
const release=/^\W*(?:forget|leave|set|put|ignore|never mind|aside from|apart from)\b[^.,;:?]{0,70}(?:[.,;:]|\bfor (?:a|one) (?:second|moment|minute)\b[.,;:]?)\s*/i,openly=/\b(?:in general|generally(?: speaking)?|in theory|in principle|as a (?:concept|rule|general rule))\b/i
const own=/\b(?:my|mine|our|portfolio)\b|\b(?:this|that|the open) (?:company|business|firm|stock)\b/i
// "A business", "two shops", "another firm" or "Should cash flows ..." speaks of no company in particular. Sales, customers and the like may be the open company's, so they do not count alone.
const meant=/^\W*what (?:can|could|might|may|does|would) (?:go|goes|happen)\w*(?: wrong)? (?:if|when)\b(?![^?]*\b(?:its?|they|their|this|here|the (?:company|business|stock|chart))\b)|^\W*what does it mean (?:when|if)\b(?![^?]*\b(?:its?|they|their|this|the (?:company|stock|chart))\b)/i,anyone=/\b(?:a|an|any|another|every|each|some|one|two|three|other|most|many) (?:[\w-]+ ){0,3}(?:compan(?:y|ies)|business(?:es)?|firms?|shops?|makers?|retailers?|banks?|start-?ups?|investors?|analysts?|owners?|lenders?|shares?|stocks?|forecasts?|valuations?|multiples?|ratios?|buybacks?|dividends?|takeovers?)\b|\b(?:companies|businesses|firms|investors|analysts|start-?ups)\b|^\W*(?:do|does|can|should|could|would|why (?:do|does|should|would|can)|how (?:do|does|can|should)) (?:people|shares|shareholders|owners|investors|cash flows|share prices|stock prices|multiples|dividends|buybacks|interest rates|lenders)\b|^\W*(?:when|why|how) (?:is|are|would|should|can|do|does) (?:a|an|any) \w|^\W*(?:do|does|can|should|could|would) (?!(?:the|its?|it|they|their|this|that|these|those|there|he|she|we|i|you|my|our|customers|clients|suppliers|vendors|sales|revenues?|margins?|debts?|inventor(?:y|ies)|receivables|payables|costs|expenses|earnings|profits?|growth|cash(?! (?:flows? )?(?:that|for|belonging)))\b)[a-z]{4,}/i
// "Is debt always bad for shareholders?" and "Why does the share count matter?" ask about the idea. Without such a word the open company may be meant.
const idea=/^\W*(?:is|are|does|do|can|could|will|why (?:is|are|does|do|would|can|should)|what (?:does|do|can)|how (?:does|do|can|much does)) (?:(?:a|an|the|more|less|high|higher|low|lower|rising|falling|negative|positive|net|free|operating|gross|diluted|total|share|stock|short[- ]term|long[- ]term|too much|taking on|cutting|raising|paying (?:down|off)|repaying) )*(?:debt|borrowing|leverage|growth|dilution|profits?|loss(?:es)?|margins?|cash(?: flow)?|dividends?|buybacks?|inventory|receivables|goodwill|share counts?|count|p\/?e(?: ratio)?|eps|multiples?|ratios?|yield|revenue|sales|earnings|interest|taxes|costs?|spending|price)\b[^?]*\b(?:always|necessarily|automatically|by itself|on its own|matters?|tell (?:you|us|me|investors|anyone))\b/i
// "How can profit go up while the share price goes down?" and "Explain what goodwill is" ask what can happen or what a word means.
const possible=/^\W*(?:how|why|when) (?:can|could|would|might|may) (?!(?:i|we|you|he|she|the|this|that|there|it(?! be (?:an? )?(?:mistake|error|wrong|bad|good|wise|better|smart)\b)|they)\b)|^\W*(?:please )?(?:explain|describe|define|teach me)(?: to me)? what (?!(?:its?|the|this|that|they|their|changed|happened)\b)[\w\s-]{3,40}? (?:is|are|means?)\W*$|^\W*what(?:['’]s| is) an? (?!(?:good|bad|fair|safe|reasonable|realistic|likely|better|decent|sensible|normal)\b)(?!.*\b(?:here|now|today)\b)[\w-]+(?: [\w-]+){0,3}\W*$/i
// A pick, a ranking or an opinion about the market is no question about an idea.
const picking=/\b(?:which|best(?! (?:use|way)\b)|worst|top|recommend\w*|rank\w*|list|watch ?list|screen\w*|favou?rite|undervalued|overvalued)\b|\b(?:buy|sell|invest in)\b[^?]{0,20}\b(?:now|today|next)\b|\banalysts? (?:think|say|expect|estimate|rate|see)\b|\bgood (?:stocks?|compan(?:y|ies)) to\b/i
const letGo=question=>/\b(?:stock|company|business|firm|chart|ticker)\b/i.test(String(question).match(release)?.[0]||'')
const freed=question=>String(question).replace(release,'')
// Speaks of no company, date, chart or account, whether or not a lesson covers it.
export function generalQuestion(question){
 const text=freed(question);if(text.length>=400||own.test(text)||picking.test(text))return false
 if(letGo(question)&&!/\b(?:its?|their|they)\b/i.test(text))return true
 if(openly.test(text))return !/\b(?:its|their)\b/i.test(text.replace(/\b(?:a|an|any) [a-z]+[^?]*/i,' '))
 if(/\b(?:this|these)\b/i.test(text))return false
 const plain=text.replace(/\blast (?=stage|step|part|phase)/gi,'').replace(/\b(?:for )?(?:each|every) share\b/gi,'').replace(/\b(?:does|would|could|might|did) it mean\b|\bis it (?:possible|normal|bad|good|wrong|true|common|always)\b|\bwhen it comes to\b|\bwould it be (?=(?:an? )?(?:mistake|error|wrong|bad|good|wise|better|smart)\b)|\bthe (?:share|stock) price\b/gi,' ')
 return (possible.test(text)||anyone.test(plain)||meant.test(text)||idea.test(text)&&!/\b(?:its?|they|their|here|now|the (?:company|business|stock))\b/i.test(text.replace(/\b(?:by itself|on its own)\b/gi,'')))&&!specific.test(plain.replace(/\b(?:was|were|did|went|grew|rose|fell)\b/gi,' '))&&!pointsBack(plain)&&!/\b(?:19|20)\d\d\b|[$%]\s?\d|\d\s?%/.test(plain)
}
// Numbers someone made up belong to no company, also when no formula here fits them.
export const madeUpQuestion=question=>invented.test(question)&&!own.test(question)&&/\d/.test(question)
const invented=/\b(?:fictional|fictitious|hypothetical\w*|made[- ]up|invented|imaginary|pretend)\b/i,supposed=/\b(?:suppose|imagine|assume|say|pretend)\b/i
export function conceptQuestion(question){
 if(String(question).length<900){
  const found=lessonOn(question),loose=!pointsBack(question)&&!/\b(?:19|20)\d\d\b/.test(question)
  // "If its market cap is $500 million and net debt is $100 million" gives every number itself, so nothing of the open company belongs in the sum.
  const sum=(invented.test(question)||loose||/\benterprise value\b|\bEV\b/i.test(question))&&workout(question);if(sum)return true
  if(found&&(invented.test(question)||supposed.test(question)&&loose&&general.test(question)||found.general?.some(re=>re.test(question))&&!/\b(?:19|20)\d\d\b/.test(question)))return true
 }
 if(generalQuestion(question)&&lessonOn(question))return true
 const text=String(question).replace(/\b(?:does|would|could|might|did) it mean\b|\bis it (?:possible|normal|bad|good|wrong|true|common|always)\b|\bwhen it comes to\b/gi,' ')
 return text.length<400&&!underway(question)&&!specific.test(text)&&!pointsBack(text)&&!/\b(?:19|20)\d\d\b|[$%]\s?\d|\d\s?%/.test(text)&&general.test(question)&&matchLessons(question).length>0
}
const sentence=s=>s[0].toUpperCase()+s.slice(1)+(/[.!?]$/.test(s)?'':'.')
const split=s=>s.split(/(?<=[.!?])\s+(?=[A-Z])/)
// The statements of a lesson, each one written and reviewed by a person. A model may choose among them.
export function lines(l){
 return [...split(l.explain).map(text=>({part:'explain',text})),...l.signs.slice(0,2).map(text=>({part:'sign',text:'A sign to look for: '+text[0].toLowerCase()+text.slice(1)})),{part:'ordinary',text:'Ordinary reasons include '+l.ordinary.slice(0,3).join(', ').replace(/, ([^,]*)$/,' or $1')+'.'},...l.reading.slice(0,2).map(text=>({part:'reading',text})),...(l.counter||l.example?[{part:'example',text:l.example||l.counter}]:[]),...l.limits.slice(0,1).map(text=>({part:'limit',text}))]
}
// A complete answer without a model.
export function card(l,today){
 const [first,...rest]=split(l.explain)
 return {conclusion:first,observations:[...rest,sentence(l.steps[0]),...(l.signs[0]?['A sign to look for: '+l.signs[0][0].toLowerCase()+l.signs[0].slice(1)]:[])].slice(0,3),limitation:l.limits[0]+(stale(l,today)?' This lesson is past its review date, so check for newer rules.':''),next:sentence(l.needs[0])}
}
export const credit=l=>{const m=modules.find(m=>m.id===l.module);return l.sources.map(s=>m.sources[s]).map(({title,url})=>({title,...(url&&{url})}))}
