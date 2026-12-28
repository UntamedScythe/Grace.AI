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
     for(const k of ['bands','ema21','zones','atr','cloud','relative','adx','stoch','obv','year','vwap'])document.querySelector('[data-study='+k+']').click()
     if(!geometry||!$('studyValues').textContent.includes('BB'))throw Error('Band render')
     $('pen').value='Risk / reward'
     const initialBoard=board.length
     const target=geometry.hi+1
     window.prompt=()=>String(target)
     draft={type:'Risk / reward',color:'#fff',a:{p:geometry.hi,date:geometry.bars[0].date}}
     endDrawing({offsetX:100,offsetY:geometry.base-1})
     if(board.length!==initialBoard+1||board.at(-1).target!==target)throw Error('Risk tool')
     $('undo').click()
     $('frame').value='week';updateFrame()
     const weeks=new Set(series.map(b=>Math.floor((Date.parse(b.date)-Date.UTC(1970,0,5))/604800000)))
     if(plotBars.length!==weeks.size||series.length<400||geometry.bars.length!==13)throw Error('Weekly '+plotBars.length)
     $('logPrice').click()
     if(Math.abs(geometry.invert(geometry.y(199))-199)>.0001)throw Error('Log scale')
     $('frame').value='month';updateFrame()
     if(plotBars.length!==new Set(series.map(b=>b.date.slice(0,7))).size)throw Error('Monthly')
     $('frame').value='day';updateFrame()
     $('tileCount').value='4';await drawTiles()
     if($('chartTiles').querySelectorAll('canvas').length!==3)throw Error('Tiles '+$('chartTiles').textContent)
     await loadMinutes()
     if(!$('minuteBody').querySelector('canvas'))throw Error('Session '+$('minuteBody').textContent)
     $('chartEvents').hidden=false;await fetchEvents()
     if(!$('chartEvents').textContent.includes('Congress'))throw Error('Events')
     $('eventToggle').click()
     $('tileCount').value='1';await drawTiles()
     for(const k of ['ema21','zones','atr','cloud','relative','adx','stoch','obv','year','vwap'])document.querySelector('[data-study='+k+']').click()
     window.prompt=()=>'Chart test'
     $('saveLayout').click();await flushPrefs()
     $('chartLayouts').onchange()
     if(!visible.has('bands')||!chartLog)throw Error('Layout')
     if(!$('alertMetric').querySelector('option[value=tight]'))throw Error('Alert')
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
 const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu','--no-first-run','--disable-background-networking','--disable-sync','--user-data-dir='+process.env.TEMP+'/grace-test-'+Date.now(),'--window-size=1440,1080','--virtual-time-budget=9000','--screenshot='+process.cwd()+'/cache/charts-preview.png','http://127.0.0.1:4795/#desk'],{windowsHide:true,stdio:'ignore'})
 const timer=setTimeout(()=>chrome.kill(),35000)
 await once(chrome,'exit');clearTimeout(timer);mirror.close()
 const result=await call({kind:'storage',action:'boot'})
 if(passed!=='pass'||networkAttempts)throw Error(passed||'No result')
 console.log('Browser verified chart indicators, intervals, log drawing coordinates, layouts, multi-chart, event and alert UI.')
}finally{server.kill()}
