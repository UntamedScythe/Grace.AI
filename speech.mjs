import {voiceDir,appFile} from './locations.mjs'
import {fork} from 'node:child_process'
import fs from 'node:fs'
let child,seq=0,idle
const jobs=new Map()
function rejectAll(){
 for(const j of jobs.values()){clearTimeout(j.timer);j.reject(Error('Voice stopped. Try again or type instead.'))}
 jobs.clear()
}
export function stopSpeech(){
 clearTimeout(idle)
 const proc=child;child=null
 if(proc)proc.kill()
 rejectAll()
}
process.once('exit',stopSpeech)
export function voiceRequest({action,text,pcm,sid,speed}){
 const ready=['kokoro-en-v0_19/.ready','sherpa-onnx-whisper-base.en/.ready','node_modules/sherpa-onnx-node/package.json'].every(f=>fs.existsSync(voiceDir+f))
 if(action==='status')return {ready,running:!!child}
 if(!ready)throw Error('Voice files missing. Run node setup-voice.mjs in MyAgent.')
 if(action==='hear'){
  if(typeof pcm!=='string'||pcm.length>1323000||pcm.length<8000||!/^[A-Za-z0-9+/]+=*$/.test(pcm)||Buffer.byteLength(pcm,'base64')%2)throw Error('Please speak for up to 30 seconds.')
  text=undefined
 }else if(action==='say'){
  if(typeof text!=='string'||!text.trim()||text.length>320||![0,1,2,5].includes(sid)||![.9,1,1.1].includes(speed))throw Error('Check the voice or message length.')
  pcm=undefined
 }else throw Error('Unknown voice action')
 if(jobs.size>=4)throw Error('Voice busy. Try again in a moment.')
 clearTimeout(idle)
 if(!child){
  const proc=child=fork(appFile('speech-worker.mjs'),[voiceDir],{windowsHide:true,execArgv:[],stdio:['ignore','ignore','ignore','ipc']})
  const close=()=>{if(proc===child)stopSpeech()}
  proc.on('exit',close);proc.on('error',close)
  proc.on('message',r=>{
   const job=jobs.get(r.id)
   if(!job)return
   clearTimeout(job.timer);jobs.delete(r.id)
   if(r.error)job.reject(Error(r.error));else job.resolve(r)
   if(!jobs.size)idle=setTimeout(stopSpeech,90000).unref()
  })
 }
 return new Promise((resolve,reject)=>{
  const id=++seq
  jobs.set(id,{resolve,reject,timer:setTimeout(stopSpeech,45000)})
  child.send({id,action,text,pcm,sid,speed})
 })
}
