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
 await until(()=>evaluate("!!vaultEpoch && $('dbError').hidden && document.querySelector('header small').textContent==='"+(previous?"1.1.3.1":"1.1.3.2")+"'"))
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
 if(!previous&&process.argv.includes('--migrated'))await evaluate("prefs.graceEngine='4b';prefs.graceDepth='deep';changeCharts(p=>{p.lines.ma50={n:34}});storeJSON('marks.MP',[{type:'Fibonacci',a:{date:'2026-01-05',p:10},b:{date:'2026-02-05',p:20},color:'#f6c56a',locked:true,style:{opacity:40}}])")
 // Rollback keeps every setting and drawing.
 if(previous){assert.equal(await evaluate('prefs.graceEngine'),'4b');assert.equal(await evaluate('prefs.graceDepth'),'deep');assert.equal(await evaluate("JSON.parse(prefs['grace.charts']).tools.lines.ma50.n"),34);assert.equal(await evaluate("JSON.parse(prefs['grace.marks.MP'])[0].style.opacity"),40)}
 if(previous)assert.equal(await evaluate("JSON.parse(prefs['grace.note.MP'])"),'Desktop sample')
 if(!previous){
  const checks=await evaluate(`(async()=>{
   const original={selected,api,plotBars,fill:ctx.fillRect,text:ctx.fillText}
   const calls=[],draws=[]
   try{
    selected='MSFT';updateFilingButton()
    const button=$('filing'),target=button.textContent
    const search=$('search').getBoundingClientRect(),sec=button.getBoundingClientRect()
    if(!search.width||sec.left<search.right||Math.abs(search.top-sec.top)>10)throw Error('SEC placement')
    api=async req=>{calls.push(req);throw Error('Mock SEC response')}
    button.click();button.click()
    await Promise.resolve()
    if(button.disabled||!target.includes('MSFT')||calls.length!==1||!calls[0].refresh||calls[0].ticker!=='MSFT')throw Error('SEC action')
    selected='BTC-USD';updateFilingButton()
    if(!button.disabled)throw Error('SEC on Bitcoin')
    selected=original.selected
    api=original.api
    plotBars=technicals(Array.from({length:140},(_,i)=>({date:new Date(Date.UTC(2025,0,i+1)).toISOString().slice(0,10),o:100,c:100+8*Math.sin(i/3),l:90,h:110,v:100})))
    ctx.fillRect=function(...a){
     if(this.fillStyle.includes('55, 220, 162')||this.fillStyle.includes('255, 101, 121')||['#37dca2ad','#ff6579b8'].includes(this.fillStyle))draws.push(a[3])
     return original.fill.apply(this,a)
    }
    let label=''
    ctx.fillText=function(...a){if(String(a[0]).startsWith('Hist '))label=a[0];return original.text.apply(this,a)}
    visible.add('macd');paint()
    return [draws.some(h=>h>0),draws.some(h=>h<0),!!label]
   }finally{
    ctx.fillRect=original.fill;ctx.fillText=original.text;plotBars=original.plotBars
    visible.delete('macd');api=original.api;selected=original.selected;updateFilingButton();$('fileStatus').textContent='';paint()
   }
  })()`)
  assert.deepEqual(checks,[true,true,true])
  console.log('SEC placement, repeat-click guard, crypto and MACD bars passed')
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
  if(process.argv.includes('--fresh')){
   const ok=await evaluate(`(()=>{
    const box=document.createElement('div')
    markdown(box,'Revenue: $42.50 and 12.4% **growth** __risks__ <img src=x>')
    return box.querySelectorAll('strong').length===5&&!box.querySelector('img')&&box.textContent.includes('growth')
   })()`)
   assert(ok)
   const reply=await evaluate(`(async()=>{
    const old=api,requests=[]
    api=async request=>{if(request.question)requests.push(request);return old(request)}
    try{
     $('q').value='Hi'
     const start=performance.now()
     await $('chat').onsubmit({preventDefault(){}})
     const elapsed=Math.round(performance.now()-start)
     const saved=await vault('open',{id:currentThread})
     return {elapsed,short:requests.length===1&&!requests[0].rows&&!requests[0].history,
      saved:saved.messages.at(-1)?.role==='assistant'&&$('chatState').textContent.includes('Instant reply')}
    }finally{api=old}
   })()`)
   console.log('Local greeting with save',reply)
   assert(reply.short&&reply.saved)
   assert.equal(await evaluate(`(async()=>{
    renderFundamentals({ticker:'DEMO',listing:{price:60,eps:3,date:new Date(Date.now()-86400000).toISOString().slice(0,10)},ttm:[],annual:[]},[],String,()=>{},()=>{})
    const cards=$('finExtra').querySelectorAll('.valGrid button')
    if(cards.length!==6||!cards[0].textContent.includes('20.00×'))return false
    cards[4].click()
    if(!$('finExtra').textContent.includes('Ask about Forward P/E'))return false
    const old=window.prompt
    try{window.prompt=()=>'Verify EPS';$('messages').querySelector('.flagReply').click()}finally{window.prompt=old}
    await flushPrefs()
    if(!$('reviewFlags').textContent.includes('Verify EPS'))return false
    // The correction form. Approval stays closed until every step is filled in, and an edit reopens it.
    const form=()=>$('reviewFlags').querySelector('article details'),press=t=>[...form().querySelectorAll('button')].find(b=>b.textContent===t).click(),fill=(tag,i,v)=>form().querySelectorAll(tag)[i].value=v,stage=()=>form().querySelector('summary').textContent
    form().open=true;press('Approve')
    if(!form().querySelector('[role=status]').textContent.startsWith('Still needed')||readFlags()[0].state!=='open')return 'approved without evidence'
    fill('select',0,'calculation');fill('textarea',0,'Diluted EPS was $2.90.');fill('select',1,'other');fill('textarea',1,'A headline.');press('Save progress')
    if(!form().open||!stage().includes('needs evidence'))return 'saved step '+stage()
    fill('select',1,'filing');fill('textarea',1,'Fictional 10-K, earnings per share.');for(const i of [2,3,4])fill('textarea',i,'Tried and correct.');press('Approve')
    if(!stage().includes('Approved · shown')||!readFlags()[0].enabled)return 'approval '+stage()
    press('Turn off');if(readFlags()[0].enabled||!stage().includes('turned off'))return 'turn off'
    fill('textarea',0,'Diluted EPS was $9.00.');press('Save progress');if(readFlags()[0].state!=='open')return 'edited after approval'
    $('reviewFlags').querySelector('button').click()
    await flushPrefs()
    return !readFlags().length
   })()`),true)
   console.log('Valuation details, ask control and local flag save/remove passed')
   await evaluate(`(()=>{
    window.realFetch=window.fetch
    window.fetch=(url,opts)=>{
     if(!opts?.body||typeof opts.body!=='string'||!opts.body.includes('"live":true'))return window.realFetch(url,opts)
     const req=JSON.parse(opts.body)
     if(req.kind==='speedTest'){
      const metric={model:'qwen3:4b',ms:1200,rate:5,firstMs:100,loadMs:70,promptMs:20,generateMs:1100}
      return Promise.resolve(new Response([{test:'Direct Ollama'},{metrics:metric},{test:'Grace Finance'},{metrics:metric},{result:{complete:true}}].map(x=>JSON.stringify(x)).join(String.fromCharCode(10))))
     }
     return Promise.resolve(new Response(new ReadableStream({start(s){
      window.sendFrame=frame=>s.enqueue(new TextEncoder().encode(JSON.stringify(frame)+String.fromCharCode(10)))
      opts.signal.addEventListener('abort',()=>s.error(opts.signal.reason))
     }})))
    }
   })()`)
   for(const partial of [false,true]){
    await evaluate("window.sendFrame=null;$('q').value='Review my portfolio';$('chat').requestSubmit()")
    await until(()=>evaluate("!!window.sendFrame && $('cancelChat').offsetWidth>0"))
    if(partial){
     await evaluate("window.sendFrame({stage:'Preparing your answer'});window.sendFrame({text:'First words'})")
     await until(()=>evaluate("$('messages').lastElementChild.textContent.includes('Preparing your answer') && !$('messages').textContent.includes('First words')"))
    }
    await evaluate("$('cancelChat').click()")
    await until(()=>evaluate("!chatBusy && $('cancelChat').hidden && !$('send').disabled"))
    assert(await evaluate("$('chatState').textContent==='Cancelled'"))
   }
   await evaluate("window.sendFrame=null;$('q').value='Review my portfolio';$('chat').requestSubmit()")
   await until(()=>evaluate("!!window.sendFrame && !!document.querySelector('.chatProgress')"))
   await evaluate("window.sendFrame({stage:'Preparing your answer'});window.sendFrame({result:{answer:'**Summary** ready'}})")
   await until(()=>evaluate("!chatBusy && !document.querySelector('.chatProgress') && $('messages').lastElementChild.querySelector('strong')?.textContent==='Summary'"))
   assert(await evaluate("!$('messages').textContent.includes('Preparing your answer')"))
   await evaluate("$('resourceButton').click();$('speedRun').click()")
   await until(()=>evaluate("!$('speedExport').hidden && !$('speedRun').disabled"))
   assert(await evaluate("$('speedResults').children.length===4"))
   assert(await evaluate(`(()=>{
    const old=downloadJSON
    let report
    downloadJSON=(_,data)=>{report=data}
    try{$('speedExport').click();return report.tests.length===2&&!JSON.stringify(report).includes('portfolio')}
    finally{downloadJSON=old}
   })()`))
   await evaluate("$('resourceClose').click();window.fetch=window.realFetch")
   console.log('Cancel button before and during streaming, benchmark panel and report passed')
  }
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
