// Check every financial figure in a reply against labelled figures supplied by code.
// A match needs the metric, company, period, unit, scale and displayed precision, not just the digits.
import {bindChart,chartEnv,chartEvidence,fitsBeyond,fitsGap,fitsRole,sameItem,vague} from './chart-claims.mjs'
const scales={trillion:1e12,billion:1e9,million:1e6,thousand:1e3,t:1e12,b:1e9,bn:1e9,m:1e6,k:1e3}
// Keep the denomination attached to the figure. Grace has USD evidence and no FX conversion.
// Avoid reading common words such as "all" or "try" as currency codes.
const code=[...Intl.supportedValuesOf('currency').filter(c=>!['ALL','TRY','TOP','BAM','MAD','PEN','GEL','SOS','CUP'].includes(c)),'RMB','CNH','euros?','pounds?','yen','yuan','rupees?'].join('|')
const figure=new RegExp(String.raw`(?<![\w.])([-−–]?)((?:(?:${code})\s*)?\p{Sc}?|(?:US|CA?|AU?|HK|NZ|R)\$)\s?([-−]?)(\d(?:[\d,]*\d)?(?:\.\d+)?|\.\d+)((?:\s*(?:trillion|billion|million|thousand)\b)+|\s?(?:bn|[TBMK])\b)?\s*(%|×|x\b|pp\b|percent(?:age points?)?\b|times\b)?(?:\s*(${code}\b|\p{Sc}(?!\s*\d)))?`,'giu')
const months='jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?'
// Dates, form names, durations, citations and index names contain digits but make no financial claim.
const harmless=[/\b\d{4}-\d\d-\d\d(?:T[\d:.]+Z?)?\b/g,/\b(?:10|20|8|6)-[KQF](?:\/A)?\b/g,/\bForm \d\b/g,/\b\d{1,2}\/\d{1,2}\/\d{4}\b/g,new RegExp('\\b\\d{1,2}(?:st|nd|rd|th)? (?:'+months+')\\b','gi'),/\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? \d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?\b/g,
 /\b\d+(?:[- ](?:to|–)[- ]\d+)?[- ](?:day|week|month|year|quarter|session|minute|hour)s?\b/gi,/\[\d+(?:, ?\d+)*\]/g,/\bS&P 500\b|\bNasdaq[- ]100\b|\bRussell \d+\b|\bDow 30\b/gi,/\b\d+[- ]for[- ]\d+\b/gi,/\b(?:[SE]MA[ -]?\d{1,3}|MA ?(?:20|50|200))\b(?![.,]\d)|\bRSI ?\(14\)/gi,/\b10b5-1\b|\b24\/7\b|\bQ[1-4]\b|\b[1-4]Q\d\d\b/gi,/^\s*\d+[.)]\s/g]
const ofMargin=['grossMargin','operatingMargin','netMargin','fcfMargin']
// Longer names come first, so "price / sales" is never read as sales.
const names=[
 [/\bforward (?:p\/?e|price[- ]to[- ]earnings)(?: ratio| multiple)?\b/gi,['forwardPE']],[/\bforward (?:diluted )?(?:eps|earnings)\b/gi,['forwardEPS']],
 [/\bp\/s\b|\bprice[ -]*(?:\/|to)[ -]*sales\b/gi,['ps']],[/\bp\/b\b|\bprice[ -]*(?:\/|to)[ -]*book\b/gi,['pb']],[/\bp\/fcf\b|\bprice[ -]*(?:\/|to)[ -]*(?:fcf|free cash flow)\b/gi,['pfcf']],
 [/\b(?:trailing |current )?p\/?e\b|\bprice[ -]*(?:\/|to)[ -]*earnings\b|\bearnings multiple\b/gi,['pe']],[/\bpeg\b/gi,['peg']],[/\bev\/\w+/gi,['evMultiple']],[/\benterprise value\b|\bev\b/gi,['ev']],
 [/\bmarket (?:cap(?:itali[sz]ation)?|value)\b/gi,['cap']],
 [/\b(?:fcf|free cash flow|earnings|dividend|cash flow) yields?\b/gi,['yield']],
 [/\bcurrent assets\b/gi,['current']],[/\bcurrent liabilities\b/gi,['due']],[/\binventor(?:y|ies)\b/gi,['inventory']],[/\b(?:accounts |trade )?receivables?\b/gi,['receivables']],[/\b(?:accounts |trade )?payables?\b/gi,['payables']],[/\b(?:cost of (?:sales|revenues?|goods sold)|cogs)\b/gi,['cost']],
 [/\b(?:share |stock )?(?:buybacks?|repurchases?)\b/gi,['buybacks']],[/\bdividends?(?: paid| payments?)?\b/gi,['dividends']],[/\b(?:stock|share)[- ](?:based )?compensation\b/gi,['comp']],[/\bR&D\b|\bresearch (?:and|&) development\b/gi,['research']],[/\binterest expense\b/gi,['interest']],[/\bincome tax(?:es)?(?: expense)?\b/gi,['tax']],
 [/\binvesting cash flows?\b|\bcash (?:used in|from) investing\b/gi,['invest']],[/\bfinancing cash flows?\b|\bcash (?:used in|from) financing\b/gi,['finance']],
 [/\bgross margins?\b/gi,['grossMargin']],[/\boperating margins?\b/gi,['operatingMargin']],[/\b(?:net|profit)(?: profit| income)? margins?\b/gi,['netMargin']],[/\b(?:free cash flow|fcf) margins?\b/gi,['fcfMargin']],[/\bmargins?\b/gi,ofMargin],
 [/\b(?:revenue|sales)[- ](?:growth|cagr)\b/gi,['revenueGrowth','cagr']],[/\b(?:diluted |basic )?(?:eps|earnings(?: per share)?)[- ]growth\b/gi,['epsGrowth']],[/\b(?:net income|profit)[- ]growth\b/gi,['netGrowth']],[/\b(?:free cash flow|fcf)[- ]growth\b/gi,['fcfGrowth']],[/\b(?:operating (?:income|profit))[- ]growth\b/gi,['operatingGrowth']],[/\bcagr\b|\bcompound annual\b/gi,['cagr']],
 [/\bbasic (?:eps|earnings per share)\b/gi,['basicEPS']],[/\b(?:diluted )?(?:eps|earnings per share)\b/gi,['eps']],
 [/\b(?:trading|price|daily|day[’']?s?|intraday|session) range\b/gi,['price','high','low']],
 [/\boperating (?:income|profit|loss)\b/gi,['operating']],[/\bgross profit\b/gi,['gross']],[/\bnet (?:income|loss|profit|earnings)\b/gi,['net']],
 [/\bfree cash flow\b|\bfcf\b/gi,['fcf']],[/\boperating cash flow\b|\bcash from operations\b/gi,['ocf']],[/\bcash flow\b/gi,['ocf','fcf']],[/\bcapex\b|\bcapital (?:spending|expenditures?)\b/gi,['capex']],
 [/\brevenues?\b|\bsales\b/gi,['revenue']],[/\bprofits?\b/gi,['net','operating','gross']],[/\bearnings\b/gi,['net','eps']],[/\bgrowth\b/gi,['revenueGrowth']],
 [/\bdebt\b/gi,['debt']],[/\b(?:shareholders?[’']? |stockholders?[’']? |book )?equity\b|\bbook value\b/gi,['equity']],[/\btotal assets\b/gi,['assets']],[/\bliabilities\b/gi,['liabilities']],[/\bshares outstanding\b/gi,['shares']],
 // A simple and an exponential average of one length are different lines.
 [/\b\d+[- ]day (?:simple |exponential )?(?:moving )?(?:average|sma|ma|ema)\b/gi,m=>[(/expon|ema/i.test(m)?'ema':'ma')+parseInt(m)]],
 [/\b(?:[se]ma[ -]?\d{1,3}|ma ?(?:20|50|200))\b(?![.,]\d)/gi,m=>[(/^e/i.test(m)?'ema':'ma')+m.match(/\d+/)[0]]],
 // An RSI divergence compares two pivots. The numbers after it can be prices.
 [/\brsi\b(?! divergence)/gi,['rsi']],[/\bmacd\b(?! divergence)/gi,['macd']],[/\b(?:relative )?volume\b|\brvol\b/gi,['rvol','volume']],[/\bhighs?(?: price)?\b|\bhighest price\b/gi,['high']],[/\blows?(?: price)?\b|\blowest price\b/gi,['low']],
 [/\b(?:entry|average cost|cost basis|buy-in)(?: price)?\b/gi,['entry']],[/\b(?:limits?|thresholds?)\b/gi,['limit']],[/\bprices?\b|\btrad(?:es?|ing) (?:at|near|around)\b|\bclos(?:ed|es|ing) (?:at|near|around)\b/gi,['price']]
]
const multiples=['pe','forwardPE','ps','pb','pfcf','peg','evMultiple','rvol'],percents=[...ofMargin,'revenueGrowth','epsGrowth','netGrowth','operatingGrowth','fcfGrowth','cagr','changePct','limit','yield']
const unitless=['rsi','macd','volume','shares','limit']
// "Revenue fell 5%" describes growth, and "8× sales" describes a price multiple.
const reread={percent:{revenue:['revenueGrowth','cagr'],net:['netGrowth'],eps:['epsGrowth'],price:['changePct'],fcf:['fcfGrowth','fcfMargin'],operating:['operatingGrowth']},
 multiple:{price:['pe'],net:['pe'],eps:['pe'],revenue:['ps'],equity:['pb'],fcf:['pfcf'],ocf:['pfcf'],forwardEPS:['forwardPE']},money:{revenueGrowth:['revenue'],epsGrowth:['eps'],netGrowth:['net']}}
function fit(ids,kind){
 if(kind==='number')return ids
 const ok=id=>kind==='multiple'?multiples.includes(id):kind==='percent'?percents.includes(id):id==='limit'||id==='macd'||!multiples.includes(id)&&!percents.includes(id)&&!unitless.includes(id)
 const out=ids.flatMap(id=>ok(id)?[id]:reread[kind]?.[id]||[])
 return out.length?[...new Set(out)]:null
}
const blank=(s,re)=>s.replace(re,m=>' '.repeat(m.length))
export function metricsIn(text){
 const out=[]
 for(const [re,ids] of names)for(const m of text.matchAll(re)){
  const start=m.index,end=start+m[0].length
  if(!out.some(x=>start<x.end&&end>x.start))out.push({start,end,ids:typeof ids==='function'?ids(m[0]):ids})
 }
 return out.sort((a,b)=>a.start-b.start)
}
// Words that tie a metric to the next number, as in "P/E is still about 20".
const link=/^[\s:(|≈~=]*(?:(?:ratios?|multiples?|reading|level|range|figure|value|growth|now|currently|still|just|only|also|has|have|been|was|is|are|were|of|at|near|nearly|around|about|approximately|roughly|over|under|above|below|between|to|from|by|up|down|a|an|the|grew|rose|rises?|increased|gained|climbed|fell|falls?|declined|dropped|decreased|reached|hit|stands|sits|average[sd]?|totall?ed|came in|in)\b[\s:(≈~]*)*$/i
const beside=/^\s*(?:(?:trailing|annual|quarterly|fiscal|diluted|basic|reported|year-over-year|yoy)\s+)*/i
const filler=/^\s*(?:(?:in|of|for|trailing|annual|quarterly|fiscal|total|diluted|basic|reported|year-over-year|yoy|the|an?)\s+)*/i
export function figuresIn(raw,mentions=[],all=false){
 let text=raw;for(const m of mentions)text=text.slice(0,m.start)+' '.repeat(m.end-m.start)+text.slice(m.end)
 const metrics=metricsIn(text)
 for(const re of harmless)text=blank(text,re)
 const out=[]
 for(const m of text.matchAll(figure)){
  const [whole,s1,prefix,s2,digits,scale,mark,suffix]=m,n=Number(digits.replaceAll(',','')),currency=prefix||suffix
  const foreign=[prefix,suffix].some(c=>c&&!/^(?:USD|(?:US|USD\s*)?\$)$/i.test(c.trim()))
  const range=!!s1&&/[\d%×x]$/.test(text.slice(0,m.index)),factor=(scale||'').toLowerCase().trim().split(/\s+/).filter(Boolean).reduce((a,w)=>a*scales[w],1)
  const unit=(mark||'').toLowerCase(),kind=/×|x|times/.test(unit)?'multiple':unit?'percent':currency||factor>1?'money':'number'
  // Bare years are periods, not amounts.
  if(kind==='number'&&/^(?:19|20)\d\d$/.test(digits))continue
  out.push({start:m.index+(range?1:0),end:m.index+whole.trimEnd().length,kind,n,factor,foreign,scaled:!!scale,minus:!!(s1&&!range||s2),decimals:(digits.split('.')[1]||'').length})
 }
 // Either end of a range can carry the unit for both.
 for(let i=1;i<out.length;i++){
  const a=out[i-1],b=out[i],gap=text.slice(a.end,b.start)
  if(!/^\s*(?:[-–—]|to)\s*$/.test(gap)&&!(/^\s*and\s*$/.test(gap)&&/\bbetween\b[^.]{0,12}$/.test(text.slice(0,a.start))))continue
  // "Fell 5% to $950 million" is two figures, not a range.
  if(a.kind!==b.kind&&a.kind!=='number'&&b.kind!=='number')continue
  b.pair=a
  if(a.kind==='number'&&b.kind!=='number')a.kind=b.kind
  else if(b.kind==='number')b.kind=a.kind
  if(b.scaled&&!a.scaled)a.factor=b.factor
 }
 for(const f of out){
  f.value=(f.minus?-1:1)*f.n*f.factor;f.step=.5*10**-f.decimals*f.factor
  const before=metrics.filter(m=>m.end<=f.start).at(-1),gap=before&&text.slice(before.end,f.start)
  const lead=f.end+text.slice(f.end).match(filler)[0].length,after=metrics.find(m=>m.start===lead||m.start===f.end+1)
  const touching=f.end+text.slice(f.end).match(beside)[0].length,own=metrics.find(m=>m.start===touching||text.slice(f.end,m.start)===' (')
  f.linked=!!before&&gap.length<60&&link.test(gap)||!!f.pair?.linked
  if(f.kind==='percent'&&/^\s*of (?:its |total |annual )?(?:revenues?|sales)\b/i.test(text.slice(f.end)))f.metric=ofMargin
  else if(own&&fit(own.ids,f.kind))f.metric=fit(own.ids,f.kind)
  else if(f.linked){
   f.metric=fit((f.pair?.linked?f.pair.base:null)||before.ids,f.kind)
   f.base=f.pair?.base||before.ids
   if(f.kind==='multiple'&&after)f.metric=fit(after.ids,f.kind)||f.metric
   if(!f.metric)f.wrong=true
  }else f.metric=after&&fit(after.ids,f.kind)||metrics.filter(m=>m.end<=f.start).reverse().map(m=>fit(m.ids,f.kind)).find(Boolean)||metrics.filter(m=>m.start>=f.end&&m.start-f.end<30&&!/[,;\d]|\b(?:match\w*|than|above|below|versus|vs|exceeds?|against|from)\b/i.test(text.slice(f.end,m.start))).map(m=>fit(m.ids,f.kind)).find(Boolean)||null
 }
 // Small whole numbers count things unless a metric points at them.
 return all?out:out.filter(f=>!(f.kind==='number'&&Number.isInteger(f.n)&&f.n<=100&&(!f.linked||/^\s*(?:peers?|companies|stocks|points?|of|or more)\b/i.test(text.slice(f.end)))))
}
export function maskFigures(text){
 let out=text
 for(const f of figuresIn(text).reverse())out=out.slice(0,f.start)+'[figure]'+out.slice(f.end)
 return out
}

// ---- Facts
export const labels={revenue:'Revenue',gross:'Gross profit',operating:'Operating income',net:'Net income',eps:'Diluted EPS',basicEPS:'Basic EPS',ocf:'Operating cash flow',capex:'Capital spending',fcf:'Free cash flow',
 grossMargin:'Gross margin',operatingMargin:'Operating margin',netMargin:'Net margin',fcfMargin:'Free cash flow margin',cash:'Cash and equivalents',debt:'Long-term debt',equity:'Shareholders’ equity',assets:'Total assets',liabilities:'Total liabilities',shares:'Shares outstanding',
 inventory:'Inventory',receivables:'Receivables',current:'Current assets',payables:'Accounts payable',due:'Current liabilities',cost:'Cost of sales',research:'Research and development',interest:'Interest expense',tax:'Income tax expense',comp:'Stock compensation',buybacks:'Share buybacks',dividends:'Dividends paid',invest:'Investing cash flow',finance:'Financing cash flow',
 revenueGrowth:'Revenue growth',netGrowth:'Net income growth',epsGrowth:'Diluted EPS growth',operatingGrowth:'Operating income growth',fcfGrowth:'Free cash flow growth'}
export const balance=['cash','debt','equity','assets','liabilities','shares','inventory','receivables','current','payables','due']
const valuationIds={'Trailing P/E':'pe','Forward P/E':'forwardPE','Price / sales':'ps','Price / book':'pb','Price / FCF':'pfcf',PEG:'peg'}
export const amount=n=>{
 const a=Math.abs(n),[size,word]=a>=1e12?[1e12,' trillion']:a>=1e9?[1e9,' billion']:a>=1e6?[1e6,' million']:[1,'']
 return (n<0?'-':'')+'$'+(a/size).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+word
}
function show(metric,kind,value){
 if(metric==='eps'||metric==='basicEPS')return amount(value)+' per share'
 return kind==='percent'?value.toFixed(2)+'%':kind==='money'?amount(value):value.toLocaleString('en-US',{maximumFractionDigits:0})
}
// The fiscal quarter a balance closes, from the date of a fiscal year end. A year can carry either label when it ends early in January or February.
export function fiscalOf(end,close){
 const day=86400000,year=365.25*day,from=Date.parse(end);let to=Date.parse(close)
 if(!Number.isFinite(from)||!Number.isFinite(to))return
 to+=Math.ceil((from-to-20*day)/year)*year
 const left=Math.round((to-from)/day/91.3)
 if(left<4&&Math.abs((to-from)/day-left*91.3)<=20)return {quarter:4-left,years:yearsOf({end:to})}
}
// Labelled SEC and valuation figures for one company, newest period first.
export function companyFacts(symbol,report,values){
 const out=[],points=new Map()
 const add=(metric,kind,value,period,end,more)=>{if(Number.isFinite(value))out.push({symbol,metric,kind,value,period,end,...more,text:labels[metric]+' · '+(period==='point'?'':period+' ended ')+end+' · '+show(metric,kind,value)})}
 if(values){
  if(Number.isFinite(values.price))out.push({symbol,metric:'price',kind:'money',value:values.price,period:'point',end:values.date,text:'Price · '+values.date+' · '+amount(values.price)})
  if(Number.isFinite(values.cap))out.push({symbol,metric:'cap',kind:'money',value:values.cap,period:'point',end:values.date,text:'Market cap · '+values.date+' · '+amount(values.cap)})
  for(const m of values.metrics){
   const value=parseFloat(m.label.replace(/[^\d.]/g,''))
   if(Number.isFinite(value))out.push({symbol,metric:valuationIds[m.name],kind:'multiple',value,period:'point',end:values.date,basis:values.end,text:m.name+' · '+values.date+' · '+m.label+(m.status==='Estimated'?' · estimated':'')})
  }
 }
 if(!report)return out
 for(const [period,rows,count] of [['fiscal year',report.annual,4],['TTM',report.ttm,1],['quarter',report.quarter,5]])for(const row of rows.slice(-count).reverse()){
  // The first fiscal year end on or after this period sets its quarter, so a changed year end does not relabel older quarters.
  const fiscal=fiscalOf(row.end,(report.annual.find(a=>Date.parse(a.end)>=Date.parse(row.end)-20*86400000)||report.annual.at(-1))?.end),newest=row===rows.at(-1)
  for(const metric of Object.keys(labels)){
   const value=row.d[metric]?.v
   if(!balance.includes(metric))add(metric,metric.endsWith('Margin')?'percent':'money',value,period,row.end,{fiscal,newest,ids:row.d[metric]?.ids})
   else if(period!=='TTM'&&Number.isFinite(value)&&!points.has(metric+row.end))points.set(metric+row.end,{metric,value,end:row.end,fiscal,close:period==='fiscal year'||fiscal?.quarter===4,ids:row.d[metric].ids})
  }
  // Growth needs a period one year earlier, the same definition and no split between the two filings.
  const prior=rows.find(r=>{const days=(Date.parse(row.end)-Date.parse(r.end))/86400000;return days>=350&&days<=381})
  for(const [metric,key] of [['revenueGrowth','revenue'],['netGrowth','net'],['epsGrowth','eps'],['operatingGrowth','operating'],['fcfGrowth','fcf']]){
   const a=prior?.d[key],b=row.d[key]
   if(!(a?.v>0)||!b||a.basis!==b.basis)continue
   const filed=[a,b].map(c=>report.refs[c.ids[0]]?.filed).sort()
   if(key==='eps'&&report.qualitySplits?.some(d=>d>filed[0]&&d<=filed[1]))continue
   add(metric,'percent',100*(b.v/a.v-1),period,row.end,{fiscal,newest,ids:b.ids})
  }
 }
 // Newest first. An older balance supports only a statement that gives its date.
 const seen={}
 for(const p of [...points.values()].sort((a,b)=>b.end.localeCompare(a.end))){
  const {metric,value,end,...more}=p,closed=p.close&&!seen[metric+' close']
  add(metric,metric==='shares'?'number':'money',value,'point',end,{...more,...(seen[metric]&&{older:true}),...(closed&&{lastClose:true})})
  seen[metric]=true;if(p.close)seen[metric+' close']=true
 }
 return out
}
const barLabels={price:'Close',high:'Daily high',low:'Daily low',rsi:'RSI',macd:'MACD',ma20:'20-day average',ma50:'50-day average',ma200:'200-day average',rvol:'Relative volume'}
const rowMetrics={growth:'revenueGrowth',cagr:'cagr',annualDilutedEpsGrowthPct:'epsGrowth',gross:'grossMargin',margin:'operatingMargin',net:'netMargin',fcf:'fcfMargin'}
const barMetrics={c:'price',h:'high',l:'low',rsi:'rsi',macd:'macd',ma20:'ma20',ma50:'ma50',ma200:'ma200',ema9:'ema9',ema21:'ema21',ema50:'ema50',ema200:'ema200',rvol:'rvol',v:'volume'}
const holdingMetrics={price:'price',avg:'entry'}
const quoteMetrics={price:'price',changePct:'changePct',marketCap:'cap',shares:'volume'}
const kindOf=id=>multiples.includes(id)?'multiple':percents.includes(id)?'percent':unitless.includes(id)?'number':'money'
// Text written by people or publishers is a lead. It never proves a company figure. Review material mixes both.
const origins={headlines:'press',event:'user',observations:'press',thesis:'user',profile:'user',pastDecisions:'user',review:'review'}
// Grace's paper account and the user's own ledger are different accounts. Every amount keeps the account it came from.
const paperAccount=/\b(?:(?<!\b(?:commercial|white|position|research) )paper(?! (?:loss|gain|profit|products?|compan|mills?|and packag))|simulat(?:ed|ion)|practice(?= (?:account|trad|portfolio|cash|balance))|virtual\b|pretend\b)(?:[- ](?:trad(?:ing|es?)|cash|money|accounts?|portfolio|ledger|balances?|positions?|holdings|simulation)\b)*|\bgrace['’]s (?:own )?(?:accounts?|cash|portfolio|positions?|trades?|holdings|balance)\b/gi
const ownLedger=/\b(?:manual|brokerage|personal|actual|real(?:[- ]money)?)(?: (?:accounts?|portfolio|ledger|cash(?! flow)|money|holdings?|positions?|balances?|investments?))+\b|\b(?:my|our) (?:real|actual|own|manual|personal)\b|\bledger\b/gi
const possessive=/\b(?:my|our|your)(?: [\w’'-]+){0,2}? (?:accounts?|portfolio|cash|money|balances?|holdings?|positions?|shares|stake|investments?|average|entry|cost basis)\b/gi
const holder=/\b(?:you|i|we)(?:['’]ve| (?:currently |still |also |only |now )?(?:have|hold|own))\b/gi
const excluded=/\b(?:not|excluding|except(?: for)?|without|ignoring|outside(?: of)?|other than|apart from|besides|rather than|instead of|separate from|distinct from|different from|unlike)\s+(?:(?:counting|including|using|in|from|on|of)\s+)?(?:(?:the|your|my|our|any)\s+)*$/i
const breaks=/[;,]\s|[.?!]\s|\b(?:while|but|whereas|versus|vs|compared (?:to|with)|compares? (?:to|with)|relative to|next to|and|or|than|against)\b/gi
function accountMentions(text,asking=false){
 const out=[]
 for(const [kind,strong,re] of [['paper',true,paperAccount],['own',true,ownLedger],['own',false,possessive],['own',false,holder]])for(const m of text.matchAll(re)){
  const start=m.index,end=start+m[0].length
  if(out.some(x=>start<x.end&&end>x.start))continue
  const loose=asking&&/^(?:actual|real|personal) (?:cash|money|balance)/i.test(m[0]),grace=asking&&/^you/i.test(m[0])
  if(grace&&re===holder&&!/\bcash\b/i.test(text))continue
  out.push({kind:grace?'paper':kind,strong:strong&&!loose,start,end,noun:re===possessive||loose,out:excluded.test(text.slice(0,start))})
 }
 return out.filter(m=>!m.out).sort((a,b)=>a.start-b.start)
}
const clausesOf=text=>{const cuts=[0,...[...text.matchAll(breaks)].map(m=>m.index),text.length];return cuts.slice(0,-1).map((from,i)=>[from,cuts[i+1]])}
// The accounts a question is about. "My paper account" and "do I have in the simulated portfolio" name one account, not two.
export function accountsAsked(question){
 // "In the paper account, how much cash do I have?" opens with the place.
 const text=question.replace(/^(\W*(?:in|on|for|within|inside|regarding|about)\b[^,;.?!]{0,50}),/i,'$1 '),all=accountMentions(text,true),out=new Set()
 if(/\b(?:both|each|all)(?: of)?(?: (?:my|the|our|your))? accounts\b/i.test(text))return ['own','paper']
 for(const [from,to] of clausesOf(text)){
  const here=all.filter(m=>m.start>=from&&m.start<to),paper=here.find(m=>m.kind==='paper')
  if(paper)out.add('paper')
  // "My cash in the paper account" gives a place. "My cash to the paper account" sets two side by side.
  const beside=m=>m.end<=paper.start?/\b(?:to|with|beside|from)\s+(?:\w+\s+){0,2}$/i.test(text.slice(m.end,paper.start)):!/\b(?:in|on|for|within|inside)\s+(?:\w+\s+)?$/i.test(text.slice(from,paper.start))
  if(here.some(m=>m.kind==='own'&&(m.strong||!paper||m.noun&&beside(m))))out.add('own')
 }
 return [...out].sort()
}
// The account a sentence gives each figure. The nearest named account in its clause wins over a general "you have".
function accountsFor(text,list,carried){
 const all=accountMentions(text),parts=clausesOf(text),kinds=[...new Set(all.map(m=>m.kind))]
 const named=all.filter(m=>m.strong)
 if(/\brespectively\b/i.test(text)&&named.length===list.length)list.forEach((f,i)=>{f.account=named[i].kind;f.accountStrong=true})
 else for(const f of list){
  const at=parts.findIndex(([from,to])=>f.start>=from&&f.start<to),within=k=>all.filter(m=>m.start>=parts[k][0]&&m.start<parts[k][1])
  const pick=k=>{const here=within(k),strong=here.filter(m=>m.strong);return near(strong.length?strong:here,f)}
  let m=pick(at)
  for(let k=at-1;k>=0&&!m;k--)m=pick(k)
  // "$500 in cash and 12 shares in the paper account" shares one place.
  if(!m&&at+1<parts.length){const next=pick(at+1);if(next&&!/\b(?:is|are|was|were|has|have|had|holds?|shows?)\b/i.test(text.slice(parts[at+1][0],next.start)))m=next}
  f.account=m?.kind||carried;f.accountStrong=m?m.strong:!!carried
 }
 return kinds.length===1?kinds[0]:undefined
}
const dayOf=o=>[o?.date,o?.asOf,o?.end].map(d=>String(d||'').match(/^\d{4}-\d\d-\d\d/)?.[0]).find(Boolean)
// `view` means the question is about the chart as it is on screen, which may be scrolled back.
export function contextFacts(rows,{view=false}={}){
 const out=[]
 const text=(s,symbol,origin,end)=>{for(const f of figuresIn(s))for(const metric of f.metric||[null])out.push({symbol,metric,kind:f.kind,value:f.value,origin,end})}
 function walk(value,symbol,origin,key='',end){
  if(out.length>4000)return
  if(typeof value==='number'&&Number.isFinite(value))out.push({symbol,metric:null,kind:/pct|percent|return|weight|alloc|change|score|drawdown|rate/i.test(key)?undefined:'number',value,origin,end})
  else if(typeof value==='string')text(value,symbol,origin,end)
  else if(Array.isArray(value))for(const v of value)walk(v,symbol,origin,key,end)
  else if(value&&typeof value==='object')for(const [k,v] of (end=dayOf(value)||end,Object.entries(value))){
   // The ratio of a Fibonacci level is part of its name, not an amount.
   if(['ratio','level'].includes(k)&&/^[\d.]+%$/.test(v))continue
   if(k==='positions'&&Array.isArray(v))for(const r of v)mapped(r,holdingMetrics,r.ticker);else if(k!=='ticker')walk(v,value.ticker||symbol,origin,k,end)}
 }
 function mapped(row,keys,symbol,extra={}){
  const end=dayOf(row)
  for(const [k,v] of Object.entries(row||{})){
   if(keys[k]&&Number.isFinite(v))out.push({symbol,metric:keys[k],kind:kindOf(keys[k]),value:v,...(end&&{end}),...extra})
   else if(k!=='ticker'&&k!=='tech')walk(v,symbol,undefined,k,end)
  }
 }
 for(const [key,value] of Object.entries(rows||{})){
  if(['selected','mode','priorAnalysis','reportedFigures','screenBelongsTo'].includes(key))continue
  if(key==='companies')for(const r of value||[])mapped(r,rowMetrics,r.ticker,{period:'fiscal year',end:r.end})
  else if(key==='company')mapped(value,rowMetrics,value?.ticker,{period:'fiscal year',end:value?.end})
  else if(key==='quotes')for(const r of value||[])mapped(r,quoteMetrics,r.ticker)
  else if(key==='latestDaily'){
   const at=out.length;mapped(value,barMetrics,rows.selected,{period:'point'})
   for(const f of out.slice(at))f.daily=true
   for(const f of out.slice(at))if(barLabels[f.metric])f.text=barLabels[f.metric]+' · '+(f.end?f.end+' · ':'')+(f.kind==='money'?amount(f.value):f.value.toFixed(2)+(f.kind==='multiple'?'×':''))
  }
  else if(key==='chart'){
   const {endBar,lines,zones,selected:focus,changePct,priceChangePct=changePct,visibleRangeChangePct:move=priceChangePct,...chart}=value||{}
   mapped(endBar,barMetrics,rows.selected);mapped(chart,{high:'high',low:'low'},rows.selected,{window:true,start:dayOf({date:chart.start})})
   if(Number.isFinite(move))out.push({symbol:rows.selected,metric:'changePct',kind:'percent',value:move,window:true,start:dayOf({date:chart.start}),end:dayOf(chart)})
   if(focus?.text)text(String(focus.text),rows.selected,'user',dayOf(focus))
  }
  // A filing excerpt is dated by the periods it names, not by its filing date.
  else if(key==='sources'){
   for(const n of value?.news||[])text(n.title,n.ticker,'press',n.date)
   for(const p of value?.filings||[]){const at=out.length;text(p.text,p.ticker,'filing');for(const f of out.slice(at))f.years=yearsIn(p.text)}
  }
  else if(key==='limits')for(const v of Object.values(value||{})){if(Number.isFinite(v))out.push({metric:'limit',value:v})}
  else if(key==='patterns'||key==='marks'){
   // A note on a drawing is the user's own text.
   const noted=key==='marks'&&Array.isArray(value)?value:[];walk(noted.length?noted.map(({text:note,...m})=>m):value,rows.selected)
   for(const m of noted)if(m?.text)text(String(m.text),rows.selected,'user')
   // A swing or Fibonacci price is a chart level. It is never the share price.
   const levels=v=>{if(Array.isArray(v))v.forEach(levels);else if(v&&typeof v==='object')for(const [k,x] of Object.entries(v)){if(['price','p','target'].includes(k)&&Number.isFinite(x))out.push({symbol:rows.selected,metric:'level',kind:'money',value:x});else levels(x)}}
   levels(value)
  }
  else if(key==='entryPrice'){if(Number.isFinite(value))out.push({symbol:rows.selected,metric:'entry',kind:'money',value})}
  else if(key==='portfolio'||key==='simulation'){
   const account=key==='portfolio'?'own':'paper',day=key==='portfolio'?localDay():snapshotDay(value?.asOf),tag=(from,more)=>{for(const f of out.slice(from))Object.assign(f,{account},more)}
   for(const [k,v] of Object.entries(value||{})){const at=out.length;walk({[k]:v,...(value.asOf&&{asOf:value.asOf})},undefined);tag(at,typeof v==='number'?{field:k,day}:{})}
  }
  else walk(value,key==='alerts'?undefined:rows.selected,origins[key])
 }
 if(rows)out.push(...chartEvidence(rows))
 const chart=rows?.chart,focus=chart?.selected,other=!['day',undefined].includes(chart?.interval)
 for(const f of out){
  // Values from a chart scrolled back, or from an older selected candle, are not today's.
  if(f.daily){if(chart?.historical&&view)f.present=true}
  else if(chart?.historical?f.end===dayOf(chart)||f.role:focus?.historical&&f.end===dayOf(focus)&&f.end!==dayOf(chart))f.then=chart.historical&&view?'shown':'older'
  if(f.daily&&other&&out.some(x=>!x.daily&&(x.role||barLabels[x.metric]||/^e?ma\d/.test(x.metric))&&!['price','high','low'].includes(x.metric)&&sameItem(x,f)))f.off=true
 }
 return out
}
// A figure in an unnamed question still describes the open company, unless the question sets up its own example.
const madeUp=/\b(?:fictional|hypothetical|imaginary|made-up) (?:company|firm|business|stock|example)\b/i,definite=/\b(?:its|it|they|their|this|that|the (?:stock|company|shares?|business|firm))\b/i
const sums=/\b(?:calculate|compute|work out|divided by|multiplied by|minus|percent(?:age)? (?:increase|decrease|change|difference|gain|loss|growth)|what percent(?:age)?|how much (?:did|has|have|does|is|more|less)|what(?:['’]?s| is| was| are| would be) the (?:increase|decrease|change|difference|growth|ratio|return|gain|loss|p\/|price[ -]))|(?:p\/?e|p\/s|p\/b|ratio|multiple)\s*\?/i
const example=/\b(?:an?|any|another|some) (?:[a-z-]+ ){0,2}(?:company|stock|business|firm)s? (?:that |which )?(?:with|has|had|at|trad\w+|worth|earn\w*|valued|whose)\b(?!.*(?:,|\bthe\b))[^.?!]*$/i
const broad=/\b(?:an?|any) (?:[\w\/-]+ ){0,4}$/i
const own=/\b(?:i|we)(?:['’](?:ve|m|d))? (?:have|got|want|plan|can|could|would|am|saved|risk|invest\w*|put)\b[^.?!]{0,30}$|\bmy (?:budget|account|savings|stake)\b[^.?!]{0,30}$/i
const moves=/\b(?:fall|drop|declin|decreas|cut|ris|increas|grow|gain|jump|slow|shrink)\w*(?: by| of)? $/i,moved=/^ (?:\w+ ){0,2}?(?:fall|drop|declin|decreas|cut|ris|increas|growth|gain|jump|slow|reduc)\w*/i
function roleOf(question,f){
 const before=question.slice(0,f.start),clause=before.split(/[.?!;]/).at(-1)
 if(!definite.test(question)&&example.test(before))return {given:true,generic:true}
 if(own.test(clause)&&!/\b(?:worth|valued|company|stock|market)\b/i.test(clause))return {given:true,personal:true}
 return {origin:'user',years:yearsIn(question),...(!definite.test(question)&&broad.test(before)&&{general:true}),...(/\b(?:if|suppose|assum\w+|say)\b/i.test(clause)&&(moves.test(before)||moved.test(question.slice(f.end)))&&{supposed:true})}
}
const yearsIn=text=>[...text.matchAll(/(?<![\d.,$])(?:19|20)\d\d(?![\d%×]|[.,]\d)/g)].map(m=>Number(m[0]))
// Numbers the user typed are assumptions, however long the question is and whether or not it names a company.
// An explicit exercise may use them, so simple changes, differences and ratios between them are allowed too.
// `supplied` is text the dashboard drafted. It counts only where the question still contains it word for word.
// Chart prices in the user's or the dashboard's words keep the item they were given for.
function labelled(text){
 const list=figuresIn(text,[],true)
 bindChart(text,list,{metrics:metricsIn(text)})
 for(const f of list){
  const role=f.roles?.find(r=>!r.any),[low,high]=role?.span?[...role.span].sort((a,b)=>a-b):[]
  f.item=role?{role:role.span?{...role,low,high,edge:f.value===low?'low':'high'}:role.kind==='zone'?{...role,low:f.value,high:f.value}:role}:{}
 }
 return list
}
export function questionFacts(question,named,supplied=''){
 const at=supplied?question.indexOf(supplied):-1,out=[]
 if(at>=0){
  const text=supplied.replace(/["{}[\]]/g,' ').replace(/([a-z])(?=[A-Z])/g,'$1 '),years=yearsIn(text)
  for(const f of labelled(text))for(const metric of f.linked&&f.metric||[null])out.push({metric,kind:f.kind==='number'?undefined:f.kind,value:f.value,origin:'document',years,...f.item})
  question=question.slice(0,at)+' '+question.slice(at+supplied.length)
 }
 const list=labelled(question),open=!named&&at<0,fiction=open&&madeUp.test(question)
 const exercise=open&&!fiction&&list.length>1&&sums.test(question)&&!/\b(?:its|it|they|their|this (?:stock|company|one))\b/i.test(question)
 const tag=fiction||exercise?{given:true}:{origin:'user',years:yearsIn(question)}
 for(const f of list){
  const role=fiction?tag:exercise?{given:true,input:true}:open?roleOf(question,f):tag
  for(const metric of !role.personal&&f.metric?role.supposed?[...f.metric,null]:f.metric:[null])out.push({metric,kind:f.kind,value:f.value,...role,...f.item})
 }
 const few=list.slice(0,6)
 for(const a of few)for(const b of few)if(a!==b&&a.kind===b.kind&&a.value>0){
  out.push({metric:null,kind:'percent',value:100*(b.value/a.value-1),derived:true,...tag},{metric:null,kind:a.kind,value:b.value-a.value,derived:true,...tag})
  if(b.value>=a.value)out.push({metric:null,kind:'multiple',value:b.value/a.value,derived:true,...tag})
 }
 return out
}

// ---- Checks
const group=/\b(?:peers?|similar companies|competitors?|rivals?|industry|sector)\b/gi
// Each kind of unverified figure needs its own credit, so one source is never passed off as another.
const credits={
 press:/\b(?:headlines?|articles?|according to)\b/i,filing:/\b(?:filings?|10-[KQ]|8-K|excerpts?|passages?)\b/i,
 document:/\b(?:supplied|attached|provided|pasted|draft|document|snapshot|(?:your|the) (?:dcf|model|scenario|simulation|backtest))\b/i}
// The user's own number needs credit next to it. A stray "if" or "your" elsewhere in the sentence does not count.
const mine=/\b(?:your (?:note|thesis|assum\w*|figures?|estimates?|entry|records?|recorded|decision|shares|position|purchase|cost|price|target|numbers?|example|scenario|question|input|claim|budget|plan|p\/e|multiple)|you (?:assum\w*|said|say|mention\w*|not\w*|th(?:ink|ought)|stat\w*|gave|cit\w*|record\w*|ask\w*|enter\w*|suggest\w*|propos\w*)|if|assuming|suppose|hypothetical(?:ly)?|(?:stated|assumed|claimed|quoted|proposed)|(?:cannot|can['’]t|could not|couldn['’]t|unable to|did not|do not) (?:verify|confirm|find|match))\b(?!.*\b(?:because|since|but|while|although|so|and|given)\b[^,]*\b(?:has|have|is|was|trades?)\b)[^;,]{0,70}$/i
const doubted=/^[^;,.]{0,40}?\b(?:you (?:gave|assumed|mentioned|stated|quoted|cited|said|suggested|entered)|in your (?:question|note|thesis)|(?:not|n['’]t|cannot be|never) (?:\w+ )?(?:supported|verified|confirmed|supplied|found|backed)|unverified|unsupported|misstat\w*|(?:an? )?(?:\w+ )?assumption)\b/i
// "If the market recovers DEMO keeps its $123 billion value" supposes the recovery, not the value.
const linking=/^(?:the|an?|its|it|that|this|your|you|we|they|company['’]?s?|stock|shares?|business|really|actually|only|still|is|are|was|were|be|has|have|had|of|at|to|around|about|roughly|nearly|some|by|from|in|with|and|current|new|today['’]?s|enterprise|value|valuation|worth|market|cap|capitali[sz]ation|price|sales|revenue|earnings|profit|income|net|gross|operating|free|cash|flow|margins?|growth|trailing|forward|diluted|basic|multiple|ratio|yield|debt|traded?|trades|trading|falls?|fell|drops?|rises?|rose|grows?|grew|p|e|s|ev|eps|fcf|ebitda)$/
const supposes=before=>{
 const m=before.match(/^([\s\S]*)\b(?:if|assuming|suppose|hypothetical(?:ly)?)\b([^;,]*)$/i)
 return !m||(m[2].match(/(?<![\w])[a-z][a-z'’]*/g)||[]).every(w=>linking.test(w))
}
const creditsUser=(sentence,f)=>mine.test(sentence.slice(0,f.start))&&supposes(sentence.slice(0,f.start))||doubted.test(sentence.slice(f.end))
// "A P/E of 99× is high" is a general remark. "The P/E is 99×" is a claim about the open company.
const remark=(sentence,f,mentions)=>(!f.owned||mentions[0]?.start>f.end&&/\b(?:relative to|than|compared (?:to|with)|versus|vs\.?|above|below)\b/i.test(sentence.slice(f.end,mentions[0].start)))&&/^(?:(?:generally|typically|usually|yes|no|in general)[,\s]+)?(?:an?|any|stocks|companies|many|some|most)\b/i.test(sentence)&&/(?:^|\b(?:than|or|and|versus|vs\.?|generally|typically|usually|yes|no|in general|(?:stocks|companies) (?:with|at))[,\s]+)(?:an?|any)\s+(?:[\w\/-]+\s+){0,4}$/i.test(sentence.slice(0,f.start))&&!/\b(?:it|its|they|their|this|current(?:ly)?|today|now|saved|reported|confirmed|the (?:company|stock|shares?|business|firm))\b/i.test(sentence)
const imagined=(sentence,f)=>/\b(?:would|could|might|if)\b/i.test(sentence)&&(moves.test(sentence.slice(0,f.start))||moved.test(sentence.slice(f.end)))
// An exercise may repeat its inputs while showing the sum, not as a statement on their own.
const working=(sentence,list,facts)=>list.length>1&&(/[÷=]|\bdivid\w*|\bmultipl\w*|\bminus\b|\bfrom\b[^.]*\bto\b/i.test(sentence)||list.some(f=>facts.some(x=>x.given&&x.derived&&x.kind===f.kind&&Math.abs(Math.abs(x.value)-Math.abs(f.value))<=f.step+1e-9)))
const falling=/\b(?:fell|falls?|falling|declin\w*|drop\w*|down|decreas\w*|shr[aiu]nk\w*|lower|contract(?:ed|ion|ing)|negative|slid|slipped|lost|minus|reduc\w*)\b/i
const deficit=/\b(?:loss(?:es)?|negative|outflows?|burn(?:ed|ing)?|deficit|minus)\b/i
export const splitSentences=line=>line.split(/(?<=[.!?][*”")]*)(?<!\b(?:Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec|vs|Inc|Corp|Co|Ltd|approx|No|e\.g|i\.e|U\.S)\.)\s+(?=[*“"(\[]*[A-Z\d$])/)
function near(list,f){
 return list.sort((a,b)=>Math.min(Math.abs(a.start-f.end),Math.abs(f.start-a.end))-Math.min(Math.abs(b.start-f.end),Math.abs(f.start-b.end)))[0]
}
// Calendar dates as ranges, so a year, a month and a day can all be compared with dated evidence.
const monthOf=s=>String('janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(s.slice(0,3).toLowerCase())/3+1).padStart(2,'0')
const daysAgo=n=>new Date(Date.now()-n*86400000).toISOString().slice(0,10)
const quarterName='(?:Q([1-4])|([1-4])Q|(first|second|third|fourth|1st|2nd|3rd|4th)[- ](?:fiscal )?quarter)'
const quarterNumber=name=>Number(name)||{first:1,second:2,third:3,fourth:4}[name.toLowerCase()]||parseInt(name)
function quarterOf(name,year,byCalendar){
 const quarter=quarterNumber(name)
 return [year+'-'+String(quarter*3-2).padStart(2,'0')+'-01',year+'-'+String(quarter*3).padStart(2,'0')+'-31','quarter',{quarter,year:Number(year),byCalendar:!!byCalendar}]
}
const spans=[
 // The last session can be up to a long weekend back.
 [/\byesterday(?:['’]s)?\b/gi,()=>[daysAgo(5),daysAgo(0)]],
 [/\b((?:19|20)\d\d-\d\d-\d\d)\b/g,m=>[m[1],m[1]]],
 [/\b(\d{1,2})\/(\d{1,2})\/((?:19|20)\d\d)\b/g,m=>{const d=m[3]+'-'+m[1].padStart(2,'0')+'-'+m[2].padStart(2,'0');return [d,d]}],
 [new RegExp('\\b('+months+')\\b\\.? (\\d{1,2})(?:st|nd|rd|th)?,?\\s+((?:19|20)\\d\\d)\\b','gi'),m=>{const d=m[3]+'-'+monthOf(m[1])+'-'+m[2].padStart(2,'0');return [d,d]}],
 [new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)? (?:of )?('+months+')\\b\\.?,?\\s+((?:19|20)\\d\\d)\\b','gi'),m=>{const d=m[3]+'-'+monthOf(m[2])+'-'+m[1].padStart(2,'0');return [d,d]}],
 [new RegExp('\\b('+months+')\\b\\.?,?\\s+((?:19|20)\\d\\d)\\b','gi'),m=>{const d=m[2]+'-'+monthOf(m[1]);return [d+'-01',d+'-31','month']}],
 [new RegExp('\\b(calendar )?'+quarterName+'(?: of)?[ ,]*(?:(calendar )|fiscal )?(?:year )?(?:(?:FY ?)?((?:19|20)\\d\\d)|(?:FY ?|[\'’])(\\d\\d))(?![\\d.,%×]*\\d|[%×])\\b','gi'),m=>quarterOf(m[2]||m[3]||m[4],m[6]||'20'+m[7],m[1]||m[5])],
 [/\b([1-4])Q(\d\d)\b/gi,m=>quarterOf(m[1],'20'+m[2])],
 [new RegExp('\\b(?:(calendar )|fiscal )?(?:FY ?)?((?:19|20)\\d\\d)(?:[\'’]s)? '+quarterName+'\\b','gi'),m=>quarterOf(m[3]||m[4]||m[5],m[2],m[1])],
 [/\bFY ?['’]?(\d\d)\b(?![\d%×]|[.,]\d)/gi,m=>['20'+m[1]+'-01-01','20'+m[1]+'-12-31','year',{year:2000+Number(m[1])}]],
 [/(?<![$€£\d.,-])\b(calendar (?:year )?)?(?:FY ?)?((?:19|20)\d\d)\b(?![\d%×]|[.,]\d|-\d)/gi,m=>[m[2]+'-01-01',m[2]+'-12-31','year',{year:Number(m[2]),...(m[1]&&{byCalendar:true})}]]
]
function calendar(text){
 const out=[]
 for(const [re,read] of spans)for(const m of text.matchAll(re)){
  const start=m.index,end=start+m[0].length
  if(out.some(x=>start<x.end&&end>x.start))continue
  const [from,to,size='day',more]=read(m);out.push({start,end,from,to,size,...more})
 }
 return out.sort((a,b)=>a.start-b.start)
}
// The comma in "June 1, 2020" does not end a clause.
const joinDates=text=>text.replace(new RegExp('\\b((?:'+months+')\\b\\.? \\d{1,2}(?:st|nd|rd|th)?|(?:'+months+')),(?= (?:19|20)\\d\\d\\b)','gi'),'$1 ')
const ago=/(?<!\b(?:from|than|over|since|versus|vs\.?|to|of) (?:the |a |an )?)\b(?:(?:an?|one|two|three|four|five|six|seven|eight|nine|ten|several|many|\d+) (?:years?|decades?|months?|quarters?) (?:ago|earlier|before)|last (?:year|quarter|month)|(?:previous|prior) (?:year|quarter|month)|year[- ](?:ago|earlier))\b(?!['’]s)/i
// The date a sentence attaches to a price, multiple or balance. Dates for another figure or a future horizon do not count.
function stampOf(text,f,list){
 if(/\brespectively\b/i.test(text)){const each=calendar(text);if(each.length===list.length)return {stamp:each[list.indexOf(f)]}}
 const cuts=[0,...[...text.matchAll(/[;,]\s|\b(?:while|but|whereas|versus|vs|compared|and)\b/gi)].filter(m=>!(m[0]==='and'&&/\bbetween\s+\S+\s*$/.test(text.slice(0,m.index)))).map(m=>m.index),text.length]
 const at=cuts.findLastIndex(c=>c<=f.start),all=calendar(text)
 const usable=d=>{
  if(/\b(?:by|before|until|through|into|toward|towards)\s+(?:late |early |mid-?|the end of |fiscal )?$/i.test(text.slice(0,d.start))&&d.to>new Date().toISOString().slice(0,10))return false
  if(/\b(?:filing|filed|report|10-[KQ])\b[^.]{0,20}$/i.test(text.slice(f.end,d.start))&&d.start>f.end)return false
  // "20× reflects 2025 net income of $400 million" dates the income.
  const next=list.find(g=>g.start>=d.end)
  if(d.start>f.end&&next&&next!==f&&!next.metric?.some(id=>market.has(id))&&!/^\W*(?:(?:in|during|for|at|on|as of|back|late|early|the end of)\W+)*$/i.test(text.slice(f.end,d.start))&&!/[,;]/.test(text.slice(d.end,next.start)))return false
  return !datesEarlier(text,d,f,list)
 }
 const inside=(from,to)=>all.filter(d=>d.start>=from&&d.start<to&&usable(d))
 const near=inside(cuts[at],cuts[at+1]??text.length+1)
 const past=ago.test(text.slice(cuts[at],cuts[at+1]??text.length))
 if(near.length||past){
  const joined=near.length===2&&/^\s*(?:and|to|[-–])\s*$/.test(text.slice(near[0].end,near[1].start))
   // "From $30 million to $40 million between 2024 and 2025" gives each amount its own end.
   if(joined&&list.length===2&&near[0].size==='year'&&near[1].size==='year'&&/\bfrom\s+$/i.test(text.slice(0,list[0].start)))return {past,stamp:near[list.indexOf(f)]}
  return {past,stamp:joined?{from:near[0].from,to:near[1].to,size:'year'}:near.sort((a,b)=>Math.min(Math.abs(a.start-f.end),Math.abs(f.start-a.end))-Math.min(Math.abs(b.start-f.end),Math.abs(f.start-b.end)))[0]}
 }
 for(let i=at-1;i>=0;i--){
  if(list.some(x=>x.start>=cuts[i]&&x.start<cuts[i+1]))break
  const opening=inside(cuts[i],cuts[i+1])
  if(opening.length||ago.test(text.slice(cuts[i],cuts[i+1])))return {past:ago.test(text.slice(cuts[i],cuts[i+1])),stamp:opening.at(-1)}
 }
 return {}
}
// "Rose from 12× in 2020 to 20×" dates the earlier figure, not the later one.
const datesEarlier=(text,d,f,list)=>list.some(g=>g!==f&&g.end<=d.start&&d.end<=f.start&&/^\W*(?:(?:in|during|for|at|on|as of|back|the end of|year[- ]end|fiscal)\W+)*$/i.test(text.slice(g.end,d.start)))
// Period words apply inside their clause. An opening clause such as "In fiscal 2025," covers what follows.
function periodOf(text,f,list){
 const cuts=[0,...[...text.matchAll(/[;,]\s|\b(?:while|but|whereas|versus|vs|compared|and)\b/gi)].map(m=>m.index),text.length]
 const at=cuts.findLastIndex(c=>c<=f.start),clause=[cuts[at],cuts[at+1]??text.length]
 function read([from,to]){
  const part=text.slice(from,to),found=[]
  for(const [period,re] of [['TTM',/\bttm\b|\btrailing\b(?! (?:p\/?e|price|multiple))|\blast (?:twelve|12) months\b|\bfour quarters\b/gi],['quarter',/\bquarter(?:ly)?\b|\bQ[1-4]\b/gi],['fiscal year',/\bannual(?:ly)?\b|\bfull[- ]year\b|\bfiscal\b|\bFY\s?\d*\b|\bfor the year\b/gi]])
   for(const m of part.matchAll(re))found.push({period,start:from+m.index,end:from+m.index+m[0].length})
  // "TTM revenue as of Q1 2026" is still a trailing figure.
  if(found.some(x=>x.period==='TTM'))for(const x of found)if(x.period==='quarter'&&/\b(?:as of|through|ended|ending|at)\s+(?:the (?:end|close) of )?(?:fiscal |calendar )?$/i.test(text.slice(0,x.start)))x.period='TTM'
  const exact=found.some(x=>x.period==='quarter')?found.filter(x=>x.period!=='fiscal year'):found
  const years=[...blank(part,/\d{4}-\d\d-\d\d/g).matchAll(/(?<!\b(?:from|since|than|over) )\b(?:FY\s?)?((?:19|20)\d\d)\b(?![\d,.]*\d|%|×)/gi)].map(m=>({year:Number(m[1]),start:from+m.index,end:from+m.index+m[0].length}))
  const dates=calendar(part).filter(d=>d.size==='day'&&d.from===d.to&&/\b(?:ended|ending|through|as of|on)\s+$/i.test(part.slice(0,d.start))).map(d=>({date:d.from,start:from+d.start,end:from+d.end}))
  const relative=/\b(?:year earlier|year ago|year before|prior[- ]year|previous year|last year)\b/i.test(part)
  return {period:near(exact,f)?.period,year:relative?undefined:near(years.filter(d=>!datesEarlier(text,d,f,list)),f)?.year,date:near(dates,f)?.date,relative}
 }
 const own=read(clause)
 if(own.period||own.year||own.date||own.relative)return own
 for(let i=at-1;i>=0;i--){
  const span=[cuts[i],cuts[i+1]]
  if(list.some(x=>x.start>=span[0]&&x.start<span[1]))break
  const opening=read(span)
  if(opening.period||opening.year)return opening
 }
 return own
}
// ---- Quarters for revenue, earnings, cash flow, margins and other figures measured over a period
const bareQuarter=new RegExp('\\b'+quarterName+'\\b(?! (?:in a row|running|straight))','gi')
// Dated periods, plus a quarter named without its year.
export function periodsIn(text){
 const out=calendar(text)
 for(const m of text.matchAll(bareQuarter)){
  const start=m.index,end=start+m[0].length
  if(!out.some(d=>start<d.end&&end>d.start))out.push({start,end,size:'quarter',quarter:quarterNumber(m[1]||m[2]||m[3])})
 }
 return out.sort((a,b)=>a.start-b.start)
}
// "The quarter ended March 2026" names a period by its last day or month.
const closes=(text,d)=>(d.size==='day'&&d.from===d.to||d.size==='month')&&(/\b(?:quarter|months|period|year)\s+(?:ended|ending|to|through)\s+(?:on )?$/i.test(text.slice(0,d.start))||/^ quarter\b/i.test(text.slice(d.end)))
const dayShift=(date,n)=>new Date(Date.parse(date)+n*86400000).toISOString().slice(0,10)
function move(p,years,quarters=0){
 if(p.size==='year')return {...p,year:p.year+years}
 if(p.size!=='quarter')return {...p,from:dayShift(p.from,years*365+quarters*91),to:dayShift(p.to.replace(/-31$/,'-28'),years*365+quarters*91)}
 const at=(p.year||0)*4+p.quarter-1+years*4+quarters
 return {...p,quarter:(at%4+4)%4+1,year:p.year&&Math.floor(at/4)}
}
// The fiscal years a closing date can carry. A 52-week year that ends in the first days of January belongs to the year before.
const closeYears=end=>{const year=Number(end.slice(0,4)),back=Number(dayShift(end,-15).slice(0,4));return back<year?[back]:yearsOf({end})}
// A balance belongs to a year only on the day the fiscal year closes, or on the last day of a calendar year when the question says calendar.
const closesYear=(fact,p)=>p.byCalendar?fact.end>=p.year+'-12-18'&&fact.end<=(p.year+1)+'-01-10':!!fact.close&&closeYears(fact.end).includes(p.year)
export function inPeriod(fact,p,label){
 if(p.soft&&fact.period==='fiscal year')return true
 if(!fact.end)return false
 if(p.size==='year'&&fact.period==='point'&&balance.includes(fact.metric))return closesYear(fact,p)
 if(p.size==='year')return (fact.period!=='TTM'||label==='TTM')&&(fact.period==='quarter'&&fact.fiscal?fact.fiscal.years:yearsOf(fact)).includes(p.year)
 // Quarters that close on a weekday can end a few days either side of the month end.
 if(p.size!=='quarter')return fact.end>=dayShift(p.from,-10)&&fact.end<=dayShift(p.to.replace(/-31$/,'-28'),13)
 if(fact.period==='fiscal year')return false
 if(fact.fiscal&&!p.byCalendar)return fact.fiscal.quarter===p.quarter&&(!p.year||fact.fiscal.years.includes(p.year))
 const day=dayShift(fact.end,-10)
 return Math.ceil(Number(day.slice(5,7))/3)===p.quarter&&(!p.year||Number(day.slice(0,4))===p.year)
}
const comparing=/\b(?:from|than|versus|vs\.?|against|over|compared (?:to|with))\s+(?:(?:the|its|a|an|in|fiscal|calendar|same|about|around|roughly|nearly)\s+)*$/i
const contrast=/\b(?:from|than|versus|vs|over|against|compared)\b/i
const yearBack='(?:year[- ](?:earlier|ago|before)|prior[- ]year|previous year|last year)',quarterBack='(?:(?:previous|prior|preceding|last) quarter|quarter (?:earlier|ago|before))'
const backAfter=back=>new RegExp('^[\\s(]*(?:(?:in|for|during|reported|the|a|one|its|same|quarter|period|of)\\s+)*'+back+'\\b','i'),backBefore=back=>new RegExp('\\b'+back+'\\b[^,;.]{0,25}$','i')
const yearly=[backAfter(yearBack),backBefore(yearBack)],quarterly=[backAfter(quarterBack),backBefore(quarterBack)]
// The quarter a sentence gives one figure. "base" is what growth is measured from and "also" lists further quarters it claims.
function quartersFor(text,f,list){
 const all=periodsIn(text).filter(d=>d.size==='quarter'||closes(text,d)),also=[]
 if(!all.length)return {also}
 if(/\brespectively\b/i.test(text)&&all.length===list.length)return {own:all[list.indexOf(f)],also}
 const cuts=[0,...[...text.matchAll(/[;,]\s|\b(?:while|but|whereas|versus|vs|compared|and)\b/gi)].filter(m=>!(m[0]==='and'&&/\bbetween\b[^,;]*$/i.test(text.slice(0,m.index)))).map(m=>m.index),text.length]
 const at=cuts.findLastIndex(c=>c<=f.start),part=k=>all.filter(d=>d.start>=cuts[k]&&d.start<cuts[k+1]),counted=k=>list.some(x=>x.start>=cuts[k]&&x.start<cuts[k+1])
 // In "rose from $60 million to $75 million in Q1 2026" the date belongs to the second amount.
 const started=comparing.test(text.slice(0,f.start))
 const belongs=d=>!datesEarlier(text,d,f,list)&&!list.some(g=>g.start>=f.end&&g.end<=d.start&&(started||contrast.test(text.slice(f.end,g.start))))
 const measured=d=>d.start>=f.end&&comparing.test(text.slice(0,d.start))
 const here=part(at),mine=here.filter(d=>belongs(d)&&!/\bbetween\s+$/i.test(text.slice(0,d.start)))
 let base=mine.find(measured),own=near(mine.filter(d=>!measured(d)),f)
 // "From Q1 2025 to Q1 2026, revenue rose from $60 million to $75 million" opens with both ends.
 for(let k=at-1;k>=0&&!own&&!counted(k);k--){const opening=part(k);if(opening.length)own={...opening.at(-1),either:opening}}
 // "in Q1 2026 and Q3 2026" claims both.
 for(let k=at+1;k<cuts.length-1;k++){
  if(!/\w/.test(text.slice(cuts[k],cuts[k+1])))continue
  const d=part(k)[0]
  if(!d||counted(k)||/\w/.test(text.slice(d.end,cuts[k+1]).replace(/\b(?:too|as well|again|alike)\b/gi,'')))break
  const lead=text.slice(cuts[k],d.start)
  if(/^(?:vs\.?|versus|compared (?:to|with))\s+(?:(?:the|fiscal|calendar)\s+)*$/i.test(lead)){base??=d;break}
  if(!/^[;,\s]*(?:(?:and|also|again|both|in|for|during|of|the|all|fiscal|calendar|then)\s+)*$/i.test(lead))break
  if(own)also.push(d);else own=d
 }
 return {own,base,also,other:here.find(d=>!belongs(d))}
}
// Every group in the result needs evidence from one of its periods. A figure without a period takes the one already set in the reply, then the one asked about.
function periodNeeds(text,f,i,list,ctx){
 const {own,base,also,other}=quartersFor(text,f,list),growing=f.metric?.some(m=>/Growth|cagr/.test(m)),needs=growing&&base?[[move(base,1)]]:[]
 const said=list.slice(0,i).flatMap(g=>g.claims||[]),before=text.slice(0,f.start),after=text.slice(f.end)
 const set=f.set?.size==='quarter'?[f.set]:ctx.spoken(),steps=quarterly.some((re,n)=>re.test(n?f.before:after))?[[0,-1]]:yearly.some((re,n)=>re.test(n?f.before:after))?[[-1,0]]:null
 if(f.set&&set[0]===f.set)f.year=undefined
 const need=any=>{f.claims=any;return any.length?[...needs,any]:needs}
 if(own){
  f.dated=true
  if(own.size!=='quarter')return [...need([own]),...also.map(d=>[d])]
  if(f.period!=='TTM')f.period='quarter'
  let any=own.either||[own]
  if(!own.year){
   const same=[...set,...ctx.asked.periods].filter(p=>p.quarter===own.quarter&&p.year),years=ctx.asked.periods.filter(p=>p.size==='year')
   if(f.year)any=[{...own,year:f.year}]
   else if(same.length)any=steps?same.map(p=>move(p,...steps[0])):same
   else if(years.length&&!steps)any=years.map(p=>({...own,year:p.year}))
  }
  return [...need(any),...also.map(d=>[d])]
 }
 if(f.date)return needs
 // "Up 25% from Q1 2025" names the earlier quarter, not the year of the growth.
 if(needs.length){f.dated=true;f.year=undefined}
 const fits=p=>f.period==='TTM'?ctx.asked.trailing:f.period==='fiscal year'?p.size==='year':true
 if(!growing&&(!f.year||f.year===other?.year)&&(steps||comparing.test(before))){
  if(f.year)f.dated=true
  const from=(said.length?said:other?[other]:set.length?set:ctx.asked.periods).filter(fits)
  return need(from.flatMap(p=>[...(from.length>1&&!steps?[p]:[]),...(steps||[[-1,0],[0,-1]]).filter(([,q])=>!q||p.size!=='year').map(s=>move(p,...s))]))
 }
 if(/\b(?:latest|most recent|newest|last reported|now|currently)\b[^,;]*$/i.test(before)){f.latest=true;return needs}
 // "Quarterly revenue in 2026" still answers for the quarter in the question.
 if(f.year)return need(ctx.asked.periods.filter(p=>p.size==='quarter'&&(!p.year||p.year===f.year)&&fits(p)).map(p=>({...p,soft:true})))
 const metrics=JSON.stringify(f.metric),carried=growing||!list.slice(0,i).some(g=>JSON.stringify(g.metric)===metrics)?said:[]
 return need((carried.length?carried:set.length?set:ctx.asked.periods).filter(fits))
}
// The periods a question asks about. A short follow-up keeps the period of the question before it.
export function askedPeriods(question,past=[],supplied=''){
 const quoteDates=[]
 const text=joinDates((supplied?question.replace(supplied,' '):question).replace(/^\[[^\]]*\]\s*/,'')),periods=[],current=/\b(?:latest|current(?:ly)?|now|today)\b/i.test(text)
 for(const part of text.split(/(?<=[.?!])\s+/)){
  // The date of the user's own trade is not a reporting period.
  if(/\b(?:i|we)(?:['’]ve)?\b[^.?!]{0,15}\b(?:bought|sold|own(?:ed)?|held|invested|purchased|entered|started)\b/i.test(part))continue
  const dates=periodsIn(part)
  if(!current)quoteDates.push(...dates.filter(d=>d.from&&!closes(part,d)))
  let list=dates.filter(d=>d.size==='quarter'||d.size==='year'||closes(part,d))
  for(const d of list)if(d.size==='year'&&!d.byCalendar&&(/\b(?:end|close) of (?:the )?(?:year )?$/i.test(part.slice(0,d.start))||/^ year[- ]?end\b/i.test(part.slice(d.end))))d.closing=true
  const years=list.filter(d=>d.size==='year'),bare=list.filter(d=>d.quarter&&!d.year)
  // "Third quarter revenue in 2026" splits one period in two.
  if(bare.length&&years.length===1){for(const d of bare)d.year=years[0].year;list=list.filter(d=>d!==years[0])}
  list.forEach((d,i)=>{
   const next=list[i+1],before=part.slice(0,d.start),gap=next?part.slice(d.end,next.start):''
   if(d.quarter&&!d.year&&next?.quarter)d.year=next.year
   if(next?.size===d.size&&d.year&&next.year&&(/^\s*(?:to|through|until|[-–—])\s*$/i.test(gap)||/^\s*and\s*$/i.test(gap)&&/\bbetween\s+$/i.test(before))){
    for(let p=d,n=0;n<40&&(p.year*4+(p.quarter||0))<next.year*4+(next.quarter||0);n++){periods.push(p);p=d.quarter?move(p,0,1):move(p,1)}
    return
   }
   if(/\b(?:since|than|after|until)\s+(?:(?:in|the|fiscal|calendar|end|of)\s+)*$/i.test(before)||d.to>daysAgo(0)&&/\bby\s+(?:(?:the|end|of|late|early|fiscal)\s+)*$/i.test(before))return
   if(d.size==='year'&&(current||/\bfrom\s+(?:fiscal\s+)?$/i.test(before)))return
   if(list.length===1&&/\b(?:compare[sd]? (?:to|with)|versus|vs\.?|against)\s+(?:(?:the|fiscal|calendar)\s+)*$/i.test(before))return
   periods.push(d)
  })
 }
 if(!periods.length&&!quoteDates.length&&!current&&past.length&&/^\W*(?:and|what about|how about|also|same|then)\b|\b(?:that|the same) (?:quarter|period|year)\b/i.test(text))return askedPeriods(past.at(-1),past.slice(0,-1))
 return {periods,quoteDates,trailing:/\bttm\b|\btrailing\b|\b(?:twelve|12) months\b/i.test(text)}
}
// "Last fiscal year" is the latest completed year in the saved filings, so it is read from them.
const yearWords='(?: (?:completed|reported|full|complete))*(?: (?:fiscal|financial|annual))? year(?:[- ]end)?\\b(?!s| (?:ago|earlier))'
export const relativeYear=question=>new RegExp('\\b(?:since|from) (?:the )?(?:end of (?:the )?)?(?:last|latest|previous|prior|past|most recent(?:ly)?)'+yearWords,'i').test(question)?'since'
 :new RegExp('(?<!\\b(?:than|versus|vs\\.?|against|to|with|over) (?:the |its )?)\\b(?:last|latest|previous|prior|past|most recent(?:ly)?)'+yearWords,'i').test(question)?'last'
 :new RegExp('\\b(?:this|current)'+yearWords,'i').test(question)?'this'
 // "At year-end" without a year asks for the latest close.
 :/\byear[- ]end\b|\bend of (?:the |its )?(?:fiscal |financial )?year\b(?! \d)/i.test(question)&&!/(?:19|20)\d\d|\bFY ?\d/i.test(question)?'last':undefined
export const lastClose=report=>(report?.annual||[]).map(r=>r.end).sort().at(-1)
// The dates a balance question names, including single days. A relative year becomes its closing date.
export function balancePeriods(asked,question,report){
 const named=[...asked.periods,...(asked.quoteDates||[]).filter(d=>['day','month'].includes(d.size)&&!asked.periods.some(p=>p.from===d.from&&p.to===d.to))],end=lastClose(report)
 const past=new Date().getUTCFullYear()-1
 if(!named.length&&/\b(?:last|previous|prior|past) calendar year\b/i.test(question))return [{size:'year',year:past,byCalendar:true,from:past+'-01-01',to:past+'-12-31'}]
 return !named.length&&relativeYear(question)==='last'&&end?[{size:'close',from:end,to:end}]:named
}
// ---- Dates for account balances. Saved account data is one snapshot of the present, never a history.
const localDay=(date=new Date(),back=0)=>{const d=new Date(date);d.setDate(d.getDate()-back);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
// A saved time is read in local time, so an evening check does not move to the next day.
export const snapshotDay=v=>/^\d{4}-\d\d-\d\d$/.test(v||'')?v:Number.isNaN(Date.parse(v||''))?undefined:localDay(v)
export function paperCheck(simulation){
 const day=snapshotDay(simulation?.asOf)
 return {day,current:day===localDay(),label:day?'checked '+day:'check date unavailable'}
}
const howMany='(?:an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|several|many|some|(?:a )?few|(?:a )?couple(?: of)?|\\d+)',weekday='(?:mon|tues|wednes|thurs|fri|satur|sun)day'
const spell='(?:(?:fiscal|financial|calendar|trading|business|full|completed|reported) )*(?:day|night|evening|morning|afternoon|week|weekend|month|quarter|year|decade|session)s?'
const monthDay=(name,day)=>{const now=localDay(),on=year=>year+'-'+monthOf(name)+'-'+(day?day.padStart(2,'0'):'01'),year=Number(now.slice(0,4)),from=on(on(year)>now?year-1:year);return {from,to:day?from:from.slice(0,8)+'31'}}
const times=[
 [/\b(?:the )?day before yesterday\b/gi,()=>({from:localDay(undefined,2),to:localDay(undefined,2)})],
 [/\byesterday\b/gi,()=>({from:localDay(undefined,1),to:localDay(undefined,1)})],
 [new RegExp('\\b'+howMany+' '+spell+' (?:ago|earlier|before|back|prior)\\b(?: today)?','gi')],
 [new RegExp('\\b(?:(?:this|the same|same) (?:time|day|week|month) )?(?:last|previous|prior|past|preceding) (?:'+howMany+' )?(?:'+spell+'|'+weekday+'|'+months+'|spring|summer|fall|autumn|winter|christmas|time)\\b','gi')],
 [/\b(?:the )?(?:day|week|month|quarter|year) before(?: last)?\b/gi],
 [/\bearlier (?:today|this (?:week|month|quarter|year))\b|\bthis morning\b/gi],
 [/\b(?:start|beginning|middle|end|close) of (?:the |this )?(?:fiscal |calendar )?(?:day|week|month|quarter|year)\b(?! (?:19|20)\d\d)|(?<!\d )\b(?:year|month|quarter)[- ]end\b/gi],
 [/\b(?:when|before|since) (?:i|we|you|grace|it|my|your|the)\b[^,;.?!]{0,50}?\b(?:bought|sold|started|opened|began|made|took|did|was|were|had|joined|withdrew|\w{3,}ed)\b[^,;.?!]{0,40}/gi],
 [/\b(?:back then|at (?:that|the) time|that (?:same )?(?:day|week|month|quarter|year)|previously|formerly|originally|initially|historically|in the past|used to|ever|all[- ]time)\b/gi],
 [new RegExp('(?<=\\b(?:in|on|since|during|for|from|of|by|until) (?:early |late |mid-?)?)('+months+')\\b\\.?(?: (\\d{1,2})(?:st|nd|rd|th)?)?(?!,?\\s*\\d)','gi'),m=>monthDay(m[1],m[2])],
 // These name a past day only beside a verb in the past tense, so "cash to use on Monday" is left alone.
 [new RegExp('\\bbefore (?:the|that|my|your) (?:[\\w-]+ )?(?:trade|sale|purchase|order|deposit|withdrawal|split|crash)\\b|(?<=\\b(?:in|over|during|on|at) (?:the )?)(?:spring|summer|autumn|fall|winter|christmas|thanksgiving|easter|halloween|new year)(?:[\'’]s)?(?: day| eve)?\\b|(?<=\\bon )'+weekday+'\\b|(?<=\\bon the )\\d{1,2}(?:st|nd|rd|th)\\b|\\b(?:the other day|recently|lately|(?:a|some|a long) (?:while|time) (?:ago|back))\\b|\\b(?:19|20)\\d0s\\b|(?<=\\bin )[\'’]\\d\\d\\b|\\b(?:opening|starting|initial|original|highest|lowest|peak|record|average)(?= (?:[\\w’\']+ ){0,2}(?:cash|balance|amount)\\b)|\\bstart with\\b|\\buse to\\b','gi'),()=>({loose:true})],
 [/\b(?:now|currently|current|today|at present|presently|at the moment|latest|these days)\b/gi,()=>({now:true})]
]
// Every time a text names. One without a range, such as "last year", lies in the past on a day no snapshot can prove.
function accountTimes(text){
 const out=[],today=localDay(),free=(start,end)=>!out.some(x=>start<x.end&&end>x.start)
 for(const [re,read] of times)for(const m of text.matchAll(re))if(free(m.index,m.index+m[0].length))out.push({start:m.index,end:m.index+m[0].length,...read?.(m)})
 for(const {start,end,from,to,size,byCalendar} of periodsIn(text))if(free(start,end))out.push({start,end,from,to,size,byCalendar})
 return out.flatMap(t=>{
  const edge=text.slice(0,t.start).match(/\b(?:(start|beginning)|end|close) of (?:the )?(?:(?:fiscal|calendar) )?(?:year )?$/i),after=text.slice(t.end).match(/^(?:['’]s)?[- ]year[- ]?end\b/i)
  if(edge||after){
   if(edge)t.start=edge.index;else t.end+=after[0].length
   if(t.from){const last=t.to.endsWith('-31')?new Date(Date.UTC(Number(t.to.slice(0,4)),Number(t.to.slice(5,7)),0)).toISOString().slice(0,10):t.to,day=edge?.[1]?t.from:last;t.from=t.to=day}
  }
  const before=text.slice(0,t.start),told=/\b(?:had|was|were|did|held|stood)\b/i.test(text)
  if(t.loose&&!told)return []
  // "Enough until 2030" is a horizon, not the date of the balance.
  if(!t.now&&/\b(?:by|until|till|through|into|towards?|before|to last)\s+(?:the )?$/i.test(before)&&(t.from?t.to>today:!told))return []
  return [{...t,since:/^since\b/i.test(text.slice(t.start,t.end))||/\bsince\s+(?:the )?$/i.test(before)}]
 }).sort((a,b)=>a.start-b.start)
}
const covers=(t,day)=>!!(day&&t.from&&day>=t.from&&day<=t.to)
const timeCuts=text=>[0,...[...text.matchAll(/[;,]\s|[.?!]\s|\b(?:while|but|whereas|versus|vs|compared|and)\b/gi)].map(m=>m.index),text.length]
// Remove the times from a text. What remains shows whether it said anything else.
const withoutTimes=text=>accountTimes(text).reduceRight((s,t)=>s.slice(0,t.start)+' '+s.slice(t.end),text)
const onlyTime=clause=>/^(?:\W|\b(?:and|or|but|in|on|at|as|of|for|from|to|the|by|during|since|back|then|both|about|only|early|late|what|how|also|compared?|with|versus|vs|than)\b)*$/i.test(withoutTimes(clause))
export const followUp=/^\W*(?:and|also|same|then|what about|how about)\b/i
// The dates a question gives an account. A date in a clause about something else, such as company revenue, does not count.
export function accountDates(question,past=[]){
 const text=joinDates(question.replace(/^\[[^\]]*\]\s*/,'')),cuts=timeCuts(text),marks=accountMentions(text,true),out={past:[],now:false},today=localDay(),told=/\b(?:had|was|were|did)\b/i.test(text)
 for(const t of accountTimes(text)){
  const at=cuts.findLastIndex(c=>c<=t.start),[from,to]=[cuts[at],cuts[at+1]??text.length],clause=text.slice(from,to)
  if(!onlyTime(clause)&&!marks.some(m=>m.start<to&&m.end>from)&&(marks.length||!/\b(?:cash|balance)\b(?! sheet)/i.test(clause)))continue
  // "Cash after I bought it in 2024" dates the trade.
  if(/\bafter (?:i|we)\b[^,;.?!]*$/i.test(text.slice(0,t.start)))continue
  if(t.now)out.now=true;else if(told||!t.from||t.from<=today)out.past.push(t)
 }
 // "And in my paper account?" keeps the date of the question before it. A question in the present tense does not.
 if(!out.past.length&&!out.now&&past.length&&followUp.test(text)&&(/\b(?:did|had|was|were)\b/i.test(text)||!/\b(?:is|are|do|does|have|has|should|can|could|will|would)\b/i.test(text)))return accountDates(past.at(-1),past.slice(0,-1))
 return out
}
// True when the saved snapshot was taken inside every requested date.
export const snapshotCovers=(dates,day)=>dates.past.every(t=>covers(t,day))
export const undatedText=withoutTimes
// The time a sentence gives an account figure. The figure's own clause wins, then an opening or closing time phrase, then the line before it.
function accountTimeOf(text,f,list,prior){
 const cuts=timeCuts(text),all=accountTimes(text),at=cuts.findLastIndex(c=>c<=f.start),clause=i=>text.slice(cuts[i],cuts[i+1]??text.length)
 const about=t=>!/^(?:['’]s)?\s+(?:(?:fiscal|annual|quarterly|full-year)\s+)?(?:results?|earnings|revenue|sales|income|reports?|filings?|guidance|10-[KQ])\b/i.test(text.slice(t.end))&&!metricsIn(text.slice(Math.min(f.end,t.end),Math.max(f.start,t.start))).some(m=>!m.ids.includes('cash'))
 const inside=i=>i<cuts.length-1?all.filter(t=>t.start>=cuts[i]&&t.start<cuts[i+1]&&about(t)):[],read=found=>{const past=found.filter(t=>!t.now);return past.length?{past}:found.length?{now:true}:undefined}
 const own=read(inside(at))
 if(own)return own
 const held=/\b(?:had|was|were|held|stood|totaled)\b/i.test(clause(at)),figure=i=>list.some(x=>x.start>=cuts[i]&&x.start<(cuts[i+1]??text.length))
 if(inside(at+1).length&&!figure(at+1)&&onlyTime(clause(at+1)))return read(inside(at+1))
 for(let i=at-1;i>=0&&!figure(i);i--)if(inside(i).length&&(held||onlyTime(clause(i))))return read(inside(i))
 const above=prior&&(prior.heading||held)?accountTimes(prior.text):[]
 return read(above)
}
// Totals that build up over time can be given "since" a date. A balance cannot.
const cumulative=/realized|gain|profit|loss|p.?n.?l|drawdown|wins|dividend|contribut|deposit|fee/i
const market=new Set([...multiples,'price','high','low','cap','rsi','macd','ma20','ma50','ma200','volume','changePct'])
// Prices, multiples and balances describe one day. A claim about another day needs evidence from that day.
function sameTime(fact,f){
 if(!f.stamp&&!f.past)return true
 if(f.past||!fact.end)return false
 const {from,to,size}=f.stamp,within=d=>d&&d>=from&&d<=to
 if(fact.window)return (fact.start||fact.end)<=to&&fact.end>=from
 if(balance.includes(fact.metric)&&size==='quarter'){
  const {quarter,year,byCalendar}=f.stamp
  if(fact.fiscal&&!byCalendar)return fact.fiscal.quarter===quarter&&fact.fiscal.years.includes(year)
  // Quarters that close on a weekday can end a few days into the next month.
  return within(new Date(Date.parse(fact.end)-10*86400000).toISOString().slice(0,10))
 }
 if(balance.includes(fact.metric)){
  if(size!=='year')return within(fact.end)
  const [first,last]=[from,to].map(d=>Number(d.slice(0,4)))
  return [first,last].some(year=>closesYear(fact,{...f.stamp,year}))
 }
 return within(fact.end)||size==='day'&&within(fact.basis)
}
const yearsOf=fact=>{const end=typeof fact.end==='number'?fact.end:Date.parse(fact.end);return [end,end-45*86400000].map(t=>new Date(t).getUTCFullYear())}
const nowWords=/\b(?:now|current(?:ly)?|today(?:['’]s)?|latest|at present|right now|most recent(?:ly)?|these days)\b/i,pastWords=/\b(?:was|were|had|closed|stood|traded|then|at (?:that|the) time|as of)\b/i
function supports(fact,f,ctx){
 if(!Number.isFinite(fact.value))return false
 if(f.wrong&&!ctx.role||f.foreign)return false
 // Candle. A past chart says nothing about now, and today's reading says nothing about a past chart.
 if(fact.then&&(nowWords.test(f.clause)||fact.then==='older'&&!f.stamp&&!pastWords.test(ctx.sentence)))return false
 if(fact.present&&!f.stamp&&!nowWords.test(f.clause))return false
 if(fact.off&&!/\bda(?:y|ily)\b/i.test(ctx.sentence))return false
 // Account. An amount from one account never describes the other, a company or an account the reply leaves open.
 const holdings=/\b(?:cash|balances?|accounts?|portfolio|ledger)\b/i
 if(fact.account&&fact.metric!=='price'){
  const single=ctx.asked.accounts?.length===1?ctx.asked.accounts[0]:ctx.accounts.length===1?ctx.accounts[0]:undefined
  const claimed=f.accountStrong?f.account:single||f.account
  if(claimed!==fact.account||f.owned&&!f.account&&!fact.symbol)return false
  if(fact.field&&/\bcash\b/i.test(f.around)&&fact.field!=='cash'&&!/\b(?:total|value|worth|gains?|loss(?:es)?|profits?|realized|unrealized|contributed|deposit\w*|dividends?|p&l)\b/i.test(f.around))return false
  if(fact.field==='cash'&&/\b(?:worth|total)\b/i.test(f.around)&&!/\bcash\b/i.test(f.around))return false
  // Date. The snapshot proves only its own day. A reply without a date takes the date of the question.
  const wanted=ctx.asked.accountDates?.past||[],stands=t=>covers(t,fact.day)||t.since&&cumulative.test(fact.field)
  // A saved paper balance cannot establish today's cash after a missed scan.
  if(fact.account==='paper'&&fact.field==='cash'&&fact.day!==localDay()){
   if(f.time?.now||/\b(?:today|right now|currently)\b/i.test(ctx.sentence))return false
   if(fact.day&&!f.time?.past&&!wanted.length)return false
  }
  if(fact.field&&!(f.time?f.time.now||f.time.past.every(stands):wanted.every(stands)))return false
  // An order is not a cash balance.
  if(!fact.field&&fact.kind!=='percent'&&(wanted.length||f.time?.past)&&(/\bcash\b[^,;]{0,40}$/i.test(f.before)||/^\s*(?:in |of )?cash\b/i.test(f.next)))return false
 }else if(f.account&&!f.owned&&!f.metric&&f.kind==='money'&&fact.symbol&&fact.period&&!fact.origin&&!fact.given&&holdings.test(f.around))return false
 // Company
 if(f.symbol==='peers'){if(!fact.origin)return false}
 else if(fact.symbol&&(f.symbol?fact.symbol!==f.symbol:ctx.several))return false
 // The visible chart can span years, so its move is never a daily one.
 if(fact.window&&ctx.daily)return false
 // Evidence
 if(fact.origin&&!ctx.credit[fact.origin]&&!(fact.general&&ctx.remark)&&!(fact.supposed&&ctx.imagined)&&!(ctx.role&&fact.origin==='document')&&(f.metric||fact.metric||fact.origin==='user'))return false
 if(fact.years&&f.year&&!fact.years.includes(f.year))return false
 // Arithmetic on supplied numbers says nothing about a real company.
 if(fact.given&&f.owned&&!ctx.credit.user||fact.input&&!ctx.working||fact.generic&&/\b(?:its|it|the (?:stock|company|shares?|business|firm))\b/i.test(ctx.sentence))return false
 if(fact.personal&&!(f.metric?/\byour\b/i:/\b(?:you|your|with)\b/i).test(ctx.sentence))return false
 // Item. A number given to a level, band, zone or drawing needs that very item. Another item at the same price does not count.
 if(ctx.role){if(!fitsRole(fact,ctx.role,f,ctx.env,ctx.sentence))return false}
 else if(f.price&&(fact.metric==='level'||fact.role)){if(f.price!=='move'||!(fact.role?.kind==='swing'||fact.role?.kind==='anchor'&&fact.role.drawing==='auto'))return false}
 else if(fact.metric==='level'){
  if(f.metric&&(!f.metric.some(m=>['price','high','low'].includes(m))||/\b(?:daily|day['’]?s|today['’]?s|session|intraday|chart|visible|52[- ]week)\s+(?:\w+\s+)?(?:highs?|lows?)\b/i.test(f.before)||!/\b(?:fib\w*|retrace\w*|extensions?|levels?|swings?|support|resistance|pivots?|zones?|lines?|drawings?|vwap|bollinger|bands?)\b/i.test(ctx.sentence)||/\b(?:trad(?:es?|ing)|clos(?:ed?|es|ing)|price (?:is|was)|currently|now|last)\s*(?:at|near|around)?\s*$/i.test(f.before)))return false
 }else if(f.metric&&!f.metric.includes(fact.metric)&&!(fact.given&&(fact.derived||!fact.metric))&&!(!fact.metric&&(ctx.loose||fact.origin)))return false
 // Unit. A bare context number can be money or a percentage, never a multiple.
 if(fact.kind?!(fact.kind===f.kind||f.kind==='number'||fact.kind==='number'&&f.kind==='money'):f.kind==='multiple')return false
 // Amount, to the precision shown. "$1 billion" is too coarse for $1.4 billion.
 const gap=Math.abs(Math.abs(fact.value)-Math.abs(f.value))
 // A zone or a role checks its own amount when it is a range.
 if(!(ctx.role&&zoned(ctx.role,fact)))if(gap>f.step+Math.abs(fact.value)*1e-9||f.scaled&&gap>Math.abs(fact.value)*.06)return false
 // Direction
 const moving=f.metric?.some(m=>/Growth|cagr|changePct/.test(m))
 if(f.metric&&(moving||f.kind==='money'||f.kind==='percent')&&!(fact.origin&&!fact.derived)&&fact.value!==0&&!f.metric.includes('capex')){
  const words=moving&&!/\b(?:to|at)\s*$/i.test(f.before)?falling:deficit
  if((fact.value<0)!==(f.value<0||words.test(f.before)||moving&&falling.test(f.next)))return false
 }
 // Period
 if(['fiscal year','quarter','TTM'].includes(fact.period)){
  if(f.period&&f.period!==fact.period)return false
  if(fact.period==='quarter'&&f.period!=='quarter'&&!ctx.quarterly&&!ctx.any?.some(p=>p.size!=='year'))return false
  if(f.latest&&fact.newest===false)return false
  if(fact.period==='fiscal year'&&fact.newest===false&&!f.year&&/\b(?:last|latest|most recent) (?:(?:completed|reported|full) )?fiscal year\b/i.test(f.around))return false
 }
 // An older balance needs its date in the reply, and so does each of several requested ones. A quarter is never the year-end.
 if(balance.includes(fact.metric)&&fact.period==='point'&&!f.stamp&&!f.past){
  const closing=/\byear[- ]end\b|\bend of (?:the |its |last |that )*(?:fiscal |calendar )?year\b/i.test(f.around)
  if(ctx.asked.periods.length>1&&!f.dated)return false
  if(fact.older&&!ctx.any&&!(fact.lastClose&&(closing||f.period==='fiscal year')))return false
  if(fact.close===false&&(closing||f.period==='fiscal year'))return false
 }
 // Balances with their own date are checked by sameTime.
 if(ctx.any&&!fact.origin&&!fact.given&&(['fiscal year','quarter','TTM'].includes(fact.period)||balance.includes(fact.metric)&&!f.stamp&&!f.past)&&!ctx.any.some(p=>inPeriod(fact,p,f.period)))return false
 const item=fact.role||/^e?ma\d+$/.test(fact.metric)
 if(item&&!fact.origin){
  const lasting=['fib','mark','drawing','path','anchor'].includes(fact.role?.kind)
  if(!lasting&&!f.stamp&&!f.past&&ctx.asked.quoteDates?.length&&!ctx.asked.quoteDates.some(d=>fact.end>=d.from&&fact.end<=d.to))return false
  // A drawn level holds from its second anchor to the candle on screen. An average has one value per candle.
  return lasting?!f.stamp||fact.since?!f.stamp||f.stamp.to>=fact.since&&(!fact.end||f.stamp.from<=fact.end):sameTime(fact,f):sameTime(fact,f)
 }
 const quote=market.has(fact.metric)||!fact.metric&&f.metric?.some(id=>market.has(id))&&!fact.origin&&!fact.given
 // An undated valuation inherits the requested quote date, never the earnings date.
 if(quote&&!f.stamp&&!f.past&&!f.latest&&ctx.asked.quoteDates?.length&&!ctx.asked.quoteDates.some(d=>fact.end>=d.from&&fact.end<=d.to))return false
 if(quote||balance.includes(fact.metric)){if(!sameTime(fact,f))return false}
 else if(fact.end){
  if(f.date&&f.date!==fact.end&&fact.metric)return false
  // A quarter belongs to its fiscal year unless the reply says calendar or gives its last day.
  if(f.year&&!f.dated&&!f.date&&fact.metric&&!(fact.period==='quarter'&&fact.fiscal&&!/\bcalendar\b/i.test(ctx.sentence)?fact.fiscal.years:yearsOf(fact)).includes(f.year))return false
 }
 return true
}
const zoned=(role,fact)=>role.any?role.any.some(r=>zoned(r,fact)):role.kind==='zone'&&fact.role?.kind==='zone'
const rsiGuide=[20,30,50,70,80]
function failures(sentence,ctx,carried){
 sentence=joinDates(sentence)
 const mentions=ctx.mentions(sentence),list=figuresIn(sentence,mentions),symbols=[...new Set(mentions.map(m=>m.symbol))]
 // Check the ordering as well as the individual figures. Never compare
 // two different units, or infer an ordering from a conditional trigger.
 for(let i=1;i<list.length;i++){
  const a=list[i-1],b=list[i]
  if(a.kind!=='money'||b.kind!=='money')continue
  const link=sentence.slice(a.end,b.start).match(/^[\s,)]*(?:(?:is|was|sits|lies|stands|trades|closed|remains)\s+)?(?:\d+(?:\.\d+)?%\s+)?(above|below|higher than|lower than|beneath|over|under)\b\s*(?:(?:the|its|a|current|closing|share|stock|last|market|latest|price|close|level|support|resistance|of|at|sma|ema|\d+)\b\s*){0,7}[:(]?\s*$/i)
  if(link&&(/^(above|higher|over)/i.test(link[1])?a.value<=b.value:a.value>=b.value))return {count:list.length,bad:1,symbols}
 }
 const account=ctx.accounts.length?accountsFor(sentence,list,ctx.account):undefined
 let masked=sentence;for(const m of mentions)masked=masked.slice(0,m.start)+' '.repeat(m.end-m.start)+masked.slice(m.end)
 const env=ctx.env??=chartEnv(ctx.facts)
 ctx.item=bindChart(sentence,list,{metrics:metricsIn(masked),mentions,ratios:env.ratios,last:ctx.item})
 if(!list.length)return {count:0,bad:0,symbols,account}
 const groups=[...sentence.matchAll(group)].filter(m=>!/\b(?:with|than|versus|vs\.?|unlike|to|above|below|its|their)\s+(?:its |their |the |other )?$/i.test(sentence.slice(0,m.index)))
 const ordered=/\brespectively\b/i.test(sentence)&&symbols.length===list.length
 const said=Object.fromEntries(Object.entries(credits).map(([k,re])=>[k,re.test(sentence)])),any=Object.values(said).some(Boolean)
 let bad=0
 list.forEach((f,i)=>{
  const user=creditsUser(sentence,f),credit={...said,user,review:any||user},showing=working(sentence,list,ctx.facts)
  const before=mentions.filter(m=>m.start<f.start).at(-1),owner=mentions.find(m=>m.start>=f.end&&/^[\s(]*for\s+$/i.test(sentence.slice(f.end,m.start)))
  // "20× vs 200×" compares the named company with the only other one.
  const pair=i&&ctx.targets.length===2&&list[i-1].kind===f.kind&&/^\s*(?:vs\.?|versus|compared (?:to|with)|against)\s*[≈~]?\s*$/i.test(sentence.slice(list[i-1].end,f.start))&&ctx.targets.find(t=>t!==list[i-1].symbol)
  const others=groups.filter(m=>m.index<f.start&&(!before||m.index>before.start)).at(-1)
  f.symbol=ordered?symbols[i]:owner?.symbol||pair||(others?'peers':before?.symbol)||(symbols.length===1?symbols[0]:carried)
  f.owned=!!f.symbol;f.symbol||=ctx.several?undefined:ctx.targets[0]
  const from=list[i-1]?.end??0
  f.around=sentence.slice(from,list[i+1]?.start??sentence.length)
  f.before=sentence.slice(from,f.start);f.next=sentence.slice(f.end,f.end+12)
  Object.assign(f,periodOf(sentence,f,list),stampOf(sentence,f,list))
  if(ctx.accounts.length)f.time=accountTimeOf(sentence,f,list,ctx.prior())
  if(!f.year&&!f.date&&!f.stamp&&!f.past&&ctx.setting(sentence)){f.stamp=f.set=ctx.setting(sentence);f.year=Number(f.stamp.to.slice(0,4))}
  if(f.kind==='number'&&f.metric?.includes('rsi')&&rsiGuide.includes(f.n)&&/\b(?:above|below|over|under|near|of|at)\s*$/.test(f.before)&&/\b(?:above|below|over|under|usually|often|typically|considered|called)\b/i.test(sentence))return
  // A ratio names a level. Its price is checked, not the ratio itself.
  if(f.ratio&&(env.ratios.has(f.n)||/\b(?:fib\w*|retrace\w*|extension)\b/i.test(sentence)))return
  const cuts=[0,...[...sentence.matchAll(/[;,]\s|\b(?:while|but|whereas|and)\b/gi)].map(m=>m.index),sentence.length],at=cuts.findLastIndex(c=>c<=f.start)
  f.clause=sentence.slice(cuts[at],cuts[at+1]??sentence.length)
  if(f.metricId)f.metric=[f.metricId]
  if(f.scaled)delete f.price
  if(f.price&&!f.metric)f.metric=f.price==='move'?['price','high','low']:['price']
  const roles=(f.roles||[]).filter(r=>!vague(r,env)),distance=f.gap&&fitsGap(f,ctx.facts,env,sentence)
  if(distance!==undefined){if(!distance)bad++;return}
  if(f.beyond&&!vague(f.beyond.role,env)&&!fitsBeyond(f,ctx.facts,env,sentence)){bad++;return}
  const needs=periodNeeds(sentence,f,i,list,ctx)
  if((needs.length?needs:[undefined]).some(any=>[...roles,...(!roles.length||f.price?[undefined]:[])].some(role=>!ctx.facts.some(fact=>supports(fact,f,{...ctx,any,role,credit,sentence,working:showing,remark:remark(sentence,f,mentions),imagined:imagined(sentence,f),daily:/\b(?:daily(?! (?:chart|interval|candle|bar))|today|(?:1|one)[- ]day|last day|session|intraday)\b/i.test(sentence)})))))bad++
 })
 return {count:list.length,bad,symbols,account}
}
// Returns the reply without unsupported points, or null when its conclusion or most of its figures fail.
// `refuse` rejects a sentence for a reason other than its figures, such as an unsupported cause.
// "Margins worsened from -85% to -63%" has both figures right and the direction wrong. Only a stated pair is judged.
export const wrongWay=sentence=>turned(sentence)||misplaced(sentence)
// "56.75 is below 55.65" and "$48 million, up from $54 million" quote real figures and get the comparison wrong.
const sized=(n,u)=>parseFloat(n.replace(/[\s$,]/g,''))*({thousand:1e3,k:1e3,million:1e6,m:1e6,billion:1e9,b:1e9,trillion:1e12}[(u||'').toLowerCase()]||1)
function misplaced(sentence){
 const text=String(sentence).replaceAll('**','').replace(/−/g,'-').replace(/\b\d{4}-\d\d-\d\d\b|\b(?:FY ?)?(?:19|20)\d\d\b(?!\.\d)(?:['’]s)?/g,' ').replace(/\b\d+[- ](?:day|week|month|year|hour|minute|quarter|period)s?\b|\b(?:[SE]?MA|RSI)[ -]?\d+\b/gi,' line ').replace(/\(\s*\)/g,' ')
 if(/\b(?:loss|losses|deficit|burn\w*|if|would|unless)\b/i.test(text))return false
 const num='(-?\\s?\\$?-?\\d[\\d,]*(?:\\.\\d+)?)\\s?(%|×|x\\b|thousand\\b|million\\b|billion\\b|trillion\\b|[KMB]\\b)?',bad=(a,au,b,bu,more)=>{const x=sized(a,au),y=sized(b,bu),kind=u=>/^[%×x]$/i.test(u||'')?u:'';return [x,y].every(Number.isFinite)&&kind(au)===kind(bu)&&!!(kind(au)||!au)===!!(kind(bu)||!bu)&&a.includes('$')===b.includes('$')&&x!==y&&(more?x<y:x>y)}
 // The first figure needs a verb, a bracket or a comma after it. "Is $5 above $100" gives a distance.
 for(const m of text.matchAll(new RegExp('(?<![\\w.,$-])'+num+'(?:\\s*\\)\\s*(?:is|was|are|were|remains?|stands?|sits?|trades?|closed|stays?)?|\\s*(?:is|was|are|were|remains?|stands?|sits?|trades?|closed|stays?)|\\s*,)\\s+(?:(?:still|now|well|just|slightly|currently|also|much|far|a little) )*(above|below|higher than|lower than|greater than|less than|more than)\\b((?:(?!\\b(?:by|half|twice|times|but|and|while)\\b)[^.;,\\d$-]){0,45}?)'+num+'([^.;,]{0,12}(?:but|and) (?:(?:still|also|well|just) )*(above|below)\\b((?:(?!\\b(?:by|half|twice|times)\\b)[^.;,\\d$-]){0,45}?)'+num+')?','gi'))){
  const up=w=>/^(?:above|higher|greater|more)/i.test(w);if(bad(m[1],m[2],m[5],m[6],up(m[3]))||m[8]&&bad(m[1],m[2],m[10],m[11],up(m[8])))return true
 }
 for(const m of text.matchAll(new RegExp('(?<![\\w.,$-])'+num+'[^.;\\d$-]{0,20}?\\b(up|down) from (?:an? |the |about |around )*'+num,'gi')))if(bad(m[1],m[2],m[4],m[5],/up/i.test(m[3])))return true
 return false
}
// "Declining revenue" beside a filed rise, or "negative free cash flow" beside a positive one. The latest fiscal year decides, so a sentence about another period is left alone.
export function againstFacts(sentence,facts){
 const text=String(sentence).replaceAll('**','');if(/\b(?:19|20)\d\d\b|\bquarter\w*|\b(?:if|could|would|may|might|should|not|risk|n['’]t|was|were|had|earlier|previous\w*|growth)\b/i.test(text.match(/[^.;,]*\b(?:revenues?|sales|cash flows?|fcf)\b[^.;,]*/i)?.[0]||''))return false
 const latest=id=>{const all=facts.filter(f=>f.metric===id&&f.period==='fiscal year'&&f.newest!==false);return new Set(all.map(f=>f.symbol)).size===1?all[0].value:undefined},growth=latest('revenueGrowth'),fcf=latest('fcf'),down='declining|falling|shrinking|decreasing|dropping',up='growing|rising|increasing|expanding'
 const says=words=>new RegExp('\\b(?:'+words+') (?:revenues?|sales)\\b|\\b(?:revenues?|sales) (?:is|are|has been|have been|keeps?) (?:still |now |steadily )?(?:'+words+')\\b','i').test(text)
 return growth>0&&says(down)||growth<0&&says(up)||fcf>0&&/\bnegative (?:free cash flows?|fcf)\b|\b(?:free cash flow|fcf) (?:is|remains|stays) negative\b/i.test(text)||fcf<0&&/\bpositive (?:free cash flows?|fcf)\b|\b(?:free cash flow|fcf) (?:is|remains|stays) positive\b/i.test(text)||false
}
function turned(sentence){
 const text=String(sentence).replaceAll('**','').replace(/−/g,'-'),num='(-?\\s?\\$?\\s?-?\\d[\\d,]*(?:\\.\\d+)?)\\s?(%|thousand|million|billion|[KMB]\\b)?',m=text.match(new RegExp('\\b(?:(worsen\\w*|deteriorat\\w*)|(improv\\w*)|(fell|falls?|fallen|dropp?\\w*|declin\\w*|decreas\\w*|slid|shr[aiu]nk\\w*)|(rose|risen?|rises|grew|grown?|increas\\w*|climb\\w*|jump\\w*))\\b[^.;,]{0,25}?\\bfrom '+num+'(?: ?\\([^)]{0,20}\\)| in \\d{4})?,? to '+num,'i'));if(!m)return false
 const [,worse,better,down,up]=m,read=(n,u)=>parseFloat(n.replace(/[\s$,]/g,''))*({thousand:1e3,k:1e3,million:1e6,m:1e6,billion:1e9,b:1e9}[(u||'').toLowerCase()]||1),a=read(m[5],m[6]),b=read(m[7],m[8]);if(![a,b].every(Number.isFinite)||(m[6]==='%')!==(m[8]==='%')||a===b)return false
 // A loss that worsens from $5 to $9 million is written without a sign, so those words are judged only on two negative figures.
 if(down||up)return a<0&&b<0&&/\b(?:loss|deficit|burn)\w*\b/i.test(text)?false:down?b>a:b<a
 return a<0&&b<0&&(worse?b>a:b<a)
}
export function checkReply(text,{facts,targets=[],mentions=()=>[],loose=false,opening=true,asked={periods:[]},refuse=()=>false}){
 const ctx={facts,targets,mentions,loose,asked,accounts:[...new Set(facts.map(f=>f.account).filter(Boolean))],account:undefined,spoken:()=>spoken,prior:()=>prior,several:targets.length>1,quarterly:/\bquarter(?:ly)?\b|\bQ[1-4]\b|\bthree months\b/i.test(text),
  // A heading or an earlier sentence can set the year, as in "In 2020 it looked cheap. Its P/E was 20×."
  setting:sentence=>under||(/\b(?:was|were|had|traded|stood|then)\b/i.test(sentence)?earlier:undefined)}
 // "Here are the Q1 2026 results." sets the quarter for the lines after it.
 let under,earlier,spoken=[],prior,title
 const heading=line=>/^\s*(?:#{1,4} .+|\*\*[^*]+\*\*:?)\s*$/.test(line)
 let dropped=0,checked=0,refused=0,first=opening,carried
 const lines=text.split('\n').map(line=>{
  if(!line.trim())return line
  const dated=t=>{const list=calendar(joinDates(t)).filter(d=>d.size==='year'||d.size==='quarter');return list.length===1?list[0]:undefined}
  earlier=undefined;prior=title
  if(heading(line)&&!figuresIn(line).length){under=dated(line);prior=title={heading:true,text:joinDates(line.replaceAll('**',''))};spoken=[];if(ctx.accounts.length)ctx.account=accountsFor(line,[]);return {title:line}}
  const bullet=line.match(/^\s*(?:[•*-]|\d+[.)])\s+/)?.[0]||'',kept=[]
  for(const [i,sentence] of splitSentences(line.slice(bullet.length)).entries()){
   const plain=sentence.replaceAll('**','')
   if(refuse(plain)){if(first)return null;refused++;if(!i)break;continue}
   const result=failures(plain,ctx,/\b(?:its|it|the (?:company|stock|shares))\b/i.test(plain)?carried:undefined)
   if(result.symbols.length===1)carried=result.symbols[0]
   if(result.account)ctx.account=result.account
   earlier=result.count?undefined:dated(plain)||earlier
   if(result.count)prior=title;else if(accountTimes(joinDates(plain)).length)prior={text:joinDates(plain)}
   if(!result.count){const list=periodsIn(joinDates(plain)).filter(d=>d.size==='quarter');if(list.length)spoken=list}
   if(result.count)checked++
   if(!result.bad){kept.push(sentence);first=false;continue}
   dropped++
   if(first)return null
   if(!i)break
  }
  return kept.length?bullet+kept.join(' '):undefined
 })
 if(lines.includes(null)||dropped*2>checked)return null
 // Remove a heading when nothing under it survived.
 const out=lines.filter((line,i)=>{
  if(line===undefined)return false
  if(!line.title)return true
  const next=lines.findIndex((x,j)=>j>i&&x?.title)
  return lines.slice(i+1,next<0?undefined:next).some(x=>typeof x==='string'&&x.trim())
 })
 return {text:out.map(l=>l.title??l).join('\n').trim(),dropped,...(refused&&{refused})}
}
// Amounts in the user's own words that no saved figure supports, as typed.
export function unverified(question,facts,supplied=''){
 const own=supplied?question.replace(supplied,' '):question
 return [...new Set(figuresIn(own).filter(f=>f.kind!=='number'&&f.metric&&!facts.some(x=>!x.origin&&!x.given&&f.metric.includes(x.metric)&&Math.abs(Math.abs(x.value)-Math.abs(f.value))<=f.step+Math.abs(x.value)*1e-9)).map(f=>own.slice(f.start,f.end).trim()))].slice(0,3)
}
const usual=['pe','cap','revenue','revenueGrowth','operatingMargin','eps','fcf']
// Finished lines for the metrics a question names, or a short overview.
// `depth` adds earlier fiscal years for questions about a trend.
export const factLines=(...args)=>pickFacts(...args).map(f=>f.text)
export function pickFacts(facts,question,limit=12,depth=1){
 question=question.replace(/\b(?:too|so|very|that|this|how|pretty|really) (?:high|low)\b/gi,' ')
 const asked=new Set(metricsIn(question).flatMap(m=>m.ids)),seen={}
 if(/\b(?:valu\w+|cheap|expensive|overvalued|undervalued|multiples?)\b/i.test(question))for(const id of Object.values(valuationIds).concat('cap'))asked.add(id)
 if(/\b(?:chart|technicals?|momentum)\b/i.test(question))for(const id of Object.keys(barLabels))asked.add(id)
 const pick=ids=>facts.filter(f=>{
  const key=f.symbol+f.metric+f.period
  if(!f.text||!ids.includes(f.metric)||(seen[key]||0)>=(f.period==='fiscal year'?depth:1))return false
  seen[key]=(seen[key]||0)+1;return true
 }).slice(0,limit)
 const lines=asked.size?pick([...asked]):[]
 return lines.length?lines:pick(usual)
}
