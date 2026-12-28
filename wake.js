let wake=null
function wakePrompt(text){
 const match=text.trim().match(/^hey[,\s.!?-]+grace\b[,\s.!?:;-]*(.*)$/i)
 if(!match)return null
 const rest=match[1].trim()
 return /^(?:hey[\s,.!?-]*)+$/i.test(rest)?'':rest
}
function spokenOverview(answer){
 const plain=answer.replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/https?:\/\/\S+|\[\d+\]|[*#_]/g,'').trim()
 const segmenter=new Intl.Segmenter('en',{granularity:'sentence'})
 const lines=[]
 for(const para of plain.split(/\n\s*\n/)){
  for(const {segment} of segmenter.segment(para.replace(/\s+/g,' '))){
   const line=segment.trim().replace(/^[-•]\s*/,'')
   if(!line||line.endsWith(':')||line.includes('|'))continue
   if(lines.length>=2&&(lines.join(' ').length+line.length>450||lines.length>=4))break
   lines.push(/[.!?]$/.test(line)?line:line+'.')
  }
  if(lines.length>=2)break
 }
 if(!lines.length)lines.push('I couldn’t summarize the answer reliably.')
 if(lines.length===1)lines.push('You can review the full response in chat.')
 return lines.slice(0,4).join(' ')
}
function wakeLabel(){
 $('vOpen').classList.toggle('wakeOn',!!wake?.stream)
 $('vLabel').textContent=wake?.stream?(wake.until>Date.now()?'Listening':'Hey Grace'):'Voice'
 $('vWake').checked=!!wake
}
function stopWake(){
 const w=wake;wake=null
 if(w){
  clearTimeout(w.timer)
  w.stream?.getTracks().forEach(t=>t.stop())
  w.source?.disconnect();w.node?.disconnect();w.ctx?.close().catch(()=>{})
 }
 wakeLabel()
}
function voiceOff(){
 stopWake();vStopAll()
}
function wakeReady(){
 if(wake&&!$('vMatches').childElementCount&&!wake.busy&&!wake.until&&!chatBusy&&!$('vOpen').classList.contains('talking'))vStatus('● Mic on · say “Hey Grace”')
}
async function submitSpeech(raw){
 const text=raw.trim().slice(0,1800)
 if(!text||/^(?:\[[^\]]*\]|\([^)]*\)|[.!?… ]+)$/.test(text)){vStatus('No clear speech. Please try again.');return}
 $('vText').value=text;$('vMatches').replaceChildren()
 if(!$('vAuto').checked||chatBusy||$('q').value.trim()||raw.length>1800){
  vPanel(true);vStatus('Check the transcript before sending.');$('vText').focus()
  if(wake)stopWake()
  return
 }
 await vRun({preventDefault(){}})
}
async function wakeDecode(w,parts,follow){
 const token=vEpoch
 w.busy=true
 try{
  const pcm=new Int16Array(parts.reduce((n,x)=>n+x.length,0))
  let n=0
  for(const part of parts)for(const v of part)pcm[n++]=Math.max(-32768,Math.min(32767,v*32767))
  let r=await api({kind:'voice',action:'hear',pcm:pcmEncode(pcm.slice(0,-10752))})
  // Repeated syllables can be a decoding artifact. Retry once with the full silence tail.
  if(wake===w&&token===vEpoch&&!document.hidden&&/\b(\w+)(?:[ ,.!?]+\1){3,}\b/i.test(r.text)){
   r=await api({kind:'voice',action:'hear',pcm:pcmEncode(pcm)})
  }
  if(wake!==w||token!==vEpoch||document.hidden)return
  const request=wakePrompt(r.text)
  if(request===null&&!follow)return
  clearTimeout(w.timer);w.until=0;wakeLabel()
  if(request===''){
   w.until=Date.now()+9000;wakeLabel()
   vStatus('● Listening for your question…')
   w.timer=setTimeout(()=>{if(wake===w){w.until=0;wakeLabel();wakeReady()}},9000)
   return
  }
  const command=request??r.text
  if(/\b(\w+)(?:[ ,.!?]+\1){3,}\b/i.test(command)){vStatus('Unclear speech. Try again.');return}
  await submitSpeech(command)
 }catch(e){if(wake===w){stopWake();vStatus(e.message)}}
 finally{w.busy=false;if(wake===w)wakeReady()}
}
function wakeFrame(w,data){
 if(wake!==w)return
 if(w.busy||vCapture||vContext||chatBusy||document.hidden||document.querySelector('dialog[open]')||$('vMatches').childElementCount||Date.now()<w.quietUntil){
  w.frames=[];w.count=w.silent=w.voiced=0;return
 }
 let power=0
 for(const v of data)power+=v*v
 const rms=Math.sqrt(power/data.length),speech=rms>Math.max(.006,w.floor*3.5)
 if(!w.voiced)w.floor=w.floor*.97+Math.min(rms,.02)*.03
 w.frames.push(data);w.count+=data.length
 if(speech){
  if(!w.voiced)w.follow=w.until>Date.now()
  w.voiced+=data.length;w.silent=0
 }else if(w.voiced)w.silent+=data.length
 else if(w.count>5600)w.count-=w.frames.shift().length
 if(w.silent>=16000||w.count>=480000){
  if(w.voiced>=2400&&w.count<480000)wakeDecode(w,w.frames,w.follow)
  else if(w.count>=480000)vStatus('Recording limit reached. Try a shorter request.')
  w.frames=[];w.voiced=w.silent=w.count=0
 }
}
async function startWake(){
 if(gamingPaused)return
 stopWake();vStopAll('Waiting for microphone permission…')
 const w=wake={frames:[],floor:.001,count:0,voiced:0,silent:0,until:0,quietUntil:0}
 wakeLabel()
 try{
  w.ctx=new AudioContext({sampleRate:16000})
  await w.ctx.resume()
  if(w!==wake)return
  $('vMatches').replaceChildren()
  const stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true},video:false})
  if(w!==wake){stream.getTracks().forEach(t=>t.stop());return}
  w.stream=stream;wakeLabel()
  stream.getAudioTracks()[0].onended=()=>{if(wake===w)voiceOff()}
  await w.ctx.audioWorklet.addModule('/mic-worklet.js')
  if(w!==wake)return
  w.node=new AudioWorkletNode(w.ctx,'grace-capture')
  w.node.port.onmessage=({data})=>wakeFrame(w,data)
  w.source=w.ctx.createMediaStreamSource(stream)
  w.source.connect(w.node).connect(w.ctx.destination)
  wakeReady()
 }catch(e){
  if(wake===w){stopWake();vStatus('Mic unavailable. Check browser permissions or type instead.')}
 }
}
