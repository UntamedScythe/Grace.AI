import {spawn} from 'node:child_process'
import {once} from 'node:events'
import fs from 'node:fs'
const server=spawn(process.execPath,['server.mjs','serve','test'],{env:{...process.env,GRACE_TEST_INSTALLED_VOICE:process.argv.includes('--installed')?'1':'0'}})
try{
 await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Test port unavailable')})])
 const origin='http://127.0.0.1:4792'
 const call=async body=>{
  const data=await (await fetch(origin,{method:'POST',headers:{origin},body:JSON.stringify(body)})).json()
  if(data.error)throw Error(data.error)
  return data
 }
 const sample=await call({kind:'voice',action:'say',text:'You got it.',sid:0,speed:1})
 if(!sample.pcm)throw Error('Speech not loaded')
 const http=await import('node:http')
 let release
 let networkAttempts=0,passed=''
 const mirror=http.createServer(async(req,res)=>{
  if(req.method==='POST'&&req.headers.origin!=='http://127.0.0.1:4795')return res.writeHead(403).end()
  if(req.method==='GET'&&req.url==='/'){res.setHeader('Content-Type','text/html; charset=utf-8')
   const html=await (await fetch(origin)).text()
   return res.end(html.replace('<script>',`<script>localStorage.research='no';localStorage.watchlists=JSON.stringify([['Migrated list','AAPL MSFT']]);localStorage.setItem('grace.note.AAPL',JSON.stringify('Simulated note'))</script><script>`)+`<script>
   setTimeout(async()=>{
    try{
     if($('online').checked)throw Error('Research should be off')
     if(!$('dbError').hidden)throw Error($('dbError').textContent)
     if($('journal').value!=='Simulated note')throw Error('Migration not loaded')
     $('vOpen').click()
     navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('Denied','NotAllowedError')}
     await vListen()
     if(!$('vStatus').textContent.includes('blocked')||vCapture)throw Error('Permission test '+$('vStatus').textContent)
     const probe=new AudioContext(),input=probe.createMediaStreamDestination()
     navigator.mediaDevices.getUserMedia=async()=>input.stream
     $('vCheck').click()
     await new Promise(r=>setTimeout(r,400))
     if(!vCapture?.check||vCapture.parts.length)throw Error('Mic meter retained audio')
     $('vStop').click()
     if(vCapture||input.stream.getAudioTracks()[0].readyState!=='ended')throw Error('Meter did not release mic')
     await probe.close()
     const ctx=new AudioContext(),dest=ctx.createMediaStreamDestination()
     navigator.mediaDevices.getUserMedia=async()=>dest.stream
     await vListen()
     if(!vCapture?.node)throw Error('Capture '+$('vStatus').textContent)
     const clip=await api({kind:'voice',action:'say',text:'Please pull up the chart for Microsoft.',sid:0,speed:1})
     const samples=new Int16Array(Uint8Array.from(atob(clip.pcm),x=>x.charCodeAt(0)).buffer)
     const buf=ctx.createBuffer(1,samples.length,clip.sampleRate)
     buf.copyToChannel(Float32Array.from(samples,x=>x/32768),0)
     const src=ctx.createBufferSource()
     src.buffer=buf;src.connect(dest)
     await ctx.resume()
     await new Promise(resolve=>{src.onended=resolve;src.start()})
     await new Promise(r=>setTimeout(r,400))
     await vFinish()
     if(!$('vText').value.toLowerCase().includes('microsoft'))throw Error('Transcription '+$('vText').value+' '+$('vStatus').textContent)
     if(dest.stream.getAudioTracks()[0].readyState!=='ended'||vCapture)throw Error('Track not released')
     await ctx.close()
     $('vMute').click()
     $('vText').value='Open ticker M S F T'
     await vRun({preventDefault(){}})
     if(selected!=='MSFT')throw Error('Navigation')
     $('vText').value='Add this to my watchlist'
     await vRun({preventDefault(){}})
     if(!$('watchDialog').open)throw Error('Watch confirmation')
     $('watchCancel').click()
     $('vMute').click()
     await fetch('/result/watch-ok')
     const audio=await api({kind:'voice',action:'say',text:'You got it.',sid:0,speed:1})
     if(!audio.pcm)throw Error('Missing voice')
     await fetch('/result/voice-ready')
     const playback=vSpeak('Yup.')
     for(let i=0;i<150&&!vPlayer;i++)await new Promise(r=>setTimeout(r,15))
     if(!vPlayer)throw Error('Missing playback '+$('vStatus').textContent)
     $('vStop').click();await playback
     if(vPlayer||vContext)throw Error('Stop failed')
     const synth=new AudioContext(),out=synth.createMediaStreamDestination()
     navigator.mediaDevices.getUserMedia=async()=>out.stream
     const say=async text=>{
      const clip=await api({kind:'voice',action:'say',text,sid:0,speed:1})
      const pcm=new Int16Array(Uint8Array.from(atob(clip.pcm),x=>x.charCodeAt(0)).buffer)
      const sound=synth.createBuffer(1,pcm.length,clip.sampleRate)
      sound.copyToChannel(Float32Array.from(pcm,x=>x/32768),0)
      const node=synth.createBufferSource()
      node.buffer=sound;node.connect(out)
      await new Promise(r=>{node.onended=r;node.start()})
      await new Promise(r=>setTimeout(r,1350))
      for(let i=0;wake?.busy&&i<100;i++)await new Promise(r=>setTimeout(r,50))
     }
     await synth.resume()
     $('vMute').click()
     await startWake()
     await say('Open my portfolio.')
     if(location.hash==='#portfolio')throw Error('False wake')
     await say('Hey Grace, open my portfolio.')
     if(location.hash!=='#portfolio')throw Error('No wake '+$('vStatus').textContent)
     await say('Hey Grace.')
     if(!wake.until)throw Error('No follow-up window '+$('vStatus').textContent+' '+[wake.count,wake.voiced,wake.silent,wake.floor])
     await say('Open alerts.')
     if(location.hash!=='#alerts')throw Error('No follow-up')
     window.dispatchEvent(new Event('pagehide'))
     if(out.stream.getAudioTracks()[0].readyState!=='ended')throw Error('Wake release')
     await synth.close()
     location.hash='desk'
     $('vMute').click()
     $('vText').value='Hey Grace, open my portfolio.'
     $('vPanel').querySelector('details').open=true
     await flushPrefs()
     window.scrollTo(0,0)
     await fetch('/result/pass')
    }catch(e){await fetch("/result/"+encodeURIComponent(e.message));document.body.textContent=e.message}
   },2000)
   </script><img hidden src="/wait-for-check">`)
  }
  if(req.url==='/wait-for-check'){release=()=>res.writeHead(204).end();return}
  if(req.url.startsWith('/result/')){passed=decodeURIComponent(req.url.slice(8));if(!['watch-ok','voice-ready'].includes(passed))setTimeout(()=>release?.(),150);return res.writeHead(204).end()}
  if(req.url==='/session')return res.writeHead(204).end()
  let body=''
  for await(const chunk of req)body+=chunk
  if(body&&JSON.parse(body).action==='say')console.log('Requesting speech')
  if(body&&JSON.parse(body).online){networkAttempts++;return res.end(JSON.stringify({error:'Offline test'}))}
  const r=await fetch(origin+req.url,{method:req.method,headers:{origin},body:body||undefined})
  const data=await r.text();if(body&&JSON.parse(body).action==='hear')console.log('Synthetic input',data);res.writeHead(r.status,{'Content-Type':r.headers.get('content-type')||'application/json'});res.end(data)
 })
 mirror.listen(4795,'127.0.0.1')
 const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--mute-audio','--autoplay-policy=no-user-gesture-required','--use-fake-device-for-media-stream','--disable-gpu','--no-first-run','--disable-background-networking','--disable-sync','--user-data-dir='+process.env.TEMP+'/grace-test-'+Date.now(),'--window-size=1440,1080','--screenshot='+process.cwd()+'/cache/voice-preview.png','http://127.0.0.1:4795/#desk'],{windowsHide:true,stdio:'ignore'})
 const timer=setTimeout(()=>chrome.kill(),65000)
 await once(chrome,'exit');clearTimeout(timer);mirror.close()
 const result=await call({kind:'storage',action:'boot'})
 if(passed!=='pass'||networkAttempts)throw Error(passed||'No result')
 console.log('Browser verified permission denial, synthetic speech capture, transcription, release, commands, watch confirmation, mute, playback cancellation local speech, false wake rejection, direct and two-part wake requests.')
}finally{server.kill()}
