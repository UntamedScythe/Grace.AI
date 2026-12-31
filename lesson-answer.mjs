// Answers a question about an idea from one reviewed lesson. No company data, account, news or earlier message is read.
// The model writes one short answer and chooses lesson lines by number. Without a model, or when its answer fails, the lesson speaks for itself.
import {matchLessons,lines,card,credit,stale} from './academy.mjs'
import {figuresIn} from './claims.mjs'
import {finalReply} from './inference.mjs'

const text={type:'string'},plans={
 quick:{tokens:130,pick:[1,2],ask:'Use at most 25 words for "answer". "points" holds the numbers of the one or two lines that help most.'},
 analyst:{tokens:170,pick:[2,3],ask:'Use at most 40 words for "answer". "points" holds the numbers of the two or three lines that help most, best first.'},
 deep:{tokens:260,pick:[3,4],ask:'Use at most 70 words for "answer". "points" holds the numbers of the three or four lines that help most, best first.'}
}
// "High profit always means high cash flow, right?" and "Does a low P/E prove a share is cheap?"
const sweeping=/\b(?:always|never|every time|guarantees?|proves?|must mean|automatically|for sure|certainly)\b/i,yesNo=/^\W*(?:is|are|does|do|can|could|should|would|will|has|have)\b|\b(?:right|correct|true|agree|isn['’]t it|doesn['’]t it)\s*\?\s*$/i
const denied=/\b(?:not|n['’]t|no|cannot|never|nor|without|rarely)\b/i
// The first words of an answer when the question itself claims too much.
export function correction(question,l){
 if(!yesNo.test(question)&&!/\balways\b/i.test(question))return ''
 return l.wrong.some(re=>re.test(question))?'No.':sweeping.test(question)&&!/\bnot always\b/i.test(question)?'Not always.':''
}
const common=new Set('about above across after again against almost along already also although among another around because been before being below between both cannot come comes company companies business could does doing down during each early either even every first from gets give gives goes good have having here high higher however into investor investors itself just keep know large last later less like likely look looks made make makes making many mean means might money more most much must need needs next often once only other over part people period rather really same seem seems should show shows since some something still such take takes than that their them then there these they thing things this those through time times today under until upon used using very well were what when where whether which while will with within without would year years your question answer figure figures number numbers amount amounts example simply instead actually actual different difference help helps suggest suggests suggesting indicate indicates indicating signal signals signaling potential potentially issue issues concern concerns problem problems reflect reflects reflecting include includes including track tracks tracking movement movements remain remains remained stay stays appear appears appearing occur occurs occurring result results resulting cause causes lead leads leading therefore future current risk risks risking mismatch mismatches'.split(' '))
const stem=w=>w.replace(/(?:ing|ed|es|s|ly)$/,'').slice(0,7),content=t=>(String(t).toLowerCase().match(/[a-z]{4,}/g)||[]).filter(w=>!common.has(w)).map(stem)
const whole=l=>[l.title,l.explain,l.counter,...l.steps,...l.reading,...l.signs,...l.ordinary,...l.limits,...l.needs,...l.formulas.map(f=>f[0]+' '+f[1])].join(' ')
// Returns why a written answer cannot stay. It has to keep to the lesson, name no company or amount and make no sweeping claim.
export function checkLesson(answer,l,{question='',mentions=()=>[]}={}){
 const given=whole(l),sentences=answer.split(/(?<=[.!?])\s+(?=[A-Z])/)
 if(answer.length<12||answer.length>700)return 'length'
 if(l.wrong.some(re=>sentences.some(s=>re.test(s)&&!denied.test(s))))return 'contradicts the lesson'
 if(correction(question,l)&&/^\W*(?:yes|correct|right|true|exactly)\b/i.test(answer))return 'agrees with a wrong premise'
 const known=figuresIn(given+' '+question,[],true).map(f=>Math.abs(f.value));if(figuresIn(answer,[],true).some(f=>f.kind!=='number'&&!known.includes(Math.abs(f.value))))return 'figure'
 if(mentions(answer).length)return 'company'
 if(sentences.some(s=>/\b(?:always|never|guarantees?|proves?|certainly|definitely|undoubtedly)\b/i.test(s)&&!/\b(?:not|n['’]t|cannot|no) (?:\w+ ){0,3}(?:always|never|guarantee|prove|certainly|definitely)\b/i.test(s)))return 'sweeping'
 if(/\b(?:fraud\w*|manipulat\w+|you should (?:buy|sell|hold|avoid)|\d+\s?% (?:chance|probability))\b/i.test(answer)&&!/\b(?:fraud|manipulat)/i.test(given+question))return 'accusation'
 if(/\b(?:the lesson|line [A-Z]?\d|L\d{1,2}|the (?:prompt|instructions?))\b/i.test(answer))return 'mentions its instructions'
 const words=content(answer),base=new Set(content(given+' '+question)),own=new Set(content(given))
 if(!words.length||words.filter(w=>base.has(w)).length<words.length*.6||new Set(words.filter(w=>own.has(w))).size<2)return 'leaves the lesson'
}
const ending=s=>/[.!?]$/.test(s)?s:s+'.'
export async function lessonReply(question,{depth='analyst',challenge='',chat,signal,mentions,today}={}){
 const plan=plans[depth]||plans.analyst,l=matchLessons(question)[0].lesson,options=lines(l).map((x,i)=>({id:'L'+(i+1),...x})),byId=Object.fromEntries(options.map(o=>[o.id,o])),filed=card(l,today),first=correction(question,l)
 const context={kind:'lesson',depth:plans[depth]?depth:'analyst',label:'Lesson · '+l.title+' · general education, not about one company',lessons:[l.id],symbols:[],evidence:credit(l).map(s=>({symbol:'Reading',text:s.title,...(s.url&&{source:'Open',url:s.url})}))}
 const system='You are Grace, a patient finance teacher. "answer" replies to the exact question in one or two plain sentences of your own, using only the lesson. Explain the reason, not only the definition. Use no company names and no numbers. '+(first?'The question claims too much, so begin with "'+first+'" ':'')+(challenge?'Give the strongest exception to the usual reading. ':'')+'Return JSON only. '+plan.ask
 let draft,why='',offline=false
 try{
  const r=await chat({think:false,format:{type:'object',additionalProperties:false,required:['answer','points'],properties:{answer:text,points:{type:'array',items:{type:'string',enum:options.map(o=>o.id)},minItems:plan.pick[0],maxItems:Math.min(plan.pick[1],options.length)}}},options:{num_ctx:4096,num_predict:plan.tokens},messages:[{role:'system',content:system},{role:'user',content:'Lesson: '+l.title+'\n'+options.map(o=>o.id+' '+o.text).join('\n')+'\nQuestion: '+question}]})
  draft=JSON.parse(finalReply(r));if(typeof draft.answer!=='string'||!Array.isArray(draft.points))draft=undefined
 }catch(e){signal?.throwIfAborted();if(e.name==='AbortError')throw e;offline=!(e instanceof SyntaxError);draft=undefined}
 if(draft)why=checkLesson(draft.answer.trim(),l,{question,mentions})||''
 const kept=draft&&!why?draft.answer.trim():'',picked=[...new Set((draft?.points||[]).map(p=>byId[String(p).trim().toUpperCase()]).filter(Boolean))]
 const answer=kept?first&&!denied.test(kept.split(/[.!?]\s/)[0])?first+' '+kept:kept:(first?first+' ':'')+filed.conclusion
 // The explanation comes from the lesson even when the model forgot to choose it.
 const heavy=t=>content(t),covered=t=>{const said=new Set(heavy(answer)),mine=heavy(t);return mine.length>0&&mine.filter(w=>said.has(w)).length>=mine.length*.75}
 const extra=challenge||depth==='deep'?options.filter(o=>o.part==='example'):[],bullets=[...picked.map(o=>o.text),...(kept?[]:filed.observations),...options.filter(o=>o.part==='explain').map(o=>o.text)].filter((t,i,a)=>a.indexOf(t)===i&&t!==l.limits[0]&&!answer.includes(t)&&!covered(t)&&!extra.some(o=>o.text===t)).slice(0,plan.pick[1])
 const parts=[ending(answer),bullets.map(t=>'• '+ending(t)).join('\n'),extra.length&&'**Example** '+extra[0].text,'**Keep in mind** '+filed.limitation,depth==='deep'&&'**Where to look** '+l.needs.slice(0,2).map((n,i)=>i?n:n[0].toUpperCase()+n.slice(1)).join(' and ')+'.']
 const note=offline?'The local model did not answer, so this is the saved lesson.':!kept?draft?'I left out the model’s own wording because it went beyond the saved lesson.':'The model did not finish a clear answer, so this is the saved lesson.':''
 return {answer:parts.filter(Boolean).join('\n\n')+(note?'\n\n'+note:''),context:{...context,...((offline||!kept)&&{retry:true}),...(stale(l,today)&&{stale:true})}}
}
