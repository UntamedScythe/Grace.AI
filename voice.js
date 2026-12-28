let vEpoch=0,vCapture=null,vContext=null,vPlayer=null,vQuestion=null,vWatch=null,vAck=0,vCancel=null
function vStatus(s){$('vStatus').textContent=wake?.stream?s.replace('mic off','wake mic on'):s}
function voicePrefs(){return {auto:$('vAuto').checked,sid:+$('vSpeaker').value,speed:+$('vSpeed').value,mode:$('vMode').value}}
function vControls(){
 const silent=$('vMode').value==='silent'
 $('vMute').textContent=silent?'Unmute':'Mute'
 $('vPreview').disabled=$('vRead').disabled=silent
 $('vOpen').classList.toggle('listening',!!vCapture?.stream)
 $('vTap').textContent=vCapture?'Finish':'Start mic'
 $('vCheck').disabled=!!vCapture
 $('vRun').disabled=!!vCapture
}
function vRelease(){
 const rec=vCapture;vCapture=null
 if(!rec)return
 clearTimeout(rec.timer)
 rec.stream?.getTracks().forEach(t=>t.stop())
 rec.source?.disconnect();rec.node?.disconnect()
 rec.ctx?.close().catch(()=>{})
 vControls()
}
function vStopAll(message='Stopped · mic off'){
 vEpoch++;vQuestion=null;vCancel?.();vCancel=null;vRelease()
 if(vPlayer){vPlayer.onended?.();vPlayer.onended=null;vPlayer.stop();vPlayer=null}
 if(vContext){vContext.close().catch(()=>{});vContext=null}
 vStatus(message);$('vOpen').classList.remove('talking')
}
function vPanel(open){
 $('vPanel').hidden=!open;$('vOpen').setAttribute('aria-expanded',open)
 if(!open){$('vMatches').replaceChildren();vStopAll();wakeReady()}
}
function pcmEncode(samples){
 const bytes=new Uint8Array(samples.buffer)
 let bin=''
 for(let i=0;i<bytes.length;i+=8192)bin+=String.fromCharCode(...bytes.subarray(i,i+8192))
 return btoa(bin)
}
async function vListen(check=false){
 if(gamingPaused)return
 stopWake()
 vStopAll('Waiting for microphone permission…')
 const rec=vCapture={parts:[],length:0,check,peak:0};vControls()
 try{
  if(!navigator.mediaDevices?.getUserMedia||!window.AudioWorkletNode)throw Error('Use a current browser on 127.0.0.1 or type below.')
  rec.ctx=new AudioContext({sampleRate:16000})
  await rec.ctx.resume()
  if(rec!==vCapture)return
  const stream=await navigator.mediaDevices.getUserMedia({video:false,audio:{channelCount:1,echoCancellation:true,noiseSuppression:true}})
  if(rec!==vCapture){stream.getTracks().forEach(t=>t.stop());return}
  rec.stream=stream;vControls()
  await rec.ctx.audioWorklet.addModule('/mic-worklet.js')
  if(rec!==vCapture)return
  rec.node=new AudioWorkletNode(rec.ctx,'grace-capture')
  rec.node.port.onmessage=({data})=>{
   if(rec!==vCapture)return
   if(check){
    for(const sample of data)rec.peak=Math.max(rec.peak,Math.abs(sample))
    rec.length+=data.length
    return
   }
   rec.parts.push(data);rec.length+=data.length
   if(rec.length>=480000)vFinish()
  }
  rec.source=rec.ctx.createMediaStreamSource(stream)
  rec.source.connect(rec.node).connect(rec.ctx.destination)
  rec.timer=setTimeout(vFinish,check?3000:30000)
  stream.getAudioTracks()[0].onended=()=>{if(rec===vCapture)vStopAll('Microphone disconnected. Type below.')}
  vStatus(check?'Speak now · measuring locally for 3 seconds · no transcript':'● Listening · finish within 30 seconds')
 }catch(e){
  if(rec===vCapture)vStopAll(e.name==='NotAllowedError'?'Microphone blocked. Allow it for this site or type below.':'Microphone unavailable. '+e.message+' You can type below.')
 }
}
async function vFinish(){
 const rec=vCapture,token=vEpoch
 if(!rec)return
 vRelease()
 if(rec.check){
  const state=!rec.length?'No audio frames':rec.peak<.006?'Very quiet':rec.peak>=.99?'Possible clipping':'Signal detected'
  vStatus(state+' · peak '+(rec.peak*100).toFixed(1)+'% · mic off')
  return
 }
 if(rec.length<4096){vStatus('Mic off · try Start mic and finish after speaking.');return}
 const pcm=new Int16Array(rec.length)
 let n=0,peak=0
 for(const chunk of rec.parts)for(const v of chunk){peak=Math.max(peak,Math.abs(v));pcm[n++]=Math.max(-32768,Math.min(32767,v*32767))}
 if(peak<.006){vStatus('Too quiet. Try again or type below.');return}
 vStatus('Mic off · transcribing on this PC…')
 try{
  const r=await api({kind:'voice',action:'hear',pcm:pcmEncode(pcm)})
  if(token!==vEpoch)return
  await submitSpeech(r.text)
 }catch(e){if(token===vEpoch)vStatus(e.message)}
}
function spokenParts(text){
 const clean=text.replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/https?:\/\/\S+|[*#_`|]/g,' ').replace(/\s+/g,' ').trim()
 return clean.match(/.{1,245}(?:[.!?](?=\s|$)|$)|.{1,245}(?:\s|$)|.{1,245}/g)?.map(x=>x.trim()).filter(Boolean)||[]
}
async function vSpeak(text,token=vEpoch,brief=false){
 if(token!==vEpoch||$('vMode').value==='silent'||!text)return
 const parts=spokenParts(brief?spokenOverview(text):text)
 if(!parts.length)return
 try{
  const ctx=vContext??=new AudioContext()
  await Promise.race([ctx.resume(),new Promise(resolve=>{vCancel=resolve})])
  for(const part of parts.slice(0,24)){
   if(token!==vEpoch)return
   $('vOpen').classList.add('talking');vStatus('Preparing voice…')
   const audio=await Promise.race([api({kind:'voice',action:'say',text:part,...voicePrefs()}),new Promise(resolve=>{vCancel=resolve})])
   if(token!==vEpoch)return
   const raw=Uint8Array.from(atob(audio.pcm),c=>c.charCodeAt(0))
   const samples=new Int16Array(raw.buffer),buf=ctx.createBuffer(1,samples.length,audio.sampleRate)
   buf.copyToChannel(Float32Array.from(samples,x=>x/32768),0)
   const source=vPlayer=ctx.createBufferSource()
   source.buffer=buf;source.connect(ctx.destination);vStatus('Speaking · press Esc to stop')
   await new Promise(resolve=>{source.onended=resolve;source.start()})
   if(token!==vEpoch)return
   vPlayer=null;vCancel=null
  }
  if(token===vEpoch){vStatus('Ready · mic off');$('vOpen').classList.remove('talking');ctx.close().catch(()=>{});vContext=null;if(wake)wake.quietUntil=Date.now()+500;wakeReady()}
 }catch(e){if(token===vEpoch)vStopAll(e.message)}
}
function takeVoiceQuestion(question){
 const v=vQuestion;vQuestion=null
 return v?.text===question?v.token:null
}
function voiceAnswer(answer,token){
 if(token!==vEpoch)return
 vStopAll('Reply ready in chat')
 vSpeak(answer,vEpoch,$('vMode').value==='brief');wakeReady()
}
function voiceChatFailure(){if(!vCapture)vStopAll('Could not answer. Check the chat.')}
function voiceSymbol(input){
 const value=input.replace(/^(?:stock|ticker(?: symbol)?|symbol)\s+/i,'').trim()
 const letters=value.split(/[.,\s-]+/).filter(Boolean)
 const code='alpha bravo charlie delta echo foxtrot golf hotel india juliett kilo lima mike november oscar papa quebec romeo sierra tango uniform victor whiskey xray yankee zulu'.split(' ')
 if(letters.length>=2&&letters.length<=6&&letters.every(l=>/^[a-z]$/i.test(l)||code.includes(l.toLowerCase())))return letters.map(l=>l[0]).join('').toUpperCase()
 return value
}
function voiceIntent(input){
 const q=input.trim().replace(/^(?:hey\s+)?grace[,. ]+/i,'').replace(/[.!?]+$/,'').replace(/,?\s+please$/i,'').trim()
 if(/\b(?:what I missed|catch[ -]?up|thesis review|weekly recap|monthly recap)\b/i.test(q))return {kind:'chat'}
 const nav={'podcasts':'videos','interviews':'videos','research intelligence':'videos','videos':'videos','video research':'videos','paper':'paper','paper account':'paper','portfolio':'portfolio','disclosures':'disclosures','alerts':'alerts','memory':'memory','overview':'desk','watchlist':'desk','earnings':'calendar','discover':'ideas','financials':'fund','quotes':'market'}
 const open=q.match(/^(?:please\s+)?(?:pull up|show me|open|go to|bring up|look up)\s+(?:(?:the|my|your)\s+)?(?:chart (?:of|for)\s+)?(.+)$/i)
 if(open){
  const name=open[1].replace(/\s+(?:stock|chart)$/i,'').trim()
  if(Object.hasOwn(nav,name.toLowerCase()))return {kind:'nav',page:nav[name.toLowerCase()]}
  return {kind:'symbol',name}
 }
 const watch=q.match(/^(?:add|save|watch)\s+(.+?)(?:\s+(?:to|in|on)\s+(?:(?:my|the)\s+)?(.+))?$/i)
 if(watch)return {kind:'watch',name:watch[1],list:(watch[2]||'').replace(/\s*watch\s*list$/i,'').trim()}
 return {kind:'chat'}
}
function voiceSaved(t){
 if(vWatch?.t===t&&vWatch.token===vEpoch){
  vStopAll('Watchlists saved');vSpeak('You got it.')
 }
 vWatch=null
}
function voiceAck(){return ['Yup.','You got it.','I’ll pull it up for you.'][vAck++%3]}
async function vRun(e){
 e.preventDefault()
 const text=$('vText').value.trim()
 if(!text||vCapture)return
 vStopAll('Checking…');$('vMatches').replaceChildren()
 const token=vEpoch,intent=voiceIntent(text)
 if(intent.kind==='nav'){
  location.hash=intent.page;vStatus('Opened '+intent.page);vSpeak(voiceAck());return
 }
 if(intent.kind==='chat'){
  if(chatBusy){vStatus('Wait for the current answer.');return}
  if($('q').value.trim()&&!confirm('Replace your unsent chat draft?'))return
  $('vPanel').hidden=true;$('vOpen').setAttribute('aria-expanded',false);location.hash='desk';panel('Chat');$('q').value=text;vQuestion={text,token}
  vStatus('Asking Grace…');vSpeak('Let me check.');$('chat').requestSubmit();return
 }
 function use(t){
  if(token!==vEpoch)return
  $('vMatches').replaceChildren()
  if(intent.kind==='watch'){
   pickWatch(t);vWatch={t,token}
   const i=intent.list?lists.findIndex(([name])=>name.toLowerCase()===intent.list.toLowerCase()):$('lists').selectedIndex
   const c=$('watchChoices').querySelectorAll('input')[i]
   if(c&&!c.disabled)c.checked=true
   $('watchError').textContent=!c?'Choose the intended list below.':c.disabled?'List full. Choose another.':'Review the selection and save to confirm.'
   vStatus('Review watchlists for '+t)
   vSpeak('Check the list and confirm.');return
  }
  openSignal(t);vStatus('Opening '+t);vSpeak(voiceAck())
 }
 if(/^(this|it|this stock|this company)$/i.test(intent.name)){
  if(selected)use(selected);else vStatus('Choose a chart first.')
  return
 }
 const name=voiceSymbol(intent.name)
 const aliases={bitcoin:'BTC-USD',ethereum:'ETH-USD',btc:'BTC-USD',eth:'ETH-USD'}
 const query=aliases[name.toLowerCase()]||name
 try{
  let hits=[]
  if(/^[A-Za-z][A-Za-z0-9-]{0,12}$/.test(query)&&symbols.includes(query.toUpperCase()))hits.push({ticker:query.toUpperCase(),title:'Watchlist'})
  else hits=await api({kind:'lookup',ticker:query})
  if(token!==vEpoch)return
  const exact=hits.find(h=>h.ticker===query.toUpperCase())
  if(exact&&!/\d/.test(query))return use(exact.ticker)
  const named=hits.filter(h=>h.title.replace(/[, .]+(incorporated|inc|corporation|corp|ltd|plc|co)\.?$/i,'').trim().toLowerCase()===query.toLowerCase())
  if(named.length===1&&!/\d/.test(query))return use(named[0].ticker)
  vPanel(true)
  vStatus(hits.length?'Choose the intended symbol.':'No match. Check the ticker or company name.')
  for(const h of hits)$('vMatches').append(act(h.ticker+' · '+h.title,()=>use(h.ticker)))
 }catch(e){vStatus(e.message)}
}
function initVoice(){
 const p=savedJSON('voice',{sid:0,speed:1,mode:'brief'})
 $('vAuto').checked=p.auto!==false
 $('vAuto').onchange=()=>storeJSON('voice',voicePrefs())
 $('vWake').onchange=()=>$('vWake').checked?startWake():voiceOff()
 $('vSpeaker').value=p.sid;$('vSpeed').value=p.speed;$('vMode').value=p.mode
 vControls()
 $('vOpen').onclick=()=>{if($('vOpen').classList.contains('talking'))voiceOff();else vPanel($('vPanel').hidden)}
 $('watchCancel').addEventListener('click',()=>{vWatch=null})
 $('vClose').onclick=()=>vPanel(false)
 $('vStop').onclick=voiceOff
 $('vCheck').onclick=()=>vListen(true)
 $('vTap').onclick=()=>vCapture?vFinish():vListen()
 const hold=$('vHold')
 hold.onpointerdown=e=>{if(e.button===0){hold.setPointerCapture(e.pointerId);vListen()}}
 hold.onpointerup=()=>vFinish()
 hold.onpointercancel=()=>vStopAll()
 hold.onlostpointercapture=()=>{if(vCapture)vFinish()}
 hold.onkeydown=e=>{if(e.code==='Space'&&!e.repeat){e.preventDefault();vListen()}}
 hold.onkeyup=e=>{if(e.code==='Space'){e.preventDefault();vFinish()}}
 $('vForm').onsubmit=vRun
 $('vText').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();$('vForm').requestSubmit()}}
 $('vText').oninput=()=>{if(wake)stopWake();$('vMatches').replaceChildren();if(!vCapture)vStopAll('Review and press Enter')}
 $('vClear').onclick=()=>{vStopAll();wakeReady();$('vText').value='';$('vMatches').replaceChildren()}
 for(const id of ['vSpeaker','vSpeed','vMode'])$(id).onchange=()=>{vStopAll();vControls();storeJSON('voice',voicePrefs());wakeReady()}
 $('vMute').onclick=()=>{$('vMode').value=$('vMode').value==='silent'?'brief':'silent';$('vMode').onchange()}
 $('vPreview').onclick=()=>{vStopAll();vSpeak('You got it. I’ll pull it up for you. Let’s take a closer look.')}
 $('vRead').onclick=()=>{vStopAll();const last=historyLog.findLast(m=>m.role==='assistant');if(last)vSpeak(last.content);else vStatus('No answer yet in this chat.')}
 window.addEventListener('blur',()=>{if(vCapture?.stream)vStopAll()})
 window.addEventListener('pagehide',voiceOff)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)voiceOff()})
 window.addEventListener('keydown',e=>{if(e.key==='Escape'){voiceOff();vPanel(false)}})
 api({kind:'voice',action:'status'}).then(r=>{if(!r.ready)vStatus('Voice files missing. Run node setup-voice.mjs.')}).catch(()=>{})
}
