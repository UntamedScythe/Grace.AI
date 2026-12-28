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
     if(sim.total!==15000||sim.positions.length||!$('pStats').textContent.includes('15,000'))throw Error('Balance '+$('pStats').textContent)
     if($('pTrialRows').children.length!==3||!$('pTrialRows').textContent.includes('Momentum'))throw Error('Trials missing')
     await $('pLock').onclick()
     if(!sim.comparison.locked)throw Error('Lock failed')
     await $('pLock').onclick()
     if(sim.comparison.locked)throw Error('Unlock failed')
     $('pCompareAsk').click()
     if(!$('q').value.includes('Pullback'))throw Error('Trial comparison draft')
     $('q').value='';location.hash='paper'
     await updatePaper('toggle')
     if(sim.active)throw Error('Pause')
     await updatePaper('toggle')
     if(!sim.active)throw Error('Resume')
     $('pSymbol').value='AAPL'
     await $('pReplay').onsubmit({preventDefault(){}})
     if(!$('pResult').textContent.includes('Later'))throw Error('Replay '+$('pResult').textContent)
     if(wallet.entries.length||sim.orders.length)throw Error('Account contamination')
     $('pLab').open=true
     if(!$('pTrialRows').offsetWidth||$('videos').offsetWidth)throw Error('Paper layout')
     window.scrollTo(0,0)
     await fetch('/result/pass')
    }catch(e){await fetch("/result/"+encodeURIComponent(e.message));document.body.textContent=e.message}
   },2000)
   </script>`)
  }
  if(req.url.startsWith('/result/')){passed=decodeURIComponent(req.url.slice(8));return res.writeHead(204).end()}
  if(req.url==='/session')return res.writeHead(204).end()
  let body=''
  for await(const chunk of req)body+=chunk
  if(body&&JSON.parse(body).online){networkAttempts++;return res.end(JSON.stringify({error:'Offline test'}))}
  const r=await fetch(origin+req.url,{method:req.method,headers:{origin},body:body||undefined})
  res.writeHead(r.status,{'Content-Type':r.headers.get('content-type')||'application/json'});res.end(await r.text())
 })
 mirror.listen(4795,'127.0.0.1')
 const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu','--no-first-run','--disable-background-networking','--disable-sync','--user-data-dir='+process.env.TEMP+'/grace-test-'+Date.now(),'--window-size=1440,1080','--virtual-time-budget=9000','--screenshot='+process.cwd()+'/cache/paper-preview.png','http://127.0.0.1:4795/#paper'],{windowsHide:true,stdio:'ignore'})
 const timer=setTimeout(()=>chrome.kill(),35000)
 await once(chrome,'exit');clearTimeout(timer);mirror.close()
 const result=await call({kind:'storage',action:'boot'})
 if(passed!=='pass'||networkAttempts)throw Error(passed||'No result')
 console.log('Browser verified starting balance, pause, resume, offline historical replay and account isolation.')
}finally{server.kill()}
