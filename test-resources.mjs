import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {resourceManager,parseGPU} from './resources.mjs'
assert.deepEqual(parseGPU('RTX 5080, 7, 1900, 16303\nOther, [N/A], 200, 300')[1],{name:'Other',load:null,used:200,total:300})
assert.deepEqual(parseGPU(''),[])
let models=[],block=false,request
const manager=resourceManager(async(path,body,signal)=>{
 if(path==='ps')return {models}
 request=body
 if(block)await new Promise((ok,fail)=>signal.addEventListener('abort',()=>fail(Error('aborted'))))
 return {eval_count:100,eval_duration:2000000000,load_duration:1000000}
})
const chat=()=>manager.ollama('chat',{model:'qwen3:8b',keep_alive:0})
await chat()
assert.equal(request.keep_alive,0)
models=[{name:'qwen3:8b'}];await chat()
assert(!('keep_alive' in request))
const stats=await manager.snapshot()
assert(stats.cpu.ms>=450 && Number.isFinite(stats.cpu.server) && stats.cpu.server>=0 && stats.cpu.server<=100)
assert(stats.cpu.system===null || stats.cpu.system>=0 && stats.cpu.system<=100)
assert.equal(stats.last.rate,50)
assert(stats.total>0&&stats.rss>0)
const tab=()=>{const res=new EventEmitter();res.write=x=>res.msg=x;manager.connect(res);return res}
const a=tab(),b=tab()
block=true
const job=chat()
await assert.rejects(chat(),/already/)
manager.set(true)
await assert.rejects(job,/aborted/)
assert.match(a.msg,/true/);assert.equal(a.msg,b.msg)
await assert.rejects(chat(),/Resume/)
manager.set(false)
assert.throws(()=>manager.set('false'))
const other=chat()
await new Promise(r=>setImmediate(r))
a.emit('close')
await assert.rejects(chat(),/already/)
b.emit('close')
await assert.rejects(other,/aborted/)
console.log('GPU parsing, local model memory policy, timings, duplicate prevention, shared pause and final-tab cancellation passed')
