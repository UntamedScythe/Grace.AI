import assert from 'node:assert/strict'
import fs from 'node:fs'
import {voiceRequest,stopSpeech} from './speech.mjs'
const {voiceIntent,spokenParts,voiceSymbol}=new Function(fs.readFileSync('voice.js','utf8')+';return {voiceIntent,spokenParts,voiceSymbol}')()
assert.deepEqual(voiceIntent('Hey Grace, pull up MP.'),{kind:'symbol',name:'MP'})
assert.equal(voiceIntent('Add this to my growth watchlist.').list,'growth')
assert.equal(voiceIntent('Open your paper account').page,'paper')
assert.equal(voiceIntent('What are the risks?').kind,'chat')
assert.equal(voiceIntent('Show me what I missed this week').kind,'chat')
assert.equal(voiceIntent('Buy 50 shares').kind,'chat')
assert(spokenParts('A'.repeat(1300)).every(s=>s.length<=245))
assert.throws(()=>voiceRequest({action:'hear',pcm:''}))
assert.throws(()=>voiceRequest({action:'say',sid:66,speed:1,text:'X'}))
if(voiceRequest({action:'status'}).ready){
 try{
  const r=await voiceRequest({action:'say',sid:0,speed:1,text:'Pull up the chart for Microsoft.'})
  const raw=Buffer.from(r.pcm,'base64')
  const input=new Int16Array(raw.buffer,raw.byteOffset,raw.length/2)
  const pcm=new Int16Array(Math.floor(input.length*16000/r.sampleRate))
  for(let i=0;i<pcm.length;i++)pcm[i]=input[Math.floor(i*r.sampleRate/16000)]
  const result=await voiceRequest({action:'hear',pcm:Buffer.from(pcm.buffer).toString('base64')})
  console.log(result.text)
  assert.match(result.text,/Microsoft/i)
  assert(voiceRequest({action:'status'}).running)
 }finally{stopSpeech()}
 assert(!voiceRequest({action:'status'}).running)
}
console.log('Voice intent, boundaries, synthesized speech, recognition and shutdown passed')
const {wakePrompt,spokenOverview}=new Function(fs.readFileSync('wake.js','utf8')+';return {wakePrompt,spokenOverview}')()
assert.equal(wakePrompt('Hey, Grace! Open MP.'),'Open MP.')
assert.equal(wakePrompt('Hey Grace.'),'')
assert.equal(wakePrompt('Open MP.'),null)
assert.equal(wakePrompt('They said hey Grace.'),null)
assert.equal(wakePrompt('Hey Graceful.'),null)
assert.equal(spokenOverview('Revenue rose 2.4%. Margins fell. Cash flow improved.\n\nDetailed report.'),'Revenue rose 2.4%. Margins fell. Cash flow improved.')
assert.equal(spokenOverview('A. B. C. D. E.'),'A. B. C. D.')
assert.equal(spokenOverview('No data.'),'No data. You can review the full response in chat.')
console.log('Wake phrase boundaries and brief reply checks passed')

assert.equal(wakePrompt('hey grace hey hey hey hey hey'),'')

assert.equal(voiceSymbol('ticker M P'),'MP')
assert.equal(voiceSymbol('ticker symbol M.S.F.T.'),'MSFT')
assert.equal(voiceSymbol('ticker Alpha Alpha Papa Lima'),'AAPL')
assert.equal(voiceSymbol('MP Materials'),'MP Materials')
