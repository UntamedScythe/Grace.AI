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
     const original=$('profile').value
     await $('forecastRun').onclick()
     if(!$('outcomes').textContent.includes('Sideways'))throw Error($('forecastStatus').textContent)
     await $('forecastRun').onclick()
     if(!$('forecastStatus').textContent.includes('Already'))throw Error('Duplicate')
     const p=allDecisions()[0]
     p.created='2025-12-01T12:00:00.000Z';p.due='2025-12-31';p.anchor.date=p.date='2025-11-28'
     storeJSON('decisions.AAPL',[p])
     settleReviews('AAPL',[{date:p.date,c:100},{date:p.due,c:105}],'2026-01-01')
     if(!$('forecastScores').textContent.includes('0 / 1'))throw Error('Outcome')
     await [...$('outcomes').querySelectorAll('button')].find(b=>b.textContent==='Suggest lesson').onclick()
     if($('profile').value!==original||!$('lesson').value)throw Error('Approval')
     $('discardLesson').click()
     if($('profile').value!==original)throw Error('Rejection')
     $('lesson').value='Test approved habit';$('approveLesson').click()
     await flushPrefs()
     location.hash='memory';$('decisions').scrollIntoView()
     await new Promise(r=>setTimeout(r,300))
     const rect=$('forecastDesk').getBoundingClientRect()
     if(!rect.width||rect.top<0||rect.bottom>innerHeight)throw Error('Forecast panel outside viewport '+rect.top+' '+rect.bottom)
     document.body.prepend($('memory'));window.scrollTo(0,0)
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
  if(body&&JSON.parse(body).kind==='forecast')return res.end(JSON.stringify({source:'model',model:'test',direction:'flat',note:'Fixture',invalidate:'Breakout',anchor:{price:100,date:'2025-11-28'},price:100,date:'2025-11-28',days:30,created:new Date().toISOString(),due:new Date(Date.now()+30*86400000).toISOString().slice(0,10),band:2}))
  if(body&&JSON.parse(body).kind==='lesson')return res.end(JSON.stringify({answer:'Test proposed habit'}))
  if(body&&JSON.parse(body).online){networkAttempts++;return res.end(JSON.stringify({error:'Offline test'}))}
  const r=await fetch(origin+req.url,{method:req.method,headers:{origin},body:body||undefined})
  res.writeHead(r.status,{'Content-Type':r.headers.get('content-type')||'application/json'});res.end(await r.text())
 })
 mirror.listen(4795,'127.0.0.1')
 const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu','--no-first-run','--disable-background-networking','--disable-sync','--user-data-dir='+process.env.TEMP+'/grace-test-'+Date.now(),'--window-size=1440,1080','--screenshot='+process.cwd()+'/cache/forecast-preview.png','http://127.0.0.1:4795/#memory'],{windowsHide:true,stdio:'ignore'})
 const timer=setTimeout(()=>chrome.kill(),35000)
 await once(chrome,'exit');clearTimeout(timer);mirror.close()
 const result=await call({kind:'storage',action:'boot'})
 if(passed!=='pass'||networkAttempts||!result.settings['grace.profile']?.includes('Test approved habit')||!result.settings['grace.decisions.AAPL']?.includes('Missed'))throw Error(passed||'No result')
 console.log('Browser forecast, duplicate protection, scoring, rejection, approval and persistence passed')
}finally{server.kill()}
