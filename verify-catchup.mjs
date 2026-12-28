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
     $('thesisFor').value='supplier agreement';$('thesisFor').oninput()
     $('thesisOn').click()
     await flushPrefs()
     const sample=(ticker,c,rvol)=>({ticker,hist:{value:[{c:100},{asOf,date,c,rvol}]},event:{value:{date},updated:asOf},news:{value:[{title:ticker+' announces a new supplier agreement',published:asOf,publisher:'Test publisher',url:'https://example.org/'+ticker}]}})
     const ms=sample('MSFT',91,2.7)
     ms.setups=[{frame:'day',date,dir:-1,text:'Daily Bearish Engulfing and unusual volume'}]
     await commitScan({focus:['AAPL','MSFT'],manual:true,portfolio:{holdings:[{ticker:'AAPL',qty:3,avg:80,weight:32,date,price:155}],total:1200,pnl:50},samples:[sample('AAPL',155,2.4),ms],discover:[{ticker:'AMZN',date,ratio:3.2}]},()=>true)
     if(!alertBook.items.some(x=>x.kind==='Thesis review'))throw Error('No thesis flag')
     $('thesisReview').click()
     if(!$('catchReport').textContent.includes('Possible support'))throw Error('No matching evidence')
     if(!$('catchReport').textContent.includes('Simulated note'))throw Error('Missing thesis')
     $('catchDays').value=30;$('catchDays').onchange()
     $('catchAsk').click()
     if(reviewForQuestion($('q').value)?.scope!=='AAPL')throw Error('Review draft')
     $('q').value=''
     $('catchPanel').open=false
     const box=$('briefLines')
     for(const name of ['Your portfolio','AAPL','MSFT','AMZN','Unusual trading activity','Bearish Engulfing','Earnings'.toLowerCase()])if(!box.textContent.includes(name))throw Error('Missing '+name)
     if(box.querySelectorAll('.briefStory a').length!==2)throw Error('Headline links')
     $('foldBrief').click();if(!box.hidden)throw Error('Collapse')
     $('foldBrief').click()
     const symbol=[...box.querySelectorAll('.briefSymbol')].find(b=>b.textContent==='MSFT')
     symbol.click()
     if(selected!=='MSFT'||location.hash!=='#desk')throw Error('Chart link')
     box.querySelector('.briefAsk').click()
     if(!$('q').value.includes('Review AAPL'))throw Error('Ask Grace')
     openCatchup('all',7);await flushPrefs()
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
 const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu','--no-first-run','--disable-background-networking','--disable-sync','--user-data-dir='+process.env.TEMP+'/grace-test-'+Date.now(),'--window-size=1440,1080','--virtual-time-budget=9000','--screenshot='+process.cwd()+'/cache/catchup-preview.png','http://127.0.0.1:4795/#alerts'],{windowsHide:true,stdio:'ignore'})
 const timer=setTimeout(()=>chrome.kill(),35000)
 await once(chrome,'exit');clearTimeout(timer);mirror.close()
 const result=await call({kind:'storage',action:'boot'})
 const alerts=JSON.parse(result.settings.alerts)
 if(passed!=='pass')throw Error(passed||'No result');if(!result.settings['grace.thesis.AAPL']||!alerts.archive.length||networkAttempts||!alerts.brief.report.rows.length||alerts.rules.length!==1)throw Error('Alert browser test failed')
 console.log('Browser checked catch-up, phrase monitoring, saved archive, review draft, briefing, sources, collapse, chart navigation and chat draft. No online research requests.')
}finally{server.kill()}
