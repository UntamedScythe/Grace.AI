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
 let release,networkAttempts=0,passed=''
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
     await choose('AAPL',false)
     for(let i=0;i<100&&series.length<500;i++)await new Promise(resolve=>setTimeout(resolve,30))
     for(const [label,n] of [['5Y',1260],['10Y',2520]]){
      ;[...$('ranges').children].find(b=>b.textContent===label).click()
      if(!series.length||span!==n||Math.abs(geometry.bars.length-Math.min(n,series.length))>16||!$('historyLabel').textContent.includes(series[0].date))throw Error('Range failed '+label+' '+series.length)
     }
     $('frame').value='fourHour';updateFrame()
     for(let j=0;j<100&&!plotBars.length;j++)await new Promise(resolve=>setTimeout(resolve,30))
     if(!plotBars.length||!plotBars.at(-1).date.includes(' ')||!$('fourStatus').textContent.includes('09:30'))throw Error('Four-hour view '+$('fourStatus').textContent)
     $('fibReset').click();paint()
     if(!$('fibLevels').children.length||!displaySwing())throw Error('Missing automatic swing')
     $('lockFib').click()
     if(!displaySwing().locked)throw Error('Swing lock failed')
     $('lockFib').click()
     $('frame').value='day';updateFrame()
     if(plotBars.at(-1).date.length!==10)throw Error('Daily restore failed')
     await choose('GME',false)
     for(let j=0;j<100&&!allBars.GME;j++)await new Promise(resolve=>setTimeout(resolve,30))
     $('frame').value='fourHour';updateFrame()
     for(let j=0;j<100&&!plotBars.length;j++)await new Promise(resolve=>setTimeout(resolve,30))
     if($('fibDays').value!=='60'||!displaySwing())throw Error('Missing 60 day GME swing')
     const swing=displaySwing()
     $('fitFib').click()
     if(!geometry.bars.some(b=>b.date===swing.from.date)||!geometry.bars.some(b=>b.date===swing.to.date))throw Error('Fit failed')
     await fetch('/chartCapture',{method:'POST',body:chart.toDataURL()})
     $('fibDays').value='-1';$('fibDays').onchange();$('fibCustom').value=90;$('fibCustom').onchange()
     if(patternPrefs.days!==90)throw Error('Custom days')
     $('fibDays').value='60';$('fibDays').onchange()
     $('fibSecond').click()
     $('outlook').open=true
     for(let j=0;j<150&&!outlookState;j++)await new Promise(resolve=>setTimeout(resolve,30))
     if(outlookState?.frames.length!==3||!$('outlookBody').querySelector('.scoreStrip'))throw Error('Timeframes '+$('outlookBody').textContent.slice(0,100))
     $('outlook').open=false
     $('frame').value='day';updateFrame()
     $('finTicker').value='NVDA';$('finForm').requestSubmit()
     $('peerDesk').open=true
     for(let j=0;j<150&&!$('peerResults').querySelector('canvas');j++)await new Promise(resolve=>setTimeout(resolve,40))
     const peers=$('peerResults')
     if(!peers.textContent.includes('Same SIC median')||!peers.textContent.includes('INTC')||!peers.textContent.includes('AMD'))throw Error('Peers '+$('peerStatus').textContent)
     const selectMetric=peers.querySelector('select')
     selectMetric.value='ps';selectMetric.onchange()
     if(!peers.textContent.includes('P/S')||!peers.querySelector('canvas').width)throw Error('Peer chart')
     peers.querySelector('canvas').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft'}))
     if(!peers.querySelector('.finDetail a'))throw Error('Peer source missing')
     $('peerDesk').open=false
     $('finTicker').value='MP'
     $('finForm').requestSubmit()
     for(let i=0;i<120&&$('finContent').hidden;i++)await new Promise(resolve=>setTimeout(resolve,30))
     if($('finContent').hidden||!$('finName').textContent.includes('MP Materials'))throw Error($('finStatus').textContent)
     if($('finHealth').hidden||!$('finCount').textContent.includes('annual periods')||!$('finSource').href.includes('1801368'))throw Error('Missing coverage')
     if(!$('finExtra').textContent.includes('Trailing P/E')||!$('finExtra').textContent.includes('Magnetics'))throw Error('Missing valuation or segment')
     const quality=$('qualityDesk')
     if(quality.hidden||!$('qualityTitle').textContent.includes('Earnings quality')||quality.querySelectorAll('.qualityGrid details').length!==6)throw Error('Missing earnings quality')
     quality.open=true
     quality.querySelector('.qualityGrid details').open=true
     quality.querySelector('.qualityTest button:not(:disabled)').click()
     if(!quality.querySelector('.finDetail a[href*="sec.gov"]'))throw Error('Quality trace failed')
     const periods=$('qualityYears').children
     periods[0].click()
     if(!$('qualityTitle').textContent.includes('FY'))throw Error('Quality annual history')
     periods[periods.length-1].click()
     $('qualityAsk').click()
     if(!$('q').value.includes('earnings quality'))throw Error('Quality chat')
     $('q').value='';quality.open=false
     $('finExtra').querySelector('details').open=true
     if(!$('finExtra').textContent.includes('Current ratio'))throw Error('Missing ratios')
     for(const id of ['quarter','ttm','annual']){
      document.querySelector('[data-period='+id+']').click()
      if(!$('finPlots').querySelector('.finGraph canvas'))throw Error('Missing '+id)
     }
     const cards=$('finPlots').children,card=cards[0]
     const click=(c,text)=>[...c.querySelectorAll('button')].find(b=>b.textContent===text).click()
     if(cards.length!==6||!card.textContent.includes('TTM'))throw Error('Missing plots or TTM')
     for(const name of ['Line','Bars','Area'])click(card,name)
     click(cards[2],'Mix')
     if(cards[2].querySelector('select').hidden)throw Error('Mix')
     click(cards[2],'Split')
     $('finGrid').click();$('finGrid').click()
     $('finLatest').click()
     if($('finPlots').firstElementChild.querySelector('.finNumbers').textContent.includes('TTM'))throw Error('Hide trailing year')
     $('finLatest').click()
     $('finRange').value='0';$('finRange').onchange()
     $('finRange').value='5';$('finRange').onchange()
     const fresh=$('finPlots').firstElementChild
     click(fresh,'Net income');click(fresh,'Net income')
     const canvas=fresh.querySelector('canvas')
     canvas.onpointermove({offsetX:240})
     if(!fresh.querySelector('.finTip').textContent.includes('Revenue'))throw Error('Hover')
     canvas.onpointerleave()
     fresh.querySelector('.finNumbers td button').click()
     if(!fresh.querySelector('.finDetail a'))throw Error('Chart source')
     click(fresh,'Close')
     const files={}
     downloadFinancial=(blob,name)=>{files[name.split('.').pop()]=blob}
     click(fresh,'CSV');click(fresh,'PNG')
     for(let i=0;!files.png&&i<40;i++)await new Promise(done=>setTimeout(done,50))
     if(files.png?.type!=='image/png'||files.png.size<5000||!(await files.csv.text()).includes('Revenue (USD)'))throw Error('Exports')
     for(const tab of $('finTabs').children){
      tab.click();$('finTable').querySelector('td:nth-child(2) button').click()
      if(!$('finTrace').querySelector('a[href*="sec.gov"]'))throw Error('No source')
     }
     $('finAsk').click()
     if(!$('q').value.includes('ocf'))throw Error('No chat context')
     location.hash='ideas';rankList()
     for(let i=0;i<180&&!rankDone;i++)await new Promise(done=>setTimeout(done,25))
     if(!rankDone||!$('picks').querySelector('.rankRow'))throw Error('Ranking failed')
     const counts=[...$('picks').querySelectorAll('summary strong')].map(x=>parseInt(x.textContent))
     if(!counts.length||counts.some((n,i)=>i&&counts[i-1]<n))throw Error('Incorrect score order')
     if(!$('picks').textContent.includes('/ 9 bullish')||!$('picks').textContent.includes('Bollinger Bands'))throw Error('Ninth factor missing')
     $('finTabs').firstElementChild.click()
     location.hash='fund';document.body.prepend($('fund'));window.scrollTo(0,0)
     await new Promise(resolve=>setTimeout(resolve,150))
     $('q').value=''
     $('finTicker').value='NVDA';$('finForm').requestSubmit()
     $('peerDesk').open=true
     for(let j=0;j<150&&!$('peerResults').querySelector('canvas');j++)await new Promise(resolve=>setTimeout(resolve,40))
     click($('peerResults'),'CSV')
     if(!(await files.csv.text()).includes('Split factor'))throw Error('Peer CSV')
     click($('peerResults'),'Ask Grace')
     if(!$('q').value.includes('INTC'))throw Error('Peer chat '+$('q').value.slice(0,180))
     location.hash='fund';$('peerDesk').scrollIntoView()
     $('q').value=''
     $('peerDesk').open=false
     await new Promise(resolve=>setTimeout(resolve,100))
     $('finTicker').value='MP';$('finForm').requestSubmit()
     for(let j=0;j<150&&$('qualityDesk').hidden;j++)await new Promise(resolve=>setTimeout(resolve,30))
     const inputDCF=(id,n)=>{$(id).value=n;$(id).dispatchEvent(new Event('input'))}
     $('dcfDesk').open=true
     if($('dcfDesk').hidden||!$('dcfNotice').textContent.includes('No automatic')||$('dcfResults').querySelector('.dcfCase'))throw Error('Negative FCF guard')
     inputDCF('dcfCash',2);inputDCF('dcfPrice',30)
     if($('dcfResults').querySelectorAll('.dcfCase').length!==3||!$('dcfResults').textContent.includes('implied annual growth'))throw Error('Scenario results')
     inputDCF('dcfRate',2)
     if(!$('dcfAsk').disabled||$('dcfResults').children.length)throw Error('Invalid terminal spread')
     inputDCF('dcfRate',11);$('dcfSave').click();await flushPrefs()
     if(savedJSON('dcf.MP',{}).rate!==11||savedJSON('dcf.MP',{}).cash)throw Error('DCF saving')
     $('dcfAsk').click()
     if(!$('q').value.includes('Hypothetical'))throw Error('Missing override flag')
     $('q').value=''
     $('dcfReset').click();await flushPrefs()
     $('finTicker').value='AAPL';$('finForm').requestSubmit()
     for(let j=0;j<150&&$('dcfDesk').hidden;j++)await new Promise(resolve=>setTimeout(resolve,30))
     if($('dcfCash').value||!$('dcfResults').querySelector('.dcfCenter'))throw Error('AAPL reported case')
     $('dcfFacts').querySelector('button').click()
     if(!$('dcfTrace').querySelector('a'))throw Error('DCF evidence')
     $('dcfTrace').hidden=true
     $('dcfResults').querySelectorAll('details')[1].open=true
     $('dcfDesk').scrollIntoView()
     location.hash='options'
     await new Promise(resolve=>setTimeout(resolve,150))
     if($('optChain').querySelectorAll('button').length!==18||!$('optPlot').width)throw Error('Options chart or demo missing')
     $('optChain').querySelector('button[aria-label^="Put"]').click()
     if(!$('optContract').textContent.includes('Put'))throw Error('Put selection failed')
     $('optRows').value='ticker,spot,time,expiration,type,strike,bid,ask,iv,volume,oi\\nTEST,50,2024-01-02T12:30,2024-01-02,Call,55,1,1.15,45,200,300'
     $('optParse').click()
     if(!$('optStats').textContent.includes('$115')||!$('optWarnings').textContent.includes('0DTE'))throw Error('Import '+$('optError').textContent)
     $('optSave').click();await flushPrefs()
     $('optDemo').click();$('optRestore').click()
     if(!$('optName').textContent.includes('TEST'))throw Error('Quote restore failed')
     $('optExport').click()
     if(!(await files.csv.text()).includes('TEST,50'))throw Error('Snapshot CSV')
     $('optT').value=0;$('optT').oninput()
     $('optFull').click();$('optS').value=60;$('optS').oninput()
     if(!$('optPL').textContent.includes('$385'))throw Error('Expiry payoff '+$('optPL').textContent)
     $('optFull').click();$('optDemo').click();$('optImport').open=false
     if(document.querySelectorAll('#options').length!==1||!$('options').matches(':target')||!$('optPlot').clientWidth)throw Error('Options navigation failed')
     document.body.prepend($('options'))
     window.scrollTo({top:0,behavior:'instant'})
     await new Promise(resolve=>setTimeout(resolve,200))
     await fetch('/result/pass')
    }catch(e){await fetch("/result/"+encodeURIComponent(e.message));document.body.textContent=e.message}
   },2000)
   </script><img hidden src="/wait-for-check">`)
  }
  if(req.url==='/wait-for-check'){release=()=>res.writeHead(204).end();return}
  if(req.url.startsWith('/result/')){setTimeout(()=>release?.(),150);passed=decodeURIComponent(req.url.slice(8));return res.writeHead(204).end()}
  if(req.url==='/sample.wav')return res.end(fs.readFileSync('cache/voice/sherpa-onnx-whisper-base.en/test_wavs/0.wav'))
  if(req.url==='/session')return res.writeHead(204).end()
  let body=''
  for await(const chunk of req)body+=chunk
  if(req.url==='/chartCapture'){fs.writeFileSync('cache/gme-fib-test.png',Buffer.from(body.split(',')[1],'base64'));return res.end()}
  if(body&&JSON.parse(body).kind==='videoStudy')return res.end(JSON.stringify({findings:[{index:0,claim:'A supplier projects rising packaging costs.',importance:'Potential pressure on margins.',check:'Compare with filed gross margins.'}]}))
  if(body&&JSON.parse(body).online){networkAttempts++;return res.end(JSON.stringify({error:'Offline test'}))}
  const r=await fetch(origin+req.url,{method:req.method,headers:{origin},body:body||undefined})
  res.writeHead(r.status,{'Content-Type':r.headers.get('content-type')||'application/json'});res.end(await r.text())
 })
 mirror.listen(4795,'127.0.0.1')
 const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu','--no-first-run','--disable-background-networking','--disable-sync','--user-data-dir='+process.env.TEMP+'/grace-test-'+Date.now(),'--window-size=1440,1080','--screenshot='+process.cwd()+'/cache/options-preview.png','http://127.0.0.1:4795/#fund'],{windowsHide:true,stdio:'ignore'})
 const timer=setTimeout(()=>chrome.kill(),35000)
 await once(chrome,'exit');clearTimeout(timer);mirror.close()
 const result=await call({kind:'storage',action:'boot'})
 const notes=JSON.parse(result.settings['grace.videoNotes']||'[]')
 if(passed!=='pass')throw Error(passed||'No result');if(networkAttempts)throw Error('Financial browser test failed')
 console.log('Option chain, import, save, restore, P/L, DCF inputs, scenarios, saving, guardrails, chat, quality periods, sources, chat, peer medians, chart and sources, GME swing fit, history, timeframes, four-hour bars, Fib lock, nine factors, valuation, segments, financial dashboard, SEC sources, all statements, annual, quarterly, TTM, hover, styles, PNG, CSV and chat passed')
}finally{server.kill()}
