import {asksEps,epsLookup,contextFor} from './inference.mjs'
import {statements} from './statements.mjs'
import assert from 'node:assert/strict'
import {handle} from './server.mjs'
import chatIntent from './chat-route.js'

const saved=globalThis.fetch
let calls=0,body,fail=false
globalThis.fetch=async(url,options)=>{
 calls++
 if(url.endsWith('/ps'))return Response.json({models:[]})
 assert(url.endsWith('/chat'))
 body=JSON.parse(options.body)
 return fail?Response.json({error:'model runner failed to load'},{status:500}):Response.json({message:{content:body.format?JSON.stringify({answer:'ok',points:[]}):'ok'}})
}
try{
 for(const question of ['hi','Hey Grace!', 'Hello, Grace.', 'Thanks!', 'Good morning', 'Are you there?']){
  const r=await handle({question,engine:'1.7b'})
  assert(r.instant&&r.answer)
 }
 assert.equal(calls,0)
 for(const question of ['Hi, how is MP doing?', 'thanks, now check my portfolio', 'Hello, what about earnings?', 'How are you valuing Apple?', 'HI stock'])assert.equal(chatIntent(question),null)
 await handle({question:'How are you?',engine:'1.7b',rows:{private:'private data'},history:[{role:'user',content:'private data'}]})
 assert.equal(body.options.num_ctx,2048)
 assert.equal(body.model,'qwen3:1.7b')
 assert(!JSON.stringify(body).includes('private data'))
 await handle({question:'Hi, what about MP?',engine:'1.7b',rows:{selected:'MP'}})
 assert.equal(body.options.num_ctx,16384)
 assert(body.messages.at(-1).content.includes('"selected":"MP"'))
 assert.equal(body.format.type,'object')
 await handle({question:'Give me a detailed analysis of MP',rows:{selected:'MP'}})
 assert.equal(body.format,undefined)

 // Regression: the same issuer has 133.33% annual EPS growth and $0.77 annual EPS.
 const periods=[
  ['2024-02-04','2025-02-01',0.33,'10-K','2025-03-25'],
  ['2025-02-02','2026-01-31',0.77,'10-K','2026-03-24'],
  ['2026-08-02','2026-10-31',0.06,'10-Q','2026-12-08']
 ].map(([start,end,val,form,filed])=>({start,end,val,form,filed}))
 const report=statements({facts:{'us-gaap':{
  Revenues:{units:{USD:periods.map(p=>({...p,val:100}))}},
  EarningsPerShareDiluted:{units:{'USD/shares':periods}}
 }}},'GME')
 for(const q of ['GME diluted EPS TTM?','nope eps earnings per share','not growth... net income/shares outstanding']){
  assert(asksEps(q,[]))
  const reply=epsLookup(q,'GME',report)
  assert(reply.includes('$0.77')&&reply.includes('$0.06')&&!reply.includes('133.33'))
  if(q.includes('TTM'))assert(reply.includes('No directly reported TTM'))
 }
 assert.match(epsLookup('EPS growth','GME',report),/133\.33%/)
 assert.equal(epsLookup('EPS for MSFT','GME',report),undefined)
 assert.match(epsLookup('EPS','GME'),/unavailable/)
 const rows={selected:'GME',companies:[{ticker:'GME',eps:133.33}],limits:{eps:15}}
 const clean=contextFor('Analyze GME',rows,[]).rows
 assert.equal(clean.companies[0].annualDilutedEpsGrowthPct,133.33)
 assert.equal(clean.companies[0].eps,undefined)
 assert.equal(rows.companies[0].eps,133.33)
 const previous=calls
 const lookup=await handle({question:'not growth... net income/shares outstanding',rows,history:[{role:'assistant',content:'EPS $133.33'}]})
 assert.equal(calls,previous)
 assert(!lookup.answer.includes('133.33')&&lookup.instant)
 fail=true
 await assert.rejects(handle({question:'Analyze MP',engine:'14b'}),/qwen3:14b.*HTTP 500.*model runner failed to load/)
 console.log('Greeting bypass, mixed prompts, lightweight chat, finance and Ollama error details passed')
}finally{globalThis.fetch=saved}
