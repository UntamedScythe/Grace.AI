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
     if(!document.documentElement.lang||!$('plot').getAttribute('aria-label'))throw Error('Missing chart accessibility')
     $('plot').focus()
     $('plot').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft'}))
     if(document.activeElement!==$('plot')||!Number.isFinite(cursor))throw Error('Chart keyboard')
     $('secSettings').open=true
     $('secEmail').value='offline@example.invalid'
     await $('secSetup').onsubmit({preventDefault(){}})
     if($('secConfigured').textContent!=='Configured'||$('secEmail').value)throw Error('Contact setup '+$('secFeedback').textContent)
     $('secSettings').open=false
     const errors=[]
     for(const id of ['desk','paper','videos','memory','portfolio','options','fund','alerts']){
      location.hash=id
      await new Promise(done=>setTimeout(done,90))
      const w=document.documentElement.scrollWidth
      if(w>innerWidth+1){
       const offenders=[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+2&&e.offsetWidth).slice(0,6).map(e=>e.id||e.tagName)
       errors.push([id,w,offenders])
      }
     }
     location.hash='desk'
     await fetch('/metrics',{method:'POST',body:JSON.stringify({stats:{width:innerWidth,errors}})})
     if(errors.length)throw Error('Overflow')
     window.scrollTo(0,0)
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
  if(req.url==='/metrics'){console.log(JSON.stringify(JSON.parse(body).stats));return res.end()}
  if(body&&JSON.parse(body).online){networkAttempts++;return res.end(JSON.stringify({error:'Offline test'}))}
  const r=await fetch(origin+req.url,{method:req.method,headers:{origin},body:body||undefined})
  res.writeHead(r.status,{'Content-Type':r.headers.get('content-type')||'application/json'});res.end(await r.text())
 })
 mirror.listen(4795,'127.0.0.1')
 const failures=[]
 for(const size of ['1440,900','1024,768','800,800']){
 passed=''
 const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu','--no-first-run','--disable-background-networking','--disable-sync','--user-data-dir='+process.env.TEMP+'/grace-test-'+Date.now(),'--window-size='+size,'--screenshot='+process.cwd()+'/cache/release-'+size+'.png','http://127.0.0.1:4795/#desk'],{windowsHide:true,stdio:'ignore'})
 const timer=setTimeout(()=>chrome.kill(),35000)
 await once(chrome,'exit');clearTimeout(timer)

 if(passed!=='pass')failures.push([size,passed])
 }
 mirror.close()
 if(failures.length||networkAttempts)throw Error(JSON.stringify({failures,networkAttempts}))
 console.log('Three window sizes, keyboard chart navigation and offline SEC setup passed')
}finally{server.kill()}
