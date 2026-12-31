// Real mouse and keyboard checks for Financials and its questions, on invented companies in a temporary profile.
// The model is simulated, so passing says nothing about how a real one writes. No network is used.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
import {issuers,directory} from './verify-issuers.mjs'
const shots=process.argv[2]&&path.resolve(process.argv[2])
const work=fs.mkdtempSync(path.join(os.tmpdir(),'grace-financials-'))
process.chdir(work);fs.mkdirSync('cache');process.argv[2]='';process.argv[3]='test'
const {studies}=await import('./market.mjs')
const day=86400000,now=Date.now(),iso=t=>new Date(t).toISOString().slice(0,10),stamp=new Date(now).toISOString()
const put=(name,value)=>fs.writeFileSync('cache/'+name+'.json',JSON.stringify(value))
const facts=issuers(2025);put('tickers',directory(facts))
for(const f of Object.values(facts)){const id=String(f.cik).padStart(10,'0');put(id,f);put('industry-'+id,{sic:'3560',name:'General industrial machinery',checked:stamp.slice(0,10)})}
const make=(base,n,seed)=>{
 let s=seed,c=base;const rnd=()=>(s=(s*16807)%2147483647)/2147483647,days=[]
 for(let t=now-day;days.length<n;t-=day){const d=new Date(t).getUTCDay();if(d&&d!==6)days.unshift(t)}
 return days.map((t,i)=>{const o=c;c=Math.max(4,+(c*(1+(rnd()-.485)*.032+.004*Math.sin(i/21))).toFixed(2));return {date:iso(t),asOf:new Date(t).toISOString(),o,h:+(Math.max(o,c)*(1+rnd()*.011)).toFixed(2),l:+(Math.min(o,c)*(1-rnd()*.011)).toFixed(2),c,v:Math.round(1e6*(1+rnd()))}})
}
for(const [t,b,n,s] of [['AAA',70,2600,77],['BBB',42,1500,991],['CCC',9,1200,5],['DDD',30,400,31],['EEE',55,400,63]]){
 const bars=make(b,n,s);put('history-'+t,{updated:stamp,checked:stamp,value:studies(bars)});put('news-'+t,{updated:stamp,checked:stamp,value:[]})
 put('filingPrices-'+t,{updated:stamp,value:{bars:bars.map(x=>({date:x.date,close:x.c})),splits:[]}})
 put('fourHour-'+t,{updated:stamp,checked:stamp,value:bars.slice(-260).flatMap(x=>{const mid=+((x.o+x.c)/2).toFixed(2);return [['09:30',x.o,mid],['13:30',mid,x.c]].map(([h,o,c])=>({date:x.date+' '+h,asOf:x.asOf,o,c,h:x.h,l:x.l,v:x.v/2,complete:true}))})})
}
// The simulated model. `draft` is what it writes next. `gate` holds a reply open.
const direct=globalThis.fetch,sent=[];let draft,gate,offline=false,outside=0
const say=(conclusion,...rest)=>({conclusion,observations:rest.slice(0,-1),limitation:rest.at(-1),counterpoint:'',next:''})
globalThis.fetch=async(url,o)=>{
 url=String(url)
 if(url.startsWith('http://127.0.0.1:11434/')){
  if(offline)throw new TypeError('fetch failed')
  if(url.endsWith('/ps'))return Response.json({models:[]})
  if(url.endsWith('/tags'))return Response.json({models:[{name:'qwen3:8b'}]})
  const body=JSON.parse(o.body),keys=Object.keys(body.format?.properties||{}),line='The level is a place to watch.';sent.push(body)
  if(gate)await Promise.race([gate,new Promise((_,no)=>o.signal?.addEventListener('abort',()=>no(o.signal.reason)))])
  const content=keys.includes('observations')?JSON.stringify(draft):!body.format?line:keys.includes('points')?JSON.stringify({answer:line,points:[]}):JSON.stringify(Object.fromEntries(keys.map(k=>[k,line])))
  return new Response(JSON.stringify({done:true,done_reason:'stop',message:{content}})+'\n')
 }
 if(!url.startsWith('http://127.0.0.1:')){outside++;throw Error('Offline')}
 return direct(url,o)
}
const app=await import('./server.mjs');app.startDashboard();await once(app.dashboard,'listening')
const browser=['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>fs.existsSync(p))
if(!browser)throw Error('Chrome or Edge is needed for this check')
const chrome=spawn(browser,['--headless=new','--disable-gpu','--no-first-run','--disable-background-networking','--disable-sync','--remote-debugging-port=0','--user-data-dir='+work+'/browser','--window-size=1440,900','http://127.0.0.1:4792/'],{windowsHide:true,stdio:'ignore'})
const until=async(fn,why)=>{let error;for(let i=0;i<150;i++){try{const r=await fn();if(r)return r}catch(e){error=e}await delay(80)}throw Error((why||'Timed out')+(error?' · '+error.message:''))}
const errors=[];let socket
try{
 const page=await until(async()=>{const port=fs.readFileSync(work+'/browser/DevToolsActivePort','utf8').split(/\s/)[0];return (await (await direct('http://127.0.0.1:'+port+'/json/list')).json()).find(p=>p.url.startsWith('http://127.0.0.1:4792'))},'No browser')
 socket=new WebSocket(page.webSocketDebuggerUrl);await once(socket,'open')
 let id=0;const waiting=new Map()
 socket.addEventListener('message',m=>{const d=JSON.parse(m.data);if(d.method==='Runtime.exceptionThrown')errors.push(d.params.exceptionDetails.exception?.description||d.params.exceptionDetails.text);waiting.get(d.id)?.(d);waiting.delete(d.id)})
 const command=(method,params={})=>new Promise((yes,no)=>{const n=++id;waiting.set(n,d=>d.error?no(Error(d.error.message)):yes(d.result));socket.send(JSON.stringify({id:n,method,params}))})
 const run=async code=>{const r=await command('Runtime.evaluate',{expression:'(async()=>{'+code+'})()',awaitPromise:true,returnByValue:true,userGesture:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description);return r.result.value}
 const get=e=>run('return '+e),text=q=>get(`document.querySelector(${JSON.stringify(q)}).textContent`)
 const key=async(k,vk,{shift}={})=>{const o={key:k,code:k,windowsVirtualKeyCode:vk,modifiers:shift?8:0,...(k==='Enter'&&{text:'\r'})};await command('Input.dispatchKeyEvent',{type:'keyDown',...o});await command('Input.dispatchKeyEvent',{type:'keyUp',...o});await delay(50)}
 const move=(x,y)=>command('Input.dispatchMouseEvent',{type:'mouseMoved',x,y,button:'none'}).then(()=>delay(60))
 const press=async(x,y)=>{await move(x,y);for(const type of ['mousePressed','mouseReleased'])await command('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1});await delay(80)}
 const size=(w,h)=>command('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false}).then(()=>delay(250))
 const shot=async name=>{if(!shots)return;await delay(250);fs.mkdirSync(shots,{recursive:true});fs.writeFileSync(shots+'/'+name+'.png',Buffer.from((await command('Page.captureScreenshot',{format:'png'})).data,'base64'))}
 await command('Runtime.enable');await command('Page.enable');await size(1440,900)
 await until(()=>get('!!vaultEpoch'),'No page')
 await run("window.confirm=()=>true;window.byText=(root,t)=>[...root.querySelectorAll('button')].filter(b=>b.offsetParent).find(b=>b.textContent===t);if($('welcomeBox').open)$('welcomeBox').close();$('online').checked=false;prefs.research='no';lists[0][1]='AAA BBB CCC';selectList(0);await scan()")
 await until(()=>get("$('dbError').hidden&&selected==='AAA'&&series.length>0"),'No chart')
 const open=async(t,start=false)=>{await run(`location.hash='fund';$('finTicker').value='${t}';$('finForm').requestSubmit()`);await until(()=>get(`!$('finContent').hidden&&$('finName').textContent.startsWith('${t} ')&&!$('finRead').textContent.includes('not enough')`),'No '+t+' '+(start||''))}
 const view=v=>run(`$('finView${v}').click()`)
 const period=(interval,end)=>run(`document.querySelector('[data-period=${interval}]').click();const s=$('finPeriod');s.value=[...s.options].find(o=>o.value.endsWith(' ${end}')).value;s.onchange()`)
 const top=()=>run("location.hash='desk';location.hash='fund'").then(()=>delay(120))
 const replies=()=>get("[...$('messages').querySelectorAll('article')].filter(a=>a.textContent.startsWith('Grace')&&!a.classList.contains('chatProgress')).length")
 const last=()=>get("[...$('messages').querySelectorAll('article')].at(-1).textContent")
 const send=async()=>{const n=await replies();await run("$('chat').requestSubmit()");await until(async()=>await replies()>n&&!await get('chatBusy'),'No reply '+await text('#chatState'))}
 const act=async label=>{const n=await replies();await run(`byText([...$('messages').querySelectorAll('article')].at(-1),'${label}').click()`);await until(async()=>await replies()>n&&!await get('chatBusy'),'No '+label)}

 // ---- A chart on AAA stays there while BBB's financials are read and discussed.
 await run("$('frame').value='week';$('frame').onchange()");await until(()=>get("chartFrame==='week'&&plotBars.length>0"))
 await run("const a={date:plotBars.at(-9).date,p:210};board=[{type:'Horizontal',a,b:a,color:'#ffffff'}];saveBoard();await flushPrefs()")
 const chartState=()=>get("({selected,frame:chartFrame,bars:plotBars.length,board:JSON.stringify(board),thread:currentThread})")
 const before=await chartState()
 await open('BBB')
 assert.deepEqual(await chartState(),before,'Opening another company leaves the chart, drawings and conversation alone')
 assert.equal(await text('#finCurrent'),'Use chart · AAA')
 assert.match(await text('#finRead'),/^Fiscal year ended 2025-12-31 compared with 2024-12-31 USD/,'Annual opens on the last fiscal year, not the trailing one')
 assert.equal(await get("$('finPeriod').value"),'annual 2025-12-31')
 // The brief's two years, read from the filings.
 assert.match(await text('#finAnswers'),/Revenue rose \$12\.00 million \(12\.0%\) to \$112\.00 million/);assert.match(await text('#finAnswers'),/Free cash flow was \$7\.00 million, down \$5\.00 million/)
 for(const row of [/Net income\$14M\+40\.0%/,/Free cash flow\$7M−41\.7%/,/Long-term debt\$38\.3M/])assert.match(await text('#finSnap'),row)
 assert.match(await get("[...$('finPlots').querySelectorAll('.finLegend button')].map(b=>b.getAttribute('aria-label')).join(' ')"),/Operating margin 15%/)
 // All four trends fit under the header at 1440 by 900.
 await top()
 const fit=()=>get("(()=>{const boxes=[...$('finPlots').querySelectorAll('canvas')].map(c=>c.getBoundingClientRect()),bar=document.querySelector('body>header').getBoundingClientRect(),name=$('finName').getBoundingClientRect();return {n:boxes.length,bottom:Math.max(...boxes.map(b=>b.bottom)),small:Math.min(...boxes.map(b=>b.height)),height:innerHeight,covered:getComputedStyle(document.querySelector('body>header')).position==='sticky'&&bar.bottom>name.top+3,over:document.documentElement.scrollWidth>document.documentElement.clientWidth}})()")
 let f=await fit();assert.equal(f.n,4);assert(f.bottom<=f.height,'Four trends within the first screen '+JSON.stringify(f));assert(f.small>=120&&!f.covered&&!f.over,JSON.stringify(f));await shot('overview-1440')
 for(const [w,h] of [[1280,720],[600,900]]){await size(w,h);await top();f=await fit();assert(!f.covered&&!f.over,w+' '+JSON.stringify(f));await shot('overview-'+w)}
 await size(1440,900);await top()

 // ---- Hovering previews a period. It never changes the one used for analysis.
 const spot=(n,part)=>get(`(()=>{const r=$('finPlots').querySelectorAll('canvas')[${n}].getBoundingClientRect();return {x:r.x+r.width*${part},y:r.y+r.height*.5}})()`)
 let p=await spot(0,.2);await move(p.x,p.y)
 assert.equal(await get("$('finPlots').querySelector('.finTip').hidden"),false);assert.match(await text('#finPlots .finTip'),/FY 2022-12-31Preview/)
 assert.equal(await get("$('finPeriod').value"),'annual 2025-12-31','Hover keeps the selection')
 await move(4,300);assert.equal(await get("$('finPlots').querySelector('.finTip').hidden"),true)
 await run("$('finPlots').querySelector('canvas').focus({preventScroll:true})");await key('ArrowLeft',37);await key('ArrowLeft',37);assert.match(await text('#finPlots .finTip'),/FY 2024-12-31/);assert.equal(await get("$('finPeriod').value"),'annual 2025-12-31')
 await key('Enter',13);assert.match(await text('#finPlots .finDetail'),/Revenue · FY 2024-12-31 · \$100M/);assert(await get("!!$('finPlots').querySelector('.finDetail a[href*=\"sec.gov\"]')"))
 assert.equal(await get('document.activeElement.textContent'),'Close');await key('Enter',13);assert.equal(await get('document.activeElement.tagName'),'CANVAS','Closing a source returns to the chart')
 // Expanding shows the tools and figures. Escape closes it and returns focus.
 await run("document.exitFullscreen=document.exitFullscreen;Object.defineProperty(document,'fullscreenEnabled',{value:false,configurable:true});const b=byText($('finPlots'),'Expand');b.focus();b.click()")
 assert(await get("!!document.querySelector('.finOverlay .finNumbers table').offsetParent&&!!byText(document.querySelector('.finOverlay'),'CSV')"));await shot('expanded-1440')
 for(let i=0;i<30;i++)await key('Tab',9);assert(await get("!!document.activeElement.closest('.finOverlay')"),'Tab stays in the expanded chart')
 await key('Escape',27);assert.equal(await get("!document.querySelector('.finOverlay')&&document.activeElement.textContent"),'Expand','Escape closes and returns focus');await delay(100)
 assert(await get("$('finPlots').querySelector('canvas').clientHeight<230"),'The trend is compact again')
 // Exports, styles and the mix view, inside the expanded chart.
 await run("window.files={};downloadFinancial=(blob,name)=>{files[name.split('.').pop()]=blob;files.name=name};const card=$('finPlots').firstElementChild;byText(card,'Expand').click();for(const s of ['Line','Area','Bars'])byText(card,s).click();byText(card,'CSV').click();byText(card,'PNG').click()")
 await until(()=>get('!!files.png'));assert(await get("files.png.type==='image/png'&&files.png.size>5000"));assert.match(await get('await files.csv.text()'),/Revenue \(USD\)[\s\S]*112000000/)
 await key('Escape',27)
 await run("const card=$('finPlots').children[3];byText(card,'Expand').click();byText(card,'Mix').click()");assert(await get("!$('finPlots').children[3].querySelector('select').hidden"));await run("byText($('finPlots').children[3],'Split').click()");await key('Escape',27)
 // Per-share trends load on request.
 assert.equal(await get("$('finPerShare').children.length"),0);await run("$('finMore').open=true");await until(()=>get("$('finPerShare').querySelectorAll('canvas').length===2"));await run("$('finMore').open=false")
 // History and the trailing column.
 assert.match(await get("[...$('finPeriod').options].map(o=>o.text).join()"),/^TTM 2026-09-30,FY 2025-12-31/)
 await run("$('finLatest').click()");assert.doesNotMatch(await get("[...$('finPeriod').options].map(o=>o.text).join()"),/TTM/);await run("$('finLatest').click()")
 await run("$('finRange').value='3';$('finRange').onchange()");assert.equal(await get("$('finPeriod').options.length"),5,'History changes the view, not the periods on offer');await run("$('finRange').value='5';$('finRange').onchange()")

 // ---- Tabs work from the keyboard. Only the open view draws charts.
 await run("$('finViewOverview').focus()");await key('ArrowRight',39);assert.equal(await get("document.activeElement.id+$('finViewStatements').getAttribute('aria-selected')"),'finViewStatementstrue')
 await key('End',35);assert.equal(await get('document.activeElement.id'),'finViewAnalysis');await key('ArrowRight',39);assert.equal(await get('document.activeElement.id'),'finViewOverview');await key('ArrowRight',39)
 const canvases=()=>get("[...$('finDesk').querySelectorAll('[role=tabpanel][hidden] .finGraph')].length"),ids=()=>get("(()=>{const l=[...document.querySelectorAll('[id]')].map(e=>e.id);return l.filter((x,i)=>l.indexOf(x)!==i)})()")
 assert.equal(await canvases(),0);assert.deepEqual(await ids(),[])
 // Statements.
 await shot('statements-1440')
 assert.match(await text('#finTable'),/Year endedTTM 2026-09-30FY 2025-12-31Year over yearFY 2024/);assert.match(await text('#finTable'),/Operating margin[\d.]+%15%\+3\.0 pp12%/,'A margin moves in points')
 await run("byText($('finTable'),'Net income').click()");assert.match(await text('#finTrend'),/Net income/);assert.match(await text('#finTrace'),/Net income · FY 2025-12-31 · \$14M[\s\S]*\$10M for the comparable period ended 2024-12-31 · change \+40\.0%[\s\S]*10-K filed 2026-02-19/)
 assert.equal(await get("$('finTrend').querySelectorAll('canvas').length"),1);assert.equal(await get("$('finTrend').querySelector('.finNumbers').offsetParent"),null,'The trend does not repeat the table')
 await run("byText($('finTable'),'FY 2024-12-31').click()");assert.match(await text('#finRead'),/^Fiscal year ended 2024-12-31 compared with 2023-12-31/);assert.equal(await get("document.activeElement.textContent"),'FY 2024-12-31');assert.match(await text('#finTrace'),/Net income · FY 2024-12-31/)
 for(const [sheet,wanted] of [['income','Revenue'],['balance','Cash & equivalents'],['flow','Operating cash flow']]){
  await run(`document.querySelector('[data-sheet=${sheet}]').click();$('finTable').querySelector('td:nth-child(3) button').click()`);assert.match(await text('#finTrace'),new RegExp(wanted));assert(await get("!!$('finTrace').querySelector('a[href*=\"sec.gov\"]')"),sheet)
  await run("$('finSheetCSV').click()");assert((await get('await files.csv.text()')).includes(wanted),sheet+' CSV')
 }
 await run("$('finUnit').value='1';$('finUnit').onchange()");assert.match(await text('#finTable'),/16,000,000/);await run("$('finUnit').value='1000000';$('finUnit').onchange()")
 await size(600,900);assert(await get("document.documentElement.scrollWidth<=document.documentElement.clientWidth&&$('finTable').scrollWidth>$('finTable').clientWidth"),'Only the table scrolls sideways');await top();await shot('statements-600');await size(1440,900)
 // Ratios explain themselves on hover, focus and tap.
 await view('Ratios');await period('annual','2025-12-31');assert.equal(await canvases(),0)
 await run("byText($('finRatios'),'Cash conversion').focus()");for(const part of [/Operating cash generated for each dollar of net income/,/Formula /,/Direction Higher/,/Watch for /])assert.match(await text('#finRatioHelp'),part)
 p=await get("(()=>{const r=byText($('finRatios'),'Return on equity');r.scrollIntoView({block:'center'});const b=r.getBoundingClientRect();return {x:b.x+9,y:b.y+7}})()");await move(p.x,p.y);assert.match(await text('#finRatioHelp'),/Return on equity/)
 await run("[...$('finRatios').querySelectorAll('tr')].find(r=>r.textContent.startsWith('Cash conversion')).querySelector('.finNow button').click()");assert.match(await text('#finRatioHelp'),/2025-12-31 · 1\.07×[\s\S]*Operating cash flow \$15M/);assert.doesNotMatch(await text('#finRatios'),/\b(?:good|bad|healthy|poor)\b/i);await top();await shot('ratios-1440')
 // Valuation says which dates it uses and never takes the selected period's name.
 await view('Valuation');assert.match(await text('#finPriced'),/do not follow the period selected above[\s\S]*trailing year ended 2026-09-30/);assert.match(await text('#finExtra'),/Trailing P\/E/);assert.equal(await get("$('finExtra').querySelectorAll('.valGrid button').length"),6);await top();await shot('valuation-1440')

 // ---- AAA on the weekly chart, an older BBB quarter in Financials, and a question about its cash.
 await view('Overview');await period('quarter','2025-06-30');assert.match(await text('#finRead'),/^Quarter ended 2025-06-30 compared with 2024-06-30/)
 assert(await get("$('finPeriod').options[0].value==='quarter 2026-09-30'"),'Later rows are there to be confused with')
 const good=say('Free cash flow fell to $2 million from $3 million a year earlier.','Operating cash flow was $4 million.','Capital spending rose to $2 million.','One quarter can reflect payment timing.');draft=good
 await run("$('finAnswers').children[1].querySelector('button').click()")
 assert.deepEqual(await chartState(),before,'Asking keeps the chart');assert.equal(await get('location.hash'),'#desk')
 assert.equal(await text('#finPick span'),'Financials · BBB quarter ended 2025-06-30, compared with 2024-06-30');assert.equal(await get("$('chatNotice').hidden"),true);assert.match(await get("$('q').value"),/^BBB quarter ended 2025-06-30: Is profit turning into cash\?/);await shot('ask-1440')
 let n=sent.length;assert.equal(n,0,'Navigation, hovering and drafting never call the model')
 await run("$('q').value+=' What about cash generation?';$('q').dispatchEvent(new Event('input'))");await send()
 const body=JSON.stringify(sent.at(-1).messages);assert.equal(sent.length,1);assert.match(body,/BBB, Birch Bearings Corp/);assert.match(body,/quarter ended 2025-06-30, compared with quarter ended 2024-06-30/);assert.doesNotMatch(body,/AAA|2026-09-30|weekly|\bSMA\b/)
 assert.match(await last(),/Free cash flow fell to \$2 million[\s\S]*Context supplied · BBB quarter ended 2025-06-30 against 2024-06-30/);assert.deepEqual({...await chartState(),thread:''},{...before,thread:''},'AAA stays on the chart');await shot('answer-1440')
 const evidence=()=>get("[...[...$('messages').querySelectorAll('article')].at(-1).querySelectorAll('.evidence li')].map(l=>l.textContent)")
 assert((await evidence()).every(l=>l.startsWith('BBB · ')&&l.includes('2025-06-30')));assert(await get("[...[...$('messages').querySelectorAll('article')].at(-1).querySelectorAll('.evidence a')].every(a=>a.href.startsWith('https://www.sec.gov/'))"))
 // Deeper analysis, a challenge and a second question stay on that quarter even after Financials moves on.
 await run("location.hash='fund';document.querySelector('[data-period=ttm]').click();location.hash='desk'")
 for(const label of ['Deeper analysis','Challenge this']){if(label==='Challenge this')await run("[...$('messages').querySelectorAll('article')].at(-1).remove()");await act(label);assert.match(JSON.stringify(sent.at(-1).messages),/quarter ended 2025-06-30, compared/,label);assert.doesNotMatch(JSON.stringify(sent.at(-1).messages),/2026-09-30|AAA/,label);assert.match(await last(),/BBB quarter ended 2025-06-30/)}
 // A draft that reverses the comparison is refused, and the checked figures stand in. Trying again keeps the period.
 await run("byText([...$('messages').querySelectorAll('article')].at(-1),'Ask about this period').click()");await run("$('q').value='Is it generating cash?';$('q').dispatchEvent(new Event('input'))");draft=say('Free cash flow rose to $3 million from $2 million.','Net income was $3.5 million.','Operating cash flow was $4 million.','One quarter only.');await send()
 assert.match(await last(),/I replaced the model’s conclusion because it/);assert.match(await last(),/Free cash flow was \$2\.00 million, down \$1\.00 million|Free cash flow fell \$1\.00 million/);assert.doesNotMatch(await last(),/rose to \$3 million/)
 draft=good;await act('Try again');assert.match(await last(),/Free cash flow fell to \$2 million/);assert.match(await last(),/BBB quarter ended 2025-06-30/)
 // Ollama offline.
 offline=true;await run("byText([...$('messages').querySelectorAll('article')].at(-1),'Ask about this period').click()");await run("$('q').value='Is it generating cash?';$('q').dispatchEvent(new Event('input'))");await send();assert.match(await last(),/The local model did not answer[\s\S]*BBB quarter ended 2025-06-30/);assert.match(await last(),/\$2\.00 million/);offline=false
 // The reader's own approved note appears only beside its own company, length of period and end date, and says which one that is. The model never sees it.
 {
  const note=(text,financial)=>({topic:'BBB',at:'2026-05-01T10:00:00.000Z',note:'Check this',excerpt:'Fictional',question:'Is it generating cash?',...(financial&&{financial}),kind:'calculation',proposal:text,source:'filing',evidence:'Fictional 10-Q',tests:{original:'a',unfamiliar:'b',regressions:'c'},state:'approved',enabled:true}),at=(interval,end,ticker='BBB')=>({ticker,interval,end,focus:'fcf'})
  const again=async()=>{await run("byText([...$('messages').querySelectorAll('article')].at(-1),'Ask about this period').click()");await run("$('q').value='Is it generating cash?';$('q').dispatchEvent(new Event('input'))");await send();return get("[...[...$('messages').querySelectorAll('article')].at(-1).querySelectorAll('small.given')].map(e=>e.textContent).filter(t=>t.startsWith('Your reviewed'))")}
  const keep=notes=>run('storeJSON("note.",'+JSON.stringify(JSON.stringify(notes))+');showFlags()')
  await keep([note('Wrong year.',at('quarter','2024-06-30')),note('Wrong length.',at('ttm','2025-06-30')),note('Wrong company.',at('quarter','2025-06-30','AAA')),{...note('Turned off.',at('quarter','2025-06-30')),enabled:false},note('Lost period.',{ticker:'BBB'})])
  assert.deepEqual(await again(),[]);await keep([note('Wrong year.',at('quarter','2024-06-30')),note('Private words here.',at('quarter','2025-06-30')),note('A general note.')])
  assert.deepEqual(await again(),['Your reviewed note · quarter ended 2025-06-30 · Private words here.','Your reviewed note · saved 2026-05-01, no period · A general note.']);assert.doesNotMatch(JSON.stringify(sent),/Private words|general note/);await shot('question-own-note')
  assert.match(await text('#reviewFlags'),/Shown only with replies about BBB quarter ended 2025-06-30\.[\s\S]*No period is saved with this note/);await keep([])
 }
 // Editing the subject or the period asks before anything is sent.
 for(const [ask,why,option] of [['What about AAA?',/names AAA/,null],['How was cash in 2024?',/names a period other than/,'Use fiscal year ended 2024-12-31']]){
  await run("byText([...$('messages').querySelectorAll('article')].at(-1),'Ask about this period').click()");n=sent.length;await run(`$('q').value='${ask}';$('q').dispatchEvent(new Event('input'));$('chat').requestSubmit()`)
  await until(()=>get("$('finPick').classList.contains('asked')"));assert.match(await text('#finPick'),why);assert.equal(sent.length,n);assert.equal(await get("$('q').value"),ask)
  if(!option){await shot('question-names-another');await run("byText($('finPick'),'Ask without these figures').click()");assert.equal(await get("$('finPick').hidden"),true);await run("$('q').value=''")}
  else{await run(`byText($('finPick'),'${option}').click()`);assert.match(await text('#finPick'),/BBB fiscal year ended 2024-12-31/);await run("byText($('finPick'),'Remove').click();$('q').value='';showAlignment()")}
 }
 // The year-earlier quarter on its own is a different question. Grace offers the switch, then answers from that quarter offline, on a retry and in depth.
 const ask2='What was free cash flow in Q2 2024 instead of this quarter?',shownBefore=await get("$('messages').querySelectorAll('article').length")
 await run("byText([...$('messages').querySelectorAll('article')].at(-1),'Ask about this period').click()");n=sent.length;await run(`$('q').value='${ask2}';$('q').dispatchEvent(new Event('input'));$('chat').requestSubmit()`)
 await until(()=>get("$('finPick').classList.contains('asked')"));assert.match(await text('#finPick'),/quarter ended 2024-06-30 on its own/);assert.equal(sent.length,n);await shot('question-prior-period')
 await run("byText($('finPick'),'Use quarter ended 2024-06-30').click()");assert.match(await text('#finPick'),/^Financials · BBB quarter ended 2024-06-30/);assert.equal(await get("$('q').value"),ask2)
 offline=true;await send();offline=false;assert.match(await last(),/Free cash flow was \$3\.00 million[\s\S]*BBB quarter ended 2024-06-30 against 2023-06-30/)
 assert((await evidence()).some(l=>l.includes('Free cash flow · quarter ended 2024-06-30 · $3.00 million'))&&!(await evidence()).some(l=>l.includes('2025-06-30')))
 const kept=draft;draft=say('Free cash flow was $3 million.','Operating cash flow was $4 million.','Capital spending was $1 million.','One quarter only.')
 for(const label of ['Try again','Deeper analysis']){await act(label);assert.match(JSON.stringify(sent.at(-1).messages),/quarter ended 2024-06-30, compared with quarter ended 2023-06-30/,label);assert.match(await last(),/Free cash flow was \$3 million\.[\s\S]*BBB quarter ended 2024-06-30/,label)}
 // A range must not send a single quarter to the model.
 await run("byText([...$('messages').querySelectorAll('article')][" + (shownBefore-1) + "],'Ask about this period').click()")
 n=sent.length
 await run("$('q').value='What was total free cash flow over the past two years?';$('q').dispatchEvent(new Event('input'));$('chat').requestSubmit()")
 await until(()=>get("$('finPick').classList.contains('asked')"));assert.match(await text('#finPick'),/range of periods/);assert.equal(sent.length,n)
 await run("$('q').value='';$('q').dispatchEvent(new Event('input'))")
 // "Two years ago" offers the period it counts back to. The model hears nothing until the switch is chosen and sent.
 const ask3='What was free cash flow two years ago?'
 await run("byText([...$('messages').querySelectorAll('article')][" + (shownBefore-1) + "],'Ask about this period').click()");n=sent.length;const answered=await replies();await run(`$('q').value='${ask3}';$('q').dispatchEvent(new Event('input'));$('chat').requestSubmit()`)
 await until(()=>get("$('finPick').classList.contains('asked')"));assert.match(await text('#finPick'),/“two years ago”\. Counted back from BBB quarter ended 2025-06-30, that is the quarter ended 2023-06-30/);assert.equal(sent.length,n);assert.equal(await replies(),answered);await shot('question-two-years-ago')
 await run("byText($('finPick'),'Use quarter ended 2023-06-30').click()");assert.match(await text('#finPick'),/^Financials · BBB quarter ended 2023-06-30/);assert.equal(sent.length,n,'Choosing the period sends nothing');draft=say('Free cash flow was $2 million.','Operating cash flow was $3 million.','Capital spending was $1 million.','One quarter only.')
 await send();assert.equal(sent.length,n+1);assert.match(JSON.stringify(sent.at(-1).messages),/quarter ended 2023-06-30, compared with quarter ended 2022-06-30/);assert.match(await last(),/Free cash flow was \$2 million\.[\s\S]*BBB quarter ended 2023-06-30/)
 draft=kept;await run(`for(const a of [...$('messages').querySelectorAll('article')].slice(${shownBefore}))a.remove()`)
 // Open figures returns to that quarter without moving the chart.
 await run("byText([...$('messages').querySelectorAll('article')].at(-1),'Open figures').click()");await until(()=>get("$('finPeriod').value==='quarter 2025-06-30'"));assert.deepEqual({...await chartState(),thread:''},{...before,thread:''})

 // ---- Switching company while a reply is pending, and cancelling.
 let release;gate=new Promise(r=>{release=r});await run("byText($('finAnswers'),'Ask Grace').click();$('chat').requestSubmit()");await until(()=>get('chatBusy&&!$(\'cancelChat\').hidden'));n=sent.length;await until(()=>sent.length>=n&&sent.length)
 await run("await choose('CCC',false)");await open('CCC');draft=say('Revenue rose to $27 million from $24 million a year earlier.','Net income rose to $3.5 million.','Operating income rose.','One quarter only.');release();gate=null
 await until(()=>get('!chatBusy'));assert.match(await last(),/BBB quarter ended 2025-06-30/);assert.match(await text('#finName'),/^CCC/,'A late reply does not replace the open company');assert.equal(await get('selected'),'CCC')
 // Two companies opened in quick succession show the second.
 await run("$('finTicker').value='AAA';$('finForm').requestSubmit();$('finTicker').value='BBB';$('finForm').requestSubmit()");await until(()=>get("!$('finContent').hidden"));await delay(300);assert.match(await text('#finName'),/^BBB/)
 gate=new Promise(()=>{});await run("byText($('finAnswers'),'Ask Grace').click();$('chat').requestSubmit()");await until(()=>get("!$('cancelChat').hidden"));await delay(400);await run("$('cancelChat').click()");await until(()=>get('!chatBusy'));gate=null;assert.match(await last(),/Cancelled/);await act('Try again');assert.match(await last(),/BBB/)

 // ---- Losses, missing figures and missing quarters stay honest.
 await open('CCC');assert.match(await text('#finAnswers'),/net loss was unchanged at \$7\.00 million/);await run("document.querySelector('[data-period=annual]').click()");assert.match(await text('#finAnswers'),/net loss was \$29\.00 million/);assert.match(await text('#finAnswers'),/Operations used \$25\.00 million of cash/);assert.match(await text('#finAnswers'),/does not establish that there is none/);assert.match(await text('#finSnap'),/Free cash flowUnavailable/);assert.match(await get("$('finPlots').children[3].textContent"),/Cash & equivalents\$\d/,'Cash is drawn without short-term investments')
 await run("document.querySelector('[data-period=quarter]').click()");assert.match(await text('#finGaps'),/Nonconsecutive/);assert.doesNotMatch(await get("[...$('finPeriod').options].map(o=>o.text).join()"),/2025-06-30/);await top();await shot('losses-1440')
 // Refreshing keeps the choice. Contact and network stay off here, so the saved filings remain.
 await open('BBB');await period('quarter','2025-06-30');await run("$('finDownload').click()");await until(()=>get("!$('finContent').hidden&&/Refresh failed|saved/.test($('finStatus').textContent)"),'No refresh');assert.equal(await get("$('finPeriod').value"),'quarter 2025-06-30');assert.match(await text('#finStatus'),/Refresh failed\. Showing filings saved/)
 // The latest quarter shares its end date with a trailing year. Annual still opens on a fiscal year.
 await period('quarter','2026-09-30');await run("document.querySelector('[data-period=annual]').click()");assert.equal(await get("$('finPeriod').value"),'annual 2025-12-31')

 // ---- Grace Analysis works without the model. Earnings quality follows a full year.
 n=sent.length;await view('Analysis');await period('annual','2025-12-31');assert.match(await text('#finTopics'),/Why did profit rise while free cash flow fell\?/);assert.equal(sent.length,n)
 await period('annual','2024-12-31');assert.doesNotMatch(await text('#finTopics'),/Why did profit rise while free cash flow fell/,'An action needs a true premise');assert.match(await text('#qualityTitle'),/2024-12-31/)
 await period('quarter','2025-06-30');assert.match(await text('#qualityContent'),/needs a full year/);await period('annual','2025-12-31');await top();await shot('analysis-1440')
 await run("$('qualityDesk').open=true;document.querySelector('.qualityGrid details').open=true;document.querySelector('.qualityTest button:not(:disabled)').click()");assert(await get("!!$('qualityDesk').querySelector('.finDetail a[href*=\"sec.gov\"]')"));assert.equal(await get("$('qualityDesk').querySelectorAll('.qualityGrid details').length"),6)
 const chartNow=await get('selected');await run("$('qualityAsk').click()");assert.match(await text('#finPick'),/BBB fiscal year ended 2025-12-31/);assert.match(await get("$('q').value"),/quality of these earnings/);assert.equal(await get('selected'),chartNow);await run("$('q').value='';showAlignment()")
 // DCF.
 const input=(id,v)=>run(`$('${id}').value='${v}';$('${id}').dispatchEvent(new Event('input'))`)
 await run("location.hash='fund'");await view('Valuation');await run("$('dcfDesk').open=true");assert(await get("!!$('dcfResults').querySelector('.dcfCase,.dcfCenter')"));await run("$('dcfFacts').querySelector('button').click()");assert(await get("!!$('dcfTrace').querySelector('a')"))
 await input('dcfRate',2);assert(await get("$('dcfAsk').disabled&&!$('dcfResults').children.length"),'Invalid terminal spread');await input('dcfRate',11);await run("$('dcfSave').click();await flushPrefs()");assert.equal(await get("savedJSON('dcf.BBB',{}).rate"),11)
 await run("$('dcfAsk').click()");assert.match(await get("$('q').value"),/Challenge my illustrative equity DCF for BBB/);assert.equal(await get('selected'),chartNow,'A valuation question keeps the chart');await run("$('q').value='';showAlignment();$('dcfReset').click();await flushPrefs()")
 await open('CCC');await view('Valuation');await run("$('dcfDesk').open=true");assert.match(await text('#dcfNotice'),/No automatic/);assert.equal(await get("$('dcfResults').querySelectorAll('.dcfCase').length"),0);await input('dcfCash',2);await input('dcfPrice',30);assert.equal(await get("$('dcfResults').querySelectorAll('.dcfCase').length"),3);await run("$('dcfAsk').click()");assert.match(await get("$('q').value"),/Hypothetical/);await run("$('q').value='';showAlignment()")
 // Peers.
 await open('AAA');await view('Valuation');await run("$('peerTickers').value='BBB CCC';$('peerDesk').open=true");await until(()=>get("!!$('peerResults').querySelector('canvas')||$('peerTickers').value"));await run("$('peerTickers').value='BBB CCC';$('peerForm').requestSubmit()");await until(()=>get("$('peerResults').querySelector('canvas')&&$('peerResults').textContent.includes('BBB')"),'No peers')
 await run("const s=$('peerResults').querySelector('select');s.value='ps';s.onchange()");assert.match(await text('#peerResults'),/P\/S/);await run("$('peerResults').querySelector('canvas').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft'}))");assert(await get("!!$('peerResults').querySelector('.finDetail a')"));await run("byText($('peerResults'),'CSV').click()");assert.match(await get('await files.csv.text()'),/Split factor/)
 await run("byText($('peerResults'),'Ask Grace').click()");assert.match(await get("$('q').value"),/^Compare growth[\s\S]*BBB/);assert.equal(await get('selected'),chartNow);await run("$('q').value='';$('peerDesk').open=false;showAlignment()")

 // ---- A chart question stays with its chart, and typing over a period never changes it silently.
 await run("await choose('AAA',false)");await open('BBB');await run("$('finAsk').click()");assert.equal(await get("$('finPick').hidden"),false)
 await run("$('q').value='';askChart({kind:'mark',index:0})");assert.match(await get('draftedText'),/horizontal/i);assert.equal(await get("$('finPick').hidden"),true,'A chart prompt replaces the attached period')
 await run("$('q').value='';draftedText='';showAlignment()")
 // A company opened by hand stays while the chart moves. Use chart follows it.
 await run("await choose('CCC',false);location.hash='desk';location.hash='fund'");await delay(200);assert.match(await text('#finName'),/^BBB/);await run("$('finCurrent').click()");await until(()=>get("$('finName').textContent.startsWith('CCC ')"))

 // ---- Neighbouring tools that this check has always covered.
 await run("await choose('AAA',false);location.hash='desk'");await until(()=>get("selected==='AAA'&&series.length>2500"))
 for(const [label,span] of [['5Y',1260],['10Y',2520]]){await run(`[...$('ranges').children].find(b=>b.textContent==='${label}').click()`);assert(await get(`span===${span}&&Math.abs(geometry.bars.length-Math.min(${span},plotBars.length))<=2600`),label)}
 await run("$('frame').value='fourHour';updateFrame()");await until(()=>get("plotBars.length&&plotBars.at(-1).date.includes(' ')"));assert.match(await text('#fourStatus'),/09:30/)
 await run("$('frame').value='day';updateFrame();$('fibReset').click();paint()");assert(await get("!!$('fibLevels').children.length&&!!displaySwing()"));await run("$('lockFib').click()");assert(await get('displaySwing().locked'));await run("$('lockFib').click();$('fitFib').click()");assert(await get("(()=>{const s=displaySwing();return geometry.bars.some(b=>b.date===s.from.date)&&geometry.bars.some(b=>b.date===s.to.date)})()"))
 await run("$('outlook').open=true");await until(()=>get("outlookState?.frames.length===3&&!!$('outlookBody').querySelector('.scoreStrip')"),'Timeframes');await run("$('outlook').open=false")
 await run("candidates=['DDD','EEE'].map(ticker=>({ticker,name:ticker,day:1}));location.hash='ideas';rankList(true)");await until(()=>get("rankDone&&!!$('picks').querySelector('.rankRow')"),'Ranking');const counts=await get("[...$('picks').querySelectorAll('summary strong')].map(x=>parseInt(x.textContent))");assert(counts.length&&counts.every((c,i)=>!i||counts[i-1]>=c));assert.match(await text('#picks'),/\/ 9 bullish[\s\S]*Bollinger Bands/)
 await run("location.hash='options'");await delay(200);assert(await get("$('optChain').querySelectorAll('button').length===18&&!!$('optPlot').width"));await run("$('optChain').querySelector('button[aria-label^=\"Put\"]').click()");assert.match(await text('#optContract'),/Put/)
 await run("$('optRows').value='ticker,spot,time,expiration,type,strike,bid,ask,iv,volume,oi\\nTEST,50,2024-01-02T12:30,2024-01-02,Call,55,1,1.15,45,200,300';$('optParse').click()");assert.match(await text('#optStats'),/\$115/);assert.match(await text('#optWarnings'),/0DTE/)
 await run("$('optSave').click();await flushPrefs();$('optDemo').click();$('optRestore').click()");assert.match(await text('#optName'),/TEST/);await run("$('optExport').click()");assert.match(await get('await files.csv.text()'),/TEST,50/)
 await run("$('optT').value=0;$('optT').oninput();$('optFull').click();$('optS').value=60;$('optS').oninput()");assert.match(await text('#optPL'),/\$385/)
 // Repeated use leaves no duplicate parts, hidden charts or errors, and nothing left this computer.
 for(let i=0;i<3;i++)for(const v of ['Overview','Statements','Ratios','Valuation','Analysis'])await view(v)
 await view('Overview');assert.equal(await get("$('finPlots').querySelectorAll('canvas').length"),4);assert.equal(await canvases(),0);assert.deepEqual(await ids(),[]);assert.deepEqual(errors,[]);assert(await get("$('dbError').hidden"),'Everything saved');assert.equal(outside,0,'No request left this computer')
 console.log('Financials passed on invented companies with a simulated model: selection, five views, keyboard, expansion, exports, chart separation, questions, retry, deeper analysis, challenge, offline, cancellation, late replies, losses, gaps, quality, DCF, peers, options, ranking and Fibonacci')
}finally{socket?.close();chrome.kill();app.dashboard.close();app.dashboard.closeAllConnections()}
process.exit(0)