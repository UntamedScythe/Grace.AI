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
     $('companyLinks').open=true
     const waitFor=async fn=>{for(let i=0;i<100;i++){if(fn())return;await new Promise(r=>setTimeout(r,70))}throw Error('Timeout '+$('linksStatus').textContent)}
     await waitFor(()=>$('linksResults').children.length)
     $('linksTicker').value='MP'
     await $('linksRead').onclick()
     const results=$('linksResults')
     if(!results.textContent.includes('AAPL')||!results.textContent.includes('GM'))throw Error('MP evidence '+$('linksStatus').textContent)
     $('linksRole').value='Agreement';$('linksRole').onchange()
     if(results.textContent.includes('General Motors'))throw Error('Filter')
     const click=name=>[...results.querySelectorAll('button')].find(b=>b.textContent===name).click()
     click('Explore AAPL')
     await waitFor(()=>results.textContent.includes('via MP'))
     $('linksRole').value='Indirect';$('linksRole').onchange()
     if(results.querySelectorAll('.linkEvidence').length<2)throw Error('Missing indirect sources')
     click('Ask Grace')
     if(!$('q').value.includes('via MP')||!$('q').value.includes('GM'))throw Error('Chat draft')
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
 const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu','--no-first-run','--disable-background-networking','--disable-sync','--user-data-dir='+process.env.TEMP+'/grace-test-'+Date.now(),'--window-size=1440,1080','--screenshot='+process.cwd()+'/cache/relationships-preview.png','http://127.0.0.1:4795/#videos'],{windowsHide:true,stdio:'ignore'})
 const timer=setTimeout(()=>chrome.kill(),35000)
 await once(chrome,'exit');clearTimeout(timer);mirror.close()
 if(passed!=='pass'||networkAttempts)throw Error(passed||'No result')
 console.log('Offline cached MP filing, filters, AAPL indirect evidence and chat passed')
}finally{server.kill()}
