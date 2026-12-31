// Grace Finance Academy. Small lessons that ship with the app and explain how to read a figure or a gap between two figures.
// A module is a list of lessons in its own file. Adding one means importing it here. Chat code does not change.
// Lessons are reference text chosen by plain rules. Nothing is trained, nothing is learned from the user and nothing is fetched.
import finance from './financial-facts.js'
import {formulas} from './forensic.mjs'
import {module as accounting} from './academy-accounting.mjs'

export const modules=[accounting]
export const knowledgeVersion=modules.map(m=>m.id+'@'+m.version).join(' ')
export const lessons=modules.flatMap(m=>m.lessons.map(l=>({...l,module:m.id,version:m.version})))
const byId=Object.fromEntries(lessons.map(l=>[l.id,l]))
export const lesson=id=>byId[id]

// Every field a lesson needs. A missing one stops the tests, not the user.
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
const specific=/\b(?:this|these|that|those) (?:company|business|firm|stock|quarter|year|period|filing|figures?|numbers?|chart|report|earnings|profits?|accounts?|results?)\b|\b(?:rose|fell|jumped|dropped|grew|went|did|was|were|last|happened)\b|\b(?:here|my|mine|our|portfolio|today|latest|current(?:ly)?)\b/i
// "A stock with a low P/E but its cash flow falls" speaks of any stock. "Is it growing?" speaks of one.
const pointsBack=text=>{const at=text.search(/\b(?:its|it|they|their|them|the (?:company|business|firm|stock|quarter|year|period|filing|figures?|numbers?|chart|report|earnings|profits?|accounts?|results?))\b/i),any=text.search(/\b(?:a|an|any) [a-z]/i),many=text.search(/\b(?:companies|firms|businesses|investors|analysts|customers|suppliers|receivables|payables|inventories|costs|sales|profits|earnings)\b/i)
 return at>=0&&!(any>=0&&any<at)&&!(many>=0&&many<at&&/^(?:they|their|them)\b/i.test(text.slice(at)))}
const general=/^\W*(?:explain|describe|define|teach me)\b|\b(?:meaning|difference between|in general|generally|always|usually|typically|ways? to)\b|\b(?:a|an|any|another|some) (?:[\w-]+ )?(?:company|business|firm|stock|investor|analyst)\b|\b(?:companies|businesses|firms|investors|analysts|stocks)\b|^\W*(?:what (?:does|is|are|do)|why (?:do|does|is|are|would|might|can|should)|how (?:do|does|can|could|would|is|are)|when (?:do|does|is|are|should|can) )/i
export function conceptQuestion(question){
 const text=String(question).replace(/\b(?:does|would|could|might|did) it mean\b|\bis it (?:possible|normal|bad|good|wrong|true|common|always)\b|\bwhen it comes to\b/gi,' ')
 return text.length<400&&!specific.test(text)&&!pointsBack(text)&&!/\b(?:19|20)\d\d\b|[$%]\s?\d|\d\s?%/.test(text)&&general.test(question)&&matchLessons(question).length>0
}
const sentence=s=>s[0].toUpperCase()+s.slice(1)+(/[.!?]$/.test(s)?'':'.')
const split=s=>s.split(/(?<=[.!?])\s+(?=[A-Z])/)
// The statements of a lesson, each one written and reviewed by a person. A model may choose among them.
export function lines(l){
 return [...split(l.explain).map(text=>({part:'explain',text})),...l.signs.slice(0,2).map(text=>({part:'sign',text:'A sign to look for: '+text[0].toLowerCase()+text.slice(1)})),{part:'ordinary',text:'Ordinary reasons include '+l.ordinary.slice(0,3).join(', ').replace(/, ([^,]*)$/,' or $1')+'.'},...l.reading.slice(0,2).map(text=>({part:'reading',text})),...(l.counter?[{part:'example',text:l.counter}]:[]),...l.limits.slice(0,1).map(text=>({part:'limit',text}))]
}
// A complete answer without a model.
export function card(l,today){
 const [first,...rest]=split(l.explain)
 return {conclusion:first,observations:[...rest,sentence(l.steps[0]),...(l.signs[0]?['A sign to look for: '+l.signs[0][0].toLowerCase()+l.signs[0].slice(1)]:[])].slice(0,3),limitation:l.limits[0]+(stale(l,today)?' This lesson is past its review date, so check for newer rules.':''),next:sentence(l.needs[0])}
}
export const credit=l=>{const m=modules.find(m=>m.id===l.module);return l.sources.map(s=>m.sources[s]).map(({title,url})=>({title,...(url&&{url})}))}
