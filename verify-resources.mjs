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
 let networkAttempts=0,passed=''
 let release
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
     paint()
     if(!drawTimes.length)throw Error('Chart timing missing')
     const start=drawTimes.length
     for(let x=0;x<12;x++)chart.onpointermove({offsetX:x,offsetY:5,clientX:x,clientY:5})
     await new Promise(done=>requestAnimationFrame(done))
     if(drawTimes.length-start!==1)throw Error('Duplicate redraws')
     const scanFn=scanResearch
     let calls=0
     scanResearch=async(manual,stats)=>{calls++;await new Promise(done=>setTimeout(done,80));stats.state='Test';stats.total=2;stats.fresh=2}
     $('online').checked=true
     await Promise.all([runResearch(),runResearch()])
     scanResearch=scanFn;$('online').checked=false;monitorStatus()
     if(calls!==1||resourceSkipped!==1||resourceLast.fresh!==2)throw Error('Concurrent scans')
     $('resourceButton').click()
     const wait=async()=>{for(let i=0;i<120&&$('resourceRefresh').disabled;i++)await new Promise(done=>setTimeout(done,60))}
     await wait()
     if(!$('resourceMetrics').textContent.includes('ms average'))throw Error('Snapshot '+$('resourceTime').textContent)
     await $('gamingToggle').onclick()
     if(!gamingPaused||!$('online').disabled||$('gamingBanner').hidden||!$('vOpen').disabled)throw Error('Pause')
     const blocked=await api({kind:'paper',operation:'scan'}).catch(e=>e.message)
     if(!String(blocked).includes('Gaming pause'))throw Error('Server pause')
     await $('gamingToggle').onclick()
     if(gamingPaused||$('online').disabled||$('online').checked||!$('gamingBanner').hidden)throw Error('Resume')
     await fetch('/metrics',{method:'POST',body:JSON.stringify({stats:$('resourceMetrics').textContent})})
     await fetch('/result/pass')
    }catch(e){await fetch("/result/"+encodeURIComponent(e.message));document.body.textContent=e.message}
   },2000)
   </script><img hidden src="/wait-for-check">`)
  }
  if(req.url==='/wait-for-check'){release=()=>res.writeHead(204).end();return}
  if(req.url.startsWith('/result/')){setTimeout(()=>release?.(),200);passed=decodeURIComponent(req.url.slice(8));return res.writeHead(204).end()}
  if(req.url==='/session')return res.writeHead(204).end()
  let body=''
  for await(const chunk of req)body+=chunk
  if(req.url==='/metrics'){console.log(JSON.parse(body).stats);return res.end()}
  if(body&&JSON.parse(body).online){networkAttempts++;return res.end(JSON.stringify({error:'Offline test'}))}
  const r=await fetch(origin+req.url,{method:req.method,headers:{origin},body:body||undefined})
  res.writeHead(r.status,{'Content-Type':r.headers.get('content-type')||'application/json'});res.end(await r.text())
 })
 mirror.listen(4795,'127.0.0.1')
 const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu','--no-first-run','--disable-background-networking','--disable-sync','--user-data-dir='+process.env.TEMP+'/grace-test-'+Date.now(),'--window-size=1440,1080','--screenshot='+process.cwd()+'/cache/resources-preview.png','http://127.0.0.1:4795/#desk'],{windowsHide:true,stdio:'ignore'})
 const timer=setTimeout(()=>chrome.kill(),35000)
 await once(chrome,'exit');clearTimeout(timer);mirror.close()
 if(passed!=='pass'||networkAttempts)throw Error(passed||'No result')
 console.log('Browser measured chart timing, redraw batching, simulated scan collision, snapshot, gaming pause and resume')
}finally{server.kill()}
