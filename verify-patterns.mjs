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
     $('patternsOpen').click()
     if(!patternData.events.length||!patternHits.length)throw Error('Pattern scan missing')
     if(!patternClick({offsetX:patternHits[0].x,offsetY:patternHits[0].y}))throw Error('Chart marker')
     $('cleanPatterns').click()
     if(patternHits.length||signalLines.length)throw Error('Clean chart')
     $('cleanPatterns').click()
     const divergence=patternData.events.findLast(e=>e.family==='RSI'&&!e.developing)
     if(!divergence)throw Error('Missing fixture divergence')
     ;[...$('patternOptions').querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='Show only '+divergence.name).click()
     selectPattern(divergence)
     if(!signalLines.length||patternHits.some(h=>h.e.name!==divergence.name))throw Error('Solo RSI')
     const seg=signalLines[0],mouse={offsetX:(seg.px+seg.xx)/2,offsetY:(seg.py+seg.ey)/2,clientX:100,clientY:100}
     patternHover(mouse)
     if($('signalHint').hidden||!$('signalHint').textContent.includes('divergence')||!patternClick(mouse))throw Error('RSI hover')
     $('patternStudy').open=true;renderPatterns()
     if(!$('studyResults').textContent.includes('20 bars'))throw Error('Study')
     $('patternStudy').open=false
     $('patternOptions').querySelector('button').click()
     $('patternHistory').open=true
     $('patternFilter').value='engulfing';$('patternFilter').oninput()
     $('patternList').querySelector('button').click()
     if(!$('patternDetail').textContent.includes('Engulfing'))throw Error('No engulfing')
     $('patternDetail').querySelectorAll('button')[1].click()
     if(!$('q').value.includes('Fibonacci'))throw Error('Ask Grace')
     const prepared=draftInfo($('q').value)
     if(prepared.chartOrigin?.ticker!==selected||prepared.chartOrigin.frame!==chartFrame||!patternContext().focus)throw Error('Pattern draft lost chart source')
     $('q').value=''
     const lo=plotBars.at(-24),hi=plotBars.at(-6)
     addMark({type:'Fibonacci',a:{date:lo.date,p:lo.l},b:{date:hi.date,p:hi.h},color:'#fff'})
     if(!patternData.levels.some(f=>f.source==='manual')||!$('patternFib').textContent.includes('61.8%'))throw Error('Saved Fib')
     $('undo').click()
     $('patternChecks').querySelectorAll('input')[5].click()
     $('fibChecks').open=true
     if(!patternPrefs.fib)throw Error('Fib controls')
     $('frame').value='week';updateFrame()
     if(!patternData.events.length)throw Error('Weekly scan')
     const sample={ticker:'AAPL',hist:{value:series}}
     await enrichScan([sample],()=>true)
     if(!Array.isArray(sample.setups))throw Error('No monitor')
     $('frame').value='day';updateFrame()
     $('patternFilter').value='';$('patternFilter').oninput()
     await flushPrefs()
     $('fibChecks').open=false
     const hit=patternData.events.findLast(x=>x.name.includes('Engulfing')&&x.knownDate)
     openPatternSignal({frame:'day',ticker:'AAPL',text:hit.name,asOf:hit.knownDate})
     if(patternChoice?.name!==hit.name)throw Error('Alert chart focus')
     $('tip').hidden=true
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
 const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu','--no-first-run','--disable-background-networking','--disable-sync','--user-data-dir='+process.env.TEMP+'/grace-test-'+Date.now(),'--window-size=1440,1080','--virtual-time-budget=9000','--screenshot='+process.cwd()+'/cache/patterns-preview.png','http://127.0.0.1:4795/#desk'],{windowsHide:true,stdio:'ignore'})
 const timer=setTimeout(()=>chrome.kill(),35000)
 await once(chrome,'exit');clearTimeout(timer);mirror.close()
 const result=await call({kind:'storage',action:'boot'})
 if(passed!=='pass'||networkAttempts)throw Error(passed||'No result')
 console.log('Browser verified annotations, filter, Ask Grace, auto and drawn Fib, weekly scans and monitor.')
}finally{server.kill()}
