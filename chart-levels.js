// Prices on the chart and how they look. No page access, so the canvas, legend, zones and Ask Grace read one result.
const chartLines={
 ma20:{kind:'SMA',n:20,color:'#72c8ff'},ma50:{kind:'SMA',n:50,color:'#f5bd71'},ma200:{kind:'SMA',n:200,color:'#cf9cff'},
 ema9:{kind:'EMA',n:9,color:'#72e1a1'},ema21:{kind:'EMA',n:21,color:'#f99e66'},ema50:{kind:'EMA',n:50,color:'#a88aff'},ema200:{kind:'EMA',n:200,color:'#ffc3df'},
 vwap:{kind:'VWAP',n:20,color:'#ffee80',fixed:true},bands:{kind:'BB',n:20,color:'#58c6bd',fixed:true},rsi:{kind:'RSI',n:14,color:'#ad9aff',fixed:true,pane:true}
}
const fibPalette=[
 [0,'#d6e3ef',1.5],[23.6,'#4de5fa',1.5],[38.2,'#c8a7ff',1.5],
 [50,'#fff177',2],[61.8,'#ffb52f',2.5],[78.6,'#b781ff',2],[100,'#d6e3ef',1.5],
 [127.2,'#ff86cf',2],[161.8,'#ff55ac',2],[200,'#eb91ce',1.5],[261.8,'#d67abb',1.5]
]
const lineWidths=[1,1.5,2,2.5,3,4,5],labelSizes=[10,11,12,14,16],zoneTolerances=[.1,.25,.5,.75,1,1.5,2],maxPeriod=400
const isColor=v=>typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v),isObject=v=>!!v&&typeof v==='object'&&!Array.isArray(v)
const inRange=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi
const priceLabel=v=>Number.isFinite(v)?v.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}):'—'

function lineSettings(saved,key){
 const base=chartLines[key],own=isObject(saved?.[key])?saved[key]:{}
 const n=!base.fixed&&inRange(own.n,2,maxPeriod)?own.n:base.n
 return {key,kind:base.kind,n,label:base.kind+' '+n,color:isColor(own.color)?own.color:base.color,width:lineWidths.includes(own.width)?own.width:1.5,opacity:inRange(own.opacity,10,100)?own.opacity:100}
}
// Calculated once per set of candles. Standard periods return the numbers the signals already use.
const seriesCache=new WeakMap()
function lineSeries(bars,kind,n){
 let known=seriesCache.get(bars)
 if(!known)seriesCache.set(bars,known=new Map())
 const id=kind+':'+n
 if(known.has(id))return known.get(id)
 const field=kind==='VWAP'?'vwap':kind==='SMA'&&[20,50,200].includes(n)?'ma'+n:kind==='EMA'&&[9,21,50,200].includes(n)?'ema'+n:null
 let sum=0,last=0
 const out=bars.map((b,i)=>{
  if(field)return b[field]??null
  if(kind==='SMA'){
   if(i<n-1)return null
   let total=0
   for(let j=i-n+1;j<=i;j++)total+=bars[j].c
   return total/n
  }
  if(i<n)sum+=b.c
  last=i<n-1?0:i===n-1?sum/n:last+(b.c-last)*2/(n+1)
  return i<n-1?null:last
 })
 known.set(id,out);return out
}
// `series` names the numbers behind a line. Two lines with one series are one input.
function priceLines(bars,saved,visible){
 const out=[]
 for(const key of Object.keys(chartLines)){
  if(!visible.has(key)||chartLines[key].pane)continue
  const s=lineSettings(saved,key)
  if(key!=='bands')out.push({...s,id:key,series:s.kind+':'+s.n,values:lineSeries(bars,s.kind,s.n)})
  else for(const [part,field] of [['upper','upper'],['middle','ma20'],['lower','lower']])out.push({...s,id:key+'.'+part,label:'BB 20 '+part,series:part==='middle'?'SMA:20':'BB:20:'+part,values:bandSeries(bars,field),...(part==='middle'&&{color:mixColor(s.color)})})
 }
 return out
}
function bandSeries(bars,field){
 if(field==='ma20')return lineSeries(bars,'SMA',20)
 let known=seriesCache.get(bars)
 if(!known)seriesCache.set(bars,known=new Map())
 if(!known.has(field))known.set(field,bars.map(b=>b[field]??null))
 return known.get(field)
}
// The middle band is a quieter tint of the outer bands.
const mixColor=c=>'#'+[1,3,5].map((i,k)=>Math.round(parseInt(c.slice(i,i+2),16)*.55+[0x8d,0xa9,0xcf][k]*.45).toString(16).padStart(2,'0')).join('')
function priceDistance(close,value){return Number.isFinite(close)&&Number.isFinite(value)&&value>0?100*(close/value-1):null}

// Whether every point of a drawing belongs to candle i or an earlier one. A view of the past must not use a drawing made with later candles.
function drawnBy(mark,bars,i,frame){
 const bar=bars[i]
 if(!bar)return false
 const later=p=>{
  if(!p?.date)return false
  if(frame!=='fourHour')return candleKey(p.date,frame)>bar.key
  if(p.date.length>10)return p.date>bar.date
  // A daily anchor does not say when in the session it formed, so it waits for the last candle of its date.
  const day=bar.date.slice(0,10)
  return p.date>day||p.date===day&&!!bars[i+1]?.date.startsWith(day)
 }
 return ![mark.a,mark.b,...(mark.points||[])].some(later)
}

// The look of a set of Fibonacci lines. `level` gives one level's own style.
function fibLook(saved,kind,ink='#f6c56a'){
 const s=isObject(saved)?saved:{},auto=kind==='auto',pick=(v,list,other)=>list.includes(v)?v:other
 const levels=isObject(s.levels)?s.levels:{},colored=auto||s.palette===true
 return {opacity:inRange(s.opacity,10,100)?s.opacity:auto?85:100,
  dash:pick(s.dash,['solid','dashed','dotted',...(auto?['mixed']:[])],auto?'mixed':'solid'),
  side:pick(s.side,['left','right','off'],auto?'right':'left'),
  extend:pick(s.extend,['full','right','swing'],'full'),
  size:pick(s.size,labelSizes,auto?12:11),palette:colored,
  level(pct){
   const own=isObject(levels[pct])?levels[pct]:{},[,color,width]=fibPalette.find(p=>String(p[0])===pct)||[0,ink,1]
   return {show:own.show!==false,color:isColor(own.color)?own.color:colored?color:ink,width:lineWidths.includes(own.width)?own.width:auto?width:1}
  }}
}
function dashFor(look,pct){
 if(look.dash==='solid')return []
 if(look.dash==='dashed')return [7,5]
 if(look.dash==='dotted')return [2,4]
 return +pct>100?[9,5]:['50','61.8'].includes(pct)?[]:[5,3]
}

// Place labels as close to their prices as possible, in price order, without overlap. The least important collapse first.
function layoutLabels(items,top,bottom){
 const keep=[],hidden=[]
 let room=bottom-top
 for(const t of [...items].sort((a,b)=>a.rank-b.rank)){
  if(t.h<=room){keep.push({...t});room-=t.h}else hidden.push(t)
 }
 if(!keep.length)return {placed:[],hidden}
 keep.sort((a,b)=>a.y-b.y||a.rank-b.rank)
 const offsets=[],blocks=[]
 keep.forEach((t,i)=>{
  offsets.push(i?offsets[i-1]+(keep[i-1].h+t.h)/2:0)
  blocks.push({sum:t.y-offsets[i],n:1})
  while(blocks.length>1&&blocks.at(-2).sum/blocks.at(-2).n>blocks.at(-1).sum/blocks.at(-1).n){const b=blocks.pop();blocks.at(-1).sum+=b.sum;blocks.at(-1).n+=b.n}
 })
 const first=top+keep[0].h/2,end=bottom-keep.at(-1).h/2-offsets.at(-1)
 let i=0
 for(const b of blocks)for(let k=0;k<b.n;k++,i++)keep[i].at=Math.max(first,Math.min(end,b.sum/b.n))+offsets[i]
 return {placed:keep,hidden}
}
function snapCandle(bars,index,px,py,{x,y},reach=10){
 let best=null,near=reach
 for(let i=Math.max(0,index-1);i<=Math.min(bars.length-1,index+1);i++)for(const k of ['h','l']){
  const d=Math.hypot(x(i)-px,y(bars[i][k])-py)
  if(d<=near){near=d;best={date:bars[i].date,p:bars[i][k]}}
 }
 return best
}

// Price zones. Sorted by price, a zone takes every level within `tolerance` percent of its lowest price.
// One series under two names counts once. There is no score, because averages of the same closes always sit close together.
function priceZones(levels,{tolerance=.5,close}={}){
 if(!Number.isFinite(close))return []
 const unique=new Map()
 for(const l of [...levels].filter(l=>Number.isFinite(l.price)&&l.price>0).sort((a,b)=>a.price-b.price||(a.name<b.name?-1:1))){
  const key=l.series??l.name,same=unique.get(key)
  if(same){if(same.name!==l.name&&!same.also.includes(l.name))same.also.push(l.name)}
  else unique.set(key,{...l,also:[]})
 }
 // The plain average keeps its own name when a band shares it.
 for(const l of unique.values()){const i=l.also.findIndex(n=>/^(?:SMA|EMA) /.test(n));if(i>=0&&/^BB /.test(l.name))[l.name,l.also[i]]=[l.also[i],l.name]}
 const zones=[],list=[...unique.values()]
 for(let i=0;i<list.length;){
  const low=list[i].price
  let j=i+1
  while(j<list.length&&list[j].price<=low*(1+tolerance/100)*(1+1e-12))j++
  if(j-i>1)zones.push(describeZone(list.slice(i,j),close))
  i=j
 }
 return zones
}
function describeZone(levels,close){
 const low=levels[0].price,high=levels.at(-1).price,middle=(low+high)/2
 const side=close>high?'support':close<low?'resistance':'at price'
 const averages=levels.filter(l=>l.kind==='average'),names=list=>list.length>1?list.slice(0,-1).map(l=>l.name).join(', ')+' and '+list.at(-1).name:list[0].name
 const falling=averages.filter(l=>l.slope<0),rising=averages.filter(l=>l.slope>0),conflicts=[],against=side==='support'?falling:side==='resistance'?rising:[]
 if(against.length)conflicts.push(names(against)+(against.length>1?' are ':' is ')+(side==='support'?'falling':'rising'))
 if(falling.length&&rising.length)conflicts.push('The averages here point both ways')
 const shared=averages.length>1?names(averages)+' use the same closing prices, so their agreement is not independent evidence.':''
 return {low,high,side,distance:priceDistance(close,middle),levels:levels.map(({name,price,also,kind})=>({name,price,kind,...(also.length&&{also})})),conflicts,...(shared&&{shared})}
}

// Saved settings, with anything missing, unknown or damaged replaced by the default.
function chartTools(saved){
 const s=isObject(saved)?saved:{},flag=(v,other)=>typeof v==='boolean'?v:other,part=k=>isObject(s[k])?s[k]:{}
 const lines={},fib={}
 for(const k of Object.keys(chartLines))if(isObject(part('lines')[k]))lines[k]={...part('lines')[k]}
 for(const k of ['manual','auto'])if(isObject(part('fib')[k]))fib[k]=structuredClone(part('fib')[k])
 return {lines,fib,zones:{on:flag(part('zones').on,false),tolerance:zoneTolerances.includes(part('zones').tolerance)?s.zones.tolerance:.5},
  show:{labels:flag(part('show').labels,true),legend:flag(part('show').legend,true),marks:flag(part('show').marks,true)},
  snap:flag(s.snap,true),on:Array.isArray(s.on)&&s.on.every(k=>typeof k==='string')?[...s.on]:null}
}
