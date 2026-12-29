const day=86400000
const date=ms=>new Date(ms).toISOString().slice(0,10)
const horizons=[7,30,90,365]
function reference(bars,at){
 const b=bars.findLast(x=>x.date<at.slice(0,10)&&Number.isFinite(x.c)&&x.c>0)
 if(!b||Date.parse(at)-Date.parse(b.date)>6*day)return null
 return {date:b.date,price:b.c}
}
export function paperPrediction(order,bars){
 const f=order.fill,anchor=reference(bars,f.at)
 if(!anchor)return null
 return {source:'paper',sourceId:order.t+'-'+f.at,model:order.version,created:f.at,date:f.asOf.slice(0,10),price:f.raw,anchor,
  due:date(Date.parse(f.at)+30*day),days:30,direction:'up',band:0,
  note:'Trend continuation test after a simulated buy. '+order.reason,
  invalidate:'A close below SMA 50 or an 8% decline challenges the entry. Score the day-30 price even if the trade closes earlier.'}
}
export async function forecast(ticker,days,data,model,ollama,now=()=>new Date().toISOString()){
 if(!/^[A-Z][A-Z0-9-]{0,12}$/.test(ticker)||!horizons.includes(days))throw Error('Select a ticker and horizon.')
 const start=now(),bars=data.value,anchor=reference(bars,start)
 if(!anchor||!(Date.parse(data.updated)>=Date.parse(anchor.date)+day))throw Error('Refresh the daily chart to get a completed reference close.')
 const recent=bars.filter(x=>x.date<=anchor.date)
 const b=recent.at(-1)
 if(recent.length<21||![b.ma50,b.rsi].every(Number.isFinite))throw Error('Insufficient daily history. Refresh this chart first.')
 const facts={ticker,days,close:anchor.price,date:anchor.date,sma50:b.ma50,sma200:b.ma200,rsi:b.rsi,change20:Math.round(10000*(b.c/recent.at(-21).c-1))/100}
 const result=await ollama('chat',{model,think:false,keep_alive:0,stream:false,format:'json',options:{num_ctx:4096,num_predict:350,temperature:0.1},messages:[
  {role:'system',content:'Make a testable price-only research forecast from the supplied daily data. First close on or after the horizon in calendar days versus reference close. Up above +2%, down below -2%, flat otherwise. Return only JSON {"direction":"up|down|flat","reason":"brief evidence and uncertainty","invalidate":"specific counter-signal to check"}. Choose one direction. No invented news, fundamentals, precision or trades. Keep each explanation under 220 characters.'},
  {role:'user',content:JSON.stringify(facts)}
 ]})
 let reply
 if(result.done_reason!=='length')try{reply=JSON.parse(result.message.content)}catch{}
 if(!['up','down','flat'].includes(reply?.direction)||![reply.reason,reply.invalidate].every(x=>typeof x==='string'&&x.trim()))throw Error('Local model returned an incomplete forecast. Try again.')
 const created=now()
 if(created.slice(0,10)!==start.slice(0,10))throw Error('The date changed during generation. Retry with the new day.')
 return {source:'model',model,created,...anchor,anchor,days,due:date(Date.parse(created)+days*day),band:2,direction:reply.direction,
  note:reply.reason.trim().slice(0,400),invalidate:reply.invalidate.trim().slice(0,260),facts}
}
export function validPrediction(d){
 if(d.source===undefined)return true
 return ['paper','model'].includes(d.source)&&typeof d.model==='string'&&typeof d.invalidate==='string'&&
 Number.isFinite(Date.parse(d.created))&&horizons.includes(d.days)&&d.due===date(Date.parse(d.created)+d.days*day)&&
 d.price>0&&Number.isFinite(d.anchor?.price)&&d.anchor.price>0&&typeof d.anchor.date==='string'&&d.anchor.date<d.created.slice(0,10)&&
 (d.source==='paper'?d.days===30&&d.band===0&&d.direction==='up'&&typeof d.sourceId==='string':
 d.band===2&&['up','down','flat'].includes(d.direction)&&d.date===d.anchor.date&&d.price===d.anchor.price)
}
