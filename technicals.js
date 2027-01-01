function candleKey(date,frame){
 if(frame==='fourHour')return date
 date=date.slice(0,10)
 if(frame==='month')return date.slice(0,7)
 if(frame!=='week')return date
 const d=new Date(date+'T00:00Z')
 d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7)
 return d.toISOString().slice(0,10)
}
function groupCandles(input,frame){
 const rows=[]
 for(const b of input){
  const key=candleKey(b.date,frame),p=rows.at(-1)
  if(p&&p.key===key){
   p.h=Math.max(p.h,b.h);p.l=Math.min(p.l,b.l);p.date=b.date;p.c=b.c;p.asOf=b.asOf
   p.v=p.v==null||b.v==null?null:p.v+b.v
  }else rows.push({key,...(frame==='fourHour'?{complete:b.complete}:{}),date:b.date,start:b.date,o:b.o,h:b.h,l:b.l,c:b.c,v:b.v,asOf:b.asOf})
 }
 return rows
}
function technicals(input,frame='day',benchmark=[]){
 const a=groupCandles(input,frame),ref=new Map(benchmark.map(b=>[b.date,b.c]))
 let up=0,down=0,atr=0,plus=0,minus=0,adx=0,obv=0
 const ema={},range=(i,n)=>a.slice(i-n+1,i+1)
 const mean=(list,key)=>list.reduce((sum,b)=>sum+b[key],0)/list.length
 const mid=list=>(Math.max(...list.map(b=>b.h))+Math.min(...list.map(b=>b.l)))/2
 const wilder=(old,val,k)=>k<=14?old+val/14:(old*13+val)/14
 function exponential(key,n,i,val){
  ema[key]=i<n?(ema[key]||0)+val/n:ema[key]+(val-ema[key])*2/(n+1)
  return i>=n-1?ema[key]:null
 }
 for(let i=0;i<a.length;i++){
  const b=a[i],p=a[i-1],c=b.c
  for(const n of [20,50,200])b['ma'+n]=i>=n-1?mean(range(i,n),'c'):null
  for(const n of [9,21,50,200])b['ema'+n]=exponential(n,n,i,c)
  const fast=exponential(12,12,i,c),slow=exponential(26,26,i,c)
  b.macd=slow==null?null:fast-slow
  b.signal=slow==null?null:exponential('signal',9,i-25,b.macd)
  b.macdHist=b.signal==null?null:b.macd-b.signal
  if(p){
   const ch=c-p.c,h=b.h-p.h,l=p.l-b.l
   up=wilder(up,Math.max(ch,0),i);down=wilder(down,Math.max(-ch,0),i)
   atr=wilder(atr,Math.max(b.h-b.l,Math.abs(b.h-p.c),Math.abs(b.l-p.c)),i)
   plus=wilder(plus,h>l&&h>0?h:0,i);minus=wilder(minus,l>h&&l>0?l:0,i)
   if(Number.isFinite(b.v))obv+=Math.sign(ch)*b.v
  }
  b.obv=obv
  if(i>=14){
   b.rsi=up+down?100*up/(up+down):50;b.atr=atr
   adx=wilder(adx,plus+minus?100*Math.abs(plus-minus)/(plus+minus):0,i-13)
   if(i>=27){
    b.adx=adx
    const vals=range(i,14).map(r=>r.rsi),low=Math.min(...vals),high=Math.max(...vals)
    if(high>low)b.stoch=100*(b.rsi-low)/(high-low)
   }
  }
  if(i>=19){
   const list=range(i,20),sd=Math.sqrt(list.reduce((s,r)=>s+(r.c-b.ma20)**2,0)/20)
   b.upper=b.ma20+2*sd;b.lower=b.ma20-2*sd
   if(b.ma20>0)b.bandWidth=400*sd/b.ma20
   if(sd>0)b.bandPct=100*(c-b.lower)/(4*sd)
   const vol=list.reduce((s,r)=>s+r.v,0)
   if(vol>0&&list.every(r=>Number.isFinite(r.v)))b.vwap=list.reduce((s,r)=>s+(r.h+r.l+r.c)*r.v/3,0)/vol
   if(i>=144){
    const widths=range(i,126).map(r=>r.bandWidth)
    b.tight=100*widths.filter(n=>n<b.bandWidth).length/126
   }
  }
  if(i>=20){
   const avg=mean(range(i-1,20),'v')
   if(avg>0&&b.v!=null)b.rvol=b.v/avg
   const old=a[i-20],r=ref.get(b.date),prior=ref.get(old.date)
   if(r>0&&prior>0)b.relative=100*(c/old.c-r/prior)
  }
  if(i>=8)b.tenkan=mid(range(i,9))
  if(i>=25)b.kijun=mid(range(i,26))
  if(i>=51)b.cloudA=(a[i-26].tenkan+a[i-26].kijun)/2
  if(i>=77)b.cloudB=mid(range(i-26,52))

 }
 return a
}
function techValues(a){
 const b=a.at(-1)
 if(!b)return {}
 const v={}
 const prev=a.at(-2)
 if(prev?.tight<=10&&prev.bandPct>=0&&prev.bandPct<=100&&b.bandWidth>prev.bandWidth&&(b.bandPct>100||b.bandPct<0))v.breakout=b.bandPct>100?'upper':'lower'
 for(const k of ['atr','adx','bandWidth','bandPct','tight','stoch','relative','obv'])v[k]=b[k]
 for(const k of ['ema9','ema21','ema50','ema200','vwap'])if(b[k]>0)v[k]=(b.c/b[k]-1)*100
 return v
}
function levelZones(bars,dist){
 const pivots=[]
 for(let i=2;i<bars.length-2;i++){
  const window=bars.slice(i-2,i+3)
  for(const k of ['l','h']){
   const p=bars[i][k]
   if(k==='l'?window.some(b=>b.l<p):window.some(b=>b.h>p))continue
   const near=pivots.find(v=>Math.abs(p-v.price)<=dist)
   if(near){near.price=(near.price*near.n+p)/(near.n+1);near.n++}
   else pivots.push({price:p,n:1})
  }
 }
 const last=bars.at(-1).c
 return [true,false].map(below=>pivots.filter(v=>(v.price<=last)===below).sort((a,b)=>b.n-a.n||Math.abs(a.price-last)-Math.abs(b.price-last))[0]).filter(Boolean)
}
if(typeof module!=='undefined')module.exports={technicals,candleKey,groupCandles}
