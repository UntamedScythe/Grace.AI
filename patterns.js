// A drawn Fibonacci's levels. The chart, alerts, pattern checks and Ask Grace all use this list.
const fibRatios={Fibonacci:[0,.236,.382,.5,.618,.786,1],Extension:[1,1.272,1.618,2,2.618]}
const retracePrice=(from,to,r)=>to.p+r*(from.p-to.p)
// The golden pocket lies between the 61.8% and 65% retracements. The lower price comes first, whichever way the swing runs.
const pocketPrices=(from,to)=>[.618,.65].map(r=>retracePrice(from,to,r)).sort((a,b)=>a-b)
function markLevels(m){
 return (fibRatios[m.type]||[]).map(r=>({r,pct:String(+(100*r).toFixed(1)),price:m.type==='Fibonacci'?retracePrice(m.a,m.b,r):m.a.p+r*(m.b.p-m.a.p)})).filter(l=>m.style?.levels?.[l.pct]?.show!==false)
}
// All indices refer to the input series. "known" is the earliest confirming bar.
function patternEngine(){
 const fmt=n=>Number(n.toFixed(4)).toString(),pct=n=>Number((n*100).toFixed(1))+'%'
 function shapes(a,i){
  const b=a[i],p=a[i-1],q=a[i-2],out=[]
  if(!b||b.h<=b.l)return out
  const body=x=>Math.abs(x.c-x.o),hi=x=>Math.max(x.o,x.c),lo=x=>Math.min(x.o,x.c)
  const trend=n=>{const end=a[i-n],start=a[i-n-4];return start&&end?Math.sign(end.c-start.c):0}
  const t=trend(1),r=b.h-b.l,d=body(b),u=b.h-hi(b),l=lo(b)-b.l
  const add=(name,dir,why,n=1)=>out.push({name,dir,why,start:i-n+1,at:i,family:'Candle'})
  const side=Math.sign(b.c-b.o)
  if(d<=r*.1){
   if(l>=r*.7&&u<=r*.1)add('Dragonfly Doji',0,'Open and close near the high with a long lower wick.')
   else if(u>=r*.7&&l<=r*.1)add('Gravestone Doji',0,'Open and close near the low with a long upper wick.')
   else add('Doji',0,'Open and close differ by at most 10% of the full range.')
  }else if(t&&l>=2*d&&u<=.15*r){
   add(t<0?'Hammer':'Hanging Man',-t,(t<0?'Following a decline':'Following a rise')+', the lower wick is at least twice the body and the close is near the top.')
  }else if(t&&u>=2*d&&l<=.15*r){
   add(t<0?'Inverted Hammer':'Shooting Star',-t,(t<0?'Following a decline':'Following a rise')+', the upper wick is at least twice the body with little lower wick.')
  }else if(d<=.3*r&&u>=.25*r&&l>=.25*r)add('Spinning Top',0,'A small body between two long wicks suggests indecision.')
  else if(d>=.95*r)add('Marubozu',side,'The body covers at least 95% of the range.')
  if(!p)return out
  if(b.h<p.h&&b.l>p.l)add('Inside Bar',0,'The entire range is inside the prior bar.',2)
  if(b.h>p.h&&b.l<p.l)add('Outside Bar',0,'The range extends beyond both prior extremes.',2)
  const dir=trend(2),prev=Math.sign(p.c-p.o)
  if(dir&&prev===dir&&side===-dir){
   const prefix=side>0?'Bullish ':'Bearish '
   if(hi(b)>=hi(p)&&lo(b)<=lo(p)&&d>body(p))add(prefix+'Engulfing',side,'After a '+(dir>0?'rise':'decline')+', the opposite body covers the prior body. Wicks need not overlap.',2)
   else if(hi(b)<hi(p)&&lo(b)>lo(p))add(prefix+'Harami',side,'The smaller opposite body sits inside the previous body after a directional move.',2)
   else if(side*(b.c-(p.o+p.c)/2)>0&&side*(b.c-p.o)<0&&side*(b.o-p.c)<0)add(side>0?'Piercing Line':'Dark Cloud Cover',side,'A gap past the previous close reversed through the midpoint of the prior body.',2)
   if(Math.abs(side>0?b.l-p.l:b.h-p.h)<=Math.max(.001*b.c,.05*r))add(side>0?'Tweezer Bottom':'Tweezer Top',side,'Two adjacent candles tested nearly the same extreme and closed in opposite directions.',2)
  }
  if(!q||!side||trend(3)!==-side)return out
  if((q.c-q.o)*side<0&&body(q)>=(q.h-q.l)*.55&&body(p)<=body(q)*.4&&side*(b.c-(q.c+q.o)/2)>0&&side*(p.c-(q.c+q.o)/2)<0)
   add(side>0?'Morning Star':'Evening Star',side,'A strong first body, a small pause and a reversal through the first midpoint. Gaps optional.',3)
  if([q,p,b].every(x=>(x.c-x.o)*side>=(x.h-x.l)*.55&&body(x)>0)&&[ [q,p],[p,b] ].every(([x,y])=>(y.c-x.c)*side>0&&y.o>=lo(x)&&y.o<=hi(x)))
   add(side>0?'Three White Soldiers':'Three Black Crows',side,'Three strong bodies close progressively further in the same direction, each opening within the previous body.',3)
  return out
 }
 function pivot(a,i,field,end){
  if(i<2)return false
  const sign=field==='h'?1:-1
  for(let j=i-2;j<=Math.min(i+2,end);j++)if(j!==i&&(a[j][field]-a[i][field])*sign>=0)return false
  return true
 }
 function divergence(a,first,last,field){
  const b=a[last],p=a[first],bull=field==='l'
  if(!p||last-first<3||last-first>60||![b.rsi,p.rsi].every(Number.isFinite))return
  const price=b[field]-p[field],mom=b.rsi-p.rsi
  if(price*mom>=0||Math.abs(mom)<2)return
  const hidden=bull?price>0:price<0
  return {family:'RSI',name:(hidden?'Hidden ':'Regular ')+(bull?'bullish':'bearish')+' divergence',dir:bull?1:-1,hidden,field,start:first,at:last,
   why:(bull?'Lows':'Highs')+' '+fmt(p[field])+' → '+fmt(b[field])+', RSI '+fmt(p.rsi)+' → '+fmt(b.rsi)+'. '+(hidden?'Possible trend continuation. Check the wider trend.':'Momentum disagrees with price. A reversal is possible.')}
 }
 function averageEvents(a,i){
  const b=a[i],p=a[i-1],out=[]
  if(!p||![b.ma50,b.ma200,p.ma50,p.ma200].every(x=>x>0))return out
  const prior=p.ma50/p.ma200-1,gap=b.ma50/b.ma200-1
  const add=(name,dir,why)=>out.push({family:'Cross',at:i,start:i-1,name,dir,why})
  if(prior<=0&&gap>0||prior>=0&&gap<0){
   const dir=Math.sign(gap)
   add(dir>0?'Golden cross':'Death cross',dir,'SMA 50 crossed '+(dir>0?'above':'below')+' SMA 200. Current averages '+fmt(b.ma50)+' and '+fmt(b.ma200)+'.')
   for(let j=i-2;j>=Math.max(0,i-10)&&a[j].ma200>0;j--){
    if((a[j].ma50-a[j].ma200)*dir>0){add(dir>0?'Failed death cross':'Failed golden cross',dir,'The opposite crossover reversed within 10 bars.');break}
   }
  }else if(Math.abs(gap)<=.02&&Math.abs(gap)<Math.abs(prior)&&gap*prior>0)
   add(gap<0?'Approaching golden cross':'Approaching death cross',gap<0?1:-1,'The SMA gap narrowed to '+pct(Math.abs(gap))+'. The lines have not crossed.')
  if(p.c<=p.ma200&&b.c>b.ma200)add('Reclaimed SMA 200',1,'Close moved above the 200-bar average.')
  if(p.c>=p.ma200&&b.c<b.ma200)add('Lost SMA 200',-1,'Close moved below the 200-bar average.')
  return out
 }
 // Widest ordered pair of opposite confirmed pivots inside the calendar window.
 function major(a,i,pivots,days){
  if(!a[i])return []
  const cutoff=Date.parse(a[i].date.slice(0,10))-days*86400000
  let best=[],distance=0,j=0,low,high
  for(const end of pivots){
   if(end.i+2>=i)break
   while(j<pivots.length&&pivots[j].i<end.i-1){
    const p=pivots[j++]
    if(Date.parse(p.date.slice(0,10))<cutoff)continue
    if(p.field==='l'&&(!low||p.p<=low.p))low=p
    if(p.field==='h'&&(!high||p.p>=high.p))high=p
   }
   const from=end.field==='h'?low:high
   if(!from)continue
   const move=(end.p-from.p)*(end.field==='h'?1:-1)
   if(move>0&&move>=distance){distance=move;best=[from,end]}
  }
  return best
 }
 function fib(a,i,pivots,drawings=[]){
  const b=a[i],list=[]
  if(!b)return list
  function levels(label,from,to,ratios,extension,source){
   if(![from.p,to.p].every(x=>Number.isFinite(x)&&x>0)||from.p===to.p)return
   const delta=to.p-from.p
   for(const r of ratios){
    const price=extension?from.p+delta*r:to.p-delta*r
    if(price<=0)continue
    const pad=Math.max(.0025*price,.2*(a[i-1]?.atr||0)),p=a[i-1]?.c
    const near=Math.abs(b.c-price)<=pad,touch=b.l<=price+pad&&b.h>=price-pad
    const cross=p>price&&b.c<price?-1:p<price&&b.c>price?1:0
    const dir=cross||(touch&&!near?Math.sign(b.c-price):0)
    const check=cross?(cross>0?'Crossed above':'Crossed below'):near?'Near level':touch?(dir>0?'Tested and closed above':'Tested and closed below'):b.c>price?'Below price':'Above price'
    list.push({source,label,from,to,price,ratio:pct(r),kind:extension?'Extension':'Retracement',pad,near,touch,dir,check,distance:100*(b.c/price-1)})
   }
  }
  const end=pivots.at(-1),start=end&&pivots.findLast(p=>p.field!==end.field&&p.i<end.i-1&&(end.p-p.p)*(end.field==='h'?1:-1)>0)
  if(start){
   levels('Auto',start,end,[.236,.382,.5,.618,.786],false,'auto')
   levels('Auto',start,end,[1.272,1.618,2,2.618],true,'auto')
  }
  drawings.forEach((m,j)=>{
   if(!fibRatios[m.type]||m.a.date>b.date||m.b.date>b.date)return
   levels('Drawing '+(j+1),m.a,m.b,markLevels(m).map(l=>l.r),m.type==='Extension','manual')
  })
  return list.sort((x,y)=>Math.abs(x.distance)-Math.abs(y.distance))
 }
 function analyze(a,closed,drawings=[]){
  const events=[],pivots=[],latest={},last=a.length-1
  function add(e,known=e.at){
   const developing=known>closed
   events.push({...e,known,developing,atDate:a[e.at].date,knownDate:developing?null:a[known].date})
  }
  for(let i=0;i<=last;i++){
   for(const e of shapes(a,i))add(e)
   for(const e of averageEvents(a,i))add(e)
   for(const field of ['l','h']){
    if(!pivot(a,i,field,last))continue
    const e=divergence(a,latest[field],i,field)
    if(e)add(e,i+2)
    if(i+2<=closed){
     latest[field]=i
     pivots.push({field,p:a[i][field],i,date:a[i].date,confirmed:a[i+2].date})
    }
   }
  }
  function check(i){
   const anchors=pivots.filter(p=>p.i+2<i)
   return fib(a,i,anchors,drawings)
  }
  const levels=check(last)
  return {events,pivots,levels,confirmed:closed===last?levels:check(closed)}
 }
 function notices(a,closed,frame,drawings=[]){
  if(closed<1)return []
  const {events,confirmed}=analyze(a,closed,drawings)
  const b=a[closed],fresh=events.filter(e=>!e.developing&&e.known===closed)
  const out=[]
  for(const dir of [1,-1]){
   const picks=fresh.filter(e=>e.dir===dir&&!e.name.startsWith('Approaching'))
   const cross=picks.some(e=>['Golden cross','Death cross'].includes(e.name))
   const families=new Set(picks.map(e=>e.family))
   const fibHit=confirmed.find(f=>f.dir===dir&&f.touch&&!f.near)
   if(fibHit)families.add('Fib')
   if(b.rvol>=2&&Math.sign(b.c-b.o)===dir)families.add('Volume')
   if(!cross&&(!picks.length||families.size<2))continue
   const reasons=picks.map(e=>e.name)
   if(fibHit)reasons.push(fibHit.label+' '+fibHit.ratio+' '+fibHit.kind+' '+fmt(fibHit.price)+' · '+fibHit.check)
   if(families.has('Volume'))reasons.push(fmt(b.rvol)+'× volume')
   out.push({date:b.date,frame,dir,text:(frame==='week'?'Weekly':frame==='minute'?'1 min':'Daily')+' · '+reasons.join(' · ')})
  }
  return out
 }
 return {shapes,pivot,divergence,averageEvents,major,fib,analyze,notices}
}
const patternMath=patternEngine()
if(typeof module!=='undefined')module.exports={markLevels,pocketPrices,patternMath}
