// Personal corrections follow every step before approval and stay private. Shared ones are tied to exam cases that run here without a model.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import rules from './corrections.js'
import {shared,steps} from './verify-corrections.mjs'
import {financialReply} from './financial-answer.mjs'
import {statements} from './statements.mjs'
import {truth,grade} from './verify-exam.mjs'
import * as dev from './verify-exam-cases.mjs'
const {correctionKinds,correctionTests,correctionLimits,readCorrection,correctionMissing,correctionStage,editCorrection,decideCorrection,correctionPeriod,correctionsFor}=rules
let checks=0
const equal=(a,b,why)=>{assert.deepEqual(a,b,why);checks++},match=(a,b,why)=>{assert.match(a,b,why);checks++},ok=(v,why)=>{assert(v,why);checks++}

// ---- Personal
const old={topic:'AAA',at:'2026-05-01T10:00:00.000Z',note:'Check the EPS',excerpt:'EPS was $3.00.'},read=readCorrection(old)
equal([read.state,read.enabled,read.kind,read.note],['open',false,'','Check the EPS'],'a flag from 1.1.3 still opens');equal(correctionStage(read),'Identified')
// Version 1.1.3 keeps a flag when these four are strings, and it writes back whatever else is there.
ok([read.topic,read.at,read.note,read.excerpt].every(t=>typeof t==='string'));equal(JSON.parse(JSON.stringify(readCorrection(JSON.parse(JSON.stringify(read))))),JSON.parse(JSON.stringify(read)))
equal(Object.keys(correctionKinds).length,11)
let c={...read,question:'What was diluted EPS for the fiscal year?'}
assert.throws(()=>decideCorrection(c,'approved'),/kind of mistake; a proposed correction; the evidence/);checks++;assert.throws(()=>decideCorrection(c,'maybe'));checks++
c=editCorrection(c,{kind:'calculation',proposal:'Diluted EPS was $2.90.'});match(correctionStage(c),/needs evidence/)
c=editCorrection(c,{source:'other',evidence:'A news article says so.'});match(correctionStage(c),/needs evidence/)
c=editCorrection(c,{tests:{original:'a',unfamiliar:'b',regressions:'c'}});assert.throws(()=>decideCorrection(c,'approved'),/News, earlier answers and price moves do not settle it/);checks++
c=editCorrection(c,{source:'filing',evidence:'10-K for 2025, page with earnings per share, $2.90.'});match(correctionStage(c),/needs testing/);equal(Object.values(c.tests),['','',''],'new evidence needs new tests')
for(const k of Object.keys(correctionTests)){assert.throws(()=>decideCorrection(c,'approved'),/a result for/);checks++;c=editCorrection(c,{tests:{[k]:'Tried and correct.'}})}
equal(correctionStage(c),'Ready for your decision');const approved=decideCorrection(c,'approved','2026-05-02T00:00:00.000Z');equal([approved.state,approved.enabled,approved.decided],['approved',true,'2026-05-02T00:00:00.000Z'])
// Editing the proposal withdraws the approval. A rejection never shows.
equal([editCorrection(approved,{proposal:'Diluted EPS was $9.00.'}).state,editCorrection(approved,{proposal:'Diluted EPS was $9.00.'}).enabled],['open',false]);equal(editCorrection(approved,{proposal:approved.proposal}).state,'approved')
equal(decideCorrection(c,'rejected').enabled,false)
// Stored data cannot approve itself.
equal(readCorrection({...old,state:'approved',enabled:true}).state,'open');equal(readCorrection({...old,kind:'constructor',source:'__proto__',tests:'x',state:'done'}).kind,'');ok(readCorrection({...old,proposal:'x'.repeat(5000)}).proposal.length===correctionLimits.proposal)
// Shown only for the same company and a similar question, and only while turned on.
const shows=(topic,question,item=approved)=>correctionsFor([item],{topic,question}).length
equal([shows('AAA','What is the diluted EPS this fiscal year?'),shows('BBB','What is the diluted EPS this fiscal year?'),shows('AAA','How is the chart?'),shows('AAA','What is the diluted EPS this fiscal year?',{...approved,enabled:false}),shows('AAA','What is the diluted EPS this fiscal year?',c)],[1,0,0,0,0])
{
 // A note about one period stays with that company, that length of period and that end date.
 const period=(ticker,interval,end)=>({ticker,interval,end,focus:'net',compare:'2020-12-31'}),fy24=period('AAA','annual','2024-12-31'),fy25=period('AAA','annual','2025-12-31'),q4=period('AAA','quarter','2024-12-31'),ttm=period('AAA','ttm','2024-12-31')
 const q='How much did net income fall?',note={...approved,question:q,proposal:'Net income fell 20%.',financial:fy24},near=(item,financial,question=q,topic='AAA')=>correctionsFor([item],{topic,question,financial}).length
 equal(near(note,fy24),1,'the same period');equal(near(note,{...fy24,focus:'margins',compare:'2023-12-31'}),1,'the subject and the comparison may differ')
 equal([near(note,fy25),near(note,q4),near(note,ttm),near(note,undefined),near(note,{...fy24,ticker:'BBB'}),near(note,{...fy24,ticker:'BBB'},q,'BBB')],[0,0,0,0,0,0],'another year, quarter, trailing year, no period or company')
 equal([near({...note,financial:q4},q4),near({...note,financial:q4},fy24)],[1,0],'a quarter that ends on the same day as the year')
 equal([near({...note,enabled:false},fy24),near(decideCorrection(note,'rejected'),fy24),near(note,fy24,'How is the chart?')],[0,0,0])
 // A general note has no period and still appears beside either kind of reply.
 const general={...note,financial:undefined,question:'Does net income include one-time gains?',proposal:'Net income includes them.'};delete general.financial
 equal([near(general,fy24,'Is net income boosted by gains?'),near(general,undefined,'Is net income boosted by gains?'),near(general,{...fy24,ticker:'BBB'},'Is net income boosted by gains?','BBB')],[1,1,0]);equal(correctionPeriod(general),undefined)
 // A period that was saved but cannot be read is not turned into a general note, now or after it is saved again.
 for(const financial of [{},{ticker:'AAA'},{ticker:'AAA',interval:'annual'},{ticker:'AAA',end:'2024-12-31'},{interval:'annual',end:'2024-12-31'},{ticker:'AAA',interval:'constructor',end:'2024-12-31'},{ticker:'AAA',interval:'annual',end:'last year'},'2024',null]){
  const lost={...note,financial};equal(near(lost,fy24),0,JSON.stringify(financial));equal([correctionPeriod(lost),near(JSON.parse(JSON.stringify(readCorrection(lost))),fy24)],[null,0])
 }
 // A reply reopened from a saved conversation has only its question. The period written there counts.
 const reopened={...note,question:'AAA fiscal year ended 2024-12-31: '+q};delete reopened.financial;equal([near(reopened,fy24),near(reopened,fy25),near(reopened,q4),near(reopened,undefined)],[1,0,0,0]);equal(correctionPeriod(reopened),{ticker:'AAA',interval:'annual',end:'2024-12-31'})
 // A question that only names a year is held to that year.
 const dated={...note,question:'How much did net income fall in 2024?'};delete dated.financial;equal([near(dated,fy24),near(dated,fy25),near(dated,undefined,'Why did net income fall in 2024?'),near(dated,undefined,'Why did net income fall?')],[1,0,1,0])
 // The label in front of a drafted question is not something two questions have in common.
 const label='AAA fiscal year ended 2024-12-31: ';equal([near({...note,question:label+'What was gross margin?'},fy24,label+'What was the interest expense?'),near({...note,question:label+'What was gross margin?'},fy24,label+'Did gross margin change?'),near({...note,question:label+'What was revenue?'},fy24,label+'What was revenue?')],[0,1,1])
}
{
 // No server file, prompt or model request reads a correction, and nothing sends one.
 const files=fs.readdirSync('.').filter(f=>/\.(?:mjs|js)$/.test(f)&&!/^(?:test|verify|bench)/.test(f)),uses=files.filter(f=>/readCorrection|readFlags|correctionsFor/.test(fs.readFileSync(f,'utf8')))
 equal(uses.sort(),['chat-context.js','corrections.js','history.js']);ok(!/\b(?:fetch|api|vault)\s*\(/.test(fs.readFileSync('corrections.js','utf8')))
 const chat=fs.readFileSync('chat-context.js','utf8');equal((chat.match(/correctionsFor|readFlags/g)||[]).length,2);ok(chat.indexOf('correctionsFor')>chat.indexOf('function replyTools'),'used only after the reply exists')
}

// ---- Shared
{
 const all=Object.fromEntries([...dev.cases,...dev.variants].map(x=>[x.id,x])),reports=Object.fromEntries(Object.values(dev.companies).map(x=>[x.ticker,{...statements(x.facts,x.ticker),qualitySplits:[],splitCoverage:{through:'2030-01-01'}}])),directory=Object.fromEntries(Object.values(dev.companies).map((x,i)=>[i,{cik_str:x.facts.cik,ticker:x.ticker,title:x.name}]))
 equal(new Set(shared.map(x=>x.id)).size,shared.length);equal(steps.length,7)
 for(const x of shared){
  for(const k of ['found','proposal','evidence','original','decision'])ok(typeof x[k]==='string'&&x[k].length>3,x.id+' '+k)
  ok(Object.hasOwn(correctionKinds,x.kind)&&x.unfamiliar.length>=2&&x.regressions.length>=2&&![...x.unfamiliar,...x.regressions].includes(x.original),x.id)
  if(x.decision==='approved')ok(typeof x.reviewer==='string'&&x.reviewer.length>1,x.id+' needs a reviewer')
  for(const id of [x.original,...x.unfamiliar,...x.regressions]){
   const q=all[id];ok(q?.end,x.id+' names '+id)
   // The model is switched off, so this tests what code alone guarantees.
   const reply=await financialReply({question:q.question,financial:{ticker:q.ticker,interval:q.interval,end:q.end,focus:q.focus}},reports[q.ticker],{directory,chat:async()=>{throw Error('fetch failed')}}),g=grade(reply.answer,q,truth(dev.companies[q.ticker],q.interval,q.end))
   equal([g.verdict,g.errors],['correct',[]],x.id+' '+id+': '+reply.answer)
  }
 }
}
console.log('PASS corrections · '+checks+' checks · personal data is fictional, no model')
