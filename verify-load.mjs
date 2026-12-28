import {handle} from './server.mjs'
import {voiceRequest,stopSpeech} from './speech.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const {voiceIntent,voiceSymbol}=new Function(fs.readFileSync('voice.js','utf8')+';return {voiceIntent,voiceSymbol}')()
const snapshot=()=>handle({kind:'resources'})
const before=await snapshot()
assert(before.models,'Local Ollama unavailable')
try{
 const work=handle({kind:'lesson',rows:{note:'Test a price hypothesis against a benchmark.',direction:'up'}})
 work.catch(()=>{})
 const during=await snapshot()
 assert(during.busy)
 for(const [text,t] of [['Open ticker M P.','MP'],['Show me the chart for M S F T.','MSFT'],['Open ticker Alpha, Alpha, Papa, Lima.','AAPL']]){
  const start=performance.now()
  const r=await voiceRequest({action:'say',text,sid:0,speed:1})
  const buf=Buffer.from(r.pcm,'base64'),input=new Int16Array(buf.buffer,buf.byteOffset,buf.length/2)
  const samples=Int16Array.from({length:Math.floor(input.length*16000/r.sampleRate)},(_,j)=>input[Math.floor(j*r.sampleRate/16000)])
  const response=await voiceRequest({action:'hear',pcm:Buffer.from(samples.buffer).toString('base64')})
  const actual=voiceSymbol(voiceIntent(response.text).name||'')
  console.log(t,actual,Math.round(performance.now()-start)+' ms synthesis + recognition')
  assert.equal(actual,t)
 }
 const result=await work
 assert(result.answer)
 await new Promise(resolve=>setTimeout(resolve,2000))
 const after=await snapshot()
 console.log('Model response',after.last.ms,'ms. Resident models before / after',before.models.length,after.models.length)
 assert(!after.busy)
 if(!before.models.some(m=>m.name===after.last.model))assert(!after.models.some(m=>m.name===after.last.model))
}finally{stopSpeech()}
