import {spawn} from 'node:child_process'
import {once} from 'node:events'
import fs from 'node:fs'
const server=spawn(process.execPath,['server.mjs','serve','test'])
try{
 await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Test port unavailable')})])
 const origin='http://127.0.0.1:4792'
 const call=async body=>{
  const data=await (await fetch(origin,{method:'POST',headers:{origin},body:JSON.stringify(body)})).json()
  if(data.error)throw Error(data.error)
  return data
 }
 const http=await import('node:http')
 let release,networkAttempts=0,passed=''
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
     await audioTranscript(await (await fetch('/sample.wav')).blob(),{})
     if(!/yellow lamps/i.test($('videoText').value))throw Error('Whisper sample '+$('videoText').value)
     $('videoCurrent').click()
     if(videoTicker()!=='AAPL')throw Error('Missing active chart')
     if($('videoAuto').checked)throw Error('Must opt in')
     $('videoText').value=''
     const canvas=document.createElement('canvas');canvas.width=960;canvas.height=240
     const ctx=canvas.getContext('2d'),stream=canvas.captureStream(10),chunks=[]
     const recorder=new MediaRecorder(stream,{mimeType:'video/webm'})
     recorder.ondataavailable=e=>chunks.push(e.data)
     const stopped=new Promise(done=>recorder.onstop=done)
     recorder.start()
     for(let i=0;i<10;i++){
      ctx.fillStyle='white';ctx.fillRect(0,0,960,240)
      ctx.fillStyle='black';ctx.font='bold 44px Arial';ctx.fillText('FY 2025 revenue was $416 billion',40,120)
      await new Promise(done=>setTimeout(done,100))
     }
     recorder.stop();await stopped;stream.getTracks().forEach(t=>t.stop())
     Object.defineProperty($('mediaFile'),'files',{value:[new File(chunks,'test.webm',{type:'video/webm'})],configurable:true})
     await $('mediaFile').onchange()
     if(!mediaFile)throw Error('Load '+$('videoProgress').textContent)
     await $('mediaCapture').onclick()
     if(!/revenue/i.test(mediaSlides[0]?.text)||mediaSlides[0].sec!==0)throw Error('OCR '+$('videoProgress').textContent)
     const field=$('mediaSlides').querySelector('textarea')
     field.value='FY 2025 revenue was $416 billion';field.oninput()
     $('mediaPublisher').value='Example speaker'
     await $('mediaCheck').onclick()
     if(!videoActive?.review.comparisons.length||!$('videoOutput').textContent.includes('Jump to frame'))throw Error('Source review '+$('videoProgress').textContent)
     $('mediaClose').click()
     if(mediaURL||$('mediaPlayer').hasAttribute('src'))throw Error('Video release')
     $('videoTitle').value='Example supplier interview'
     $('videoURL').value='https://youtu.be/abcdefghi12'
     $('videoText').value='01:23 The speaker projects 12% higher packaging costs.'
     await $('videoRun').onclick()
     const box=$('videoOutput')
     if(!box.querySelector('a[href*="t=83s"]'))throw Error('No timestamp '+$('videoProgress').textContent)
     await [...box.querySelectorAll('button')].find(b=>b.textContent==='Save report').onclick()
     if(!$('videoLibrary').textContent.includes('packaging'))throw Error('Missing saved report')
     box.querySelector('.videoFinding button').click()
     if(!$('q').value.includes('packaging'))throw Error('Ask Grace')
     if(!collectReview('AAPL',7).entries[0].events.some(e=>e.kind==='Video review'))throw Error('Missing video in catch-up')
     location.hash='videos'
     document.body.prepend($('videos'));window.scrollTo(0,0)
     await fetch('/result/pass')
    }catch(e){await fetch("/result/"+encodeURIComponent(e.message));document.body.textContent=e.message}
   },2000)
   </script><img hidden src="/wait-for-check">`)
  }
  if(req.url==='/wait-for-check'){release=()=>res.writeHead(204).end();return}
  if(req.url.startsWith('/result/')){setTimeout(()=>release?.(),150);passed=decodeURIComponent(req.url.slice(8));return res.writeHead(204).end()}
  if(req.url==='/sample.wav')return res.end(fs.readFileSync('cache/voice/sherpa-onnx-whisper-base.en/test_wavs/0.wav'))
  if(req.url==='/session')return res.writeHead(204).end()
  let body=''
  for await(const chunk of req)body+=chunk
  if(body&&JSON.parse(body).kind==='videoStudy')return res.end(JSON.stringify({findings:[{index:0,claim:'A supplier projects rising packaging costs.',importance:'Potential pressure on margins.',check:'Compare with filed gross margins.'}]}))
  if(body&&JSON.parse(body).online){networkAttempts++;return res.end(JSON.stringify({error:'Offline test'}))}
  const r=await fetch(origin+req.url,{method:req.method,headers:{origin},body:body||undefined})
  res.writeHead(r.status,{'Content-Type':r.headers.get('content-type')||'application/json'});res.end(await r.text())
 })
 mirror.listen(4795,'127.0.0.1')
 const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu','--no-first-run','--disable-background-networking','--disable-sync','--user-data-dir='+process.env.TEMP+'/grace-test-'+Date.now(),'--window-size=1440,1080','--screenshot='+process.cwd()+'/cache/video-preview.png','http://127.0.0.1:4795/#videos'],{windowsHide:true,stdio:'ignore'})
 const timer=setTimeout(()=>chrome.kill(),35000)
 await once(chrome,'exit');clearTimeout(timer);mirror.close()
 const result=await call({kind:'storage',action:'boot'})
 const notes=JSON.parse(result.settings['grace.videoNotes']||'[]')
 if(passed!=='pass')throw Error(passed||'No result');if(networkAttempts||notes.length!==1||notes[0].review?.publisher!=='Example speaker'||notes[0].review.comparisons.length!==1)throw Error('Video browser test failed')
 console.log('Browser checked local WebM, slide OCR, source checks, release, Whisper sample, catch-up and video study with simulated response, timestamp, saved report and chat draft. No online research requests.')
}finally{server.kill()}
