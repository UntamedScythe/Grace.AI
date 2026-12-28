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
const page=await until(async()=>{
 const port=readFileSync(root+'/Window/DevToolsActivePort','utf8').split(/\s/)[0]
 const pages=await (await fetch('http://127.0.0.1:'+port+'/json/list',{signal:AbortSignal.timeout(500)})).json()
 return pages.find(p=>p.url==='http://127.0.0.1:4797/')
})
const socket=new WebSocket(page.webSocketDebuggerUrl)
await once(socket,'open')
let id=0
async function command(method,params={}){
 socket.send(JSON.stringify({id:++id,method,params}))
 for(;;){
  const msg=JSON.parse((await once(socket,'message',{signal:AbortSignal.timeout(5000)}))[0].data)
  if(msg.id!==id)continue
  if(msg.error)throw Error(msg.error.message)
  return msg.result
 }
}
async function evaluate(expression){
  const msg={result:await command('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture:true})}
  if(msg.result.exceptionDetails)throw Error(msg.result.exceptionDetails.exception?.description)
  return msg.result.result.value
 }
const previous=process.argv.includes('--previous')
try{
 await until(()=>evaluate("!!vaultEpoch && $('dbError').hidden && document.querySelector('header small').textContent==='"+(previous?"1.0.0":"1.0.1")+"'"))
 if(process.argv.includes('--fresh')){
  await until(()=>evaluate("$('welcomeBox').open && !$('setupModel').disabled"))
  assert(await evaluate("!$('online').checked && !prefs['grace.profile'] && !prefs['grace.note.MP'] && !$('setupExport').disabled"))
  assert(await evaluate("!$('welcomeBox').scrollWidth || $('welcomeBox').scrollWidth <= $('welcomeBox').clientWidth+1"))
  await evaluate("$('setupModel').value='4b'; $('setupHorizon').selectedIndex=2; $('setupFocus').value='Private test preference'; $('setupSave').click()")
  await until(()=>evaluate("!$('welcomeBox').open"))
  assert(await evaluate("prefs.graceEngine==='4b' && prefs['grace.profile'].includes('Private test preference')"))
  console.log('Fresh onboarding passed')
 }else if(!previous)assert(await evaluate("!$('welcomeBox').open"))
 if(process.argv.includes('--returning')){
  assert(await evaluate("prefs.graceEngine==='4b' && prefs['grace.profile'].includes('Private test preference')"))
  await evaluate("$('aboutGrace').click()")
  await until(()=>evaluate("!$('setupExport').disabled"))
  const report=await evaluate("JSON.parse($('setupPreview').textContent)")
  assert.deepEqual(Object.keys(report).sort(),'version area platform arch node ramGiB gpuMemoryMiB ollamaOnline voiceReady model modelInstalled'.split(' ').sort())
  assert(!JSON.stringify(report).includes('Private test preference'))
  await evaluate("$('welcomeClose').click()")
  console.log('Onboarding persistence and diagnostic fields passed')
 }
 if(process.argv.includes('--migrated'))assert.equal(await evaluate("JSON.parse(prefs['grace.note.AAPL'])"),'Browser sample')
 if(!previous&&process.argv.includes('--migrated'))await evaluate("prefs.graceEngine='4b'")
 if(previous)assert.equal(await evaluate('prefs.graceEngine'),'4b')
 if(previous)assert.equal(await evaluate("JSON.parse(prefs['grace.note.MP'])"),'Desktop sample')
 if(!previous){
  await evaluate("panel('Chat');$('q').focus()")
  const height=await evaluate("$('q').offsetHeight")
  await command('Input.insertText',{text:'Review free cash flow and margins. '.repeat(12)})
  const grown=await evaluate("$('q').offsetHeight")
  assert(grown>height && await evaluate("$('q').scrollWidth<=$('q').clientWidth"))
  const enter=shift=>evaluate("$('q').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true,shiftKey:"+shift+"}))")
  await evaluate("$('chat').addEventListener('submit',e=>{e.preventDefault();e.stopImmediatePropagation();window.testSent=true},{capture:true,once:true})")
  assert(await enter(true),'Shift+Enter should allow the native newline')
  await command('Input.insertText',{text:'\n'})
  assert(await evaluate("!window.testSent && $('q').value.endsWith(String.fromCharCode(10))"))
  await command('Input.insertText',{text:'LongTicker'.repeat(145)})
  const draft=await evaluate("$('q').value")
  assert.equal(draft.length,1800)
  await evaluate("$('expandDraft').click()")
  assert(await evaluate("$('draftDialog').open && $('q').scrollWidth<=$('q').clientWidth"))
  await evaluate("$('collapseDraft').click()")
  await until(()=>evaluate("$('assistant').contains($('q'))"))
  assert.equal(await evaluate("$('q').value"),draft)
  assert.equal(await enter(false),false)
  assert(await evaluate("window.testSent"))
  await evaluate("$('q').value=''")
  assert.equal(await evaluate("$('q').offsetHeight"),height)
  console.log('Draft growth',height,grown,'wrap, expand, dismiss, Shift+Enter, Enter and reset passed')
  const stats=await evaluate("api({kind:'resources'})")
  assert(Number.isFinite(stats.cpu.server)&&stats.rss>0)
  console.log('CPU',stats.cpu,'server MiB',Math.round(stats.rss/1048576),'system GPU',stats.cards)
  await evaluate("$('resourceButton').click()")
  await until(()=>evaluate("$('resourceMetrics').textContent.includes('CPU')"))
  await evaluate("$('resourceClose').click()")
  if(process.argv.includes('--mic')){
   await command('Browser.setPermission',{permission:{name:'microphone'},setting:'granted',origin:'http://127.0.0.1:4797'})
   try{
    await evaluate("$('vOpen').click();$('vCheck').click()")
    await until(()=>evaluate("!vCapture"))
    const status=await evaluate("$('vStatus').textContent")
    console.log('Mic check',status)
    assert.match(status,/^(Very quiet|Possible clipping|Signal detected).*mic off/)
    assert(await evaluate("!$('vText').value && !$('vCheck').disabled"))
   }finally{await command('Browser.resetPermissions')}
  }
 }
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
