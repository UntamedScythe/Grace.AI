import assert from 'node:assert/strict'
import fs from 'node:fs'
// Chart arithmetic shared by the canvas, legend, alerts and Ask Grace. Invented prices with hand-worked results.
const code=['technicals','patterns','chart-levels'].map(n=>fs.readFileSync(n+'.js','utf8')).join('\n')
const {technicals,patternMath,drawnBy,markLevels,lineSettings,lineSeries,priceLines,priceDistance,fibLook,layoutLabels,snapCandle,priceZones,chartTools,priceLabel}=new Function(code+';return {drawnBy,technicals,patternMath,markLevels,lineSettings,lineSeries,priceLines,priceDistance,fibLook,layoutLabels,snapCandle,priceZones,chartTools,priceLabel}')()
const near=(a,b,why)=>assert(Math.abs(a-b)<1e-9,(why||'')+' '+a+' '+b)
const day=i=>new Date(Date.UTC(2025,0,i+1)).toISOString().slice(0,10)
const make=(n,close=i=>10+i)=>technicals(Array.from({length:n},(_,i)=>({date:day(i),v:100,o:close(i),h:close(i)+1,l:close(i)-1,c:close(i)})))

// Periods. 10, 11, 12 ... so an average of n closes sits (n-1)/2 below the last one.
const bars=make(120)
assert.deepEqual(lineSeries(bars,'SMA',3).slice(0,4),[null,null,11,12])
near(lineSeries(bars,'SMA',34).at(-1),129-16.5)
assert.equal(lineSeries(bars,'SMA',34)[32],null);near(lineSeries(bars,'SMA',34)[33],26.5)
// EMA 3 is seeded with the first three closes, then moves half way to each new close.
assert.deepEqual(lineSeries(make(6,i=>[10,20,30,40,20,20][i]),'EMA',3),[null,null,20,30,25,22.5])
// Standard periods are the very series that signals use.
for(const [kind,n,field] of [['SMA',20,'ma20'],['SMA',50,'ma50'],['EMA',21,'ema21'],['VWAP',20,'vwap']])assert.deepEqual(lineSeries(bars,kind,n),bars.map(b=>b[field]??null),field)
assert.equal(lineSeries(bars,'SMA',34),lineSeries(bars,'SMA',34),'One calculation per chart')
// Missing history stays missing. It never becomes zero.
assert(lineSeries(bars,'SMA',200).every(v=>v===null));assert(lineSeries(bars,'EMA',200).every(v=>v===null))

// A changed period renames the line and leaves the 50/200 signals alone.
const slot=lineSettings({ma50:{n:34,color:'#123456',width:3,opacity:40}},'ma50')
assert.deepEqual([slot.label,slot.n,slot.color,slot.width,slot.opacity],['SMA 34',34,'#123456',3,40])
assert.deepEqual(['ma20','ema200','vwap'].map(k=>lineSettings({},k).label),['SMA 20','EMA 200','VWAP 20'])
for(const bad of [{n:0},{n:401},{n:2.5},{n:'9'},{color:'red'},{color:'#12345g'},{width:9},{opacity:5},null,'x'])assert.deepEqual(lineSettings({ma50:bad},'ma50'),lineSettings({},'ma50'),JSON.stringify(bad))
assert.equal(lineSettings({vwap:{n:50}},'vwap').n,20,'Fixed study period')
const wave=make(260,i=>100+20*Math.sin(i/30)),before=JSON.stringify(patternMath.analyze(wave,259).events.filter(e=>e.family==='Cross'))
priceLines(wave,{ma50:{n:10},ma200:{n:15}},new Set(['ma50','ma200']));assert(JSON.parse(before).length>0);assert.equal(JSON.stringify(patternMath.analyze(wave,259).events.filter(e=>e.family==='Cross')),before)

// A drawing belongs to a past view only when all of its points do.
const spot=date=>({date,p:10}),pair=(a,b,more)=>({type:'Fibonacci',a:spot(a),b:spot(b),...more}),daily=[{date:'2025-01-01',key:'2025-01-01'},{date:'2025-10-02',key:'2025-10-02'}]
assert.equal(drawnBy(pair('2025-10-01','2025-10-02'),daily,0,'day'),false);assert.equal(drawnBy(pair('2025-10-01','2025-10-02'),daily,1,'day'),true)
assert.equal(drawnBy(pair('2024-12-01','2025-01-01'),daily,0,'day'),true,'The last candle counts')
assert.equal(drawnBy(pair('2024-12-01','2025-01-02'),daily,0,'day'),false);assert.equal(drawnBy(pair('2025-01-02','2024-12-01'),daily,0,'day'),false,'Either end can be the later one')
assert.equal(drawnBy(pair('2024-12-01','2024-12-02',{points:[spot('2024-12-01'),spot('2025-01-02')]}),daily,0,'day'),false,'Every freehand point counts')
assert.equal(drawnBy(pair('2024-12-01','2024-12-02'),daily,5,'day'),false);assert.equal(drawnBy({a:{p:1},b:{p:2}},daily,0,'day'),true,'Older saved drawings without dates')
const half=['2025-03-03 13:30','2025-03-04 09:30','2025-03-04 13:30'].map(date=>({date,key:date}))
assert.deepEqual([0,1,2].map(i=>drawnBy(pair('2025-03-03 09:30','2025-03-04 13:30'),half,i,'fourHour')),[false,false,true],'Two candles on one date are separate')
assert.deepEqual([0,1,2].map(i=>drawnBy(pair('2025-03-03 09:30','2025-03-04 09:30'),half,i,'fourHour')),[false,true,true])
assert.deepEqual([0,1,2].map(i=>drawnBy(pair('2025-03-03','2025-03-04'),half,i,'fourHour')),[false,false,true],'A daily anchor waits for the end of its session')
const weeks=technicals(Array.from({length:15},(_,i)=>({date:day(i+5),v:1,o:1,h:1,l:1,c:1})),'week',[])
assert.equal(drawnBy(pair(day(5),day(8)),weeks,0,'week'),true,'Same week');assert.equal(drawnBy(pair(day(5),day(13)),weeks,0,'week'),false)

// Lines in chart order. Bollinger adds three, and its middle is the SMA 20 series.
const lines=priceLines(bars,{},new Set(['bands','ma20','rsi']))
assert.deepEqual(lines.map(l=>l.label),['SMA 20','BB 20 upper','BB 20 middle','BB 20 lower'])
assert.equal(lines[2].series,lines[0].series);near(lines[2].values.at(-1),bars.at(-1).ma20);near(lines[1].values.at(-1),bars.at(-1).upper)

// Signed distance uses the line as the base.
near(priceDistance(110,100),10);near(priceDistance(90,100),-10);assert.equal(priceDistance(100,100),0)
for(const [c,v] of [[100,0],[100,-5],[100,null],[null,100],[100,NaN],[100,undefined]])assert.equal(priceDistance(c,v),null)
assert.deepEqual([1234.5,null,undefined,NaN].map(priceLabel),['1,234.50','—','—','—'])

// Manual levels. A retracement runs back from the end, an extension runs on from the start.
const a={date:day(1),p:100},b={date:day(9),p:120}
const at=(m,pct)=>markLevels(m).find(l=>l.pct===pct)?.price
near(at({type:'Fibonacci',a,b},'61.8'),107.64);near(at({type:'Fibonacci',a:b,b:a},'61.8'),112.36);near(at({type:'Extension',a,b},'161.8'),132.36)
assert.deepEqual(markLevels({type:'Fibonacci',a,b}).map(l=>l.pct),['0','23.6','38.2','50','61.8','78.6','100']);assert.deepEqual(markLevels({type:'Trend',a,b}),[])
const styled={type:'Fibonacci',a,b,style:{levels:{'23.6':{show:false},'78.6':{show:false}}}}
assert.equal(markLevels(styled).length,5)
assert(!patternMath.fib(bars,30,[],[styled]).some(f=>f.ratio==='23.6%'),'A level that is off is off in the checks too')
// An old drawing keeps its own color, thin full-width lines and left labels.
const old=fibLook(undefined,'manual','#f6c56a')
assert.deepEqual([old.opacity,old.dash,old.side,old.extend,old.size],[100,'solid','left','full',11]);assert.deepEqual(old.level('50'),{show:true,color:'#f6c56a',width:1})
const auto=fibLook({opacity:85,levels:{'61.8':{color:'#ffb52f',width:2.5,show:true}}},'auto')
assert.deepEqual([auto.opacity,auto.dash,auto.side],[85,'mixed','right']);assert.equal(auto.level('61.8').width,2.5);assert.equal(auto.level('23.6').color,'#4de5fa')
const odd=fibLook({opacity:3,dash:'zig',side:'up',extend:9,size:99,levels:{'50':{color:'x',width:7,show:'no'}}},'manual','#ffffff')
assert.deepEqual([odd.opacity,odd.dash,odd.side,odd.extend,odd.size],[100,'solid','left','full',11]);assert.deepEqual(odd.level('50'),{show:true,color:'#ffffff',width:1})
assert.deepEqual([10,100].map(o=>fibLook({opacity:o},'auto').opacity),[10,100]);assert.deepEqual([1,5].map(w=>fibLook({levels:{'0':{width:w}}},'auto').level('0').width),[1,5])

// Labels move the least they can, stay in order, stay inside and never overlap.
const tags=ys=>ys.map((y,i)=>({y,h:16,rank:i,i}))
const flat=layoutLabels(tags([50,100]),0,200);assert.deepEqual(flat.placed.map(t=>t.at),[50,100]);assert.equal(flat.hidden.length,0)
assert.deepEqual(layoutLabels(tags([100,100]),0,200).placed.map(t=>t.at),[92,108]);assert.deepEqual(layoutLabels(tags([100,101,99]),0,200).placed.map(t=>[t.i,t.at]),[[2,84],[0,100],[1,116]])
assert.deepEqual(layoutLabels(tags([2,3]),0,200).placed.map(t=>t.at),[8,24]);assert.deepEqual(layoutLabels(tags([199,200]),0,200).placed.map(t=>t.at),[176,192])
const crowd=layoutLabels(tags(Array(19).fill(100)),0,200);assert.equal(crowd.placed.length,12);assert.deepEqual(crowd.hidden.map(t=>t.i),[12,13,14,15,16,17,18],'The least important collapse first')
const mixed=layoutLabels([{y:40,h:22,rank:0},{y:41,h:14,rank:1},{y:42,h:16,rank:2}],0,80).placed
for(let i=1;i<mixed.length;i++)assert(mixed[i].at-mixed[i-1].at>=(mixed[i].h+mixed[i-1].h)/2-1e-9);assert.deepEqual(layoutLabels([],0,10),{placed:[],hidden:[]})
assert(crowd.placed.every(t=>t.y===100),'The true price position is kept')

// Snapping picks the closest high or low within reach, including the next candle.
const g={x:i=>i*10,y:p=>200-p},few=[{date:'a',h:110,l:90},{date:'b',h:150,l:95},{date:'c',h:112,l:60}]
assert.deepEqual(snapCandle(few,1,12,52,g),{date:'b',p:150});assert.deepEqual(snapCandle(few,1,18,138,g),{date:'c',p:60});assert.equal(snapCandle(few,1,10,75,g),null);assert.equal(snapCandle([],0,0,0,g),null)

// Zones. Tolerance is measured from the lowest price in the zone, and the boundary is included.
const level=(name,price,more={})=>({name,price,series:name,kind:'average',...more})
let z=priceZones([level('A',100),level('B',100.5),level('C',101.1)],{tolerance:.5,close:105})
assert.equal(z.length,1);assert.deepEqual([z[0].low,z[0].high,z[0].levels.map(l=>l.name).join()],[100,100.5,'A,B']);assert.equal(z[0].side,'support')
assert.equal(priceZones([level('A',100),level('B',100.51)],{tolerance:.5,close:105}).length,0);assert.equal(priceZones([level('A',100),level('B',101)],{tolerance:1,close:90})[0].side,'resistance')
assert.equal(priceZones([level('A',100),level('B',101)],{tolerance:1,close:100.4})[0].side,'at price')
// SMA 20 and the Bollinger middle are one input under two names. Alone they are not a zone.
assert.equal(priceZones([level('SMA 20',100,{series:'SMA:20'}),level('BB 20 middle',100,{series:'SMA:20'})],{tolerance:.5,close:105}).length,0)
z=priceZones([level('SMA 20',100,{series:'SMA:20'}),level('BB 20 middle',100,{series:'SMA:20'}),level('61.8% of the swing',100.2,{kind:'swing'})],{tolerance:.5,close:105})
assert.equal(z[0].levels.length,2);assert.deepEqual(z[0].levels[0].also,['BB 20 middle']);assert(!z[0].shared)
// The same closes under several averages are explained, and never scored.
z=priceZones([level('SMA 20',100,{slope:-1}),level('EMA 21',100.1,{slope:1}),level('SMA 50',100.2,{slope:-2})],{tolerance:.5,close:105})[0]
assert.match(z.shared,/same closing prices/);assert.deepEqual(z.conflicts,['SMA 20 and SMA 50 are falling','The averages here point both ways']);assert(!/score|confiden|probab/i.test(JSON.stringify(z)))
near(z.distance,100*(105/100.1-1));assert.deepEqual(priceZones([level('A',100),level('B',null),level('C',0),level('D',NaN)],{close:100}),[]);assert.deepEqual(priceZones([level('A',100),level('B',100.1)],{close:null}),[])
const shuffled=[level('C',101.4),level('A',100),level('D',101.5),level('B',100.3)];assert.deepEqual(priceZones(shuffled,{tolerance:.5,close:99}),priceZones([...shuffled].reverse(),{tolerance:.5,close:99}),'Input order does not matter')

// Saved settings. Anything unknown or damaged falls back, so an old profile opens unchanged.
const plain=chartTools(undefined)
assert.deepEqual(plain,{lines:{},fib:{},zones:{on:false,tolerance:.5},show:{labels:true,legend:true,marks:true},snap:true,on:null})
assert.deepEqual(chartTools({lines:'x',fib:[],zones:{on:'yes',tolerance:9},show:null,snap:0,on:'ma20',junk:1}),plain)
const kept=chartTools({lines:{ma20:{n:34}},fib:{manual:{opacity:50}},zones:{on:true,tolerance:1},show:{labels:false},snap:false,on:['ma20','nope']})
assert.deepEqual([kept.lines.ma20.n,kept.fib.manual.opacity,kept.zones.tolerance,kept.show,kept.snap,kept.on],[34,50,1,{labels:false,legend:true,marks:true},false,['ma20','nope']])
console.log('Line periods, distances, Fibonacci styles, label layout, snapping, zones and saved chart settings passed')
