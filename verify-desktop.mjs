import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
import assert from 'node:assert/strict'

const root=process.env.GRACE_PROFILE_ROOT
assert(root && process.env.GRACE_DESKTOP_TEST==='1')
async function until(fn){
 let error
 for(let i=0;i<100;i++){
  try{const result=await fn();if(result)return result}catch(e){error=e}
  await delay(250)
 }
 throw error||Error('Timed out')
}
const port=await until(()=>readFileSync(root+'/Window/DevToolsActivePort','utf8').split(/\s/)[0])
const page=await until(async()=> (await (await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(p=>p.url==='http://127.0.0.1:4797/'))
const socket=new WebSocket(page.webSocketDebuggerUrl)
await once(socket,'open')
let id=0
async function evaluate(expression){
 socket.send(JSON.stringify({id:++id,method:'Runtime.evaluate',params:{expression,awaitPromise:true,returnByValue:true}}))
 for(;;){
  const msg=JSON.parse((await once(socket,'message',{signal:AbortSignal.timeout(5000)}))[0].data)
  if(msg.id!==id)continue
  if(msg.result.exceptionDetails)throw Error(msg.result.exceptionDetails.exception?.description)
  return msg.result.result.value
 }
}
try{
 await until(()=>evaluate("!!vaultEpoch && $('dbError').hidden && document.querySelector('header small').textContent==='0.9.9.3'"))
 assert(await evaluate("(async()=>{prefs['grace.note.MP']=JSON.stringify('Desktop sample');await flushPrefs();return !pendingChanges().length})()"))
}finally{
 socket.send(JSON.stringify({id:++id,method:'Browser.close'}))
 await once(socket,'close',{signal:AbortSignal.timeout(8000)})
}
await delay(5600)
await assert.rejects(fetch('http://127.0.0.1:4797/'))
const db=new DatabaseSync(root+'/Finance/Data/Grace.sqlite',{readOnly:true})
assert.equal(db.prepare("SELECT value FROM preferences WHERE key='grace.note.MP'").get().value,JSON.stringify('Desktop sample'))
db.close()
console.log('Desktop window, saved note and last-window exit passed')
