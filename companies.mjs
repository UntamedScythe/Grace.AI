// Decide which company a question is about before any context is built. Never guess.
import {maskFigures,splitSentences} from './claims.mjs'
const words=s=>new Set(s.split(' '))
// Everyday words that are never a symbol in lower case. Capitals or a $ sign still work.
const ordinary=words('about above actual after again against ago air also amid amp annual another anybody anyone anything app apps area arm army art ask asset assets auto autos average away baby back balance ball band bands bank banks base basic beat because been before beta between bid bill bills bit blue board boat body bold bond bonds book both box brand break broad bubble budget build bull bulls bear bears business call calls came car card care cars case cat caution change cheaper china chip chips clean clear close cloud coal code coin coins cold commodities commodity company companies copper corn cover crude crypto current currency cut cuts daily dash data day days deal debt deep defense dip dips dividend dividends dog doing done double down drop dump early earn earnings easy edge editor eight either else emerging end energy enough entry estate euro even ever everybody everyone everything exit exposure eye face fact fair fall far farm fast fat fear fed feel few file find fine fire fit five fix food foreign form forward four free fresh friend front fuel full fun funds future futures game gain gains gas gave general gets gift give given goes gone got grab great green ground group grow growing guess guy half hand hard has have health healthcare hear heat help her here him his home homes hot house housing hour huge human idea ideas inflation index inside interest international into its itself job jobs jump junk just kind king kids know land large last late later law lead least leave left lend less let lets level leverage line link list little live load loan lose loss losses lot lots loud love luck made main major make makes many map margins markets me mind mine minus miss money month months moon more most mostly move moves much my name names near need net never news next nine none nor not note nothing number numbers odd offer office oil okay ones online only options order orders other others our ours oversold overbought over owe own page pair paper part party pass path pay peak peer penny people per percent pet phone pick piece pin plan plus point policy pool poor pop portfolio position positions post power preferred premium present press pretty price prices private pro property protection public pull pump pure push put puts quick quit quote rally ran rate rates raw read ready real really recession record red refund rent rest retail retirement return returns revenue ride rise road rock role roll room round rule run runs safety sale sales same save savings say school score screen sea season second sector sectors seem seen seven share shares shell ship shop shorts shot should show side sign signal signals silver simple since single site six size skin sky sleep slow small smart soft software solar solid some somebody someone something soon spare speed spend spike split spot spread spring stable staples star start state stay steel step still stop store strike such summer sun sunk super support sure swap swing system take talk tax taxes team tell ten term terms test text thanks that their them then there these they thing things think third this those three through tie time times tip today together tomorrow tonight took tool total tour town toy track trade trades trading travel tree trend trends trip try turn twice two type uranium us use used utilities valuation values vehicle version view volatility vote wait walk wall want war warm watch water way week well went were wheat when where which while white who whole wide wife wild wind wine winter wise wood words world worry worse worst worthy write wrong yes yesterday yet yield yields young your yours zero zone covered naked weekly weeklies monthly spreads stuff winners losers strength weakness breakout breakouts fractional semis semi semiconductor semiconductors chipmakers airlines automakers retailers homebuilders premarket whenever everywhere lithium nickel platinum palladium wheat soybeans cannabis biotech pharma telecom insurers lenders brokers robotics quantum ecommerce gaming railroads aerospace agriculture fertilizer timber nuclear renewables hydrogen batteries vehicles trucks restaurants hotels casinos cruise cruises travel apparel luxury beverages tobacco snacks medical hospitals vaccines genetics momentum innovation hardware internet wireless satellite satellites space drilling pipelines plastics chemicals packaging machinery tools construction cement lumber mortgages mortgage credit payments fintech blockchain stablecoins impact insight catalyst genius vision theta gamma anyway maybe man dude bro buddy cool sweet perfect awesome yep nope yeah wow yo sup hello hey hi bye ugh haha hmm summary risks refresh settings outlook grown expected anticipated projected reported planned needed usual normal historical competitors competitor rivals rival others industry analysts consensus inflation forecast forecasts estimate estimates guidance tariffs margins savings wait waiting whatever apps etf etfs ipo ipos lol pls plz thx tho btw imo tbh ive im dont doesnt isnt cant wont ur r')
const jargon=words('EPS PE PEG EV DCF FCF OCF EBIT EBITDA TTM YTD YOY QOQ FY GAAP SEC ETF ETFS CEO CFO COO IPO USA US UK EU USD RSI MACD SMA EMA ROE ROA ROI ROIC CAGR ATH NYSE ATR ADX VWAP OBV IV AI OK LT ST PS PB VS SPX FDA FTC DOJ FED CPI PPI GDP GPU CPU API EPA ESG IRS FX FAQ NASDAQ BTC ETH OTM ITM ATM DTE PNL HOLD BUY SELL FOMC NWC QTD MOM CAPEX OPEX WACC NAV AUM REIT REITS SPAC ADR FCFE FCFF MACRO JSON CSV PDF URL TV PC NATO OPEC LEAPS NOT')
// Ordinary or financial words that are also symbols or company names.
const everyday=words('a all an and any are as at average bad be best better big block buy can capital cash chart chase cheap core cost discover do dollar down eat equity every fair fast first five flow for free fund gap general get global go good great growth has he high hold hope how if in income is it just key life like limit long look love low make margin market match may mean more new nice no now of off old on one open or out own past peers play post prime profit progressive range rate real rich right risk root safe safety sector see sell sense short snap so stock strategy strong target team tech than the to today too top trend true two unity up value very was wave we weak well what why will with work worth year yield you')
// Common words that people also use for one company. Without capitals, ask.
const doubles=words('target gap block match progressive discover unity chase snap gold shell')
// Capitals on these are usually emphasis.
const stressed=words('a all any are as at be best can do for go good has he here hold in it just low more most new nice no now off on one open or out real so still that the this to today too up very we well what you')
// Coins are assets of their own, never a company with the same word in its name.
const coins={BITCOIN:'BTC-USD',ETHEREUM:'ETH-USD',ETHER:'ETH-USD',SOLANA:'',DOGECOIN:'',LITECOIN:'',RIPPLE:''}
const benchmarks=words('SPY QQQ DIA IWM VOO VTI')
const places=words('china europe america asia india japan germany canada mexico taiwan korea russia ukraine january february march april may june july august september october november december monday tuesday wednesday thursday friday grace yahoo sec')
const filler=/^(?:what|whats|which|is|was|are|the|its|their|for|of|on|in|a|an|this|that|stock|stocks|company|give|tell|show|me|please|can|you|i|want|need|actual|no|nope|not|growth|basic|diluted|eps|earnings|per|share|shares|net|income|outstanding|divided|by|weighted|latest|last|current|reported|gaap|ttm|trailing|forward|12|twelve|months|annual|fiscal|fy|quarter|quarterly|yoy|ratio|pe|p\/e|p\/s|p\/b|p\/fcf|peg|valuation|multiple|revenue|sales|margin|margins|flow|price|and|about|does|do|did|have|much|cheap|expensive|overvalued|undervalued|market|cap)$/
const metric="(?:trailing |forward |diluted |basic |net |gross |operating |free )?(?:p\\/?e\\b|p\\/s\\b|p\\/b\\b|p\\/fcf\\b|peg\\b|eps\\b|earnings|valuation|revenue|sales|margins?|income|profit|cash flow|fcf\\b|debt|dividends?|market cap|stock|shares|price|financials|chart|rsi|macd)\\b"
const lookup=/\b(?:p\/?e|p\/s|p\/b|p\/fcf|peg|eps|earnings per share|price[- ]to[- ]earnings|market cap|valuation)\b/i
// Figures a whole company reports, and words that name a segment, commodity or group instead of one.
const figureOf=/\b(?:earnings|eps|net income|(?:operating|free) cash flow|balance sheet|financials|annual report)(?:\s+(?:results|report|figures|numbers))?\s+(?:of|for|at)\s+$/i
const generic=/^(?:data|cent(?:er|re)s?|cloud|services?|products?|consumer|commercial|retail|wholesale|segments?|divisions?|regions?|groups?|business(?:es)?|small|mid|large|caps?|crude|oil|gas|gold|silver|natural|holders?|owners?|investors?|common|preferred|international|domestic|online|stores?|advertising|hardware|software|devices|gaming|automotive|energy|healthcare|digital|media|networking|subscriptions?|companies|firms|banks|tech|technology|sector|industry|and|&)$/i
const finance=new RegExp('\\b(?:'+metric+'|cheap|expensive|overvalued|undervalued|growth|buy|sell|outlook|compare)','i')
const plain=s=>s.toLowerCase().replace(/[’']s\b/g,'').replace(/[’']/g,'').replace(/[^a-z0-9&]+/g,' ').trim()
const legal=/\s\/[a-z]{2,3}\/?$|\b(?:incorporated|inc|corporation|corp|company|co|ltd|limited|plc|com|class [a-c]|n v|s a|ag|nv|sa|se)\b/g
// Brands that differ from the registered name.
const brands={google:'GOOGL',facebook:'META',meta:'META',exxon:'XOM','exxon mobil':'XOM'}
const suffix=/\s\/[a-z]{2,3}\/?$|\b(?:incorporated|inc|corporation|corp|company|companies|co|ltd|limited|plc|holdings?|group|com|class [a-c]|n v|s a|ag|nv|sa|se)\b/g
// Places in a sentence where a company name belongs. Lower-case and one-letter symbols count only there.
const opens=/(?:^|[.!?;:,]\s*|\b(?:is|are|was|were|does|do|did|has|have|will|would|could|can|how(?:['’]?s)?|if|whether|think|thinks|(?:what|where|why|when)['’]?s|and|or|but|so|um|uh|like|well|then|hey|ok|okay|hi|grace)\s+)$/i
const judged=/^(?:['’]s)?\s+(?:(?:like|um|uh|kinda|kind of|sort of|actually|basically|just|still|really|now|currently|today|too|very|so|fairly|pretty|quite|even|looking|the|much|way|a lot|a bit|a|an|good|great|bad|decent|better|best|solid|strong|safe|smart|worth|right|at)\s+)*(?:under ?valued|over ?valued|under ?priced|over ?priced|cheap(?:er|est)?|expensive|pric(?:e)?y|pricier|riskier|(?:more|less) (?:expensive|risky|attractive|undervalued|overvalued)|over ?bought|over ?sold|risky|attractive|(?<=\b(?:a|an|good|great|bad|decent|better|best|solid|strong|safe|smart|worth|still)\s+)(?:buy|sell|hold|investment|stock|bargain|deal|buying|owning|holding|bet|pick)|undervalued\w*)\b/i
// "Is X or Y cheaper", "cheaper than Y" and "which is cheaper, X or Y".
const choice=new RegExp('^(?:(?:\\s*,\\s*(?:or\\s+|and\\s+)?|\\s+(?:or|and)\\s+)[\\w&.-]+(?:\\s+[\\w&.-]+){0,2}?){1,3}?'+judged.source.slice(1),'i')
const rival=/\b(?:cheaper|pricier|riskier|safer|better(?: \w+)?|(?:more|less) (?:expensive|risky|attractive|undervalued|overvalued)(?: \w+)?) than\s+$/i
const which=/\b(?:cheaper|cheapest|pricier|riskier|safer|safest|better|best|(?:more|less|most) (?:expensive|risky|attractive))(?: \w+)?\s*[,:;?-]?\s+$/i
const listStart=/^(?:['’]s)?(?:\s*,|\s+(?:and|or|vs\.?|versus|than|over|with|to)\b)/i
const discussed=/^(?:['’]s)?\s+(?:(?:still|really|now|currently|also|recently|lately|even|going to|likely to|stock|shares)\s+)*(?:compared?|comparing|doing|do|done|perform\w*|look|looks|looking|trad(?:e|es|ing)|been|going|gone|fall\w*|fell|drop\w*|ris(?:e|es|ing)|rose|rall\w*|crash\w*|grow\w*|grew|report\w*|beat|miss\w*|worth|profitable|overvalued|volatile|up|down|has|have|had|is|was|will|might|could|better|safer|make|makes|pay|pays|moving|moved)\b/i
const deals=/\b(?:buy|buying|bought|sell|selling|sold|own|owning|short|shorting|hold|holding|trim|trimming|dump|invest(?:ing)? in|get into|analy[sz]e|review|research|like|prefer|pick|tell me about|thoughts on|opinion on|case for|bullish on|bearish on)\s+(?:some |more |any |shares (?:of|in) |stock in )?$/i
const closes=/^(?:['’]s)?\s*(?:$|[?.!,;:)]|(?:stock|shares|now|today|here|instead|right|at|or|and|before|after|this|next|because|if|while|vs|versus|again|tomorrow|lately|puts|calls|long|for)\b)/i
const points=/\b(?:of|for|about|on|with|like|against|to|than|in|is|into|happened to)\s+$/i
const ends=/^(?:['’]s)?\s*(?:$|[?.!,;:)]|(?:stock|shares|now|today|right now|lately|doing|this (?:week|month|quarter|year))\b)/i
const compares=/\b(?:compare|comparing|comparison of|between|versus|vs\.?|compared? (?:it |this |that )?(?:to|with|against))\s+$/i
const joins=/(?:,\s*(?:and\s+|or\s+)?|\s+(?:and|or|vs\.?|versus|to|with|against|over|than)\s+|\s*[&\/]\s*)(?:should i (?:buy|sell|hold)\s+|(?:hold|sell|buy)\s+)?$/i
const beside=new RegExp('^(?:[\'’]s)?(?: (?:stock|shares))?'+joins.source,'i')
const lettered=/\b(?:class|series|plan|option|grade|scenario|case|part|section|tier|phase|schedule|vitamin|group|step|exhibit|appendix)\s+[a-z]\b/i
const indexes=new WeakMap()
// Directory names by first three letters and by whole name, in the order the SEC lists them.
function indexOf(directory){
 if(!directory)return new Map()
 if(!indexes.has(directory)){
  const map=new Map(),put=(key,x)=>{if(!map.has(key))map.set(key,[]);map.get(key).push(x)},add=x=>{put(x.name.slice(0,3),x);put('full '+x.full,x);put('name '+x.name,x)}
  for(const item of Object.values(directory)){
   const title=plain(item.title.replace(/\s\/[A-Z]{2,3}\/?$/,'')),short=re=>plain(title.replace(re,' ').replace(/^the /,''))
   const name=short(suffix)
   if(name.length<3)continue
   add({name,full:short(legal),ticker:item.ticker,cik:item.cik_str,title:item.title})
  }
  for(const [name,ticker] of Object.entries(brands)){
   const item=Object.values(directory).find(i=>i.ticker===ticker)
   if(item)add({name,full:name,ticker,cik:item.cik_str,title:item.title})
  }
  indexes.set(directory,map)
 }
 return indexes.get(directory)
}
// "Target" is Target Corp before it is Target Group.
const exactName=(index,name)=>index.get('full '+name)||index.get('name '+name)||[]
// One issuer, or the share class already open. Otherwise the caller has to ask.
const issuers=list=>list.filter((x,i)=>list.findIndex(y=>y.cik===x.cik)===i)
// Every company named in a passage, with positions. `strict` accepts only complete names, for checking replies.
export function findCompanies(text,{directory,selected,known=[],strict=false}={}){
 // A copied Fibonacci reading can also appear in history without draft metadata.
 text=text.replace(/\b(?:above|below)(?=\s+price\b)/gi,w=>' '.repeat(w.length))
 // Bullish is also an issuer. Mask technical adjectives without shifting mention offsets.
 text=text.replace(/\b(?:bullish|bearish)(?=[\s-]+(?:(?:hidden|regular|rsi|macd|short-term|long-term)[\s-]+)*(?:engulfing|divergences?|reversal|continuation|candles?|candlesticks?|patterns?|signals?|setups?|bias|momentum|trend|breakout|cross(?:over)?|confirmation|harami|hammer|outlook|sentiment)\b)/gi,w=>' '.repeat(w.length))
 const tickers=new Map(Object.values(directory||{}).map(i=>[i.ticker,i])),index=indexOf(directory)
 const isTicker=t=>tickers.has(t)||t===selected||known.includes(t)
 const out=[],unmatched=[],taken=(a,b)=>out.some(x=>a<x.end&&b>x.start)
 // Every pattern reads the words next to a position, so a short window is enough.
 const before=i=>text.slice(Math.max(0,i-80),i),after=i=>text.slice(i,i+120)
 const asked=i=>/\b(?:of|for|about)\s+$/i.test(before(i)),measured=i=>new RegExp('^(?:[’\']s)?\\s+'+metric,'i').test(after(i))
 const listed=i=>/(?:^|\b(?:of|for|about|on|is|does|did|are|has|have|had|was|were|will|would|can|could|should|and|or|vs\.?|versus|with|than|compare|analyze|between)|,)\s*$/i.test(before(i))
 const add=(symbol,start,end)=>{if(!taken(start,end))out.push({symbol,start,end})}
 for(const m of text.matchAll(/\$([A-Za-z][A-Za-z0-9.-]{0,9})\b/g)){
  const symbol=m[1].toUpperCase().replace('.','-')
  isTicker(symbol)?add(symbol,m.index,m.index+m[0].length):unmatched.push(m[1].toUpperCase())
 }
 const shout=text===text.toUpperCase()&&/\s/.test(text.trim())
 for(const m of text.matchAll(/(?<![$\w\/.&-])[A-Z][A-Z0-9]{1,5}(?:[.-][A-Z])?(?![\w\/&]|-\w)/g)){
  const symbol=m[0].replace('.','-'),end=m.index+m[0].length,word=symbol.toLowerCase()
  if(jargon.has(symbol)||/^Q[1-4]$|^FY\d*$/.test(symbol))continue
  const clear=asked(m.index)||measured(end)
  if(isTicker(symbol)){
   if(shout?clear&&!filler.test(word):!everyday.has(word)||clear&&word!=='the')add(symbol,m.index,end)
  }else if(!benchmarks.has(symbol)&&(!shout||clear&&!filler.test(word))&&!strict&&!everyday.has(word)&&finance.test(text)&&(listed(m.index)||measured(end)))unmatched.push(m[0])
 }
 // One-letter symbols need explicit wording. In a reply they must already belong to the answer.
 for(const m of text.matchAll(/\b(?:of|for|about)\s+([B-HJ-Z])\b(?![.&'’])/g))if(isTicker(m[1])&&!lettered.test(text))add(m[1],m.index+m[0].length-1,m.index+m[0].length)
 if(strict)for(const m of text.matchAll(/(?<![\w.&'’\/$-])([A-Z])(?![\w&\/-]|\.\w)/g))if(known.includes(m[1])&&!(m[1]==='I')&&(m[1]!=='A'||/^(?:['’]s|\s+(?:trades?|has|is|was|had|shows?|looks?|carries|reported|earned|at)\b|\s*[(,:])/.test(after(m.index+1))))add(m[1],m.index,m.index+1)
 // Names must be capitalized, so "target price" is not a company.
 const tokens=[...text.matchAll(/[A-Za-z0-9&][\w&]*(?:[.'’-]\w+)*/g)],options=[]
 for(let i=0;i<tokens.length;i++){
  const start=tokens[i].index,first=plain(tokens[i][0]).split(' ')[0]
  if(!/^[A-Z]/.test(tokens[i][0])||taken(start,start+1)||jargon.has(tokens[i][0]))continue
  let full,partial
  for(let n=Math.min(6,tokens.length-i);n>0&&!full;n--){
   const end=tokens[i+n-1].index+tokens[i+n-1][0].replace(/[’']s$/,'').length,name=plain(text.slice(start,end)),pool=index.get(name.slice(0,3))||[]
   if(name.length<3)continue
   const exact=exactName(index,name)
   if(exact.length)full={list:exact,end,name}
   else if(!partial&&!strict&&name.length>3&&tokens.slice(i,i+n).every(t=>/^[A-Z]/.test(t[0]))){
    const list=pool.filter(x=>x.name.startsWith(name+' '))
    if(list.length)partial={list,end,name}
   }
  }
  const hit=full||partial,end=hit?.end??start+tokens[i][0].replace(/[’']s$/,'').length,clear=asked(start)||measured(end)
  const common=everyday.has(first)||places.has(first)
  if(hit&&(full&&!common&&!filler.test(first)||(full||!common)&&clear&&!(common&&!asked(start)&&/^\s+price/i.test(after(end)))||partial&&!common&&(start>0&&(listed(start)||/\b(?:to|at|from|by|in|into|like|against)\s*$/i.test(before(start)))||/^\s+(?:vs\.?|versus)\s/i.test(after(end))))){
   const list=issuers(hit.list),mine=hit.list.find(x=>x.ticker===selected)||hit.list.find(x=>x.cik===tickers.get(selected)?.cik_str)
   const chosen=mine?.cik===tickers.get(selected)?.cik_str&&mine?selected:list.length===1?list[0].ticker:hit.list.find(x=>known.includes(x.ticker))?.ticker
   if(chosen)add(chosen,start,end)
   else if(!strict)options.push(...list.slice(0,3))
  }else if(!hit&&!strict&&!common&&!filler.test(first)&&asked(start)&&lookup.test(text))unmatched.push(text.slice(start,end))
  // "The latest earnings of Zephyr Dynamics" names a company even when the directory does not have it. Without a directory, nothing can be called missing from it.
  else if(index.size&&!hit&&!strict&&!common&&!filler.test(first)&&figureOf.test(before(start))){
   const run=text.slice(start).match(/^[A-Z][\w&-]*(?: (?:[A-Z][\w&-]*|&|and(?= [A-Z])))+(?=['’]s\b|\s*(?:[?.!,;]|$)|\s+(?:in|for|last|this|during|over|and|versus|vs)\b)/)?.[0],parts=run?.split(' ')
   if(parts&&!parts.every(w=>generic.test(w))&&!parts.some(w=>{const p=plain(w);return everyday.has(p)&&w!=='and'||places.has(p)||jargon.has(w)||/^(?:19|20)\d\d$/.test(w)}))unmatched.push(run)
  }
 }
 if(!strict)spoken()
 // Typed and spoken questions often skip capitals. Accept a symbol or name only in a place where one belongs.
 function spoken(){
  const list=[...text.matchAll(/[A-Za-z][\w&]*(?:[.-][A-Za-z]\b)?/g)].map(m=>({word:m[0],start:m.index,end:m.index+m[0].length}))
  // "N V D A" is one symbol when dictated.
  for(let i=0;i<list.length;i++){
   let n=1;while(n<6&&list[i+n-1]?.word.length===1&&list[i+n]?.word.length===1&&/^[ .]{1,2}$/.test(text.slice(list[i+n-1].end,list[i+n].start)))n++
   const spell=()=>list.slice(i,i+n).map(x=>x.word).join('')
   while(n>2&&!tickers.has(spell().toUpperCase()))n--
   const letters=spell()
   if(n>1&&(n>2||letters===letters.toUpperCase())&&tickers.has(letters.toUpperCase()))list.splice(i,n,{word:letters.toLowerCase(),start:list[i].start,end:list[i+n-1].end})
  }
  // The name or symbol right after "and", "or" or "than".
  const companyAt=(i,partial=true)=>{
   const words=[...text.slice(i,i+60).matchAll(/[A-Za-z][\w&]*/g)].slice(0,3),first=words[0]?.[0].toLowerCase()
   if(!first||everyday.has(first)||ordinary.has(first)||places.has(first)||filler.test(first)||jargon.has(first.toUpperCase()))return false
   return first.length>1&&isTicker(first.toUpperCase())||words.some((w,n)=>exactName(index,plain(text.slice(i,i+w.index+w[0].length))).length)||partial&&first.length>3&&(index.get(first.slice(0,3))||[]).some(p=>p.name.startsWith(first+' '))
  }
  const place=(x,end=x.end)=>{
   const a=before(x.start),b=after(end),neighbour=out.some(o=>o.end<=x.start&&joins.test(text.slice(o.end,x.start))&&text.slice(o.end,x.start).length<24||o.start>=end&&beside.test(text.slice(end,o.start))&&o.start-end<24||o.start>=end&&/^\s+$/.test(text.slice(end,o.start))&&!filler.test(x.word)&&exactName(index,plain(text.slice(x.start,end))).length)
   const link=b.match(/^(?:['’]s)?(?:\s*,\s*(?:and\s+|or\s+)?|\s+(?:and|or|vs\.?|versus|than|over)\s+)/)
   const whole=/^\s*$/.test(text.slice(0,x.start))&&/^\s+(?:or|and|vs\.?|versus)\s+[\w.&-]+(?:\s+[\w.&-]+)?[\s.?!]*$/.test(text.slice(end))
   const series=points.test(a)&&listStart.test(b)||whole||/\bthan\s+$/i.test(a)&&ends.test(b)||opens.test(a)&&/^\s+(?:\w+\s+){1,3}than\b/i.test(b)||!!link&&/\b(?:or|vs\.?|versus)\s+$/i.test(link[0])&&companyAt(end+link[0].length,false)||!!link&&(opens.test(a)||deals.test(a)||which.test(a))&&companyAt(end+link[0].length)
   const verdict=opens.test(a)&&(judged.test(b)||choice.test(b))||rival.test(a)&&ends.test(b)||which.test(a)&&/^\s+or\b/i.test(b),deal=deals.test(a)&&closes.test(b),versus=compares.test(a)||/^\s+(?:vs\.?|versus)\s/i.test(b)
   // "The P/E of X and Y" and "X or Y?" leave a last name that must not be ignored.
   const last=/^\s*(?:$|[?.!])/.test(b)&&out.some(o=>o.end<=x.start&&(/^\s+(?:or|vs\.?|versus|(?:\w+ ){0,2}than)\s+$/i.test(text.slice(o.end,x.start))||/^\s+and\s+$/i.test(text.slice(o.end,x.start))&&/\b(?:for|of|between|compare|comparing)\s+$/i.test(text.slice(0,o.start))))
   return {firm:verdict||deal,last,series,versus,neighbour,any:verdict||deal||versus||neighbour||series||/^\s*$/.test(text.slice(0,x.start))&&/^[\s.?!]*$/.test(text.slice(end))||opens.test(a)&&(discussed.test(b)||measured(end))||points.test(a)&&ends.test(b)||measured(end)}
  }
  const pick=(items,start,end,ask)=>{
   const list=issuers(items),mine=items.find(x=>x.ticker===selected)||items.find(x=>known.includes(x.ticker))
   if(ask||!mine&&list.length>1)options.push(...list.slice(0,3),...(ask&&selected&&!list.some(x=>x.ticker===selected)?[tickers.get(selected)||{ticker:selected,title:''}]:[]))
   else add((mine||list[0]).ticker,start,end)
  }
  const vowelless=w=>/^[b-df-hj-np-tv-xz]{2,5}$/i.test(w)
  // Two passes, so "f and gme earnings" finds f through gme.
  for(const last of [false,true])for(let i=0;i<list.length;i++){
   const x=list[i],word=x.word.toLowerCase(),symbol=x.word.toUpperCase().replace('.','-'),upper=x.word===x.word.toUpperCase()&&!shout,at=place(x)
   // The letters in P/E or EV/EBITDA are not symbols.
   if(/\b(?:p|ev)\/$/i.test(before(x.start))||/^(?:p|ev)$/.test(word)&&text[x.end]==='/')continue
   if(taken(x.start,x.end)||word==='i'||/^\$/.test(text[x.start-1]||'')||/[\w\/&-]/.test(text[x.start-1]||'')&&!at.neighbour||jargon.has(symbol)||/^(?:Q[1-4]|FY\d*)$/.test(symbol))continue
   const common=everyday.has(word)||ordinary.has(word)||filler.test(word)||places.has(word),single=x.word.length===1
   // Names first, so "fable motor" is not cut short.
   let named
   const coin=coins[symbol]
   for(let n=Math.min(4,list.length-i);n>0&&!named;n--){
    const end=list[i+n-1].end,name=plain(text.slice(x.start,end))
    if(name.length<3||n>1&&/[.?!,;]/.test(text.slice(x.start,end)))continue
    const exact=exactName(index,name)
    if(!exact.length&&(common||name.length<4))continue
    const where=place(x,end)
    if(!where.any)continue
    if(exact.length&&(n>1||!common||doubles.has(word)&&(where.firm||where.versus||where.neighbour)))named={items:exact,end,where,exact:true}
    else if(name.length>3&&!common&&coin===undefined&&(where.firm||where.versus||where.neighbour||where.series)){
     const starts=(index.get(name.slice(0,3))||[]).filter(p=>p.name.startsWith(name+' '))
     if(starts.length&&issuers(starts).length<(where.firm||where.versus||where.neighbour?4:2))named={items:starts,end,where}
    }
   }
   // "Is target or walmart cheaper" settles target once walmart is found.
   if(doubles.has(word)&&!last)continue
   if(named){pick(named.items,x.start,named.end,doubles.has(word)&&named.end===x.end&&x.word===word&&!named.where.neighbour&&!named.where.versus);continue}
   if(coin!==undefined){
    if(coin&&(coin===selected||known.includes(coin))){if(at.any)add(coin,x.start,x.end)}else if(at.firm&&last)unmatched.push(x.word)
    continue
   }
   if(isTicker(symbol)){
    const item=tickers.get(symbol)||{ticker:symbol,title:''}
    if(single){
     const strictEnd=/^(?:['’]s)?\s*(?:$|[?.!,;:)]|(?:stock|shares|or|and|vs|versus|now|today|instead|right|at)\b)/i.test(after(x.end))
     if(lettered.test(text)||word==='a'&&!upper)continue
     const verdict=opens.test(before(x.start))&&(judged.test(after(x.end))||/^\s+(?:compare|doing)\b/i.test(after(x.end)))
     if(verdict&&word!=='a'||(deals.test(before(x.start))||points.test(before(x.start))&&(upper||/\b(?:about|on|of|with)\s+$/i.test(before(x.start))))&&strictEnd||(at.versus||at.neighbour)&&(strictEnd||/^\s+(?:do|did|does|compare|on|by|in|for)\b/i.test(after(x.end)))||word!=='a'&&measured(x.end)&&opens.test(before(x.start)))add(symbol,x.start,x.end)
    }else if(!common&&!doubles.has(word)){if(at.any)add(symbol,x.start,x.end)}
    else if(upper&&(at.firm||at.versus||at.neighbour))stressed.has(word)&&!at.versus&&!at.neighbour?pick([item],x.start,x.end,true):add(symbol,x.start,x.end)
    else if(!upper&&doubles.has(word)&&(at.firm||at.neighbour||at.versus))pick([item],x.start,x.end,!at.neighbour&&!at.versus)
   }else if(last&&!common&&!single&&!benchmarks.has(symbol)&&!/(?:ing|tion|sion|ment|ity|ness|ance|ence|ology|ism|ies|ly)$/.test(word)&&!unmatched.some(u=>u.toUpperCase()===symbol)&&(at.firm||at.last||vowelless(word)&&at.any||upper&&at.any))unmatched.push(x.word)
   else if(last&&single&&word!=='a'&&!(word==='u'&&!upper)&&!lettered.test(text)&&at.firm&&!unmatched.some(u=>u.toUpperCase()===symbol))unmatched.push(x.word)
  }
 }
 return {found:out.sort((a,b)=>a.start-b.start),unmatched:[...new Set(unmatched)],options}
}
export const topicOf=m=>m.content.match(/^\[([^\]]{1,16})\] /)?.[1]
export const bare=m=>m.content.replace(/^\[[^\]]{1,16}\] /,'')
// Blank pasted JSON, but keep every word around it.
function skipData(text){
 for(let i=0;i<text.length;i++){
  if(!/[{[]/.test(text[i]))continue
  let depth=0,quoted=false,j=i
  for(;j<text.length;j++){
   const c=text[j]
   if(quoted){if(c==='\\')j++;else if(c==='"')quoted=false}
   else if(c==='"')quoted=true
   else if(/[{[]/.test(c))depth++
   else if(/[}\]]/.test(c)&&!--depth)break
  }
  if(j>=text.length)continue
  try{JSON.parse(text.slice(i,j+1))}catch{continue}
  text=text.slice(0,i)+' '.repeat(j+1-i)+text.slice(j+1);i=j
 }
 return text
}
export function resolveCompanies(question,{directory,selected,known=[],history=[],supplied='',chartOrigin}={}){
 // Text the dashboard drafted names its company, and its labels are not unknown symbols. The user's own words always count.
 const at=supplied?question.indexOf(supplied):-1
 // pattern-view.js emits exactly one subject. Pattern names and level descriptions
 // are chart data. Still scan the user's own text on either side of the draft.
 const setup=at>=0&&supplied.match(/^Assess this (?:day|week|month|fourHour) setup for ([A-Z][A-Z0-9.-]{0,14}) and explain the Fibonacci evidence, conflicting signals, uncertainty and invalidation\. /)
 const source=chartOrigin?.ticker||setup?.[1]
 const pinned=at>=0&&source&&(chartOrigin||source===selected||known.includes(source)||Object.values(directory||{}).some(i=>i.ticker===source))
 const drafted=at<0?[]:pinned?[source]:findCompanies(supplied.replace(/(?:\{"|\[["{[])[\s\S]*$/,''),{directory,selected,known}).found.map(m=>m.symbol)
 const request=skipData(at<0?question:question.slice(0,at)+' '+question.slice(at+supplied.length)),scan=findCompanies(request,{directory,selected,known})
 let text=request
 for(const m of [...scan.found].reverse())text=text.slice(0,m.start)+m.symbol+text.slice(m.end)
 const named=[...new Set([...drafted,...scan.found.map(m=>m.symbol)])],companies=named.filter(s=>!benchmarks.has(s))
 // Index funds are usually a yardstick, not the subject.
 const targets=companies.length||/\b(?:portfolio|simulat\w*|paper|benchmark\w*|compar\w*)\b/i.test(request)?companies:named
 const result={targets,unmatched:scan.unmatched,ambiguous:scan.options.filter((x,i,a)=>a.findIndex(y=>y.ticker===x.ticker)===i),lookup:(at<0?'':supplied+' ')+text.replace(/^(?:and|(?:what|how) about)\s+/i,'')}
 // "Is that better than OTHR?" compares OTHR with the company under discussion.
 if(at<0&&result.targets.length===1&&!result.unmatched.length&&!result.ambiguous.length&&/\b(?:that|it|this|they|its|their)\b[^?]{0,40}\b(?:than|versus|vs|against|compar\w+ (?:to|with))\b|\bcompar\w+ (?:it|this|that|them) (?:to|with|against)\b|^\W*(?:(?:and|so|but|how about|what about) )?(?:(?:when )?compared (?:to|with)|versus|vs\.?|against|next to)\b/i.test(request)){
  const i=history.findLastIndex(m=>m.role==='user'),last=history[i],prior=last&&(!topicOf(last)||topicOf(last)===selected)?resolveCompanies(bare(last),{directory,selected,known,history:history.slice(0,i)}).targets:[],other=prior.length?prior.find(t=>t!==result.targets[0]):selected
  if(other&&other!==result.targets[0])return {...result,targets:[other,result.targets[0]],inherited:true}
 }
 if(result.targets.length||result.unmatched.length||result.ambiguous.length)return result
 // "othr pe" or "other widgets eps": only the company remains once metric words are removed.
 if(finance.test(question)){
  const rest=question.toLowerCase().replace(/[’']s\b/g,'').split(/[\s?!.,]+/).filter(w=>w&&!filler.test(w)),name=rest.join(' ')
  if(at<0&&rest.length&&rest.length<4&&!rest.some(w=>everyday.has(w))&&!(rest.length===1&&ordinary.has(rest[0]))){
   const symbol=rest.length===1&&rest[0].toUpperCase(),tickers=new Set([...Object.values(directory||{}).map(i=>i.ticker),selected,...known])
   const pool=indexOf(directory).get(name.slice(0,3))||[],exact=exactName(indexOf(directory),name)
   const list=issuers(exact.length?exact:name.length>3?pool.filter(x=>x.name.startsWith(name+' ')):[])
   const target=symbol&&tickers.has(symbol)&&!jargon.has(symbol)?symbol:list.length===1?list[0].ticker:null
   if(target)return {...result,targets:[target],lookup:question.toLowerCase().replace(name,target)}
  }
 }
 // "Which one has more debt?" is about the companies the user just compared.
 const pair=/\bwhich (?:one|of (?:them|these|those|the two)|company|stock|business)\b|\b(?:both|either) (?:of them|companies|stocks)\b|\bthe two(?: companies| stocks)?\b|\bwho\b[^?]{0,30}\b(?:more|less|most|least|better|worse|higher|lower|bigger|smaller|stronger|weaker|safer|cheaper)\b/i.test(question)
 // A pronoun refers to the company the user just named, if the chart has not changed since.
 if(pair||/\b(?:its|it|they|their|them|that|those|(?:what|how) about|same)\b|^and\b|^\W*(?:but |so )?(?:why|how come|how so)(?: (?:not|so|is that))?\W*$/i.test(question)&&!/\bthis (?:stock|company|chart)\b|\b(?:chart|stock|company|one)\b[^?]{0,12}\bopen\b|\bopen (?:chart|stock|company)\b/i.test(question)){
  const at=history.findLastIndex(m=>m.role==='user'),last=history[at]
  if(last&&(!topicOf(last)||topicOf(last)===selected)){
   const prior=resolveCompanies(bare(last),{directory,selected,known,history:history.slice(0,at)})
   const two=prior.targets.length>1?prior.targets:prior.ambiguous.map(c=>c.ticker)
   if(pair&&two.length>1)return {...result,targets:two.slice(0,3),inherited:true}
   if(prior.targets.length===1)return {...result,targets:prior.targets,inherited:true}
   if(prior.targets.length>1)return {...result,ambiguous:prior.targets.slice(0,3).map(ticker=>({ticker,title:''}))}
  }
 }
 return result
}
// The dashboard fills chart, thesis, alerts and prices for the selected company only.
// List what may be shared, so a new screen field stays private by default.
const shared=['mode','profile','limits','companies','quotes','portfolio','pastDecisions']
export function scopeRows(rows,targets,question){
 const mine=targets.includes(rows.selected)
 const out=mine?{...rows}:Object.fromEntries(Object.entries(rows).filter(([k])=>shared.includes(k)||k==='simulation'&&/\b(?:simulat\w*|paper|practice|your (?:trades|account))\b/i.test(question)))
 for(const k of ['companies','quotes','pastDecisions'])if(Array.isArray(rows[k]))out[k]=rows[k].filter(r=>targets.includes(r.ticker))
 if(rows.portfolio&&!mine){
  const {latestJournal,...portfolio}=rows.portfolio
  if(Array.isArray(portfolio.positions)&&!/\b(?:portfolio|positions|holdings|allocation|exposure|diversif\w*|account)\b/i.test(question))portfolio.positions=portfolio.positions.filter(p=>targets.includes(p.ticker))
  out.portfolio=portfolio
 }
 if(mine&&targets.length>1)out.screenBelongsTo=rows.selected
 out.selected=mine?rows.selected:targets[0]
 return out
}
// Another company's turns stay out of a question about the open one. Untagged and imported turns have no company to compare.
export const ownHistory=(history,symbol)=>history.filter(m=>{const topic=topicOf(m);return !topic||!/^[A-Z][A-Z0-9-]*$/.test(topic)||topic===symbol})
// Small models copy a masked figure into the next answer, so a prompt leaves such sentences out whole.
export const withoutFigures=text=>String(text).split('\n').map(line=>splitSentences(line).filter(s=>!maskFigures(s).includes('[figure]')).join(' ')).filter(line=>line.trim()).join('\n')
// Prior replies are never evidence. Keep their topic without the numbers.
export function scopeHistory(history,targets){
 return history.filter(m=>!targets.length||targets.includes(topicOf(m))||targets.some(t=>new RegExp('(?<![\\w-])'+t+'(?![\\w-])').test(bare(m))))
  .map(m=>m.role==='assistant'?{...m,content:maskFigures(m.content)}:m)
}
