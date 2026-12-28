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
     $('videoCurrent').click()
     const url='https://example.org/feed'
     const xml='<rss version="2.0" xmlns:podcast="https://podcastindex.org/namespace/1.0"><channel><title>Industry roundtable</title><item><title>Supply chain interview</title><link>https://example.org/episode</link><pubDate>Mon, 21 Dec 2026 10:00:00 GMT</pubDate><description><![CDATA[<p>A conversation about packaging and margins.</p>]]></description><podcast:transcript type="text/vtt" url="https://example.org/a.vtt"/></item><item><title>Factory update</title><link>https://example.org/second</link></item></channel></rss>'
     const view=podXML(xml,url,url,'Supply chain interview')
     if(view.match?.title!=='Supply chain interview')throw Error('Episode selection')
     if(view.items.length!==2||!view.items[0].transcript)throw Error('RSS parse')
     podView=view;renderPods()
     $('podResults').querySelector('button').click()
     if(podFeeds().length!==1)throw Error('No subscription')
     $('podOnly').click()
     if($('podResults').querySelectorAll('.videoRow').length!==1)throw Error('Transcript filter')
     podRequest=async()=>({text:'01:23 The speaker projects 12% higher packaging costs.'})
     await studyEpisode(view.items[0],true)
     if(!$('videoText').value.includes('packaging'))throw Error('Missing transcript')
     await $('videoRun').onclick()
     const box=$('videoOutput')
     if(!box.querySelector('a[href*="a.vtt"]'))throw Error('No timestamp '+$('videoProgress').textContent)
     await [...box.querySelectorAll('button')].find(b=>b.textContent==='Save report').onclick()
     if(!$('videoLibrary').textContent.includes('packaging'))throw Error('Missing saved report')
     box.querySelector('.videoFinding button').click()
     if(!$('q').value.includes('packaging'))throw Error('Ask Grace')
     if(!collectReview('AAPL',7).entries[0].events.some(e=>e.kind==='Podcast review'))throw Error('Missing video in catch-up')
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
 const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu','--no-first-run','--disable-background-networking','--disable-sync','--user-data-dir='+process.env.TEMP+'/grace-test-'+Date.now(),'--window-size=1440,1080','--screenshot='+process.cwd()+'/cache/podcasts-preview.png','http://127.0.0.1:4795/#videos'],{windowsHide:true,stdio:'ignore'})
 const timer=setTimeout(()=>chrome.kill(),35000)
 await once(chrome,'exit');clearTimeout(timer);mirror.close()
 const result=await call({kind:'storage',action:'boot'})
 const notes=JSON.parse(result.settings['grace.videoNotes']||'[]')
 if(passed!=='pass')throw Error(passed||'No result');if(networkAttempts||notes.length!==1||!result.settings['grace.podFeeds'])throw Error('Video browser test failed')
 console.log('Browser checked Podcast RSS, follow, filtering, transcript, catch-up and study with simulated response, timestamp, saved report and chat draft. No online research requests.')
}finally{server.kill()}
