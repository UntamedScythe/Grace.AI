import {createRequire} from 'node:module'
import {voiceDir} from './locations.mjs'
const root=process.send?process.argv[2]:voiceDir
const speech=createRequire(import.meta.url)(root+'node_modules/sherpa-onnx-node')
const base=root+'sherpa-onnx-whisper-base.en/base.en-',k=root+'kokoro-en-v0_19/'
let mic,voice
function hear(samples,sampleRate){
 mic??=new speech.OfflineRecognizer({featConfig:{sampleRate:16000,featureDim:80},modelConfig:{whisper:{encoder:base+'encoder.int8.onnx',decoder:base+'decoder.int8.onnx',language:'en',task:'transcribe'},tokens:base+'tokens.txt',provider:'cpu',numThreads:4}})
 const stream=mic.createStream()
 stream.acceptWaveform({samples,sampleRate})
 mic.decode(stream)
 return mic.getResult(stream).text.trim()
}
function speak(text,sid,speed){
 voice??=new speech.OfflineTts({model:{kokoro:{model:k+'model.onnx',tokens:k+'tokens.txt',voices:k+'voices.bin',dataDir:k+'espeak-ng-data'},numThreads:4,provider:'cpu'}})
 return voice.generate({text,sid,speed})
}
if(process.send){
 process.on('disconnect',()=>process.exit(0))
 process.on('message',q=>{
  try{
   if(q.action==='hear'){
    const raw=Buffer.from(q.pcm,'base64'),samples=Float32Array.from(new Int16Array(raw.buffer,raw.byteOffset,raw.length/2),v=>v/32768)
    process.send({id:q.id,text:hear(samples,16000)})
   }else{
    const {samples,sampleRate}=speak(q.text,q.sid,q.speed)
    const pcm=Int16Array.from(samples,v=>Math.round(Math.max(-1,Math.min(1,v))*32767))
    process.send({id:q.id,pcm:Buffer.from(pcm.buffer).toString('base64'),sampleRate})
   }
  }catch{process.send({id:q.id,error:'Local speech failed. Check voice installation.'})}
 })
}else if(process.argv[2]==='test'){
 const clip=speech.readWave(root+'sherpa-onnx-whisper-base.en/test_wavs/0.wav')
 console.log('Sample',hear(clip.samples,clip.sampleRate))
 for(const i of [0,1,2,5]){
  console.time('voice')
  const a=speak('You got it. I will pull up the chart for Microsoft.',i,1)
  console.timeEnd('voice')
  console.log(i,voice.numSpeakers,a.sampleRate,a.samples.length,hear(a.samples,a.sampleRate))
 }
}
