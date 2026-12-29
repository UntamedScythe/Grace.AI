import assert from 'node:assert/strict'
import {once} from 'node:events'
import {setTimeout as wait} from 'node:timers/promises'
import {finalReply,writtenReply,reportParts,contextFor,readGeneration} from './inference.mjs'
const enc=new TextEncoder()
const line=o=>JSON.stringify(o)+'\n'
const frames=line({message:{content:'Hi 🌍'}})+line({done:true,message:{content:'!'},eval_count:2})
const bytes=enc.encode(frames)
const parts=[]
const output=await readGeneration(new Response(new ReadableStream({start(s){
 for(const byte of bytes)s.enqueue(Uint8Array.of(byte))
 s.close()
}})),x=>parts.push(x.text))
assert.deepEqual(parts,['Hi 🌍','!'])
assert.equal(output.message.content,'Hi 🌍!')
await assert.rejects(readGeneration(new Response(line({message:{content:'half'}})),()=>{}),/before the answer/)
await assert.rejects(readGeneration(new Response(line({error:'no memory'})),()=>{}),/no memory/)
const data={selected:'MP',companies:[{ticker:'AAPL'},{ticker:'MP'}],portfolio:{private:1},simulation:{},chart:{interval:'day'}}
assert.equal(contextFor('What is RSI?',data,[]).definition,true)
assert(!contextFor('What is RSI on MP?',data,[]).definition)
const focused=contextFor('Analyze MP',data,[]).rows
assert.deepEqual(focused.companies,[{ticker:'MP'}])
assert(!focused.portfolio&&focused.chart)
assert(contextFor('Compare MP and AAPL',data,[]).rows.companies.length===2)
assert(contextFor('Review my portfolio',data,[]).rows.portfolio)
assert.deepEqual(contextFor('Analyze MP',{...data,chart:{changePct:8}},[]).rows.chart,{visibleRangeChangePct:8})
for(const q of ['MP free cash flow','MP operating cash flow and balance sheet'])assert(!contextFor(q,data,[]).rows.portfolio)
assert(contextFor('How much cash do I have for MP?',data,[]).rows.portfolio)

process.argv[3]='test'
const {dashboard,startDashboard}=await import('./server.mjs')
const direct=globalThis.fetch,origin='http://127.0.0.1:4792'
const post=(body,signal)=>direct(origin,{method:'POST',headers:{origin},body:JSON.stringify(body),signal})
const api=async body=>(await post(body)).json()
let mode='stall',cancelled=0
const calls=[]
globalThis.fetch=async(url,opts)=>{
 if(url.endsWith('/ps'))return Response.json({models:[]})
 const req=JSON.parse(opts.body)
 calls.push(req)
 assert(req.stream)
 if(mode==='stall')return new Promise((_,reject)=>opts.signal.addEventListener('abort',()=>{cancelled++;reject(opts.signal.reason)}))
 if(mode==='partial')return new Response(new ReadableStream({start(s){
  s.enqueue(enc.encode(line({message:{content:'first fragment'}})))
  opts.signal.addEventListener('abort',()=>{cancelled++;s.error(opts.signal.reason)})
 }}))
 if(req.format)return new Response(line({done:true,message:{content:JSON.stringify({answer:'Hi 🌍!',points:['**Fact**']})}}))
 return new Response(frames.trim())
}
async function until(check){
 for(let n=0;n<120;n++){if(await check())return;await wait(20)}
 throw Error('Timed out waiting for cancellation')
}
try{
 startDashboard()
 await once(dashboard,'listening')
 const {epoch}=await api({kind:'storage',action:'boot'})
 const {id}=await api({kind:'storage',action:'append',epoch,topic:'MP',content:'Analyze MP'})
 const chat={live:true,thread:id,epoch,question:'Analyze MP',topic:'MP',rows:data}
 for(const scenario of ['stall','partial']){
  mode=scenario
  const stop=new AbortController(),before=cancelled,attempt=calls.length
  const response=await post(chat,stop.signal)
  await until(()=>calls.length>attempt)
  if(mode==='partial'){
   const reader=response.body.pipeThrough(new TextDecoderStream()).getReader()
   let text=''
   while(!text.includes('Preparing your answer')){const chunk=await reader.read();assert(!chunk.done);text+=chunk.value}
   assert(!text.includes('first fragment'))
  }
  stop.abort()
  await until(()=>cancelled>before)
  assert.equal((await api({kind:'storage',action:'open',epoch,id})).messages.length,1)
 }
 mode='done'
 const answer=await (await post(chat)).text()
 assert(answer.includes('Hi 🌍!\\n\\n• **Fact**'))
 assert(!answer.includes('"text":'))
 assert.throws(()=>finalReply({message:{content:'We are given some context'}}))
 assert.throws(()=>finalReply({message:{content:'half'},done_reason:'length'}))
 assert.throws(()=>finalReply({message:{content:'{"answer":"Plan: draft","points":[]}'}},true))
 assert.equal(finalReply({message:{content:'<think>draft</think>Done'}}),'Done')
 assert.equal(writtenReply({message:{content:'{"answer":"First [1].\\n\\nSecond [2]."}'}}),'First [1].\n\nSecond [2].')
 assert.equal(writtenReply({message:{content:'Plain reply'}}),'Plain reply')
 const parts=Object.fromEntries(Object.keys(reportParts).map(k=>[k,'Text for '+k+'.'])),report=o=>writtenReply({message:{content:JSON.stringify(o)}},reportParts)
 assert(report(parts).startsWith('**Conclusion**\nText for conclusion.\n\n**Business quality**'))
 assert(!report({...parts,counter:''}).includes('Counterargument'))
 for(const o of [{conclusion:'Research report on DEMO'},{...parts,conclusion:''},{answer:'Research report'}])assert.throws(()=>report(o),/did not finish/)
 for(const content of ['{"answer":"cut','{"answer":""}','{"answer":"The user wants a digest"}','{"note":1}'])assert.throws(()=>writtenReply({message:{content}}),/did not finish/)
 assert.equal((await api({kind:'storage',action:'open',epoch,id})).messages.length,2)
 const sample=await (await post({kind:'speedTest',live:true,engine:'1.7b'})).text()
 assert.equal(sample.match(/"metrics":/g).length,2)
 assert(sample.includes('"complete":true'))
 assert.equal(calls.at(-2).messages.length,1)
 assert.equal(calls.at(-1).messages.length,2)
 assert(!JSON.stringify(calls.slice(-2)).includes('private'))
 console.log('Streaming, context, cancellation before and during tokens, saved history, retry and speed comparison passed')
}finally{
 globalThis.fetch=direct
 dashboard.close()
 dashboard.closeAllConnections()
}
