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
 fail=true
 await assert.rejects(handle({question:'Analyze MP',engine:'14b'}),/qwen3:14b.*HTTP 500.*model runner failed to load/)
 console.log('Greeting bypass, mixed prompts, lightweight chat, finance and Ollama error details passed')
}finally{globalThis.fetch=saved}
