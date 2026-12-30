// Tie every chart number to the item it describes. "The 38.2% level is $70.31" needs that level's own price, not any saved $70.31.
// chartEvidence labels what the dashboard supplied. bindChart reads which item a sentence gives each number to. fitsRole compares the two.
const dayOf=v=>String(v||'').match(/^\d{4}-\d\d-\d\d/)?.[0]
const known=[23.6,38.2,50,61.8,78.6,100,127.2,161.8,200,261.8],odd=known.filter(n=>n%10)
const percentOf=v=>typeof v==='number'?+(100*v).toFixed(1):parseFloat(v)
const slot=name=>{const [,kind,n]=String(name).match(/^(SMA|EMA) (\d+)$/)||[];return kind&&(kind==='EMA'?'ema':'ma')+n}
// The labels the chart gives its lines and the levels inside a zone.
export function roleOfName(name){
 const text=String(name),average=slot(text)
 if(average)return {kind:'average',id:average}
 let m=text.match(/^BB \d+ (upper|middle|lower)$/);if(m)return {kind:'band',side:m[1]}
 if(/^VWAP/.test(text))return {kind:'vwap'}
 m=text.match(/^(?:Auto Fib|Drawing (\d+)) ([\d.]+)%$/);if(m)return {kind:'fib',ratio:+m[2],drawing:m[1]?+m[1]:'auto'}
 m=text.match(/^Your (.+) line$/);if(m)return {kind:'mark',type:m[1]}
 return {kind:'swing'}
}
const barRoles={upper:{kind:'band',side:'upper'},ma20:{kind:'band',side:'middle'},lower:{kind:'band',side:'lower'},vwap:{kind:'vwap'},atr:{kind:'field',name:'atr'},tenkan:{kind:'field',name:'tenkan'},kijun:{kind:'field',name:'kijun'},cloudA:{kind:'field',name:'cloud'},cloudB:{kind:'field',name:'cloud'}}

// Every line, zone, drawing and Fibonacci level in the supplied chart, with its role and date.
export function chartEvidence(rows){
 const out=[],symbol=rows.selected,chart=rows.chart||{},focus=chart.selected,patterns=rows.patterns||{},end=dayOf(chart.end)
 const put=(value,role,more,metric='level')=>{if(Number.isFinite(value))out.push({symbol,metric,kind:'money',value,role,...more})}
 const gap=(value,at)=>{if(Number.isFinite(value))out.push({symbol,metric:null,kind:'percent',value,...(at&&{end:at})})}
 function named(v,at,more){
  const role=roleOfName(v.name)
  if(role.kind==='average'&&Number.isFinite(v.price))out.push({symbol,metric:role.id,kind:'money',value:v.price,...(at&&{end:at})})
  put(v.price,{...role,...more},at&&{end:at});gap(v.closeVsLinePct,at)
 }
 function zone(z,at,more){
  for(const [edge,value] of [['low',z.low],['high',z.high]])put(value,{kind:'zone',side:z.side,edge,low:z.low,high:z.high,...more},at&&{end:at})
  gap(z.closeVsZonePct,at)
  for(const l of z.levels||[]){const m=typeof l==='string'?l.match(/^(.*) ([\d.]+)$/):[0,l.name,l.price];if(m)named({name:m[1],price:Number(m[2])},at)}
 }
 // Levels stand from the second anchor on. Each anchor has its own date.
 function drawing(from,to,levels,drawing,at,more={}){
  for(const [side,p] of [['from',from],['to',to]])put(p?.price??p?.p,{kind:'anchor',side,drawing,...more},{end:dayOf(p?.date)||at})
  const since=[from?.date,to?.date].map(dayOf).filter(Boolean).sort().at(-1)
  for(const l of levels)put(l.price,{kind:'fib',ratio:l.ratio,drawing,...(l.nearest&&{nearest:true}),...more,...(l.frame&&{frame:l.frame})},{end:at,...(since&&{since})})
 }
 for(const v of chart.lines||[])if(v)named(v,end)
 for(const z of chart.zones||[])if(z)zone(z,end)
 for(const [bar,daily] of [[chart.endBar,false],[rows.latestDaily,true]])for(const [k,role] of Object.entries(barRoles))put(bar?.[k],role,{end:dayOf(bar?.date),...(daily&&{daily:true})})
 if(focus){
  const at=dayOf(focus.date)
  for(const v of focus.values||[])named(v,at)
  if(Number.isFinite(focus.close))out.push({symbol,metric:'price',kind:'money',value:focus.close,...(at&&{end:at})})
  if(focus.kind==='zone')zone(focus,at,{selected:true})
  if(focus.kind==='drawing'){
   const own=focus.number??'selected',more={selected:true},plain=!focus.levels?.length
   drawing(focus.from,focus.to,(focus.levels||[]).map(l=>({ratio:percentOf(l.level),price:l.price,nearest:l.level===focus.nearest?.level})),own,at,more)
   if(plain)for(const p of [focus.from,focus.to])put(p?.price,{kind:'mark',type:String(focus.type).toLowerCase(),drawing:own,...more},{end:at,since:dayOf(p?.date)})
   put(focus.target,{kind:'mark',type:'target',drawing:own,...more},{end:at});gap(focus.nearest?.closeVsLevelPct,at)
  }
 }
 ;(Array.isArray(rows.marks)?rows.marks:[]).forEach((m,i)=>{
  if(!m||typeof m!=='object')return
  const own=m.number??'mark '+i,type=String(m.type||'').toLowerCase()
  drawing(m.a,m.b,(m.levels||[]).map(([r,price])=>({ratio:percentOf(r),price})),own,end)
  if(!m.levels)for(const p of [m.a,m.b])put(p?.p,{kind:'mark',type,drawing:own},{end,since:dayOf(p?.date)})
  for(const p of m.path||[])put(p?.p,{kind:'path',drawing:own},{end:dayOf(p?.date)})
  put(m.target,{kind:'mark',type:'target',drawing:own},{end})
 })
 const at=dayOf(patterns.asOf)||end
 for(const [key,list] of Object.entries({nearestAuto:patterns.nearestAuto,nearestDrawn:patterns.nearestDrawn,autoAtSignal:patterns.autoAtSignal}))(Array.isArray(list)?list:[]).forEach((x,i)=>{
  const own=x?.source==='manual'?Number(String(x.label).match(/\d+/)?.[0])||x.label:'auto'
  if(x)drawing(x.from,x.to,[{ratio:percentOf(x.ratio),price:x.price,nearest:!i&&key!=='autoAtSignal'}],own,at)
 })
 if(patterns.displayedSwing)drawing(patterns.displayedSwing.from,patterns.displayedSwing.to,[],'auto',at)
 for(const h of patterns.comparison?.hits||[])for(const [frame,x] of [[h.a,h.x],[h.b,h.y]])if(x)drawing(x.from,x.to,[{ratio:percentOf(x.ratio),price:x.price,frame}],'auto',at)
 return out
}
// A daily reading is not the reading of a weekly or four-hour chart that has its own.
export const sameItem=(a,b)=>a.role||b.role?!!a.role&&!!b.role&&['kind','side','id','name'].every(k=>a.role[k]===b.role[k]):a.metric===b.metric

// ---- What a sentence says
const sideWord='(?:upper|top|middle|mid|central|lower|bottom)',joiner='(?:\\s*,\\s*(?:and\\s+|or\\s+)?|\\s+and\\s+|\\s+or\\s+|\\s*/\\s*)(?:the\\s+)?'
const bandWords=new RegExp('\\b(?:'+sideWord+'(?:'+joiner+sideWord+')*\\s+(?:\\d+[- ]day\\s+)?(?:bollinger(?:\\s+bands?)?|bb(?:\\s+\\d+)?(?:\\s+bands?)?|bands?)|(?:bollinger(?:\\s+bands?)?|bb)(?:\\s*\\(?\\d+\\)?)?(?:[\'’]s)?[\\s(,]+(?:the\\s+)?'+sideWord+'(?:'+joiner+sideWord+')*(?:\\s+(?:bands?|line))?|bollinger(?:\\s+bands?)?)\\b','gi')
const sideOf=w=>/^(?:upper|top)$/i.test(w)?'upper':/^(?:lower|bottom)$/i.test(w)?'lower':'middle'
const lowWords='bottom|lower\\s+(?:end|edge|bound(?:ary)?|limit|side)|low(?:er)?(?:\\s+end)?|lows?|floor|start|base',highWords='top|upper\\s+(?:end|edge|bound(?:ary)?|limit|side)|high(?:er)?(?:\\s+end)?|ceiling|end',midWords='mid-?point|middle|cent(?:er|re)'
const zoneWords=/\b(?:(?:(support|resistance|price|confluence)|the|that|this|your|selected)\s+)zones?\b/gi
const edgeBefore=new RegExp('\\b(?:('+lowWords+')|('+highWords+')|('+midWords+'))\\s+(?:of|to|in)\\s+(?:(?:the|that|this|your|its)\\s+)?(?:(?:selected|nearest|same)\\s+)*$','i')
const edgeAfter=new RegExp('^(?:[\'’]s)?\\s+(?:('+lowWords+')|('+highWords+')|('+midWords+'))\\b','i')
const edgeOf=m=>m?m[1]?'low':m[2]?'high':'middle':undefined
const markWords=/\b(?:(horizontal)\s+(?:line|level|drawing|mark)|(?:your|the|my)\s+(?:selected\s+)?(?:drawn\s+)?(stop|target|trend|buy-in)[\s-]?(?:line|mark|drawing)|your\s+(?:selected\s+)?(stop|target))\b/gi
const drawingWords=/\bdrawing\s*#?\s*(\d+)\b|\b(other|second|another|first)\s+(?:fib\w*\s+)?drawings?\b|\b(?:your|my|the|this|that|selected|saved)\s+(?:(?:own|selected|saved|manual|drawn|extension|fib\w*|horizontal|trend|stop|target)\s+)*(?:drawings?|extension|fib\w*(?:\s+(?:drawing|retracement|extension|levels?))?)\b|\bdrawn\b|\b(?:your|selected)\b(?=\s+(?:selected\s+)?(?:nearest\s+)?(?:\d[\d.]*\s?%|midpoint))/gi
const autoWords=/\b(?:automatic(?:ally)?|auto(?:-?(?:drawn|detected|fib\w*))?)\b/gi
const nearestWords=/\b(?:nearest|closest)\s+(?:[a-z]+\s+){0,2}?(?:levels?|lines?|retracements?|extensions?)\b/gi
const midpointWords=/\bmid-?point\b/gi
const fieldWords=[['atr',/\b(?:atr|average true range)\b/gi],['tenkan',/\b(?:tenkan(?:-?sen)?|conversion line)\b/gi],['kijun',/\b(?:kijun(?:-?sen)?|base line)\b/gi],['cloud',/\b(?:ichimoku )?cloud\b/gi]]
const chartWord=/\b(?:fib\w*|retrace\w*|extensions?|drawings?|drawn|swings?|levels?|support|resistance)\b/i
const tail=/^[\s)]*(?:(?:,\s*(?:and\s+|or\s+)?|and\s+|or\s+|&\s*|\/\s*|to\s+|[-–]\s*)(?:the\s+)?\d[\d.]*\s?%[\s)]*)*(?:(?:auto\w*|fib\w*|golden|price|chart)\s+)*(?:retrace\w*|extensions?|levels?|lines?|marks?|mid-?points?|fib\w*)\b/i
const lead=/\b(?:retrace\w*|extensions?|levels?|fib\w*|ratios?)\b[\s:(]*(?:(?:of|at|is|to|the|near|around|its|was|by)\s+)*(?:\d[\d.]*\s?%(?:,?\s*(?:and|or)\s+|,\s*)?)*$/i
const compared=/^\s*(?:above|below|over|under|higher|lower|gain|loss|from|away|off|beneath)\b/i
function ratioAt(text,f,ratios){
 if(f.kind!=='percent'||f.minus||f.scaled||!known.includes(f.n)&&!ratios.has(f.n))return false
 const before=text.slice(0,f.start),after=text.slice(f.end)
 return tail.test(after)||!compared.test(after)&&(lead.test(before)||(odd.includes(f.n)||!known.includes(f.n))&&(chartWord.test(text)||/^\s*(?:at|is|=|@|:)\s*\$/.test(after)||/\$\s?[\d.,]+\s*\(\s*$/.test(before))||chartWord.test(text)&&/^\s*(?:at|is|=|@|:|\()\s*\$/.test(after))
}
const conditional=/\b(?:if|would|could|might|may|should|unless|until|were to|can|will)\b/i
const sentenceEnds=text=>[...text.matchAll(/[.?!]["”)]*\s+(?=[A-Z$*])/g)].map(m=>m.index+1)
// Words that only carry a value to its item.
const quiet=/^(?:\W|\b(?:which|that|it|this|the|an?|is|was|are|were|be|been|sits?|sitting|stands?|standing|comes?|in|lies|lying|at|now|currently|still|remains?|equals?|or|about|around|roughly|approximately|near|nearly|just|also|has|priced|values?|valued|of|levels?|located|found|marked|drawn|on|your|chart|today|exactly|close|to|for|respectively)\b|\d{4}-\d\d-\d\d(?: \d\d:\d\d)?)*$/i
const cut=/[;,:()]|\s[–—-]\s|\b(?:and|but|while|whereas|so|although|though|then|because|since|which|where)\b/gi
const travels=/\b(?:open\w*|toward\w*|target\w*|expos\w*|f[ae]ll\w*|drop\w*|mov(?:e|es|ed|ing)|rall\w+|sl[ai]d\w*|declin\w*|climb\w*|ris(?:e|es|ing)|rose|retreat\w*|pull\w*|path|extend\w*|break\w*|broke\w*|before|until|if|bounc\w*|rebound\w*|(?:would|could|might|may|will|should)(?! (?:be|sit|stand|come|lie|equal)\b))\b/i
const elsewhere=/\b(?:next|further|another|first|deeper|other|additional|above|below|over|under|near|beyond|than|from|toward|to)\s+(?:(?:the|a|an|key|major|minor|nearby|next)\s+)*(?:support|resistance|targets?|stop|floor|ceiling|lows?|highs?|pivots?|levels?|close|price)\b[^,;]*$/i
function linkOf(gap){
 const cuts=[...gap.matchAll(cut)],last=cuts.at(-1)
 if(last)return quiet.test(gap.slice(last.index+last[0].length))?'is':null
 const side=gap.match(/\b(above|over|below|under)\s+(?:about |around |roughly )?$/i)
 if(side)return /above|over/i.test(side[1])?'above':'below'
 if(elsewhere.test(gap))return null
 if(/\b(?:at|is|was|are|were|of|=)\s*(?:(?:about|around|roughly|approximately|now|currently|still)\s*)*$/i.test(gap)&&!/\b(?:would|could|might|may|will)\s+(?:open|expose|target|move|fall|drop|send)\b/i.test(gap))return 'is'
 return travels.test(gap)?null:'is'
}
const follows=/^\s*\)?\s*(?:(?:(?:price|chart|support|resistance|key)\s+)*(?:levels?|lines?|marks?|areas?|zones?|price|support|resistance)\s*)?[,(–—-]*\s*(?:(?:which|that|this|it)\s+)?(?:(?:is|was|are|were|marks?|matche?s?|equals?|represents?|at|being|i\.e\.,?|right at|corresponds? to|would (?:test|meet|hit|be|reach|touch|retest)|tests?|meets|hits|reaches|retests?|touches|coincides? with|lines up with|aligns with|=)\s+)?(?:(?:exactly|just|also|right|roughly|about)\s+)?(?:(?:the|your|its|an?|that|this|both)\s+)*(?:(?:selected|automatic|auto|drawn|nearest|key|fib\w*)\s+)*$/i
// A number that states the share price itself, whatever level it is said to be near.
const pricey=/^(?:\W|\b(?:of|for|the|an?|its|is|was|are|were|at|around|near|now|currently|today|still|about|roughly|approximately|stands?|stood|sits?|sat|just|has|been|remains?|remained|shares?|stock|price|closed?|closes|closing|trad(?:es?|ed|ing)|last|latest|final|day|session|company|inc|corp|today['’]s)\b)*$/i
const shifted=/\b(?:fell|falls|dropped|drops|rose|rises|slid|slides|climbed|climbs|rallied|declined|dipped|sank|jumped|pulled back|came|went|moved)\s+(?:back\s+|down\s+|up\s+)?(?:to|at|as low as|as high as)\s*(?:about |around |roughly )?$/i
const comparing=/\b(?:above|below|over|under|near|than|from|versus|vs\.?|against|beyond|past|around|by|with|like)\s+(?:(?:the|your|its|an?|that|this|both)\s+)*$/i,modifying=/\b(?:of|on|in|inside|within|from|for|by|at)\s+(?:(?:the|your|my|its|an?|that|this)\s+)*$/i
const copula=/\b(?:is|was|are|were|sits?|stands?|lies|comes)\b/i

function tokensIn(text,list,{metrics,mentions,ratios,last}){
 const out=[],add=(start,end,role)=>{if(!out.some(t=>start<t.end&&end>t.start))out.push({start,end,role})}
 for(const m of text.matchAll(bandWords)){
  const sides=[...m[0].matchAll(new RegExp('\\b'+sideWord+'\\b','gi'))]
  if(!sides.length)add(m.index,m.index+m[0].length,{kind:'band'})
  sides.forEach((s,i)=>add(m.index+(i?s.index:0),m.index+(i===sides.length-1?m[0].length:s.index+s[0].length),{kind:'band',side:sideOf(s[0])}))
 }
 for(const m of text.matchAll(zoneWords)){
  const before=text.slice(0,m.index).match(edgeBefore),end=m.index+m[0].length,after=text.slice(end).match(edgeAfter),edge=edgeOf(before)||edgeOf(after),side=m[1]?.toLowerCase()
  add(before?before.index:m.index,end+(!before&&after?after[0].length:0),{kind:'zone',...(/^(?:support|resistance)$/.test(side)&&{side}),...(edge&&{edge})})
 }
 for(const f of list)if(ratioAt(text,f,ratios)){
  f.ratio=true
  const more=text.slice(f.end).match(/^\s*(?:(?:auto\w*|fib\w*|golden|price|chart)\s+)*(?:retrace\w*|extensions?|levels?|lines?|marks?|mid-?points?|fib\w*)\b/i)
  add(f.start,f.end+(more?more[0].length:0),{kind:'fib',ratio:f.n})
 }
 for(const m of text.matchAll(/(?<![\d.$])(0?\.(?:236|382|5|50|618|786)|1\.(?:272|618)|2\.618)(?![\d%×])/g))if(tail.test(text.slice(m.index+m[0].length))||/\bfib\w*\s+(?:(?:level|ratio)\s+)?(?:of\s+)?$/i.test(text.slice(0,m.index))){
  const f=list.find(f=>f.start<=m.index&&f.end>m.index);if(f)f.ratio=true
  add(m.index,m.index+m[0].length,{kind:'fib',ratio:+(100*Number(m[1])).toFixed(1)})
 }
 for(const m of text.matchAll(nearestWords))add(m.index,m.index+m[0].length,{kind:'fib',nearest:true})
 if(/\b(?:drawings?|fib\w*|retrace\w*|swing)\b/i.test(text))for(const m of text.matchAll(midpointWords))add(m.index,m.index+m[0].length,{kind:'fib',ratio:50})
 for(const [name,re] of fieldWords)for(const m of text.matchAll(re))add(m.index,m.index+m[0].length,{kind:'field',name})
 for(const m of text.matchAll(/\bvwap\b(?:\s+\d+\b(?!\.\d))?/gi))add(m.index,m.index+m[0].length,{kind:'vwap'})
 for(const m of text.matchAll(markWords))add(m.index,m.index+m[0].length,{kind:'mark',type:(m[1]||m[2]||m[3]).toLowerCase()})
 // Which drawing the words around a level name.
 const which=[]
 for(const m of text.matchAll(drawingWords))which.push({start:m.index,end:m.index+m[0].length,which:m[1]?Number(m[1]):m[2]&&!/first/i.test(m[2])?'other':m[2]||/drawings\b/i.test(m[0])?'any drawn':/^the\s+(?:fib|ext)/i.test(m[0])&&!/drawing|drawn/i.test(m[0])?undefined:'own',noun:!/^(?:drawn|your|selected)$/i.test(m[0])})
 for(const m of text.matchAll(autoWords))which.push({start:m.index,end:m.index+m[0].length,which:'auto',noun:/fib/i.test(m[0])})
 for(const w of which)if(w.noun&&w.which!==undefined)add(w.start,w.end,{kind:'drawing',which:w.which})
 for(const m of metrics){
  const price=m.ids.length===1&&m.ids[0]==='price'
  if(price&&(/^\s*(?:levels?|targets?|zones?|action|gaps?|areas?|ranges?|points?|pivots?|axis|structure|history)\b/i.test(text.slice(m.end))||/\b(?:target|level|anchor|limit|strike|fair)\s+$/i.test(text.slice(0,m.start))))continue
  add(m.start,m.end,price?{kind:'price'}:/^e?ma\d+$/.test(m.ids[0])&&m.ids.length===1?{kind:'average',id:m.ids[0]}:{kind:'metric'})
 }
 for(const m of [...mentions,...[...text.matchAll(last?/\b(?:stock|shares?|close)\b/gi:/\b(?:stock|shares?|close)\b|^\W*it\b/gi)].map(m=>({start:m.index,end:m.index+m[0].length}))])add(m.start,m.end,{kind:'price',name:true})
 out.sort((a,b)=>a.start-b.start)
 const bounds=[0,...[...text.matchAll(/[;,]\s|[.?!]\s|\b(?:while|but|whereas)\b/gi)].map(m=>m.index),text.length+1]
 for(const t of out)if(['fib','mark'].includes(t.role.kind)&&t.role.which===undefined){
  const at=bounds.findLastIndex(b=>b<=t.start),near=(from,to)=>which.filter(w=>w.start>=from&&w.start<to&&w.which!==undefined).sort((a,b)=>Math.min(Math.abs(a.start-t.end),Math.abs(t.start-a.end))-Math.min(Math.abs(b.start-t.end),Math.abs(t.start-b.end)))[0]
  // "In your drawing, the 38.2% level is" names it one clause earlier.
  const w=near(bounds[at],bounds[at+1])||at>0&&!list.some(f=>f.start>=bounds[at-1]&&f.start<bounds[at])&&/^\W*(?:in|on|for|from|with|using)\b/i.test(text.slice(bounds[at-1]))&&near(bounds[at-1],bounds[at])
  if(w)t.role.which=w.which
 }
 return out
}
const plain=['price','metric','average']
const specific=t=>!plain.includes(t.role.kind)
const joined=(text,a,b)=>/^\s*(?:,?\s*(?:and|or|to|through|up to)|,|\/|&|[-–—])\s*(?:(?:the|your|then|about|around)\s+)*$/i.test(text.slice(a.end,b.start))
const counted=/^\s*(?:points?|pts|atrs?|sessions?|days?|bars?|candles?|times|cents?|levels|drawings|closes|tests|touches)\b/i

// Adds to each figure: `roles` (every item it must match), `beyond` (a price it is above or below), `gap` (a distance between two items),
// `ratio` (a Fibonacci ratio, not a value), `price` (it states the share price) and `metricId` (an average named in the sentence before).
// Returns the one item the sentence is about, for a next sentence that starts with "It".
export function bindChart(text,list,{metrics=[],mentions=[],ratios=new Set(),last}={}){
 const tokens=tokensIn(text,list,{metrics,mentions,ratios,last}),stops=[0,...sentenceEnds(text)]
 const values=list.filter(f=>(f.kind==='money'||f.kind==='number')&&!f.ratio&&!counted.test(text.slice(f.end))),others=list.filter(f=>!f.ratio)
 const open=f=>stops.findLast(s=>s<=f.start)
 const give=(f,role)=>(f.roles??=[]).push(role),done=new Set(),aside=new Set()
 // "The 38.2% and 61.8% levels are $74.69 and $70.31" pairs them in order.
 for(let i=0;i<tokens.length;i++){
  let k=i
  while(tokens[k+1]&&specific(tokens[k])&&tokens[k+1].role.kind===tokens[i].role.kind&&joined(text,tokens[k],tokens[k+1]))k++
  if(k===i)continue
  const run=tokens.slice(i,k+1),n=run.length,after=values.filter(f=>f.start>=run.at(-1).end).slice(0,n),before=values.filter(f=>f.end<=run[0].start).slice(-n)
  const whole=set=>set.length===n&&set.every((f,j)=>!done.has(f)&&(!j||joined(text,set[j-1],f)))
  const set=whole(after)&&linkOf(text.slice(run.at(-1).end,after[0].start))==='is'?after:whole(before)&&follows.test(text.slice(before.at(-1).end,run[0].start))?before:null
  if(set){const loose=/\bbetween\s+(?:the\s+)?$/i.test(text.slice(0,run[0].start));set.forEach((f,j)=>{give(f,loose?{any:run.map(t=>t.role)}:run[j].role);done.add(f)})}
  i=k
 }
 for(const f of others){
  if(done.has(f))continue
  const from=open(f),prior=values.filter(g=>g.end<=f.start&&!aside.has(g)).at(-1),floor=Math.max(from,prior?.end??0)
  const ahead=tokens.filter(t=>t.end<=f.start&&t.start>=floor),next=others.find(g=>g.start>=f.end),behind=tokens.find(t=>t.start>=f.end)
  if(f.kind==='percent'){
   // "7.1% above the 38.2% level" and "SMA 34 is 4.5% below the close" compare two items.
   const m=text.slice(f.end).match(/^\s*(above|below|over|under|beneath|higher than|lower than|from|away from|off)\s+/i)
   if(!m||!behind)continue
   const lead=text.slice(f.end+m[0].length,behind.start)
   if(!/^(?:(?:the|your|its|an?|that|this|last|latest|current|selected|automatic|auto|nearest)\s+)*$/i.test(lead))continue
   const item=t=>t&&(specific(t)||t.role.kind==='average')&&t.role.kind!=='drawing'?t.role:undefined,whom=item(behind),who=item(ahead.findLast(t=>!comparing.test(text.slice(floor,t.start))))
   if(whom||who&&behind.role.kind==='price')f.gap={who,whom,side:/above|over|higher/i.test(m[1])?1:/below|under|beneath|lower/i.test(m[1])?-1:0}
   continue
  }
  if(!values.includes(f))continue
  // "From $63.20 on one date to $81.80 on another" gives a drawing's two anchors.
  const line=tokens.findLast(t=>t.role.kind==='drawing'&&t.end<=f.start&&t.start>=from),mark=tokens.findLast(t=>t.role.kind==='mark'&&t.end<=f.start&&t.start>=from),route=line||mark
  const partner=others[others.indexOf(f)+1]
  if(route&&partner&&values.includes(partner)&&!others.some(g=>g.start>=route.end&&g.end<=f.start)&&/\bfrom\b[^,;.]*$/i.test(text.slice(route.end,f.start))&&/\bto\b[^,;.]*$/i.test(text.slice(f.end,partner.start))&&!tokens.some(t=>specific(t)&&t.start>=route.end&&t.end<=partner.start)){
   give(f,{kind:'anchor',side:'from',which:route.role.which});give(partner,{kind:'anchor',side:'to',which:route.role.which});for(const g of [f,partner]){done.add(g);aside.add(g)}
   continue
  }
  let bound
  for(let i=ahead.length-1;i>=0;i--){
   const t=ahead[i],gap=text.slice(t.end,f.start),before=text.slice(floor,t.start),earlier=ahead.slice(0,i)
   // "The 61.8% level of your drawing is" and "the 61.8% level, above SMA 34, is" are about the first item.
   if(earlier.some(e=>specific(e)||e.role.kind==='price')&&(comparing.test(before)&&(copula.test(gap)||/^\s*,/.test(gap))||['drawing','zone'].includes(t.role.kind)&&modifying.test(before)&&earlier.some(e=>specific(e)&&!/[;]|, /.test(text.slice(e.end,t.start)))))continue
   if(!specific(t)){
    if(t.role.kind==='price'){
     // "Support for DEMO is at" and "the price of DEMO is" are about the word before.
     if(t.role.name&&modifying.test(before)&&/\w/.test(before.replace(modifying,'')))continue
     const clause=text.slice(Math.max(floor,...[...text.slice(0,t.start).matchAll(/[;,]\s|\b(?:while|but|whereas)\b/gi)].map(m=>m.index)),f.start)
     let words=gap;for(const m of [...mentions,...tokens.filter(x=>x.role.kind==='price')])if(m.start>=t.end&&m.end<=f.start)words=words.slice(0,m.start-t.end)+' '.repeat(m.end-m.start)+words.slice(m.end-t.end)
     // "The share price at support is" is still the share price.
     words=words.replace(/\b(?:at|near|around)\s+(?:(?:the|that|this|its|your|key)\s+)*(?:support|resistance)?\s*(?:levels?|areas?|lines?)?\s+(?=(?:is|was)\b)/i,' ')
     const verb=/\b(?:is|was|at|to|of)\b|[:(]\s*$/i.test(words)||!t.role.name&&/^\s*$/.test(words)
     if(!conditional.test(clause)&&shifted.test(gap))f.price='move'
     else if(!conditional.test(clause)&&verb&&pricey.test(words)&&(/\b(?:trad\w+|is|was|sits?)\b[^.;,]*\bat an?\s+$/i.test(text.slice(floor,t.start))||!/\b(?:a|any|every|each|next|daily|weekly)\s+(?:daily |weekly )?$/i.test(text.slice(0,t.start))))f.price='is'
     // A named company only owns a number it states directly.
     if(t.role.name&&!f.price)continue
    }
    bound=true;break
   }
   // "$77.41 (23.6%), $74.69" closes the first pair before the second begins.
   if(t.spent&&/^\s*\)/.test(gap))break
   const link=linkOf(gap)
   if(!link)break
   bound=true
   if(link!=='is'){f.beyond={role:t.role,side:link};break}
   if(t.role.kind==='drawing'){
    const start=/\b(?:start|begin|began|origin)\w*/i.test(gap),stop=/\b(?:end|finish|stop)\w*/i.test(gap),ratio=[...new Set(tokens.filter(x=>x.role.kind==='fib'&&x.role.ratio&&x.end<=t.start).map(x=>x.role.ratio))]
    if(start||stop||/\banchor\w*/i.test(gap))give(f,{kind:'anchor',...(start!==stop&&{side:start?'from':'to'}),which:t.role.which})
    else if(ratio.length===1&&/^\s*(?:puts|places|shows|has|gives|marks|draws|sets|is|at|says)\b/i.test(gap)&&!/\b(?:next|another|nearest|lower|higher|deeper|levels)\b/i.test(gap))give(f,{kind:'fib',ratio:ratio[0],which:t.role.which})
    else give(f,{kind:'drawing',which:t.role.which})
   }else if(t.role.kind==='zone'){
    const pair=partner&&values.includes(partner)&&joined(text,f,partner)&&!/,\s*$/.test(text.slice(f.end,partner.start))?partner:null
    if(pair&&!t.role.edge){const span=[f,pair].map(x=>x.value);for(const x of [f,pair]){give(x,{...t.role,span});done.add(x)}}
    else give(f,{...t.role,...(!t.role.edge&&/\b(?:starts?|begins?)\b/i.test(gap)?{edge:'low'}:!t.role.edge&&/\b(?:ends?|tops out|extends up)\b/i.test(gap)?{edge:'high'}:{})})
   }else give(f,t.role)
   break
  }
  // "At $80.00, DEMO trades above" gives the price first.
  if(!f.price&&behind?.role.kind==='price'&&/(?:^|[.;,]\s)\W*(?:currently |now )?at\s+$/i.test(text.slice(0,f.start))&&/^\s*,\s*(?:the\s+)?$/i.test(text.slice(f.end,behind.start))&&!/^(?:['’]s)?\s+(?:would|could|may|might|will|can)\b/i.test(text.slice(behind.end)))f.price='is'
  // "$70.31 (the 61.8% level)" and "the $74.69 level is the 38.2% retracement" name the item afterwards.
  if(behind&&open(behind)===from&&(!next||behind.end<=next.start)){
   const between=text.slice(f.end,behind.start),taken=next&&!/\(\s*(?:the\s+|your\s+)*$/.test(between)&&/^\s*(?:is|was|at|of|sits at|stands at|near|around|[(:=])?\s*$/i.test(text.slice(behind.end,next.start))
   // "$80.00, the 61.8% level is far below" starts a new statement.
   const fresh=/^\s*[,–—-]/.test(between)&&/^\s+(?:is|was|sits|holds|held|remains|has|would|could|may|looks|acts|marks)\b/i.test(text.slice(behind.end))
   if(follows.test(between)&&!taken&&!fresh){
    if(behind.role.kind==='zone'&&!behind.role.edge&&prior&&joined(text,prior,f)){const span=[prior.value,f.value];for(const x of [prior,f])give(x,{...behind.role,span})}
    else if(specific(behind)&&behind.role.kind!=='drawing'){give(f,behind.role);behind.spent=/\(/.test(between)}
    else if(behind.role.kind==='price'&&!behind.role.name&&/\b(?:is|was)\b/i.test(between))f.price='is'
   }
  }
  if(!bound&&!f.roles&&last&&/^\W*(?:it|that|this|the level)\b/i.test(text.slice(from))&&linkOf(text.slice(from,f.start).replace(/^\W*(?:it|that|this|the level)\b/i,''))==='is'){
   if(last.kind==='average')f.metricId=last.id;else give(f,last)
  }
 }
 const named=tokens.filter(t=>specific(t)&&t.role.kind!=='drawing'||t.role.kind==='average'),fresh=tokens.some(t=>t.role.kind==='metric'||t.role.kind==='price'&&t.start>2)
 return named.length===1?named[0].role:named.length||fresh?undefined:last
}

// ---- Does this saved item prove the claim?
export function chartEnv(facts){
 const drawn=facts.filter(f=>f.role&&!f.origin),pick=drawn.find(f=>f.role.selected&&f.role.drawing!==undefined)?.role.drawing
 return {selected:pick,picked:new Set(drawn.filter(f=>f.role.drawing===pick&&f.role.kind==='fib').map(f=>f.role.ratio)),nearest:drawn.some(f=>f.role.nearest),zones:drawn.some(f=>f.role.kind==='zone'),marks:new Set(drawn.filter(f=>f.role.kind==='mark').map(f=>f.role.type)),
  ratios:new Set(drawn.map(f=>f.role.ratio).filter(Number.isFinite))}
}
// A role with nothing of its kind on the chart is ordinary talk about levels, except for a range that claims both ends of a zone.
export const vague=(role,env)=>role.any?false:role.kind==='zone'?!env.zones&&!role.span:role.kind==='mark'?!['horizontal','trend'].includes(role.type)&&!env.marks.has(role.type):!!role.nearest&&!env.nearest
function whichFits(item,which,role,env){
 if(which==='auto')return item.drawing==='auto'
 if(typeof which==='number')return item.drawing===which
 if(which==='other')return item.drawing!==env.selected&&item.drawing!=='auto'
 if(which==='any drawn')return item.drawing!=='auto'
 if(which==='own')return item.drawing!=='auto'&&(env.selected===undefined||item.drawing===env.selected)
 // Without a name, the selected drawing is meant when it has this level.
 return env.selected===undefined||role.kind!=='fib'||role.ratio!==undefined&&!env.picked.has(role.ratio)||item.drawing===env.selected
}
const frames={'4H':/\b(?:4H|four[- ]hour|4[- ]hour)\b/i,Daily:/\bdaily\b/i,Weekly:/\bweekly\b/i}
export function fitsRole(fact,role,f,env,sentence){
 if(role.any)return role.any.some(r=>fitsRole(fact,r,f,env,sentence))
 const item=fact.role
 if(!item)return false
 if(item.frame&&!frames[item.frame]?.test(sentence))return false
 const near=v=>Math.abs(v-Math.abs(f.value))<=f.step+Math.abs(v)*1e-9
 if(role.kind==='zone'){
  if(item.kind!=='zone'||role.side&&item.side&&item.side!==role.side&&item.side!=='at price')return false
  if(role.span){const [a,b]=[...role.span].sort((x,y)=>x-y);return Math.abs(item.low-a)<=f.step+1e-9&&Math.abs(item.high-b)<=f.step+1e-9}
  if(role.edge==='middle')return near((item.low+item.high)/2)
  if(role.edge)return item.edge===role.edge&&near(fact.value)
  return f.value>=item.low-f.step-1e-9&&f.value<=item.high+f.step+1e-9
 }
 // Words the user or the dashboard wrote carry the same labels, without a drawing number.
 if(fact.origin){if(['auto','number'].includes(role.which==='auto'?'auto':typeof role.which)?role.which!==item.which:role.which==='own'&&item.which==='auto')return false}
 else if(['fib','anchor','drawing'].includes(role.kind)&&!whichFits(item,role.which,role,env))return false
 if(role.kind==='drawing')return item.drawing!==undefined||item.kind==='drawing'
 if(role.kind==='mark')return (item.kind==='mark'||item.kind==='drawing')&&(!item.type||item.type===role.type)&&(typeof role.which!=='number'||item.drawing===role.which)
 return item.kind===role.kind&&(role.ratio===undefined||item.ratio===role.ratio)&&(!role.nearest||!!item.nearest)&&(role.side===undefined||item.side===role.side)&&(role.name===undefined||item.name===role.name)&&(role.id===undefined||item.id===role.id)
}
// Prices of one item, or of the close when no item is named.
function pricesOf(role,facts,env,sentence){
 if(!role)return facts.filter(x=>x.metric==='price'&&!x.origin&&!x.given)
 if(role.kind==='average')return facts.filter(x=>x.metric===role.id&&!x.origin)
 if(role.kind==='zone')return facts.filter(x=>x.role?.kind==='zone'&&!x.origin&&(!role.side||x.role.side===role.side||x.role.side==='at price')&&(!role.edge||x.role.edge===role.edge)).flatMap(x=>[x,{...x,value:(x.role.low+x.role.high)/2}])
 return facts.filter(x=>x.role&&!x.origin&&fitsRole(x,role,{value:x.value,step:0},env,sentence))
}
// "The close is 7.1% above the 38.2% level." Either item may be the base, as the dashboard measures from the line.
// Undefined when either price is not supplied.
export function fitsGap(f,facts,env,sentence){
 const {who,whom,side}=f.gap,size=Math.abs(f.value),slack=f.step+.051,[left,right]=[who,whom].map(r=>pricesOf(r,facts,env,sentence))
 if(!left.length||!right.length)return
 return left.some(a=>right.some(b=>{
  if(a.symbol!==b.symbol||a.end&&b.end&&a.end!==b.end||!(b.value>0)||!(a.value>0))return false
  const over=a.value-b.value
  return (!side||Math.sign(over)===side||Math.abs(over)<1e-9)&&(Math.abs(100*over/b.value-side*size)<=slack||Math.abs(100*over/a.value-side*size)<=slack||!side&&Math.abs(Math.abs(100*over/b.value)-size)<=slack)
 }))
}
// "The 38.2% level is above $70" is true of a level at $74.69.
export const fitsBeyond=(f,facts,env,sentence)=>pricesOf(f.beyond.role,facts,env,sentence).some(x=>f.beyond.side==='above'?x.value>=f.value-f.step:x.value<=f.value+f.step)
