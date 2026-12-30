// Real mouse and keyboard checks for the main chart, on invented prices in a temporary profile. No model or network is used.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
const work=fs.mkdtempSync(path.join(os.tmpdir(),'grace-drawing-'))
process.chdir(work);fs.mkdirSync('cache');process.argv[2]='';process.argv[3]='test'
const {studies}=await import('./market.mjs')
const day=86400000,now=Date.now(),iso=t=>new Date(t).toISOString().slice(0,10),stamp=new Date(now).toISOString()
const put=(name,value)=>fs.writeFileSync('cache/'+name+'.json',JSON.stringify(value))
put('tickers',{0:{cik_str:1,ticker:'DEMO',title:'Demo Robotics Inc'},1:{cik_str:2,ticker:'OTHR',title:'Other Widgets Corp'},2:{cik_str:3,ticker:'NEWB',title:'New Listing Corp'}})
const make=(base,n,seed)=>{
 let s=seed,c=base;const rnd=()=>(s=(s*16807)%2147483647)/2147483647,days=[]
 for(let t=now-day;days.length<n;t-=day){const d=new Date(t).getUTCDay();if(d&&d!==6)days.unshift(t)}
 return days.map((t,i)=>{const o=c;c=Math.max(4,+(c*(1+(rnd()-.485)*.032+.004*Math.sin(i/21))).toFixed(2));return {date:iso(t),asOf:new Date(t).toISOString(),o,h:+(Math.max(o,c)*(1+rnd()*.011)).toFixed(2),l:+(Math.min(o,c)*(1-rnd()*.011)).toFixed(2),c,v:Math.round(1e6*(1+rnd()))}})
}
for(const [t,b,n,s] of [['DEMO',70,1500,77],['OTHR',140,900,991],['NEWB',30,120,5]]){
 const bars=make(b,n,s);put('history-'+t,{updated:stamp,checked:stamp,value:studies(bars)});put('news-'+t,{updated:stamp,checked:stamp,value:[]})
 put('fourHour-'+t,{updated:stamp,checked:stamp,value:bars.slice(-260).flatMap(x=>{const mid=+((x.o+x.c)/2).toFixed(2);return [['09:30',x.o,mid],['13:30',mid,x.c]].map(([h,o,c])=>({date:x.date+' '+h,asOf:x.asOf,o,c,h:x.h,l:x.l,v:x.v/2,complete:true}))})})
}
const direct=globalThis.fetch,sent=[]
globalThis.fetch=async(url,o)=>{
 url=String(url)
 if(url.startsWith('http://127.0.0.1:11434/')){
  if(url.endsWith('/ps'))return Response.json({models:[]})
  if(url.endsWith('/tags'))return Response.json({models:[{name:'qwen3:8b'}]})
  const body=JSON.parse(o.body);sent.push(body);const keys=Object.keys(body.format?.properties||{}),line='The level is a place to watch.'
  return new Response(JSON.stringify({done:true,done_reason:'stop',message:{content:!body.format?line:keys.includes('points')?JSON.stringify({answer:line,points:[]}):JSON.stringify(Object.fromEntries(keys.map(k=>[k,line])))}})+'\n')
 }
 if(!url.startsWith('http://127.0.0.1:'))throw Error('Offline')
 return direct(url,o)
}
const app=await import('./server.mjs');app.startDashboard();await once(app.dashboard,'listening')
const browser=['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>fs.existsSync(p))
if(!browser)throw Error('Chrome or Edge is needed for this check')
const chrome=spawn(browser,['--headless=new','--disable-gpu','--no-first-run','--disable-background-networking','--disable-sync','--remote-debugging-port=0','--user-data-dir='+work+'/browser','--window-size=1440,1000','http://127.0.0.1:4792/'],{windowsHide:true,stdio:'ignore'})
const until=async(fn,why)=>{let error;for(let i=0;i<150;i++){try{const r=await fn();if(r)return r}catch(e){error=e}await delay(80)}throw Error((why||'Timed out')+(error?' · '+error.message:''))}
const errors=[];let socket
try{
 const page=await until(async()=>{const port=fs.readFileSync(work+'/browser/DevToolsActivePort','utf8').split(/\s/)[0];return (await (await direct('http://127.0.0.1:'+port+'/json/list')).json()).find(p=>p.url.startsWith('http://127.0.0.1:4792'))},'No browser')
 socket=new WebSocket(page.webSocketDebuggerUrl);await once(socket,'open')
 let id=0;const waiting=new Map()
 socket.addEventListener('message',m=>{const d=JSON.parse(m.data);if(d.method==='Runtime.exceptionThrown')errors.push(d.params.exceptionDetails.exception?.description||d.params.exceptionDetails.text);waiting.get(d.id)?.(d);waiting.delete(d.id)})
 const command=(method,params={})=>new Promise((yes,no)=>{const n=++id;waiting.set(n,d=>d.error?no(Error(d.error.message)):yes(d.result));socket.send(JSON.stringify({id:n,method,params}))})
 const run=async code=>{const r=await command('Runtime.evaluate',{expression:'(async()=>{'+code+'})()',awaitPromise:true,returnByValue:true,userGesture:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description);return r.result.value}
 const get=e=>run('return '+e)
 const mouse=(type,x,y,more={})=>command('Input.dispatchMouseEvent',{type,x,y,button:type==='mouseMoved'?'none':'left',buttons:type==='mousePressed'?1:0,clickCount:type==='mouseMoved'?0:1,...more})
 const key=async(k,{vk=0,ctrl,shift,text}={})=>{const o={key:k,code:/^[a-z]$/i.test(k)?'Key'+k.toUpperCase():k,windowsVirtualKeyCode:vk,modifiers:(ctrl?2:0)+(shift?8:0)};await command('Input.dispatchKeyEvent',{type:'keyDown',...o,...(text&&{text})});await command('Input.dispatchKeyEvent',{type:'keyUp',...o});await delay(40)}
 const undo=()=>key('z',{vk:90,ctrl:true}),redo=()=>key('y',{vk:89,ctrl:true}),escape=()=>key('Escape',{vk:27})
 const size=async(w,h)=>{await command('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});await delay(200)}
 // Chart coordinates to page coordinates.
 const at=async(bar,price)=>run(`chart.scrollIntoView({block:'center'});const r=chart.getBoundingClientRect(),g=geometry,i=${bar}<0?g.bars.length+${bar}:${bar};return {x:r.x+g.x(i),y:r.y+g.y(${price})}`)
 const high=i=>get(`geometry.bars.at(${i}).h`),low=i=>get(`geometry.bars.at(${i}).l`),marks=()=>get('board'),saved=()=>get("savedJSON('marks.'+selected,[])")
 const drag=async(p,q,{hold=false}={})=>{
  await mouse('mouseMoved',p.x,p.y);await mouse('mousePressed',p.x,p.y)
  for(let i=1;i<=6;i++)await mouse('mouseMoved',p.x+(q.x-p.x)*i/6,p.y+(q.y-p.y)*i/6,{button:'left',buttons:1})
  await delay(40);if(!hold){await mouse('mouseReleased',q.x,q.y);await delay(60)}
 }
 const click=async p=>{await mouse('mouseMoved',p.x,p.y);await mouse('mousePressed',p.x,p.y);await mouse('mouseReleased',p.x,p.y);await delay(60)}
 const away=async()=>{await mouse('mouseMoved',4,4);await delay(40)}
 const pen=t=>run(`$('pen').value='${t}';$('pen').onchange()`)
 const near=(a,b,why)=>assert(Math.abs(a-b)<.011,(why||'')+' '+a+' '+b)
 await command('Runtime.enable');await command('Page.enable');await size(1440,1000)
 const open=async()=>{
  await until(()=>get('!!vaultEpoch'),'No page')
  await run("if($('welcomeBox').open)$('welcomeBox').close();$('online').checked=false;prefs.research='no';lists[0][1]='DEMO OTHR NEWB';selectList(0);await scan()")
  await until(()=>get("$('dbError').hidden&&selected==='DEMO'&&series.length>0"),'No chart')
 }
 await open()

 // ---- Prices beside the axis and in the legend come from the drawn series.
 const legend=()=>get("[...$('studyValues').querySelectorAll('button')].map(b=>b.textContent)")
 const last=await get("({ma20:plotBars.at(-1).ma20,ma50:plotBars.at(-1).ma50})"),money=v=>v.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
 assert.deepEqual(await legend(),['SMA 20'+money(last.ma20),'SMA 50'+money(last.ma50)])
 assert.deepEqual(await get("laneTags().map(t=>t.text)"),['Close  '+money(await get('plotBars.at(-1).c')),'SMA 20  '+money(last.ma20),'SMA 50  '+money(last.ma50)])
 let p=await at(-20,await get('geometry.bars.at(-20).c'));await mouse('mouseMoved',p.x,p.y);await delay(60)
 assert.equal((await legend())[0],'SMA 20'+money(await get('geometry.bars.at(-20).ma20')),'The legend follows the pointer')
 assert.match(await get("$('ohlc').textContent"),new RegExp(await get('geometry.bars.at(-20).date')+'[\\s\\S]*Selected'))
 assert.equal(await get("laneTags()[1].text"),'SMA 20  '+money(last.ma20),'Axis labels stay on the last visible candle')
 await away();assert.equal((await legend())[0],'SMA 20'+money(last.ma20),'Leaving the chart resets the legend')
 await run('chart.focus()');await key('ArrowLeft',{vk:37});await key('ArrowLeft',{vk:37})
 assert.equal((await legend())[0],'SMA 20'+money(await get('geometry.bars.at(-3).ma20')),'Arrow keys choose a candle')
 await run("$('search').focus()");assert.equal((await legend())[0],'SMA 20'+money(last.ma20))
 // An older view shows values at its own last candle and says so.
 await run('back=200;paint()');assert.equal(await get("laneTags()[1].text"),'SMA 20  '+money(await get('plotBars.at(-201).ma20')));assert.match(await get("$('ohlc').textContent"),/Last in view · earlier than the latest/)
 await run('back=0;paint()')
 // The three display choices are independent.
 for(const [part,labels,chips] of [['labels',0,2],['legend',3,0]]){
  await run(`changeCharts(p=>{p.show.${part}=false})`);assert.equal((await get('laneTags().length')),labels,part);assert.equal((await legend()).length,chips,part);await run(`changeCharts(p=>{p.show.${part}=true})`)
 }
 await run("setStudy('ma50',false)");assert.equal((await legend()).length,1);await run("setStudy('ma50',true)")
 // Explanation with a signed distance, by hover and by keyboard.
 p=await get("(()=>{const r=$('studyValues').querySelector('button').getBoundingClientRect();return {x:r.x+20,y:r.y+8}})()");await mouse('mouseMoved',p.x,p.y);await delay(40)
 const hint=await get("$('tip').textContent"),gap=100*(await get('plotBars.at(-1).c')/last.ma20-1);assert.match(hint,/Average of the last 20 closes/);assert(hint.includes('Distance '+(gap>0?'+':'−')+Math.abs(gap).toFixed(1)+'%'),hint);await away()

 // ---- Settings
 const signals=()=>get("JSON.stringify(patternMath.analyze(plotBars,plotBars.length-1).events.filter(e=>e.family==='Cross'))"),crosses=await signals()
 await run("$('chartGear').focus();$('chartGear').click()");assert.equal(await get("$('chartSettings').hidden"),false)
 await run("const f=[...document.querySelectorAll('#setLines [data-f]')].find(n=>n.dataset.f==='SMA slot 50 period');f.focus();f.value=34;f.dispatchEvent(new Event('change',{bubbles:true}))")
 assert.equal(await get("document.querySelector('[data-study=ma50]').textContent"),'SMA 34');assert.equal((await legend())[1],'SMA 34'+money(await get('plotBars.slice(-34).reduce((s,b)=>s+b.c,0)/34')))
 assert.equal(await get('document.activeElement.dataset.f'),'SMA slot 50 period','Focus stays in the field');assert.equal(await signals(),crosses,'Crossover signals keep SMA 50 and 200')
 await run("const f=[...document.querySelectorAll('#setLines [data-f]')].find(n=>n.dataset.f==='SMA slot 50 period');f.value=0;f.dispatchEvent(new Event('change',{bubbles:true}))");assert.equal(await get('chartPrefs.lines.ma50.n'),34,'A period out of range is refused')
 await escape();assert.equal(await get("$('chartSettings').hidden"),true);assert.equal(await get('document.activeElement.id'),'chartGear','Escape returns to the button')

 // ---- Fibonacci by press, drag and release, in both directions
 const span=await get('back'),a={i:-30,p:await low(-30)},b={i:-6,p:await high(-6)}
 await pen('Fibonacci');const P=await at(a.i,a.p),Q=await at(b.i,b.p)
 await run('globalThis.writes=0;const put=storeJSON;globalThis.storeJSON=(...x)=>{if(x[0].startsWith("marks."))writes++;return put(...x)}')
 await drag({x:P.x+1,y:P.y+4},{x:Q.x-1,y:Q.y-4},{hold:true})
 assert.equal((await marks()).length,0,'Nothing is saved during a drag');assert.equal(await get('!!draft'),true)
 await mouse('mouseReleased',Q.x-1,Q.y-4);await delay(60)
 let m=await marks();assert.equal(m.length,1);assert.deepEqual([m[0].a.p,m[0].b.p],[a.p,b.p],'Both ends snap to the candle low and high');assert.equal(await get('back'),span,'Drawing does not pan')
 assert.equal(await get('past.length'),1);assert.equal(await get("$('pen').value"),'Pan');assert.equal(await get('chartPick.index'),0);assert.equal(await get("$('pickBar').hidden"),false)
 const beforeEdit=await get('board')
 // Move one handle. One undo step.
 const R=await at(-12,await high(-12)),H=await at(b.i,b.p);await drag(H,{x:R.x,y:R.y},{hold:true});assert.deepEqual(await marks(),beforeEdit,'The saved drawing waits for release');await mouse('mouseReleased',R.x,R.y);await delay(60)
 m=await marks();near(m[0].b.p,await high(-12));assert.deepEqual(m[0].a,beforeEdit[0].a);assert.equal(await get('past.length'),2)
 await run('chart.focus()');await undo();assert.deepEqual(await marks(),beforeEdit);assert.deepEqual(await saved(),beforeEdit);await redo();near((await marks())[0].b.p,await high(-12))
 // Escape and a cancelled pointer leave the drawing alone.
 const K=await at(-12,await high(-12)),steps=await get('past.length'),kept=await marks()
 await drag(K,{x:K.x-60,y:K.y+60},{hold:true});await escape();await mouse('mouseReleased',K.x-60,K.y+60);await delay(40);assert.deepEqual(await marks(),kept);assert.equal(await get('past.length'),steps)
 await pen('Fibonacci');await drag(P,Q,{hold:true});await run("chart.dispatchEvent(new PointerEvent('pointercancel',{bubbles:true}))");await mouse('mouseReleased',Q.x,Q.y);assert.equal((await marks()).length,1);assert.equal(await get('!!draft'),false)
 // A press without a drag draws nothing.
 await pen('Fibonacci');await click(P);assert.equal((await marks()).length,1);assert.match(await get("$('hint').textContent"),/drag/)
 // Right to left, without snapping.
 await run('setSnap(false)');await pen('Fibonacci');await drag({x:Q.x,y:Q.y+9},{x:P.x,y:P.y-9});m=await marks();assert.equal(m.length,2);assert(m[1].b.date<m[1].a.date&&m[1].b.p<m[1].a.p,'Right to left keeps its direction');assert.notEqual(m[1].b.p,a.p);await run('setSnap(true)')
 // Locked drawings refuse edits and deletion.
 await run('editMark(1,{locked:true})');const L=await at(b.i,m[1].a.p);const locked=await marks();await drag(L,{x:L.x-50,y:L.y+30});assert.deepEqual((await marks())[1],locked[1]);await run('back=0;paint();setPick({kind:"mark",index:1});chart.focus()');await key('Delete',{vk:46});assert.equal((await marks()).length,2)
 await run('editMark(1,{locked:false});chart.focus()');await key('Delete',{vk:46});assert.equal((await marks()).length,1);await undo();assert.equal((await marks()).length,2);await undo();await undo()
 // A click on a level selects its drawing. A drag from the same place still pans.
 await run('setPick(null);back=0;paint()');const mid=await get("markLevels(board[0]).find(l=>l.pct==='50').price"),free=await get(`(()=>{const y=geometry.y(${mid});for(let i=3;i<geometry.bars.length-3;i++)if(!patternHits.some(h=>Math.hypot(h.x-geometry.x(i),h.y-y)<14))return i})()`),line=await at(free,mid)
 await click(line);assert.equal(await get("chartPick?.kind"),'mark')
 await drag(line,{x:line.x+120,y:line.y});assert(await get('back')>0,'Dragging the chart still pans');await run('back=0;paint()')
 // Pattern markers still open.
 const spot=await get("(()=>{chart.scrollIntoView({block:'center'});const r=chart.getBoundingClientRect(),h=patternHits.find(h=>h.x>120&&h.x<geometry.width-120);return h&&{x:r.x+h.x,y:r.y+h.y}})()")
 if(spot){await run('setPick(null)');await click(spot);assert(await get('!!patternChoice'),'A marker opens its pattern');await run("$('patternPanel').hidden=true;patternChoice=null;back=0;paint()")}

 // ---- Typing keeps its own undo
 await run("panel('Chat');$('q').value='';$('q').focus()");await command('Input.insertText',{text:'my own words'});const count=(await marks()).length
 await undo();assert.equal((await marks()).length,count,'Ctrl+Z in chat never touches drawings');await key('Delete',{vk:46});assert.equal((await marks()).length,count);await run("$('q').value='';$('q').dispatchEvent(new Event('input'))")

 // ---- Styles on one drawing
 await run("setPick({kind:'mark',index:0});fibGroup='mine';openSettings('fib',$('drawGear'))")
 const edit=(label,value,box='#fibManual')=>run(`const f=[...document.querySelectorAll('${box} [data-f]')].find(n=>n.dataset.f===${JSON.stringify(label)});if(f.type==='checkbox')f.checked=${JSON.stringify(value)};else f.value=${JSON.stringify(value)};f.dispatchEvent(new Event('change',{bubbles:true}))`)
 const undoAt=await get('past.length');await edit('Opacity percent',10);await edit('Line','dotted');await edit('61.8% width',5);await edit('61.8% color','#00ff00');await edit('23.6% level',false);await edit('Length','right');await edit('Labels','right')
 m=(await marks())[0];assert.deepEqual([m.style.opacity,m.style.dash,m.style.extend,m.style.side,m.style.levels['61.8'],m.style.levels['23.6'].show],[10,'dotted','right','right',{width:5,color:'#00ff00'},false]);assert.equal(await get('past.length'),undoAt+7)
 assert(await get("laneTags().some(t=>t.text.startsWith('#1  61.8%'))"),'With several sets in view a label names its drawing');assert(!await get("laneTags().some(t=>t.text.startsWith('#1  23.6%'))"))
 // Only the automatic levels change here.
 const mine=await marks();await run("fibGroup='auto';showSettings()");await edit('Opacity percent',40,'#fibAuto');assert.deepEqual(await marks(),mine);assert.equal(await get('chartPrefs.fib.auto.opacity'),40);assert.equal(await get('patternPrefs.fib'),true);await run('closeSettings()')

 // ---- Ask Grace prepares, waits, and follows the chart
 await run("$('q').value='Keep this first line.';setPick({kind:'mark',index:0});askChart(chartPick)")
 let draftText=await get("$('q').value");assert(draftText.startsWith('Keep this first line.\n\nExplain my selected Fibonacci'),draftText);assert(draftText.includes('DEMO daily chart'));assert.equal(sent.length,0,'Nothing is sent until Send')
 let focus=await get('contextPanel().chart.selected');assert.equal(focus.by,'user annotation');assert.equal(focus.levels.length,6);near(focus.levels.find(l=>l.level==='61.8%').price,mine[0].b.p+.618*(mine[0].a.p-mine[0].b.p))
 await run('editMark(0,{b:{...board[0].b,p:board[0].b.p-3}})');focus=await get('contextPanel().chart.selected');assert((await get("$('q').value")).includes('$'+money(focus.to.price)),'The draft follows an edit')
 // Beyond the recent drawings, the selected one is still described.
 await run("const m=board[0];for(let i=0;i<24;i++)board.push({type:'Horizontal',a:{...m.a,p:80+i},b:{...m.a,p:80+i},color:'#ffffff'});saveBoard()")
 let context=await get('contextPanel()');assert.equal(context.marks.length,20);assert(!context.marks.some(x=>x.type==='Fibonacci'));assert.equal(context.chart.selected.number,1)
 await run("board=board.slice(0,1);saveBoard()")
 // A hidden drawing leaves the context, and its prepared question goes with it.
 await run('editMark(0,{hidden:true})');context=await get('contextPanel()');assert.equal(context.marks.length,0);assert(!context.chart.selected);assert.equal(context.patterns.nearestDrawn.length,0);assert.equal(await get("$('q').value"),'Keep this first line.')
 await run('editMark(0,{hidden:false})');await run('showMarks(false)');assert.equal((await get('contextPanel()')).marks.length,0);await run('showMarks(true)');assert.equal((await get('contextPanel()')).marks.length,1)
 // An indicator with a custom period. The prompt, the screen and the evidence agree.
 await run("$('q').value='';setPick({kind:'line',id:'ma50',key:geometry.bars.at(-15).key});askChart(chartPick)");draftText=await get("$('q').value")
 assert.deepEqual(await get("draftInfo($('q').value).chartOrigin"),{ticker:'DEMO',frame:'day'})
 const value=money(await get("shownLines().find(l=>l.key==='ma50').values.at(-15)"));assert(draftText.includes('SMA 34 was $'+value),draftText);assert(draftText.includes(await get('plotBars.at(-15).date')))
 focus=await get('contextPanel().chart');assert.deepEqual([focus.selected.name,focus.selected.period,focus.selected.historical,money(focus.selected.values[0].price)],['SMA 34',34,true,value]);assert(focus.indicators.includes('SMA 34')&&!focus.indicators.includes('ma50'))
 await run("$('chat').requestSubmit()");await until(()=>sent.length>0,'No request');const prompt=JSON.stringify(sent.at(-1));assert(prompt.includes('SMA 34 was $'+value));assert(/\\+"selected\\+":\{\\+"kind\\+":\\+"indicator/.test(prompt),prompt.slice(-1500))
 await until(()=>get('!chatBusy'));const shown=await until(()=>get("[...document.querySelectorAll('.evidence li')].map(l=>l.textContent)").then(l=>l.length&&l));assert(shown.some(l=>l.includes('Selected SMA 34 · $'+value)),shown.join('\n'))

 // ---- Price zones
 await run("for(const k of ['bands','ema21','ema9'])setStudy(k,true);changeCharts(p=>{p.zones={on:true,tolerance:2}})");const zones=await get('zonesAt(lastShown())');assert(zones.length>0)
 for(const z of zones){assert(z.levels.length>1&&z.high<=z.low*1.02+1e-6);assert(z.levels.filter(l=>['SMA 20','BB 20 middle'].includes(l.name)).length<2,'One line under two names counts once')}
 // An older view gives the same zones when later candles are absent.
 const older=await get("(()=>{const fib=patternPrefs.fib;patternPrefs.fib=false;back=300;paint();const i=lastShown(),now=zonesAt(i),keep=[plotBars,series];const a=JSON.stringify(now);plotBars=technicals(series.slice(0,-300),'day',[]);series=series.slice(0,-300);back=0;patternSource=null;paint();const b=JSON.stringify(zonesAt(plotBars.length-1));[plotBars,series]=keep;patternPrefs.fib=fib;patternSource=null;back=0;paint();return {a,b,n:now.length}})()")
 assert(older.n>0);assert.equal(older.a,older.b,'Later candles never enter an older zone')
 await run("changeCharts(p=>{p.zones.on=false})")

 // ---- Scrolled back, everything described ends at the last visible candle. Later drawings stay saved.
 const ownBoard=await marks()
 await run("$('q').value='';const at=i=>plotBars.at(i).date,mk=(type,a,b,p,q)=>({type,a:{date:at(a),p},b:{date:at(b),p:q},color:'#ffffff'});board=[mk('Fibonacci',-400,-350,60,90),mk('Extension',-400,-301,50,70),mk('Fibonacci',-60,-59,150,203),mk('Fibonacci',-320,-100,55,95),mk('Buy-in',-5,-5,66.61,66.61),{...mk('Freehand',-310,-290,61,62),points:[-310,-300,-290].map(i=>({date:at(i),p:61}))}];saveBoard();back=300;paint();setPick({kind:'mark',index:0})")
 const six=await marks(),end=await get('plotBars.at(-301).date'),newest=await get('plotBars.at(-1).date'),dates=o=>(JSON.stringify(o).match(/\d{4}-\d\d-\d\d/g)||[]).filter(d=>d>end&&d!==newest)
 let past=await get('contextPanel()');assert.equal(past.chart.end,end);assert.equal(past.chart.historical,true);assert.equal(past.chart.latestCandle,newest)
 assert.deepEqual(past.marks.map(m=>m.number),[1,2],'An anchor on the last visible candle counts');assert.equal(past.marks[1].levels.length>0,true,'Extended levels of an earlier drawing stay')
 assert.deepEqual([past.chart.selected.number,past.chart.selected.date,past.chart.selected.levels.length],[1,end,7]);assert.deepEqual(dates(past),[],'No later date anywhere');assert.equal(past.patterns.asOf,end)
 assert(past.patterns.nearestDrawn.every(x=>/Drawing [12]\b/.test(x.label)),JSON.stringify(past.patterns.nearestDrawn));assert((await get("$('chartScope').textContent")).endsWith(' 2 drawings'))
 // The signals are those a chart ending that day would have shown.
 const twin=await get("(()=>{const i=lastShown(),d=patternsAt(i),alone=technicals(series.slice(0,-300),'day',[]),t=patternMath.analyze(alone,i,[]);return {a:JSON.stringify(d.events),b:JSON.stringify(t.events),n:t.events.length}})()");assert(twin.n>0);assert.equal(twin.a,twin.b)
 // A later drawing can be selected and seen, but not asked about here.
 await run("setPick({kind:'mark',index:2});askChart(chartPick)");past=await get('contextPanel()');assert(!past.chart.selected);assert.equal(await get("$('q').value"),'');assert((await get("$('hint').textContent")).includes('Scroll forward'));assert(await get('contextGrace().entryDate')>end)
 // The oldest drawing is selected and more than twenty newer ones are also valid. Hiding it removes it.
 await run("const m=board[0];board=[...board,...Array.from({length:24},(_,i)=>({type:'Horizontal',a:{...m.a,p:80+i},b:{...m.a,p:80+i},color:'#ffffff'}))];saveBoard();setPick({kind:'mark',index:0})")
 past=await get('contextPanel()');assert.equal(past.marks.length,20);assert.equal(past.chart.selected.number,1);assert.deepEqual(dates(past),[])
 await run('editMark(0,{hidden:true})');past=await get('contextPanel()');assert(!past.chart.selected&&!past.marks.some(m=>m.number===1));assert(!past.patterns.nearestDrawn.some(x=>/Drawing 1\b/.test(x.label)))
 await run('board='+JSON.stringify(six)+";saveBoard();setPick({kind:'mark',index:0});askChart(chartPick)");const oldAsk=await get("$('q').value");assert(oldAsk.includes('On '+end+' the close was'),oldAsk);assert(!oldAsk.includes(newest))
 // Back at the latest candle, the prepared question keeps its own date. Without it, today's chart returns.
 await run('back=0;paint()');past=await get('contextPanel()');assert.equal(past.chart.end,end);assert.deepEqual(past.marks.map(m=>m.number),[1,2]);assert.deepEqual(dates(past),[])
 const askedAlready=sent.length;await run("$('chat').requestSubmit()");await until(()=>sent.length>askedAlready,'No request');await until(()=>get('!chatBusy'))
 let asked=JSON.stringify(sent.at(-1));assert(asked.includes(end)&&asked.includes('75'));for(const leak of ['176.5','203','66.61'])assert(!new RegExp('[^\\d.]'+leak.replace('.','\\.')+'0?(?!\\d)').test(asked),leak+' reached the model')
 past=await get('contextPanel()');assert.equal(past.chart.end,newest);assert.equal(past.chart.historical,undefined);assert.equal(past.marks.length,6);assert.equal(past.patterns.asOf,newest)
 // A typed question while scrolled back is answered as of that candle.
 await run("back=300;paint();$('q').value='What does my Fibonacci drawing on this chart suggest?'");const typedAt=sent.length;await run("$('chat').requestSubmit()");await until(()=>sent.length>typedAt,'No request');await until(()=>get('!chatBusy'))
 asked=JSON.stringify(sent.at(-1));for(const leak of ['176.5','66.61'])assert(!asked.includes(leak),leak);const said=await get("$('messages').textContent");assert(said.includes('as it stood on '+end),said.slice(-600))
 assert.deepEqual(await marks(),six,'Saved drawings are unchanged');assert.deepEqual(await saved(),six)
 // Two four-hour candles on one date.
 await run("$('frame').value='fourHour';$('frame').onchange()");await until(()=>get("chartFrame==='fourHour'&&plotBars.length>400"))
 const pairOf=await get('(()=>{const i=plotBars.findIndex((b,i)=>i>300&&plotBars[i+1]?.date.slice(0,10)===b.date.slice(0,10));return [i,plotBars[i].date,plotBars[i+1].date]})()')
 await run("board=[{type:'Fibonacci',a:{date:plotBars[10].date,p:60},b:{date:"+JSON.stringify(pairOf[2])+",p:90},color:'#ffffff'}];saveBoard();back=plotBars.length-1-"+pairOf[0]+";paint();setPick({kind:'mark',index:0})")
 past=await get('contextPanel()');assert.deepEqual([past.chart.end,past.marks.length,!!past.chart.selected],[pairOf[1],0,false]);await run('back--;paint()');past=await get('contextPanel()');assert.deepEqual([past.chart.end,past.marks.length,!!past.chart.selected],[pairOf[2],1,true])
 await run("$('frame').value='day';$('frame').onchange()");await until(()=>get("chartFrame==='day'"));await run('board='+JSON.stringify(ownBoard)+";saveBoard();setPick(null);$('q').value='';back=0;paint()")

 // ---- Symbols stay apart. A new listing says what is missing.
 const demo=await marks();await run("choose('NEWB')");await until(()=>get("selected==='NEWB'&&plotBars.length===120"));assert.equal((await marks()).length,0);assert.equal(await get('chartPick'),null)
 await run("setStudy('ma200',true)");assert((await legend()).includes('SMA 200needs 200 candles'));assert(!await get("laneTags().some(t=>t.text.startsWith('SMA 200'))"));assert.equal((await get("contextPanel().chart.lines.find(l=>l.name==='SMA 200')")).price,null)
 await run("choose('DEMO')");await until(()=>get("selected==='DEMO'&&plotBars.length===1500"));assert.deepEqual(await marks(),demo)
 // Four-hour candles.
 await run("$('frame').value='fourHour';$('frame').onchange()");await until(()=>get("chartFrame==='fourHour'&&plotBars.length>400"));assert.equal(await get('barIndexOf(board[0].a.date)>=0'),true);assert.equal(await get("contextPanel().chart.interval"),'fourHour')
 await run("$('frame').value='day';$('frame').onchange()")

 // ---- Crowded labels at both widths and on a log scale
 await run("for(const k of ['ma20','ma50','ma200','ema9','ema21','ema50','ema200','vwap','bands'])setStudy(k,true)")
 for(const w of [1440,600])for(const log of [false,true]){
  await size(w,900);const r=await get(`(()=>{chartLog=${log};paint();const g=geometry,line=()=>{},tags=laneTags(),placed=paintLane(tags,{...g,line});return {placed:placed.map(t=>[t.at,t.h,t.y,g.y(t.price)]),hidden:$('labelMore').hidden?0:$('labelMore').querySelectorAll('li').length,total:tags.filter(t=>g.y(t.price)>=g.top-2&&g.y(t.price)<=g.base+2).length,plot:g.width/chart.clientWidth,right:Math.max(...tags.map(t=>g.width+11+widthOf(t)+10)),full:chart.clientWidth}})()`)
  assert.equal(r.placed.length+r.hidden,r.total,'Every price is on the chart or in the list');assert(r.right<=r.full+.5,'No label is cut off '+JSON.stringify([r.right,r.full]));assert(r.plot>.55,'Candles keep their room '+r.plot)
  for(let i=1;i<r.placed.length;i++)assert(r.placed[i][0]-r.placed[i-1][0]>=(r.placed[i][1]+r.placed[i-1][1])/2-.01,'Labels never overlap');for(const t of r.placed)near(t[2],t[3])
 }
 await run('chartLog=false;paint()');await size(1440,1000)

 // ---- Restart
 await run("await vaultFlush?.()").catch(()=>{});await delay(500);const state=await get('({tools:chartPrefs,marks:board,on:[...visible]})')
 await command('Page.reload');await delay(400);await open()
 assert.deepEqual(await get('({tools:chartPrefs,marks:board,on:[...visible]})'),state,'Settings and drawings survive a restart')
 assert.equal(await get("document.querySelector('[data-study=ma50]').textContent"),'SMA 34')
 // A drawing saved by an earlier version keeps its look.
 await run("board=[{type:'Fibonacci',a:board[0].a,b:board[0].b,color:'#f6c56a'}];saveBoard()");assert.deepEqual(await get("(()=>{const l=fibLook(board[0].style,'manual',board[0].color);return [l.opacity,l.dash,l.extend,l.side,l.level('50')]})()"),[100,'solid','full','left',{show:true,color:'#f6c56a',width:1}])
 assert.deepEqual(errors,[])
 console.log('Browser verified price labels, legend, settings, Fibonacci gestures, undo, locking, hidden drawings, prepared questions, zones, crowding and restart.')
}finally{socket?.close();chrome.kill();app.dashboard.close();app.dashboard.closeAllConnections()}
process.exit(0)
