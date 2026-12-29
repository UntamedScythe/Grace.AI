import os from 'node:os'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
const run=promisify(execFile)
export function parseGPU(stdout){
 const number=s=>s&&Number.isFinite(+s)?+s:null
 return stdout.trim().split(/\r?\n/).flatMap(line=>{
  const [name,load,used,total]=line.split(',').map(x=>x.trim())
  return name&&total?[{name,load:number(load),used:number(used),total:number(total)}]:[]
 })
}
let pending
function gpu(){
 if(process.platform!=='win32')return []
 pending??=run(process.env.SystemRoot+'\\System32\\nvidia-smi.exe',['--query-gpu=name,utilization.gpu,memory.used,memory.total','--format=csv,noheader,nounits'],{timeout:4000,windowsHide:true})
 .then(r=>parseGPU(r.stdout)).catch(()=>[]).finally(()=>{pending=null})
 return pending
}
async function sampleCPU(){
 const before=process.cpuUsage(),start=performance.now()
 const ticks=()=>os.cpus().reduce((out,{times})=>{
  out.idle+=times.idle
  out.total+=Object.values(times).reduce((a,b)=>a+b,0)
  out.count++
  return out
 },{idle:0,total:0,count:0})
 const a=ticks()
 await new Promise(resolve=>setTimeout(resolve,500))
 const b=ticks(),elapsed=performance.now()-start,delta=process.cpuUsage(before)
 const percent=x=>Number.isFinite(x)?Math.min(100,Math.max(0,Math.round(x*1000)/10)):null
 return {server:percent((delta.user+delta.system)/(elapsed*1000*b.count)),
  system:b.total>a.total?percent(1-(b.idle-a.idle)/(b.total-a.total)):null,ms:Math.round(elapsed)}
}
export function resourceManager(send){
 let paused=false,controller=null,last=null
 const clients=new Set()
 function notify(res){res.write('event: gaming\ndata: '+JSON.stringify(paused)+'\n\n')}
 function connect(res){
  clients.add(res);notify(res)
  res.once('close',()=>{clients.delete(res);if(!clients.size)controller?.abort()})
 }
 function set(value){
  if(typeof value!=='boolean')throw Error('Invalid gaming setting')
  paused=value
  if(value)controller?.abort()
  for(const res of clients)notify(res)
  return {paused}
 }
 async function ollama(path,body,flow){
  if(!body)return send(path)
  if(paused)throw Error('Resume Grace in Performance before starting local AI.')
  if(controller)throw Error('Grace is already using the local model. Wait for the current request.')
  controller=new AbortController()
  const signal=flow?.signal?AbortSignal.any([controller.signal,flow.signal]):controller.signal
  const start=performance.now()
  let firstMs=null
  try{
   signal.throwIfAborted()
   flow?.emit({stage:'Checking Ollama'})
   // Leave a model that was already resident under its existing owner's control.
   const loaded=(await send('ps',undefined,signal)).models.some(m=>m.name===body.model)
   signal.throwIfAborted()
   const request={...body,keep_alive:0}
   if(loaded)delete request.keep_alive
   flow?.emit({stage:loaded?'Reading your question':'Waiting for the model'})
   const result=await send(path,request,signal,flow?event=>{
    if(event.text&&firstMs===null){
     firstMs=Math.round(performance.now()-start)
     flow.emit({stage:'Preparing your answer'})
    }
   }:undefined)
   signal.throwIfAborted()
   last={model:body.model,ms:Math.round(performance.now()-start),at:new Date().toISOString(),
    firstMs,promptTokens:result.prompt_eval_count,
    promptMs:Number.isFinite(result.prompt_eval_duration)?Math.round(result.prompt_eval_duration/1e6):null,
    generateMs:Number.isFinite(result.eval_duration)?Math.round(result.eval_duration/1e6):null,
    tokens:result.eval_count,rate:result.eval_duration>0?Math.round(result.eval_count*1e9/result.eval_duration):null,
    loadMs:Number.isFinite(result.load_duration)?Math.round(result.load_duration/1e6):null,loaded}
   flow?.emit({metrics:last})
   return result
  }finally{controller=null}
 }
 async function snapshot(){
  const [cpu,cards,models]=await Promise.all([sampleCPU(),gpu(),send('ps').then(r=>r.models.map(m=>({name:m.name,vram:m.size_vram,size:m.size}))).catch(()=>null)])
  return {cpu,paused,cards,models,last,busy:!!controller,tabs:clients.size,at:new Date().toISOString(),rss:process.memoryUsage().rss,total:os.totalmem(),free:os.freemem()}
 }
 return {snapshot,set,connect,ollama,get paused(){return paused}}
}
