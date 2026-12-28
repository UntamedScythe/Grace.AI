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
 const {epoch}=await call({kind:'storage',action:'boot',legacy:{research:'no'}})
 let revision=0
 for(const [date,ticker,type,qty,price,note] of [
 ['2025-02-03','AAPL','Buy',10,225,'Fictional sample for visual checks'],
 ['2025-03-03','BTC-USD','Buy',0.02,86000,'Fractional Bitcoin'],
 ['2025-04-02','ETH-USD','Buy',0.8,1840,'Fractional Ethereum'],
 ['2025-05-02','AAPL','Dividend',0,2.6,'Cash dividend'],
 ['2025-06-02','AAPL','Sell',2,230,'Partial sale']]){
  const result=await call({kind:'portfolio',epoch,operation:'add',revision,entry:{ticker,type,qty,price,fee:0,date,note}})
  revision=result.revision
 }
 const result=await call({kind:'portfolio'})
 console.log('Test ledger',revision,result.holdings.map(h=>[h.ticker,h.sector,h.date]),result.curve.at(-1),result.issues)
 const http=await import('node:http')
 const mirror=http.createServer(async(req,res)=>{
  if(req.method==='POST'&&req.headers.origin!=='http://127.0.0.1:4795')return res.writeHead(403).end()
  if(req.method==='GET'&&req.url==='/'){res.setHeader('Content-Type','text/html; charset=utf-8')
   const html=await (await fetch(origin)).text()
   return res.end(html.replace('<script>',`<script>localStorage.research='no'</script><script>`)+`<script>
   setTimeout(()=>{
    try{
     $('addBook').click()
     $('pickETH').click()
     if(!$('bookDialog').open||$('bookSymbol').value!=='ETH-USD')throw Error('Dialog failed')
     $('cancelBook').click()
     $('bookTitle').textContent='Form OK'
     $('portfolio').dataset.test='passed'
    }catch(e){document.body.textContent=e.message}
   },1800)
   </script>`)
  }
  if(req.url==='/session')return res.writeHead(204).end()
  let body=''
  for await(const chunk of req)body+=chunk
  const r=await fetch(origin+req.url,{method:req.method,headers:{origin},body:body||undefined})
  res.writeHead(r.status,{'Content-Type':r.headers.get('content-type')||'application/json'});res.end(await r.text())
 })
 mirror.listen(4795,'127.0.0.1')
 const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu','--no-first-run','--disable-background-networking','--disable-sync','--user-data-dir='+process.env.TEMP+'/grace-test-'+Date.now(),'--window-size=1440,1080','--virtual-time-budget=9000','--screenshot='+process.cwd()+'/cache/portfolio-preview.png','http://127.0.0.1:4795/#portfolio'],{windowsHide:true,stdio:'ignore'})
 const timer=setTimeout(()=>chrome.kill(),35000)
 await once(chrome,'exit');clearTimeout(timer);mirror.close()
 console.log('Screenshot saved',fs.existsSync('cache/portfolio-preview.png'))
}finally{server.kill()}
