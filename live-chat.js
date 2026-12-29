// Progress belongs to this request only. Closing the HTTP response aborts the matching server work.
async function receiveLive(data,signal,event){
 const response=await fetch('/',{method:'POST',signal,body:JSON.stringify({...data,live:true,epoch:vaultEpoch,engine:prefs.graceEngine||'8b'})})
 const reader=response.body.pipeThrough(new TextDecoderStream()).getReader()
 let buffer=''
 try{
  for(;;){
   const {done,value}=await reader.read()
   buffer+=value||''
   const lines=buffer.split('\n')
   buffer=done?'':lines.pop()
   for(const line of lines){
    if(!line.trim())continue
    const frame=JSON.parse(line)
    if(frame.error)throw Error(frame.error)
    if(frame.result)return frame.result
    event(frame)
   }
   if(done)throw Error('Connection closed before completion. Check Grace and Ollama.')
  }
 }finally{await reader.cancel().catch(()=>{})}
}
let activeChat=null
function beginChat(msg){
 const controller=new AbortController(),start=performance.now()
 const signal=controller.signal
 const cancel=$('cancelChat')
 let stage='Saving question',partial='',first=null
 const show=()=>{
  $('chatState').textContent=stage+' · '+((performance.now()-start)/1000).toFixed(1)+' s'
 }
 const timer=setInterval(show,250)
 const stop=()=>controller.abort()
 const watchdog=setTimeout(()=>controller.abort(new DOMException('Grace request timed out','TimeoutError')),195000)
 activeChat=controller
 cancel.hidden=false;cancel.onclick=stop
 $('send').hidden=true
 show()
 return {signal,
  async ask(data){
   signal.throwIfAborted()
   stage='Connecting to Grace';show()
   if(chatIntent(data.question)?.answer)return api(data,signal)
   return receiveLive(data,signal,frame=>{
    if(frame.stage){stage=frame.stage;show()}
    if(frame.text){
     const box=$('messages'),follow=box.scrollHeight-box.scrollTop-box.clientHeight<70
     if(!partial){first=Math.round(performance.now()-start);stage='Writing';msg.textContent='Grace\n';show()}
     partial+=frame.text
     msg.append(frame.text)
     if(follow)box.scrollTop=box.scrollHeight
    }
   })
  },
  finish(instant){
   $('chatState').textContent=instant?'Instant reply · Saved locally':'Saved · '+(first==null?'':'first text '+(first/1000).toFixed(1)+' s · ')+((performance.now()-start)/1000).toFixed(1)+' s total'
  },
  fail(error){
   const reason=signal.aborted?(signal.reason?.name==='TimeoutError'?'Request timed out':'Cancelled'):error.message
   $('chatState').textContent=reason
   msg.textContent=(partial?partial+'\n\nIncomplete · ':'')+reason
  },
  close(){
   clearInterval(timer);clearTimeout(watchdog)
   activeChat=null;cancel.hidden=true;cancel.onclick=null;$('send').hidden=false
  }
 }
}

function timingLine(stats){
 const seconds=n=>Number.isFinite(n)?(n/1000).toFixed(2)+' s':'—'
 return ['Load '+seconds(stats.loadMs),'prompt '+seconds(stats.promptMs),'first text '+seconds(stats.firstMs),
  'generation '+seconds(stats.generateMs),'total '+seconds(stats.ms), (stats.rate??'—')+' tokens/s',
  (stats.promptTokens??'—')+' input tokens',stats.loaded?'already loaded':'not previously loaded'].join(' · ')
}
let speedRun=null
function initSpeedTest(){
 const run=$('speedRun'),stop=$('speedStop'),output=$('speedResults'),save=$('speedExport'),status=$('speedStatus')
 $('resourceDialog').addEventListener('close',()=>speedRun?.abort())
 stop.onclick=()=>speedRun?.abort()
 run.onclick=async()=>{
  if(speedRun||gamingPaused)return
  const controller=speedRun=new AbortController()
  const start=performance.now()
  const report={version:document.querySelector('header small').textContent,tests:[]}
  const model=$('engine').value
  let step='',stage='Starting'
  const show=()=>{status.textContent=[model.toUpperCase(),step,stage,Math.floor((performance.now()-start)/1000)+' s'].filter(Boolean).join(' · ')}
  const clock=setInterval(show,400)
  const timeout=setTimeout(()=>controller.abort(new DOMException('Test timed out','TimeoutError')),390000)
  run.disabled=true;stop.hidden=false;save.hidden=true;output.replaceChildren();show()
  save.onclick=()=>downloadJSON('Grace-speed.json',report)
  try{
   await receiveLive({kind:'speedTest'},controller.signal,event=>{
    if(event.test)step=event.test
    if(event.stage)stage=event.stage
    if(event.text)stage='Generating'
    if(event.metrics){
     const m=event.metrics
     report.tests.push({test:step,model:m.model,loaded:m.loaded,loadMs:m.loadMs,promptMs:m.promptMs,
      firstMs:m.firstMs,generateMs:m.generateMs,ms:m.ms,promptTokens:m.promptTokens,tokens:m.tokens,rate:m.rate})
     output.append(element('strong',step),element('p',timingLine(m)))
     save.hidden=false
    }
    show()
   })
   status.textContent='Complete · '+model.toUpperCase()+' · timings overlap. Compare prompt time and first text.'
  }catch(e){
   const cancelled=controller.signal.aborted
   status.textContent=cancelled?controller.signal.reason.message:e.message
   report.incomplete={step,stage,elapsedMs:Math.round(performance.now()-start),cancelled,model}
   save.hidden=false
  }finally{
   clearInterval(clock);clearTimeout(timeout);speedRun=null;run.disabled=false;stop.hidden=true
  }
 }
}
