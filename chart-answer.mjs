// Chart questions that arithmetic can settle: the golden pocket of a drawing or swing, and signals named on their own timeframe.
// Prices come from the chart's own formulas and saved candles. No model or network is involved, and a reading that cannot be made is named.
import chartMath from './patterns.js'
import candles from './technicals.js'
const {pocketPrices,patternMath}=chartMath,{technicals,candleKey}=candles

const usd=v=>'$'+Math.abs(v).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:v<1?4:2}),list=l=>l.length<2?l[0]||'':l.slice(0,-1).join(', ')+' and '+l.at(-1)
export const frameNames={fourHour:'four-hour',day:'daily',week:'weekly',month:'monthly'}
export const pocketWords=/(?<!\bout of )\bthe pocket\b(?! of\b)|\bgolden[- ](?:pocket|zone|ratio (?:zone|area|pocket))s?\b|\b(?:0?\.618|61\.8\s?%?)\s*(?:to|and|[-–])\s*(?:0?\.65|65\s?%?)/i
const edgeWords=/\b(?:upper|top|high(?:er)?|lower|bottom|low)\b[^?]{0,12}\b(?:limits?|bounds?|edges?|ends?|prices?|side|boundar(?:y|ies))\b/i
const turnWords=/\b(?:revers\w*|turn(?:s|ing)? (?:around|up|down)|bounce\w*|bottom(?:ed|ing)? out|mean\w*|confirm\w*|invalidat\w*|hold|support)\b/i
const frames=[['fourHour',/\b(?:4|four)[- ]?(?:hours?|hr|h)\b/gi],['day',/\bdaily\b|\b(?:1|one)[- ]?day\b(?! (?:move|change))/gi],['week',/\bweekly\b/gi],['month',/\bmonthly\b/gi]]
const signals=[['divergence',/\bdivergences?\b/gi],['midline',/\bbollinger\b[^,.;?]{0,14}\b(?:mid(?:dle)?[- ]?(?:line|band)?|basis|centre|center)\b|\b(?:mid(?:dle)?|center|centre)[- ]?(?:line|band)\b/gi],['bands',/\b(?:upper|lower) (?:bollinger )?bands?\b|\bbollinger(?: bands?)?\b/gi],['trend',/\b(?:up|down)?trend(?:ing)?\b/gi],['rsi',/\brsi\b/gi],['macd',/\bmacd\b/gi],['average',/\b(\d{2,3})[- ](?:(?:day|week|month|period|bar)s?[- ])?(?:simple |exponential )?(?:moving )?averages?\b|\b[SE]MA ?(\d{2,3})\b/gi]]
const horizon=/\b(?:long[- ]term|short[- ]term|swing trade|invest(?:ment|ing)?|day trade|trade (?:setup|or)|a trade)\b/i

// Which signal the question names on which timeframe. A signal takes the timeframe beside it, and the open chart's when none is named.
export function readRequests(question,open='day'){
 const at=frames.flatMap(([frame,re])=>[...question.matchAll(re)].map(m=>({frame,start:m.index,end:m.index+m[0].length}))).sort((a,b)=>a.start-b.start),out=[],taken=[]
 for(const [signal,re] of signals)for(const m of question.matchAll(re)){
  const start=m.index,end=start+m[0].length;if(taken.some(([a,b])=>start<b&&end>a))continue;taken.push([start,end])
  const cuts=[0,...[...question.matchAll(/[,;.?!]|\b(?:while|but|and (?:the|is|on))\b/gi)].map(x=>x.index),question.length],i=cuts.findLastIndex(c=>c<=start),near=at.filter(f=>f.start>=cuts[i]&&f.start<(cuts[i+1]??question.length))
  const before=near.filter(f=>f.end<=start).at(-1),after=near.find(f=>f.start>=end),pick=before&&(!after||start-before.end<=after.start-end)?before:after||at.filter(f=>f.end<=start).at(-1)
  out.push({signal,frame:pick?.frame||open,named:!!pick,start,...(signal==='average'&&!pick&&/\b(?:day|week|month)/i.test(m[0])&&{frame:m[0].match(/day|week|month/i)[0].toLowerCase(),named:true}),...(signal==='average'&&{n:Number(m[1]||m[2]),kind:/^EMA/i.test(m[0])||/exponential/i.test(m[0])?'ema':'ma'})})
 }
 // "Up on the daily and weekly" names two timeframes for one signal. One that belongs to another signal stays with it.
 for(const r of [...out]){
  const i=at.findIndex(f=>f.frame===r.frame&&r.named&&!r.shared&&(Math.abs(f.start-r.start)<60));if(i<0)continue
  for(const step of [1,-1])for(let j=i+step;at[j];j+=step){
   const [a,b]=step>0?[at[j-1],at[j]]:[at[j],at[j+1]];if(!/^\s*(?:,|\/|&|and|or|,\s*and)\s*(?:on )?(?:the )?$/i.test(question.slice(a.end,b.start))||out.some(o=>o.signal!==r.signal&&o.frame===at[j].frame))break
   out.push({...r,frame:at[j].frame,shared:true})
  }
 }
 return out.sort((a,b)=>a.start-b.start).filter((r,i,a)=>a.findIndex(x=>x.signal===r.signal&&x.frame===r.frame&&x.n===r.n)===i)
}

// ---- The golden pocket
const describe=m=>(m.type||'Fibonacci')+' drawing '+m.number+', from '+usd(m.from.p)+' on '+m.from.date.slice(0,10)+' to '+usd(m.to.p)+' on '+m.to.date.slice(0,10)
const anchorsOk=s=>[s?.from?.p,s?.to?.p].every(v=>Number.isFinite(v)&&v>0)&&s.from.p!==s.to.p
// The selected drawing wins. Then the only drawing, then the swing on the chart. Two drawings without a choice are a question for the user.
export function pocketSource(question,rows){
 const f=rows.chart?.selected,chosen=f?.kind==='drawing'&&f.type==='Fibonacci'&&{number:f.number,type:f.type,from:{p:f.from?.price,date:String(f.from?.date||'')},to:{p:f.to?.price,date:String(f.to?.date||'')},by:'selected'}
 const drawn=(rows.marks||[]).filter(m=>m.type==='Fibonacci').map(m=>({number:m.number,type:m.type,from:{p:m.a?.p,date:String(m.a?.date||'')},to:{p:m.b?.p,date:String(m.b?.date||'')},by:'drawing'})),asked=question.match(/\bdrawing (?:number |#)?(\d{1,2})\b/i)?.[1]
 if(asked){const m=drawn.find(m=>m.number===Number(asked));if(m)return anchorsOk(m)?{source:m}:{broken:m};return {none:'There is no Fibonacci drawing '+asked+' on this chart.'}}
 if(chosen)return anchorsOk(chosen)?{source:chosen}:{broken:chosen}
 const good=drawn.filter(anchorsOk)
 if(good.length>1)return {choose:good}
 if(good.length)return {source:good[0]}
 if(drawn.length)return {broken:drawn[0]}
 const swing=rows.patterns?.displayedSwing;if(swing&&anchorsOk(swing))return {source:{from:swing.from,to:swing.to,by:'swing',locked:!!swing.locked}}
 return {none:f?.kind==='drawing'?'The selected drawing is not a Fibonacci retracement.':'No Fibonacci drawing or confirmed swing is on this chart.'}
}
const where=(price,[low,high])=>price>high?'above the pocket':price<low?'below the pocket':'inside the pocket'

// ---- Candles of one timeframe, up to the last one the question may use
async function series(frame,{load,until,today}){
 const raw=await load(frame==='fourHour'?'fourHour':'history'),bars=(raw||[]).filter(b=>!until||b.date.slice(0,10)<=until.slice(0,10))
 if(!bars.length)return {bars:[],open:false}
 const out=technicals(structuredClone(bars),frame),last=out.at(-1),open=frame==='fourHour'?last.complete===false:candleKey(last.date,frame)===candleKey(until||today,frame)
 return {bars:out,last,open,closed:out.length-(open?2:1)}
}
const none=(frame,count,need)=>'the '+frameNames[frame]+' chart has '+(count?'only '+count+' saved candles and needs '+need:'no saved candles')
function midline(frame,s,signal){
 const {last,bars}=s;if(!Number.isFinite(last?.ma20)||last.ma20<=0)return {gap:none(frame,bars.length,20)}
 const m=last.ma20,rest=s.open?' The current '+{day:'day',week:'week',month:'month',fourHour:'candle'}[frame]+' is not finished, so this can still change.':''
 return {value:m,side:Math.sign(last.c-m),text:'**'+frameNames[frame][0].toUpperCase()+frameNames[frame].slice(1)+'.** Price of '+usd(last.c)+' is '+(last.c>m?'above':last.c<m?'below':'at')+' the '+frameNames[frame]+' Bollinger midline of '+usd(m)+', the average of the last 20 closes.'+(signal==='bands'?' The bands are at '+usd(last.lower)+' and '+usd(last.upper)+'.':'')+rest,fact:'20-period middle band '+usd(m)+' · close '+usd(last.c)}
}
function trend(frame,s){
 const {bars,last}=s,at=bars.at(-11),have=[50,200].filter(n=>Number.isFinite(last?.['ma'+n]));if(!have.length)return {gap:none(frame,bars.length,50)}
 const slope=at?.ma50>0?Math.sign(last.ma50/at.ma50-1):0,sides=have.map(n=>Math.sign(last.c-last['ma'+n])),way=sides.every(x=>x>0)&&slope>0?'up':sides.every(x=>x<0)&&slope<0?'down':'mixed'
 return {way,text:'**'+frameNames[frame][0].toUpperCase()+frameNames[frame].slice(1)+'.** The trend is '+way+'. Price of '+usd(last.c)+' is '+list(have.map(n=>(last.c>last['ma'+n]?'above':'below')+' the '+n+'-period average of '+usd(last['ma'+n])))+(slope?', and the 50-period average is '+(slope>0?'rising':'falling'):'')+'.'+(have.length<2?' There are not enough candles for the 200-period average.':''),fact:have.map(n=>'SMA '+n+' '+usd(last['ma'+n])).join(' · ')+' · close '+usd(last.c)}
}
// Confirmed divergences among the last 60 candles. One that still needs candles after it is not counted.
function divergences(frame,s,question){
 const {bars,closed}=s;if(bars.filter(b=>Number.isFinite(b.rsi)).length<10)return {gap:none(frame,bars.length,30)}
 const want=/\bbull/i.test(question)&&!/\bbear/i.test(question)?1:/\bbear/i.test(question)&&!/\bbull/i.test(question)?-1:0,all=patternMath.analyze(bars,closed).events.filter(e=>e.family==='RSI'&&!e.developing&&e.at>=bars.length-60&&(!want||e.dir===want)).sort((a,b)=>b.at-a.at),kind=want>0?'bullish ':want<0?'bearish ':'',Name=frameNames[frame][0].toUpperCase()+frameNames[frame].slice(1)
 if(!all.length)return {count:0,text:'**'+Name+'.** I find no confirmed '+kind+'RSI divergence in the last 60 candles.',fact:'No confirmed '+kind+'RSI divergence in 60 candles'}
 const e=all[0],regular=all.filter(x=>!x.hidden).length,hidden=all.length-regular,lead=e.dir>0?e.hidden?'price made a higher low while RSI made a lower one':'price made a lower low while RSI made a higher one':e.hidden?'price made a lower high while RSI made a higher one':'price made a higher high while RSI made a lower one'
 return {count:all.length,event:e,edge:e.dir>0?bars[e.at].l:bars[e.at].h,text:'**'+Name+'.** '+(all.length>1?all.length+' confirmed '+kind+'RSI divergences':'One confirmed '+kind+'RSI divergence')+' in the last 60 candles. In the latest, between '+bars[e.start].date+' and '+bars[e.at].date+', '+lead+'.'+(hidden&&regular?' '+hidden+' of them '+(hidden>1?'are':'is')+' hidden, which points to continuation and not reversal.':hidden?' '+(hidden>1?'They are':'It is')+' hidden, which points to the trend continuing and not to a reversal.':''),fact:all.length+' confirmed, latest at '+bars[e.at].date}
}
function reading(r,s){
 const {last,bars}=s,Name='**'+frameNames[r.frame][0].toUpperCase()+frameNames[r.frame].slice(1)+'.** '
 if(r.signal==='rsi')return Number.isFinite(last?.rsi)?{text:Name+'RSI is '+last.rsi.toFixed(1)+' on '+last.date.slice(0,10)+(last.rsi>=70?', in the zone above 70 that is called overbought. That can last a long time in a strong trend.':last.rsi<=30?', in the zone below 30 that is called oversold. That can last a long time in a weak trend.':', neither overbought (above 70) nor oversold (below 30).'),fact:'RSI 14 '+last.rsi.toFixed(1)}:{gap:none(r.frame,bars.length,15)}
 if(r.signal==='macd')return Number.isFinite(last?.macdHist)?{text:Name+'MACD is '+(last.macdHist>0?'above':'below')+' its signal line on '+last.date+'.',fact:'MACD '+last.macd.toFixed(3)+' · signal '+last.signal.toFixed(3)}:{gap:none(r.frame,bars.length,35)}
 const v=bars.length>=r.n?r.kind==='ema'?last['ema'+r.n]:bars.slice(-r.n).reduce((a,b)=>a+b.c,0)/r.n:undefined
 return Number.isFinite(v)?{text:Name+'Price of '+usd(last.c)+' is '+(last.c>=v?'above':'below')+' the '+r.n+'-period '+(r.kind==='ema'?'exponential ':'')+'average of '+usd(v)+'.',fact:r.kind.toUpperCase()+' '+r.n+' '+usd(v)+' · close '+usd(last.c)}:{gap:none(r.frame,bars.length,r.n)}
}

// ---- The reply
// `earlier` is the user's last question about this company. "And the upper edge?" still means the pocket.
export function chartAsk(question,{earlier='',open}={}){
 const lean=question.length<120,again=lean&&/^\W*(?:and|also|so|but|then|what about|how about|what['’]?s|what is|where|on)\b/i.test(question)
 const pocket=pocketWords.test(question)||again&&(edgeWords.test(question)||/\b(?:top|bottom|upper|lower|high|low)\b/i.test(question))&&pocketWords.test(earlier)
 // "Would a bounce there prove it?" and "Is that a buy signal?" after the pocket ask what reaching it shows.
 const after=!pocket&&lean&&pocketWords.test(earlier)&&/\b(?:there|it|that|this|the (?:zone|pocket|level|area|bounce|touch))\b/i.test(question)&&/\b(?:bounc\w*|revers\w*|prove\w*|signal\w*|guarantee\w*|confirm\w*|enough|buy|sell|entry|enter|hold|holds|over|turn\w*|bottom|support|resistance|mean\w*)\b/i.test(question)
 // "What does golden pocket mean?" is about the idea.
 const define=pocket&&pocketWords.test(question)&&/\b(?:what (?:does|is|are)|explain|define|meaning)\b/i.test(question)&&!/\b(?:here|this|my|its|where|limits?|bounds?|edges?|prices?|levels? (?:on|for|of)|on the|for the|right now|now|today|current\w*|drawing|chart|low|high|top|bottom|upper|lower|if|when|revers\w*)\b|\$/i.test(question)&&!/\b[A-Z]{2,5}\b/.test(question)
 if(define)return {define:true,pocket:false,requests:[]}
 let requests=readRequests(question,open)
 if(after&&!requests.some(r=>r.named))return {pocket:true,requests:[],turn:true,horizon:false}
 // "And on the weekly?" keeps the signal and changes the timeframe.
 if(!requests.length&&again&&earlier){const frame=frames.find(([,re])=>question.search(re)>=0)?.[0];if(frame)requests=readRequests(earlier,open).map(r=>({...r,frame,named:true}))}
 // Whether a divergence is there is a matter of counting, on the open chart too. "The divergence" is the one shown on the chart. One other reading there keeps the answer that can use the whole picture.
 const count=requests.length===1&&requests[0].signal==='divergence'&&question.length<120&&(/^\W*(?:is|are|do|does|has|have|any|how many|bull|bear)/i.test(question)&&!/\b(?:mean|explain|why|should|good|reliable|confirm\w*)\b|\b(?:the|this|that)\b[^?]{0,20}\bdivergence\b/i.test(question))
 if(count)return {pocket,requests,turn:false,horizon:horizon.test(question)}
 if(!pocket&&!requests.some(r=>r.named&&(r.frame!==open||r.signal==='midline'))&&!requests.some(r=>r.signal==='midline'||r.signal==='average'&&/\b(?:above|below|over|under)\b/i.test(question)&&requests.length===1))return
 return {pocket,requests:pocket?requests.filter(r=>r.named||r.signal==='midline'):requests,turn:turnWords.test(question),horizon:horizon.test(question)}
}
// The timeframe the pocket itself was asked for. One that belongs to a signal in the same question stays with that signal.
const pocketFrame=(question,requests)=>{const asked=[...new Set(frames.filter(([,re])=>question.search(re)>=0).map(([f])=>f))].filter(f=>!requests.some(r=>r.named&&r.frame===f));return asked.length===1?asked[0]:undefined}
async function chartReply(question,ask,rows,symbol,{load,until,screen=rows,now=Date.now()}={}){
 if(ask.define)return {answer:'The golden pocket is the price zone between the 61.8% and 65% retracements of a swing.\n\n• In a rising swing it sits below the high. In a falling swing it sits above the low.\n• Traders watch it because many others draw the same levels. Nothing in the arithmetic makes price turn there.\n• Different anchors give a different zone, so name the swing it comes from.\n\n**Example** A fictional swing rises from $100 to $200. The 61.8% level is $138.20 and the 65% level is $135.00, so the pocket runs from $135.00 to $138.20.\n\n**Keep in mind** A level is a condition to watch, not a forecast.',instant:true,context:{kind:'technical',depth:'analyst',symbols:[],label:'Chart definition',evidence:[]}}
 const chart=rows?.selected===symbol?rows.chart:null,open=chart?.interval||'day',today=new Date(now).toISOString().slice(0,10),cache={},of=async f=>cache[f]??=await series(f,{load,until,today}).catch(()=>({bars:[],open:false})),evidence=[],gaps=[],lines=[]
 const note=(text,source)=>evidence.push({symbol,text,...(source&&{source})})
 let pocket,opening='',choose=false
 if(ask.pocket){
  // A drawing belongs to one chart. Another company's drawing, or another timeframe's, says nothing about this one.
  const frame=pocketFrame(question,ask.requests)||open
  const closed=(!chart||frame!==open)&&{answer:'The '+frameNames[frame]+' '+symbol+' chart is not open, so I cannot give its golden pocket. The pocket comes from the two anchors of a Fibonacci drawing or swing on that chart.\n\n'+(screen?.selected?'The open chart is '+(screen.selected===symbol?'':screen.selected+', ')+frameNames[screen.chart?.interval||'day']+'. I did not use its prices or drawings.\n\n':'')+'Open the '+frameNames[frame]+' '+symbol+' chart, select a Fibonacci retracement or draw one, then ask again.',instant:true,context:{kind:'technical',depth:'analyst',symbols:[symbol],label:symbol+' '+frameNames[frame]+' chart · not open',evidence:[],openChart:{ticker:symbol,frame}}}
  if(closed&&!ask.requests.length)return closed
  // The rest of the question is still read from its own saved candles.
  if(closed){const rest=await chartReply(question,{...ask,pocket:false},rows,symbol,{load,until,screen,now});return rest?{...rest,answer:closed.answer+'\n\n'+rest.answer,context:{...rest.context,openChart:closed.context.openChart}}:closed}
  const found=pocketSource(question,rows),name=frameNames[open]+' '+symbol+' chart'
  if(found.choose){choose=true;opening='Which drawing do you mean? The '+name+' has '+found.choose.length+' Fibonacci drawings, and each has its own golden pocket.';lines.push(...found.choose.slice(0,5).map(d=>'• '+describe(d)));lines.push('','Select one on the chart, or ask for the golden pocket of drawing '+found.choose[0].number+'.')}
  else if(found.broken||found.none){choose=true;opening=(found.none||'Fibonacci drawing '+found.broken.number+' has no usable anchors.')+' The golden pocket needs two different anchor prices. Select a Fibonacci retracement on the '+name+' or draw one, then ask again.'}
  else{
   const s=found.source,prices=pocketPrices(s.from,s.to),rising=s.to.p>s.from.p,close=chart.endBar?.c,at=Number.isFinite(close)?where(close,prices):'',side=rising?'below its high, where a pullback may find support':'above its low, where a rebound may meet resistance',upper=/\b(?:upper|top|high(?:er|est)?)\b/i.test(question)&&!/\b(?:lower|bottom|low)\b/i.test(question)
   // Drawn from the later point back to the earlier one. The chart measures from there, so the same two points drawn forward give other prices.
   const back=!!s.from.date&&!!s.to.date&&s.from.date>s.to.date,forward=back&&pocketPrices(s.to,s.from)
   pocket={s,prices,rising,close,back}
   if(!ask.turn&&!ask.requests.length||edgeWords.test(question))opening='The golden pocket on the '+name+' runs from **'+usd(prices[0])+'** to **'+usd(prices[1])+'**.'+(edgeWords.test(question)?' The '+(upper?'upper edge is '+usd(prices[1]):'lower edge is '+usd(prices[0]))+'.':'')
   lines.push('• It lies between the 61.8% and 65% retracements of '+(s.by==='swing'?'the automatic '+(rising?'rising':'falling')+' swing on the chart, from '+usd(s.from.p)+' on '+s.from.date.slice(0,10)+' to '+usd(s.to.p)+' on '+s.to.date.slice(0,10):(s.by==='selected'?'your selected ':'your ')+describe(s))+'.')
   if(back)lines.push('• This drawing runs from the later point back to the earlier one. Drawn forward in time, the same two points give '+usd(forward[0])+' to '+usd(forward[1])+'.')
   if(opening)lines.push('• '+(back?'':'The swing '+(rising?'rises':'falls')+', so the pocket sits '+side+'. ')+(at?'The last close shown, '+usd(close)+' on '+chart.end.slice(0,10)+', is '+at+'.':''))
   note('Golden pocket · '+frameNames[open]+' chart · 61.8% '+usd(rising?prices[1]:prices[0])+' · 65% '+usd(rising?prices[0]:prices[1])+' · anchors '+usd(s.from.p)+' on '+s.from.date+' and '+usd(s.to.p)+' on '+s.to.date,'Chart · '+(s.by==='swing'?'automatic swing':'drawing '+s.number))
  }
 }
 const results=[]
 if(!choose)for(const r of ask.requests.slice(0,5)){
  const s=await of(r.frame),v=!s.bars.length?{gap:none(r.frame,0)}:r.signal==='divergence'?divergences(r.frame,s,question):r.signal==='trend'?trend(r.frame,s):['midline','bands'].includes(r.signal)?midline(r.frame,s,r.signal):reading(r,s)
  results.push({r,...v});if(v.gap){gaps.push(v.gap);continue}
  lines.push('• '+v.text);note(frameNames[r.frame]+' candles to '+s.last.date+' · '+v.fact,'Saved prices')
 }
 if(!choose&&!lines.length&&!gaps.length)return
 const div=results.find(x=>x.r.signal==='divergence'),way=results.find(x=>x.r.signal==='trend'),mid=results.find(x=>Number.isFinite(x.value)),after=[]
 if(!choose){
  if(ask.turn&&(pocket||mid)&&!opening)opening='No. Reaching '+(pocket&&mid?'both levels does not mean a reversal. They show where to look, and price can pass straight through.':pocket?'the golden pocket does not mean a reversal. It shows where to look, and price can pass straight through.':'the midline does not mean a reversal. Price can pass straight through it.')
  if(pocket&&mid){const [low,high]=pocket.prices,v=mid.value;lines.push('• '+(v>=low&&v<=high?'The '+frameNames[mid.r.frame]+' midline is inside the pocket, so both would be tested together.':'The two are not at the same price. The midline is '+usd(Math.min(Math.abs(v-low),Math.abs(v-high)))+' '+(v>high?'above':'below')+' the pocket.'))}
  if(ask.turn&&pocket&&!pocket.back){const {s,prices,rising}=pocket,f=frameNames[open];after.push('**What would support it** A completed '+f+' candle that '+(rising?'enters the pocket and closes back above '+usd(prices[1]):'enters the pocket and closes back below '+usd(prices[0]))+'. **What would end it** A close '+(rising?'below '+usd(prices[0])+', and at the latest below '+usd(s.from.p):'above '+usd(prices[1])+', and at the latest above '+usd(s.from.p))+', where the swing began.')}
  if(ask.horizon){
   opening='On these readings it is a trade setup, not a case for a long-term position.'+(way&&!way.gap?' The '+frameNames[way.r.frame]+' trend is '+way.way+'.':'')
   after.push((div?.edge?'**What would end the setup** A close '+(div.event.dir>0?'below '+usd(div.edge)+', the low':'above '+usd(div.edge)+', the high')+' of the latest divergence. ':'')+'**A long-term position** rests on the business and its price, so check the filings, valuation and time horizon separately.')
  }
  if(!opening){const first=results.find(x=>!x.gap);opening=results.length===1&&first?lines.pop().replace(/^• \*\*([\w-]+)\.\*\* (?=(.))/,(m,f)=>first.text.slice(first.text.indexOf('** ')).toLowerCase().includes(f.toLowerCase())?'':'On the '+f.toLowerCase()+' chart: '):gaps.length&&!first?'I cannot check that with the saved candles.':'Each timeframe is read on its own candles.'}
  if(div&&div.count===0&&/\b(?:several|multiple|many|few|two|three|are)\b[^?.]{0,20}\bdivergences?\b/i.test(question))opening='The saved candles do not show the divergences you describe. '+opening
  if(gaps.length)after.push('**Could not check** '+[...new Set(gaps)].map(g=>g[0].toUpperCase()+g.slice(1)).join('. ')+'.')
  after.push('**Keep in mind** A level or signal is a condition to watch, not a forecast.'+(until?' The chart is scrolled back, so this describes it as it stood on '+until.slice(0,10)+'.':''))
 }
 const blank=results.find(x=>x.gap&&x.r.frame!==open)
 if(blank&&chart)after.splice(-1,0,'The open chart is '+frameNames[open]+'. Opening the '+frameNames[blank.r.frame]+' chart loads any longer history.')
 const used=[...new Set([...(ask.pocket?[open]:[]),...results.map(x=>x.r.frame)])]
 return {answer:[opening,lines.join('\n'),...after].filter(Boolean).join('\n\n'),instant:true,context:{kind:'technical',depth:'analyst',symbols:[symbol],label:symbol+' '+list(used.map(f=>frameNames[f]))+' candles'+(evidence.length?'':' · nothing to read'),evidence,...(blank&&{openChart:{ticker:symbol,frame:blank.r.frame}})}}
}
// Each company named gets its own part, read from its own chart.
export async function chartReplies(question,ask,rows,symbols,{load,...more}={}){
 const parts=[];for(const s of symbols){const r=await chartReply(question,ask,rows,s,{...more,load:kind=>load(kind,s)});if(r)parts.push(r)}
 if(parts.length<2)return parts[0]
 const openChart=parts.find(p=>p.context.openChart)?.context.openChart
 return {answer:parts.map(p=>'**'+p.context.symbols[0]+'** '+p.answer).join('\n\n'),instant:true,context:{...parts[0].context,symbols,label:parts.map(p=>p.context.label).join(' · '),evidence:parts.flatMap(p=>p.context.evidence),...(openChart&&{openChart})}}
}
