// Grace Finance Academy. Structure, choice of lessons, conflicts, stale lessons and replies. A stub stands in for the model.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import {modules,lessons,lesson,checkModule,knowledgeVersion,stale,matchLessons,lessonsFor,brief,briefLimit,conceptQuestion,lines,card,credit} from './academy.mjs'
import {lessonReply,checkLesson,correction} from './lesson-answer.mjs'
import {relationships,overview} from './forensic.mjs'
import {statements} from './statements.mjs'
import * as dev from './verify-exam-cases.mjs'
let checks=0
const equal=(a,b,why)=>{assert.deepEqual(a,b,why);checks++},ok=(v,why)=>{assert(v,why);checks++},match=(a,b,why)=>{assert.match(a,b,why);checks++},never=(a,b,why)=>{assert.doesNotMatch(a,b,why);checks++}
const ids=q=>matchLessons(q).map(l=>l.lesson.id)

// ---- Structure
for(const m of modules)equal(checkModule(m),[],m.id)
match(knowledgeVersion,/^accounting-1@\d+\.\d+\.\d+$/);equal(new Set(lessons.map(l=>l.id)).size,lessons.length)
const wanted=['revenue-recognition','premature-revenue','revenue-quality','receivables-growth','earnings-signs','capitalized-costs','unusual-expense','one-time-items','income-and-cash','free-cash','cash-classification','working-capital','inventory-build','acquisitions','adjusted-earnings','metrics','assumptions','cross-checks'];for(const id of wanted)ok(lesson(id),id)
{
 // A broken lesson is reported by name.
 const good=modules[0],broken={...good,lessons:[{...good.lessons[0],explain:'',sources:['nowhere'],formulas:[['x','y','missing']],over:['ghost']},good.lessons[1],good.lessons[1]]},found=checkModule(broken).join('\n')
 for(const re of [/has no explain/,/unknown source nowhere/,/unknown formula missing/,/unknown lesson ghost/,/repeats an ID/])match(found,re)
}
const kinds=new Set(['receivables','inventory','payables','accruals','burn','capital','costs','capitalized','below','deals','debt','working']),exam=new Set(dev.cases.map(c=>c.id))
for(const l of lessons){
 for(const r of l.relations)ok(kinds.has(r),l.id+' names '+r)
 for(const c of l.cases)ok(exam.has(c),l.id+' names exam case '+c)
 ok(brief(l).length<=briefLimit,l.id+' brief '+brief(l).length);ok(l.explain.length>60&&l.limits.length&&l.needs.length)
 const all=JSON.stringify(l);never(all,/\b(?:HVTX|LNDG|QRYS|MRDL|TSNM|OKRN|PLMF|SLTM|NVLT)\b/,l.id);never(all,/C:\\|\.pdf|page \d+|chapter \d+/i,l.id)
 never(l.explain+l.signs.join()+l.counter,/\b(?:proves? fraud|is fraud|(?:buy|sell|hold) (?:the |this )?(?:stock|shares?)|\d+% (?:chance|probability))\b/i,l.id);match(l.counter,/fictional/i,l.id)
 for(const s of credit(l))ok(s.title&&(!s.url||/^https:\/\/(?:www\.)?(?:sec\.gov|ecfr\.gov)\//.test(s.url)),l.id)
}
// ---- Choosing. None of these questions is in the exam.
for(const [q,id] of [
 ['When should a company record revenue?','revenue-recognition'],['What happens if a firm books a sale too early?','premature-revenue'],['What is channel stuffing?','premature-revenue'],['Why does DSO matter?','receivables-growth'],
 ['Customers are paying late. What does that do?','receivables-growth'],['What does capitalization of costs mean?','capitalized-costs'],['What is a big bath charge?','unusual-expense'],['What is a non-recurring gain?','one-time-items'],
 ['Why is free cash flow negative at some firms?','free-cash'],['What are investing activities?','cash-classification'],['Can working capital changes lift cash?','working-capital'],['Do companies delay paying suppliers?','supplier-payments'],
 ['What does rising inventory tell investors?','inventory-build'],['How do acquisitions distort growth?','acquisitions'],['What is non-GAAP income?','adjusted-earnings'],['Is EBITDA useful?','metrics'],['What if a company extends the useful life of its machines?','assumptions'],['Why do statements contradict each other?','cross-checks']])equal(ids(q)[0],id,q)
for(const q of ['Hello','What is RSI?','What is the price of gold?','Tell me a joke','Compare two chart patterns','How do I add an alert?'])equal(ids(q),[],q)
// Two lessons that cover the same ground never appear together. The specific one stays.
for(const [q,specific,general] of [['Why would receivables rise when revenue is recorded too early?','receivables-growth','premature-revenue'],['Paying suppliers later improves operating cash flow. How?','supplier-payments','working-capital'],['Is a low P/E misleading when earnings and cash flow split?','earnings-multiple','income-and-cash']]){const got=lessonsFor(q,{limit:3}).map(l=>l.id);ok(got.includes(specific)&&!got.includes(general),q+' '+got)}
ok(lessonsFor('Are there warning signs?',{found:['receivables','inventory','accruals'],limit:2}).length===2);equal(lessonsFor('What was net income?',{limit:2}),[]);equal(lessonsFor('x',{found:['receivables'],limit:1}).map(l=>l.id),['receivables-growth'])
// The figures decide which lessons join a broad question.
{
 const of=t=>{const c=dev.companies[t],r=statements(c.facts,t);return overview(relationships(r,'annual',r.annual.at(-1))).watch.map(x=>x.id)}
 ok(lessonsFor('Any red flags?',{found:of('HVTX'),limit:3}).some(l=>l.id==='receivables-growth'));equal(lessonsFor('How is it doing?',{found:of('LNDG'),limit:3}),[])
}
// ---- Rules change, so a lesson past its review date says so.
ok(!stale(lessons[0],'2026-12-31')&&stale(lessons[0],'2028-01-01'));match(card(lessons[0],'2028-01-01').limitation,/past its review date/);never(card(lessons[0],'2026-12-31').limitation,/review date/)

// ---- An idea or a company?
for(const q of ['What does it mean when inventory builds up?','Why do receivables matter if they grow faster than sales?','Explain capitalized costs','How can a company boost operating cash flow?','Is it bad when companies use adjusted earnings?','What is the difference between profit and cash flow?'])ok(conceptQuestion(q),q)
for(const q of ['Is its inventory building up?','Did receivables grow faster than sales?','Why did inventory rise last year?','What was free cash flow in 2024?','Is this company capitalizing costs?','How fast did receivables grow?','What is my working capital?','Inventory rose 40%. Is that a red flag?','Hello','What is RSI?','Were these profits real?'])ok(!conceptQuestion(q),q)

// ---- Checks on a written answer
const L=lesson('income-and-cash'),good='Profit is recorded when a sale is earned, while operating cash flow counts the money that moved. Payment can come later, so the two differ.'
equal(checkLesson(good,L),undefined)
// Fair explanations in ordinary words stay. The same words around another subject do not.
for(const [q,text] of [['Why is it a concern when receivables grow faster than sales?','Receivables growing faster than sales means more revenue remains uncollected, reducing cash flow and potentially signaling payment issues.'],['Why can net income differ from operating cash flow?','Net income includes sales that are not paid yet, while operating cash flow tracks actual cash movements. The difference reflects when payments occur.'],['What does it mean when a stock has a low P/E but its cash flow keeps falling?','A low P/E with falling cash flow may signal that earnings are not turning into cash.']]){const l=matchLessons(q)[0].lesson;equal(checkLesson(text,l,{question:q})||'','',text)}
for(const [q,text] of [['Why is it a concern when receivables grow faster than sales?','This potentially signals a mismatch in marketing strategy, staff morale and customer loyalty programs.'],['Why can net income differ from operating cash flow?','The difference reflects potential issues with interest rates, exchange rates and central bank policy.'],['What does it mean when a stock has a low P/E but its cash flow keeps falling?','It suggests that insiders remain confident and momentum traders lead the recovery.']]){const l=matchLessons(q)[0].lesson;ok(checkLesson(text,l,{question:q}),text)}
for(const [text,why] of [['Net income is the actual cash a company collects from sales.',/contradicts/],['Operating cash flow always follows net income because sales are earned.',/sweeping/],['Net income was $40 million while operating cash flow fell.',/figure/],['Yes, high profit means the cash moved when sales are earned.',/premise/],['Weather patterns shape tomorrow’s football scores and holiday traffic.',/leaves/],['As the lesson says, net income counts sales when they are earned.',/instructions/],['Net income and cash differ, which is fraud by the company when sales are earned.',/accusation/],['No.',/length/]])match(String(checkLesson(text,L,{question:'High profit always means high cash flow, right?'})),why,text)
match(checkLesson(good,L,{mentions:()=>['ACME']}),/company/)
equal(correction('High profit always means high cash flow, right?',L),'Not always.');equal(correction('Does paying suppliers earlier raise cash flow?',lesson('working-capital')),'No.');equal(correction('What is an accrual?',L),'');equal(correction('Is profit not always cash?',L),'')

// ---- Replies
let sent=[];const reply=(question,draft,more={})=>{sent=[];return lessonReply(question,{chat:async b=>{sent.push(b);if(draft instanceof Error)throw draft;return {message:{content:typeof draft==='string'?draft:JSON.stringify(draft)},done_reason:'stop'}},...more})}
const Q='What is the difference between net income and operating cash flow?'
let r=await reply(Q,{answer:good,points:['L2','L3']});ok(r.answer.startsWith(good));equal([sent.length,r.context.kind,r.context.lessons,r.context.retry],[1,'lesson',['income-and-cash'],undefined]);match(r.answer,/\*\*Keep in mind\*\*/);ok(sent[0].messages.map(m=>m.content).join('').length<2600,'prompt '+sent[0].messages.map(m=>m.content).join('').length)
{const options=lines(L).map(o=>o.text);for(const b of r.answer.match(/^• .+$/gm))ok(options.some(o=>b.includes(o.replace(/\.$/,''))),b)}
for(const bad of ['Net income is the actual cash a company collects.','Net income was $40 million.','Buy the shares when net income and operating cash flow differ, always.']){r=await reply(Q,{answer:bad,points:['L1']});ok(!r.answer.includes(bad),bad);match(r.answer,/^Net income counts sales/);match(r.answer,/left out the model’s own wording/);equal([sent.length,r.context.retry],[1,true])}
r=await reply('High profit always means high cash flow, right?',{answer:'Yes, profit and cash flow rise together when sales are earned.',points:['L1']});match(r.answer,/^Not always\. /);never(r.answer,/Yes/)
r=await reply('High profit always means high cash flow, right?',{answer:good,points:['L1']});match(r.answer,/^Not always\. Profit is recorded/)
r=await reply(Q,Error('fetch failed'));match(r.answer,/^Net income counts sales/);match(r.answer,/did not answer, so this is the saved lesson/)
r=await reply(Q,'not json');match(r.answer,/did not finish/);r=await reply(Q,{answer:good,points:['L99','<script>','L2']});never(r.answer,/L99|script/)
r=await reply(Q,{answer:good,points:['L2']},{depth:'deep'});match(r.answer,/\*\*Example\*\* A fictional/);match(r.answer,/\*\*Where to look\*\*/)
r=await reply(Q,{answer:good,points:['L2']},{challenge:'Profit is cash.'});match(r.answer,/\*\*Example\*\*/);never(sent[0].messages[1].content,/Profit is cash\./)
{const stop=new AbortController();stop.abort();await assert.rejects(reply(Q,new DOMException('x','AbortError'),{signal:stop.signal}),e=>e.name==='AbortError');checks++}

// ---- The whole route. Nothing on screen or in the account reaches the model, and a company question does not take this path.
{
 const here=process.cwd(),room=fs.mkdtempSync(path.join(os.tmpdir(),'grace-lessons-')),saved=globalThis.fetch;process.chdir(room)
 try{
  const {handle}=await import(pathToFileURL(path.join(here,'server.mjs')));let body='',calls=0
  globalThis.fetch=async(url,o)=>{assert(url.startsWith('http://127.0.0.1:11434/'),url);if(url.endsWith('/ps'))return Response.json({models:[]});body=o.body;calls++;return Response.json({message:{content:JSON.stringify({answer:good,points:['L1','L2']})},done_reason:'stop'})}
  const rows={selected:'AAA',companies:[{ticker:'AAA',growth:12}],portfolio:{cash:98765,positions:[{ticker:'ZZZ'}]},chart:{interval:'week'}},history=[{role:'user',content:'private earlier note'}]
  const out=await handle({question:Q,rows,history});equal([out.context.kind,calls],['lesson',1]);never(body,/AAA|98765|ZZZ|private earlier/)
  equal((await handle({kind:'chatScope',question:Q,selected:'AAA',known:['AAA']})).standalone,true);equal((await handle({kind:'chatScope',question:'Is AAA inventory building up?',selected:'AAA',known:['AAA']})).standalone,false)
 }finally{globalThis.fetch=saved;process.chdir(here);try{fs.rmSync(room,{recursive:true,force:true})}catch{ /* Windows may hold the database until the process ends. */ }}
}
console.log('PASS lessons · '+checks+' checks · '+lessons.length+' lessons · the model is simulated')
process.exit(0)
