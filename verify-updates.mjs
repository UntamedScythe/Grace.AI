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
     $('updatesPanel').open=true
     await new Promise(done=>setTimeout(done,300))
     if(!$('updateCurrent').textContent.includes('0.9.9.2'))throw Error('Version indicator')
     await $('updateCheck').onclick()
     if($('updateInstall').hidden||!$('updateNotes').textContent.includes('<b>Test</b>')||$('updateNotes').querySelector('b'))throw Error('Notes preview')
     window.confirm=()=>false
     await $('updateInstall').onclick()
     if(!$('updateCancel').hidden)throw Error('Unapproved installation')
     window.confirm=()=>true
     await $('updateInstall').onclick()
     if($('updateCancel').hidden)throw Error('Queue')
     await $('updateCancel').onclick()
     await $('updateRollback').onclick()
     if(!$('updateStatus').textContent.includes('0.9.9.1'))throw Error('Rollback')
     await $('updateCancel').onclick()
     await $('updateCheck').onclick()
     document.body.prepend($('updatesPanel'));window.scrollTo(0,0)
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
  if(body&&JSON.parse(body).kind==='updates'){
   const {action}=JSON.parse(body)
   return res.end(JSON.stringify({version:'0.9.9.2',previous:'0.9.9.1',previousHash:'old',pending:action==='install'?'0.9.9.3':action==='rollback'?'0.9.9.1':undefined,offer:action==='check'?{version:'0.9.9.3',commit:'0123456789abcdef',hash:'new',notes:'Offline simulation · <b>Test</b>'}:undefined}))
  }
  if(body&&JSON.parse(body).online){networkAttempts++;return res.end(JSON.stringify({error:'Offline test'}))}
  const r=await fetch(origin+req.url,{method:req.method,headers:{origin},body:body||undefined})
  res.writeHead(r.status,{'Content-Type':r.headers.get('content-type')||'application/json'});res.end(await r.text())
 })
 mirror.listen(4795,'127.0.0.1')
 const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu','--no-first-run','--disable-background-networking','--disable-sync','--user-data-dir='+process.env.TEMP+'/grace-test-'+Date.now(),'--window-size=1440,1080','--screenshot='+process.cwd()+'/cache/updates-preview.png','http://127.0.0.1:4795/#desk'],{windowsHide:true,stdio:'ignore'})
 const timer=setTimeout(()=>chrome.kill(),35000)
 await once(chrome,'exit');clearTimeout(timer);mirror.close()
 if(passed!=='pass'||networkAttempts)throw Error(passed||'No result')
 console.log('Update preview, rejection, approval, cancellation and rollback UI passed')
}finally{server.kill()}
