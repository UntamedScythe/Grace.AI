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
     $('alertTicker').value='AAPL'
     $('alertValue').value='150'
     await $('alertForm').onsubmit({preventDefault(){}})
     const now=new Date(),date=monitor.dateKey(now),asOf=now.toISOString()
     await commitScan({focus:['AAPL'],manual:true,samples:[{ticker:'AAPL',hist:{value:[{c:143},{asOf,date,c:155,rvol:2.4}]},event:{value:{date},updated:asOf}}]},()=>true)
     if(!$('alertFeed').textContent.includes('140% above average'))throw Error('Volume')
     if(!$('dBody').querySelector('a[href*=".gov/"]'))throw Error('Missing sources '+$('dNotice').textContent)
     $('dMin').value=1000000;$('dFilters').oninput()
     if(!$('dBody').childElementCount)throw Error('Filter')
     const wait=async()=>{for(let i=0;i<200&&$('dRefresh').disabled;i++)await new Promise(f=>setTimeout(f,25))}
     for(const i of [1,2,3,0]){
      $('dTabs').children[i].click();await wait()
      if(!$('dBody').childElementCount)throw Error($('dNotice').textContent)
      if(i>=2&&!$('dBody').querySelector('td:first-child button'))throw Error('Ticker missing')
      if(i===2&&!$('dBody').textContent.includes('Inferred'))throw Error('Delta')
     }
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
 const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu','--no-first-run','--disable-background-networking','--disable-sync','--user-data-dir='+process.env.TEMP+'/grace-test-'+Date.now(),'--window-size=1440,1080','--virtual-time-budget=9000','--screenshot='+process.cwd()+'/cache/disclosures-preview.png','http://127.0.0.1:4795/#disclosures'],{windowsHide:true,stdio:'ignore'})
 const timer=setTimeout(()=>chrome.kill(),35000)
 await once(chrome,'exit');clearTimeout(timer);mirror.close()
 const result=await call({kind:'storage',action:'boot'})
 const alerts=JSON.parse(result.settings.alerts)
 if(passed!=='pass')throw Error(passed||'No result');if(networkAttempts||alerts.items.length!==4||alerts.rules.length!==1)throw Error('Alert browser test failed')
 console.log('Browser checked four sources, amount filter, changes and volume. No online research requests.')
}finally{server.kill()}
