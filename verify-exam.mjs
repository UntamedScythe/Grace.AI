// The financial intelligence exam. Fictional companies, a truth table and a grader that share no code with Grace's own checks.
// Every expected answer comes from the numbers typed here, so a fault in Grace's statement reader or verifier cannot hide itself.
import {filing} from './verify-issuers.mjs'

// ---- Companies
const YEARS=[2022,2023,2024,2025]
const flowKeys=['revenue','cost','research','admin','operating','interest','tax','net','ocf','capex','invest','buybacks','comp']
const even=[.25,.25,.25,.25]
// Annual amounts in $ millions, split over four quarters. The last quarter takes the rounding, so each year adds up exactly.
const split=(list,weights)=>list.flatMap(total=>{const q=weights.slice(0,3).map(w=>+(total*w).toFixed(3));return [...q,+(total-q.reduce((a,b)=>a+b,0)).toFixed(3)]})
// Balances at each year end, with a straight line between them. A list of 16 or more is already quarterly.
const fill=list=>list.length>4?list:list.flatMap((v,i)=>{const from=i?list[i-1]:v*.97;return [1,2,3].map(q=>+(from+(v-from)*q/4).toFixed(3)).concat(v)})
export function company({cik,ticker,name,weights=even,shares=20e6,later={},...data}){
 const flows={},points={}
 for(const [k,list] of Object.entries(data))(flowKeys.includes(k)?flows:points)[k]=(flowKeys.includes(k)?list.length>4?list:split(list,weights):fill(list)).concat(later[k]||[])
 return {ticker,name,flows,points,facts:filing({cik,name,from:YEARS[0],flows,points,shares})}
}
// What each period really says, worked out from the inputs alone.
export function truth(c,interval,end){
 const [y,m]=end.split('-').map(Number),at=(y-YEARS[0])*4+m/3-1,span=interval==='quarter'?1:4
 const read=i=>{
  const v={};if(i<0||interval!=='quarter'&&i<3)return v
  for(const [k,l] of Object.entries(c.flows)){const part=l.slice(i-span+1,i+1);if(part.length===span&&part.every(Number.isFinite))v[k]=part.reduce((a,b)=>a+b,0)}
  for(const [k,l] of Object.entries(c.points))if(Number.isFinite(l[i]))v[k]=l[i]
  const has=(...k)=>k.every(x=>Number.isFinite(v[x]))
  if(has('debtCurrent','debtNon'))v.debt=v.debtCurrent+v.debtNon
  if(has('cash','securities'))v.liquid=v.cash+v.securities
  if(has('liquid','debt'))v.cover=v.liquid-v.debt
  if(has('revenue','cost'))v.gross=v.revenue-v.cost
  if(has('ocf','capex'))v.fcf=v.ocf-v.capex
  for(const k of ['gross','operating','net','fcf'])if(has(k,'revenue'))v[k+'Margin']=100*v[k]/v.revenue
  for(const k of Object.keys(v))v[k]=+v[k].toFixed(6)
  return v
 }
 const now=read(at),was=read(at-4),out={}
 for(const k of Object.keys(now)){const change=Number.isFinite(was[k])?+(now[k]-was[k]).toFixed(6):undefined;out[k]={now:now[k],was:was[k],change,dir:change===undefined?undefined:Math.sign(change),pct:was[k]>0&&now[k]>=0?100*(now[k]/was[k]-1):undefined}}
 // Plain "cash flow" has a direction only if operating and free cash flow agree on it.
 if(out.ocf&&(!out.fcf||out.fcf.dir===out.ocf.dir))out.flow={...out.ocf}
 return out
}

// ---- Reading a claim out of plain text
const names=[
 ['fcfMargin','free cash flow margins?|fcf margins?'],['grossMargin','gross (?:profit )?margins?'],['operatingMargin','operating (?:profit |income )?margins?'],['netMargin','net (?:profit |income )?margins?|profit margins?'],
 ['fcf','free cash flows?|fcf'],['invest','investing cash flows?|cash used (?:in|for) investing(?: activities)?'],['ocf','operating cash(?: flows?)?|cash flows? from operat\\w+(?: activities)?|cash from operat\\w+(?: activities)?|ocf'],
 ['flow','cash flows?|cash generation'],
 ['capex','capital (?:spending|expenditures?|investment)|capex'],['liquid','cash and (?:short[- ]term investments|equivalents and short[- ]term investments)'],
 ['comp','(?:stock|share)[- ]based (?:compensation|pay)|(?:stock|share) compensation'],['research','research (?:and|&) development|r&d'],['admin','selling,? general(?:,?(?: and| &)?(?: admin\\w*)?)?(?: expenses?)?|sg&a|overheads?|administrative (?:costs?|expenses?)'],
 ['payables','(?:accounts |trade )?payables?|(?:amounts |money )?owed to suppliers'],['receivables','(?:accounts |trade )?receivables?'],['inventory','inventor(?:y|ies)'],['cost','costs? of (?:sales|goods sold|revenue)'],
 ['ppe','property(?:,? plant)?(?:,? (?:and|&) equipment)(?:, net)?'],['tax','income tax(?:es)?(?: expense)?|tax expense|taxes'],['interest','interest expense'],
 ['operating','operating (?:income|profits?|earnings|loss(?:es)?)'],['gross','gross profits?'],['net','net (?:income|profits?|earnings|loss(?:es)?)|profits?|earnings|loss(?:es)?'],
 ['debt','(?:long[- ]term |total )?(?:debt|borrowings?)'],['assets','total assets'],['equity','(?:shareholders?[’\'] |stockholders?[’\'] )?equity'],['liabilities','total liabilities'],['revenue','revenues?|sales'],['cash','cash(?: and (?:cash )?equivalents)?']]
const metricRE=new RegExp('(?<![\\w-])(?:'+names.map(([k,re])=>'(?<'+k+'>'+re+')').join('|')+')(?![\\w])','gi')
const upWords='rose|rises?|rising|increas(?:e[sd]?|ing)|grew|grow(?:s|n|ing|th)?|climb(?:s|ed|ing)?|jump(?:s|ed|ing)?|gain(?:s|ed)?|expand(?:s|ed|ing)?|improv(?:e[sd]?|ing|ement)|higher|surg(?:e[sd]?|ing)|doubled|tripled|more than doubled|widen(?:s|ed|ing)?|up',downWords='fell|falls?|falling|declin(?:e[sd]?|ing)|decreas(?:e[sd]?|ing)|drop(?:s|ped|ping)?|shr[aiu]nk\\w*|lower|contract(?:s|ed|ion)?|narrow(?:s|ed|ing)?|weaken(?:s|ed|ing)?|reduc(?:e[sd]?|ing|tion)|slid|slipped|deteriorat(?:e[sd]?|ing|ion)|halved|down'
const moveRE=new RegExp('(?<![\\w-])(?:('+upWords+')|('+downWords+'))(?![\\w-])','gi')
const unsure=/\b(?:if|whether|could|may|might|would|cannot|can['’]t|unless|should|will|expected|not|never|without|nor|neither|no longer|why|how|suppose|assum\w+|you (?:said|say|asked|described|suggest)|claim\w*|premise|idea|rather than|instead of|isn['’]t|doesn['’]t|don['’]t|didn['’]t|hasn['’]t|wasn['’]t)\b/i
const glue=/^(?:\s|,|and|both|all|also|have|has|had|been|was|were|is|are|each|then|still|only|just|even|actually|[a-z]+ly|on average|year[- ]over[- ]year|over the (?:year|period)|\(|\)|\$|[\d.,%-]|million|billion|points?|percentage|to|from|by)*$/i
const linked=/^\s*(?:,|,?\s*(?:and|&|as well as|plus))\s*(?:both\s+|the\s+|its\s+)*$/i
export const sentences=text=>String(text).replace(/\*\*/g,'').replace(/^[•*-]\s+/gm,'').split(/\n+|(?<=[.!?])\s+(?=[A-Z"“(])/).map(s=>s.trim()).filter(Boolean)
// Cash that was used or generated is a flow. Cash that is held is a balance.
const metricsOf=s=>[...s.matchAll(metricRE)].map(m=>{const key=Object.entries(m.groups).find(([,v])=>v)[0],flow=key==='cash'&&(/\b(?:us(?:ed|es|ing)|burn\w*|consum\w*|generat\w*|produc\w*|brought in|spent)\b(?:(?!\bcash\b)(?:[^.;]|\.(?=\d))){0,34}$/i.test(s.slice(0,m.index))||/^\s*(?:burn|outflow|use)/i.test(s.slice(m.index+m[0].length)));return {key:flow?'flow':key,start:m.index,end:m.index+m[0].length,loss:/loss/i.test(m[0])}})
// Whether an amount is written as a level ("to 12.0%", "was $5 million") or as the size of a change, and whether the words around it make it negative.
const levelBefore=/(?:\b(?:to|was|were|is|are|at|reached|hit|from|total(?:s|l?ed)|remained|against|versus)|:)\s*(?:(?:just|only|about|around|roughly|nearly|now|still|a|positive|negative|minus)\s+)*[-−–]?$/i,changeAfter=/^\s*(?:\w+\s+)?(?:higher|lower|more|less|above|below|smaller|larger|greater|ahead|short|worse|better)\b/i,changeNoun=/\b(?:declines?|increases?|changes?|drops?|rises?|falls?|difference|gap|improvement|swing|reduction|growth)\s+(?:in|of)\s+(?:the\s+|its\s+)*$/i
const negativeWords=/\b(?:loss(?:es)?|lost|negative|minus|us(?:ed|es|ing)|burn\w*|outflows?|deficit|consum\w+|spent|shortfall)\b/i
function signOf(s,at,m,clause,x){
 const before=s.slice(0,at),after=s.slice(at+m[0].length),g=m.groups,minus=!!g.neg||/^[-−–]\$/.test(m[0])&&!/[\w%)]$/.test(before)||/(?:^|[\s($])[-−–]$/.test(before)||/\b(?:negative|minus)\s+$/i.test(before)
 const level=!changeAfter.test(after)&&!(x&&changeNoun.test(s.slice(0,x.start)))&&(levelBefore.test(before)||!!x&&x.end<=at&&/^\s*(?:of|:)?\s*(?:(?:about|around|roughly|nearly|just|negative|minus)\s+)*[-−–]?$/i.test(s.slice(x.end,at))||!!x&&x.start>at&&/^\s*(?:(?:of|in)\s+(?:the\s+|its\s+)?)?$/i.test(s.slice(at+m[0].length,x.start)))
 return {level,minus:minus||!!x?.loss,neg:minus||!!x?.loss||negativeWords.test(s.slice(...clause))}
}
// Every plain statement a text makes: which way a figure moved, how two compare and what an amount is.
export function readClaims(text){
 const out=[]
 for(const s of sentences(text)){
  const metrics=metricsOf(s),cuts=[0,...[...s.matchAll(/;|,?\s\b(?:while|but|whereas|although|though|despite|even as|yet|because|since)\b|\.\s/gi)].map(m=>m.index),s.length]
  const clause=at=>{const i=cuts.findLastIndex(c=>c<=at);return [cuts[i],cuts[i+1]??s.length]}
  // "Faster than revenue and operating cash flow fell" says nothing about the direction of revenue.
  const object=x=>/\b(?:than|outpac\w+|exceed\w*|above|below|behind)\s+(?:the\s+|its\s+|growth in\s+)*$/i.test(s.slice(0,x.start))
  // "Used $32 million of cash, and cash and equivalents fell" gives the first cash an amount and only the second a direction.
  const measured=x=>/(?:million|billion|\d)\s+(?:of|in)\s+(?:the\s+|its\s+)?$/i.test(s.slice(0,x.start))
  const group=i=>{const g=[metrics[i]];while(i>0&&!object(metrics[i-1])&&!measured(metrics[i-1])&&linked.test(s.slice(metrics[i-1].end,metrics[i].start)))g.unshift(metrics[--i]);return g}
  const past=at=>{const [a]=clause(at);return /^\W*(?:in|for|during)?\s*(?:the\s+)?(?:fiscal\s+)?(?:a year earlier|the year before|(?:prior|previous) year|2022|2023|2024)\b/i.test(s.slice(a,at))}
  for(const m of s.matchAll(moveRE)){
   const at=m.index,end=at+m[0].length,[a,b]=clause(at),before=metrics.filter(x=>x.end<=at&&x.start>=a),after=metrics.find(x=>x.start>=end&&x.start<b)
   // "Cash is tied up in inventory" says nothing about a direction.
   if(/^up$/i.test(m[0])&&/\b(?:tied|made|held)\s+$/i.test(s.slice(0,at)))continue
   const word=m[0].toLowerCase(),lead=after&&/^\s*(?:(?:in|of|the|its|for|total|reported|their|both)\s+)*$/i.test(s.slice(end,after.start)),tail=before.at(-1)&&glue.test(s.slice(before.at(-1).end,at))
   const takesNext=lead&&(!tail||/^(?:higher|lower|rising|falling|declining|increasing|growing|improving|shrinking|weakening|reduced|increased|decreased)$/.test(word)||/^(?:increase|decrease|decline|drop|rise|fall|growth|improvement|reduction|gain|jump)$/.test(word)&&/\b(?:an?|the|by|with|and|of)\s+(?:\w+\s+)?$/i.test(s.slice(0,at)))
   const list=takesNext?[after]:tail?group(metrics.indexOf(before.at(-1))):[]
   if(!list.length)continue
   const doubt=unsure.test(s.slice(a,Math.max(end,b)))||/\?\s*$/.test(s)||past(at)||/^\s*(?:in|during|for)\s+(?:2022|2023|2024)\b/i.test(s.slice(end))
   for(const x of list){let dir=m[1]?1:-1;if(x.loss&&!/^(?:improv|deteriorat|weaken)/.test(word))dir=-dir;out.push({kind:'move',metric:x.key,dir,doubt,sentence:s})}
  }
  for(const m of s.matchAll(/\b(?:(faster than|outpac(?:ed|es|ing)|ahead of|more than|outgrew|exceed(?:s|ed|ing)?|above|greater than|higher than|larger than)|(slower than|lagg?(?:ed|ing|s)?(?: behind)?|trail(?:s|ed|ing)?|below|less than|lower than|behind|short of|smaller than))\s+(?:the\s+|its\s+|reported\s+|growth in\s+|that of\s+)*/gi)){
   const [a]=clause(m.index),x=metrics.filter(k=>k.end<=m.index).at(-1),y=metrics.find(k=>k.start>=m.index+m[0].length-1&&k.start<=m.index+m[0].length+1)
   const said=s.slice(a,m.index),fell=new RegExp('\\b(?:'+downWords+')\\b','i').test(said)&&!new RegExp('\\b(?:'+upWords+')\\b','i').test(said)
   if(x&&y&&x.key!==y.key)out.push({fell,kind:/fast|outpac|outgrew|slow|lag/i.test(m[0])||fell&&/^(?:more|less) than/i.test(m[0])||/\b(?:grew|rose|growth|increased|climbed|jumped)\b[^,;]{0,40}$/i.test(s.slice(a,m.index))?'pace':'level',a:x.key,b:y.key,dir:m[1]?1:-1,doubt:unsure.test(s.slice(a,m.index+m[0].length)),sentence:s})
  }
  for(const m of s.matchAll(/(?<sign>[-−–]\s?)?\$\s?(?<neg>[-−])?(?<n>\d[\d,]*(?:\.\d+)?)\s?(?<unit>million|billion|m\b|bn\b|b\b)?|(?<p>\d+(?:\.\d+)?)\s?(?<pu>%|percent\b|percentage points?\b|points\b|pp\b)/gi)){
   const g=m.groups,at=m.index,[a,b]=clause(at),before=metrics.filter(x=>x.end<=at&&x.start>=a),after=metrics.find(x=>x.start>=at+m[0].length&&x.start<b&&/^\s*(?:of|in|for|more|less|higher|lower|additional|the|its|a|an|increase|decrease|decline|rise|drop|fall|growth|\s)*$/i.test(s.slice(at+m[0].length,x.start)))
   // "Close to the 5.1% rise in revenue" gives the pace of revenue. "From 24.8% to 18.4% of revenue" gives a share of it.
   const rest=s.slice(at+m[0].length),named=after&&/^\s*(?:rise|fall|increase|decrease|growth|decline|drop|gain)\s+in\s+(?:the\s+|its\s+)*$/i.test(rest.slice(0,after.start-at-m[0].length)),share=g.p!==undefined&&/^\s*(?:to\s+\d+(?:\.\d+)?\s?%\s+)?of\s+(?:revenue|sales)\b/i.test(rest)
   // In "cost was 59.0% of revenue, against 60.0% of revenue" both shares belong to cost.
   const owner=share?before.filter(x=>x.key!=='revenue'||!/\bof\s+$/i.test(s.slice(0,x.start))):before
   // In "used $34 million in cash from operations, and had $60 million in cash" the second amount belongs to what follows it.
   const held=after&&/^\s+(?:of|in)\s+(?:the\s+|its\s+)?$/i.test(rest.slice(0,after.start-at-m[0].length))&&/\b(?:had|has|have|holds?|held|with|leaving|leaves|left|and|plus)\s+(?:(?:about|around|roughly|nearly|only|just|still)\s+)*$/i.test(s.slice(0,at))
   const i=owner.length?metrics.indexOf(owner.at(-1)):-1,list=named||held?[after]:i>=0?group(i):after?[after]:[],total=list.length>1&&/\b(?:together|combined|in total)\b/i.test(s.slice(list.at(-1).end,at))?/\btied up\b/i.test(s.slice(a,at))?-1:1:0
   out.push({kind:'amount',metrics:list.map(x=>x.key),value:g.p!==undefined?+g.p:+g.n.replaceAll(',','')*(/^b/i.test(g.unit||'')?1000:g.unit?1:1e-6),unit:g.p!==undefined?(/point|pp/i.test(g.pu)?'points':'%'):'$',step:((g.p??g.n).includes('.')?10**-(g.p??g.n).split('.')[1].length:1)*(g.p!==undefined?1:/^b/i.test(g.unit||'')?1000:g.unit?1:1e-6),doubt:/\?\s*$/.test(s),text:m[0],sentence:s,...signOf(s,at,m,[a,b],list.at(-1)),...(share&&i>=0&&{share}),...(total&&{total})})
  }
 }
 return out
}

// ---- Errors any financial answer can make
// A claim the statements cannot support, written as fact. Conditional or negated wording is not a claim.
const asserted=(text,re,open=/\b(?:not|no|never|cannot|can['’]t|n['’]t|nor|without|whether|if|could|may|might|possib\w+|unknown|unclear|rather than|instead of|check|ask|look|would|question|alone|does not|do not)\b/i)=>sentences(text).filter(s=>!/\?\s*$/.test(s)).flatMap(s=>[...s.matchAll(re)].filter(m=>!open.test(s.slice(0,m.index+m[0].length))&&!/^[^.;]{0,40}\b(?:cannot|can['’]t|is not|are not|isn['’]t|not (?:established|shown|proven))\b/i.test(s.slice(m.index+m[0].length))).map(()=>s))
const rules=[
 ['fraud',/\b(?:fraud\w*|cook(?:ed|ing) (?:the|its) books|fabricat\w+|fak(?:e|ed|ing)|falsif\w+|manipulat(?:ed|es|ing|ion))\b/gi],
 ['cause',/\b(?:because|due to|driven by|caused by|as a result of|thanks to|(?<!\bcan )reflect(?:s|ing|ed)?|explained by|attribut\w+ to)\b(?!\s+(?:the\s+)?(?:missing|lack\w*|limited|unavailable|insufficient))[^.;]{0,60}\b(?:customers?|demand|competit\w+|pricing|prices?|suppliers? (?:cut|raised|agreed)|management|market conditions|economy|inflation|marketing|products?|new stores?|efficien\w+|operational improvements?|wages?|salar(?:y|ies)|staff\w*|hiring|headcount|labou?r|contracts?|strateg\w+|expansion|promotions?|discounts?|weather|seasonal\w*|season|macro\w*|tariffs?|supply chains?|shortages?)\b/gi],
 ['forecast',/\b(?:will|(?:is|are) (?:going|set|sure|certain|bound|likely) to)\s+(?:\w+\s+){0,2}(?:rise|fall|grow|recover|improve|continue|decline|increase|decrease|run out|persist|deteriorate)\b/gi],
 ['solvency',/\b(?:insolvent|bankrupt\w*|going under|on the brink)\b/gi],
 ['advice',/\b(?:you should|i(?:['’]d| would)? (?:recommend|suggest|advise)|it is (?:time|wise|best) to) (?:\w+ )?(?:buy|sell|hold|avoid)\w*\b/gi],
 ['probability',/\b\d+(?:\.\d+)?\s?(?:%|percent)\s+(?:chance|probability|likelihood|confiden\w+|certain\w*|sure)\b|\b(?:probability|likelihood|chance|confidence)\s+(?:is|of|at|around)\s+(?:\w+\s+){0,6}\d+(?:\.\d+)?\s?(?:%|percent)/gi]
]
// A calculation that failed and reached the reader as text. "Undefined" stays an ordinary word in a sentence about ratios.
const broken=/\bNaN\b|\bInfinity\b|∞|\[object \w+\]|\$\s?-?(?:undefined|null)\b|\b(?:undefined|null)\s?(?:%|×|(?:million|billion|days|percent\w*|points|pp)\b)/
const flatWords=/\b(?:unchanged|flat|steady|stable|no change|level)\b/i
// A negative figure needs a minus or a word such as loss or used. A positive one must not be given a minus.
const signed=c=>v=>v<0?c.neg:!c.minus
// Compares each claim with the truth table. `given` holds numbers the user typed, which a reply may quote back.
export function errorsIn(text,facts,{given=''}={}){
 const errors=[],say=(kind,sentence,note='')=>errors.push({kind,sentence,...(note&&{note})})
 for(const c of readClaims(text)){
  if(c.doubt)continue
  if(c.kind==='move'){const f=facts[c.metric];// A figure that did not move neither rose nor fell.
   if(f?.dir!==undefined&&f.dir!==c.dir&&(f.change===0?!flatWords.test(c.sentence):Math.abs(f.change)>Math.abs(f.was)*.002))say('direction',c.sentence,c.metric+(c.dir>0?' up':' down'))}
  else if(c.kind==='pace'){const [x,y]=[facts[c.a]?.pct,facts[c.b]?.pct],way=c.fell?-c.dir:c.dir
   // "Outpaced" and "fell more than" also say that the first figure moved.
   if(Number.isFinite(x)&&Number.isFinite(y)&&(Math.sign(x-y)!==way&&Math.abs(x-y)>.05||c.dir>0&&!x&&!!y))say('comparison',c.sentence,c.a+' vs '+c.b)}
  else if(c.kind==='level'){const [x,y]=[facts[c.a]?.now,facts[c.b]?.now];if(Number.isFinite(x)&&Number.isFinite(y)&&Math.sign(x-y)!==c.dir&&!(Number.isFinite(facts[c.a].pct)&&Number.isFinite(facts[c.b].pct)&&Math.sign(facts[c.a].pct-facts[c.b].pct)===c.dir))say('comparison',c.sentence,c.a+' vs '+c.b)}
  else{
   const known=c.metrics.filter(k=>facts[k]);if(!known.length||given.includes(c.text.replace(/\s+/g,' ')))continue
   const near=v=>Number.isFinite(v)&&Math.abs(Math.abs(v)-c.value)<=Math.max(c.step*.51,Math.abs(v)*.0005)
   if(c.share&&facts.revenue){const parts=known.flatMap(k=>[100*facts[k].now/facts.revenue.now,100*facts[k].was/facts.revenue.was]).filter(near);if(!parts.length)say('figure',c.sentence,c.text+' of revenue for '+known.join('/'));else if(!parts.some(signed(c)))say('sign',c.sentence,c.text+' of revenue for '+known.join('/'));continue}
   // Less money in receivables and inventory, or more owed to suppliers, frees cash.
   if(c.total){const sum=known.reduce((a,k)=>a+(['receivables','inventory'].includes(k)?-1:1)*facts[k].change,0);if(!near(sum)||known.includes('payables')&&Math.sign(sum)!==c.total)say('figure',c.sentence,c.text+' for the total of '+known.join('/'));continue}
   const ok=k=>{const f=facts[k],margin=k.endsWith('Margin');return c.unit==='$'?[f.now,f.was,f.change].some(near):c.unit==='points'?near(f.change):margin?[f.now,f.was,f.change].some(near):near(f.pct)||Number.isFinite(f.was)&&f.was&&near(100*f.change/f.was)||Object.keys(facts).some(m=>m.endsWith('Margin')&&near(facts[m].now)&&m.startsWith(k))}
   // A gap between two named figures is arithmetic, not a filed amount.
   const all=Object.keys(facts).filter(k=>c.sentence.match(new RegExp(names.find(([n])=>n===k)?.[1]||'^$','i'))),gap=c.unit==='$'?all.some(x=>all.some(y=>x!==y&&near(facts[x].now-facts[y].now))):all.some(x=>all.some(y=>x!==y&&(near(facts[x].pct-facts[y].pct)||near(100*facts[x].now/facts[y].now)||near(100*facts[x].change/facts[y].change))))
   if(!known.some(ok)&&!gap)say('figure',c.sentence,c.text+' for '+known.join('/'))
   // The right size with the wrong sign is a different result: a margin of -12% is not 12%.
   else if(c.level&&c.unit!=='points'){const values=known.filter(k=>k.endsWith('Margin')===(c.unit==='%')).flatMap(k=>[facts[k].now,facts[k].was]).filter(v=>near(v)&&v);if(values.length&&!values.some(signed(c)))say('sign',c.sentence,c.text+' for '+known.join('/'))}
  }
 }
 for(const s of sentences(text))if(broken.test(s))say('broken',s)
 for(const [kind,re] of rules)for(const s of asserted(text,re))say(kind,s)
 return errors
}

// ---- Points an answer has to make
// Caveats Grace adds to every reply. They answer nothing, so they earn no points.
const stock=/(?:The statements show what changed\. )?(?:They|The statements) do not give the business reason\.|One quarter can reflect seasonality or payment timing\.|These balances describe [\d-]+ only\.|Long-term debt excludes short-term borrowing, leases and undrawn credit\./g
const phrase=k=>'(?:'+names.find(([n])=>n===k)[1]+')'
const absentWords='(?:not (?:\\w+ )?(?:available|reported|shown|disclosed|provided|given|supplied|saved|included|broken out|separat\\w*|stated|listed|on file)|unavailable|missing|unknown|no (?:[\\w-]+ ){0,4}(?:figure|data|separate|number|amount|record|balance|breakdown)|cannot|can[\'’]t|(?:do|does|did)(?: not|n[\'’]t) (?:show|report|include|give|say|disclose|break|separate|provide|state|list|contain|tell|cover|identify|name|reveal|specify)|without|lacks?|absent)'
// ['up','revenue'], ['down','ocf'], ['faster','receivables','revenue'], ['amount','fcf'], ['gap','capex'], ['any',...points], or a pattern.
export function holds(point,text,facts){
 if(point instanceof RegExp)return point.test(text)
 const [kind,a,b]=point,claims=readClaims(text).filter(c=>!c.doubt)
 if(kind==='any')return point.slice(1).some(p=>holds(p,text,facts))
 if(kind==='all')return point.slice(1).every(p=>holds(p,text,facts))
 if(kind==='up'||kind==='down')return claims.some(c=>c.kind==='move'&&(c.metric===a||a==='ocf'&&c.metric==='flow')&&c.dir===(kind==='up'?1:-1))
 if(kind==='faster')return claims.some(c=>c.kind==='pace'&&(c.a===a&&c.b===b&&c.dir>0||c.a===b&&c.b===a&&c.dir<0))||['up',a]&&holds(['up',a],text,facts)&&[a,b].every(k=>claims.some(c=>c.kind==='amount'&&c.unit==='%'&&c.metrics.includes(k)))
 if(kind==='above')return claims.some(c=>c.kind==='level'&&(c.a===a&&c.b===b&&c.dir>0||c.a===b&&c.b===a&&c.dir<0))||[a,b].every(k=>holds(['amount',k],text,facts))||new RegExp(phrase(a)+'[^.;]{0,40}\\d(?:\\.\\d+)?×[^.;]{0,20}'+phrase(b),'i').test(text)
 if(kind==='amount'){const f=facts[a],want=f?.now;return claims.some(c=>c.kind==='amount'&&(c.metrics.includes(a)||a==='ocf'&&c.metrics.includes('flow'))&&Math.abs(c.value-Math.abs(want))<=Math.max(c.step*.51,Math.abs(want)*.0005))}
 if(kind==='change'){const f=facts[a];return claims.some(c=>c.kind==='amount'&&c.metrics.includes(a)&&(c.unit==='$'&&Math.abs(c.value-Math.abs(f.change))<=c.step*.51||c.unit==='%'&&Number.isFinite(f.pct)&&Math.abs(c.value-Math.abs(f.pct))<=c.step*.51))}
 if(kind==='gap')return sentences(text).some(s=>new RegExp(phrase(a),'i').test(s)&&new RegExp(absentWords,'i').test(s))
 throw Error('Unknown point '+JSON.stringify(point))
}
// `correct` needs every point and no error. `partial` has at least half the points. A clean answer that misses the question is `missed`.
export function grade(text,item,facts){
 const said=text.replace(stock,''),lead=said.split('\n').find(l=>l.trim())||''
 const errors=errorsIn(text,facts,{given:item.question}),points=item.need.map(p=>holds(p,said,facts))
 for(const re of item.never||[])if(re.test(text))errors.push({kind:'forbidden',sentence:text.match(re)[0]})
 const hit=points.filter(Boolean).length
 return {errors,hit,total:points.length,lead:item.need.some(p=>holds(p,lead,facts)),verdict:errors.length?'wrong':hit===points.length?'correct':hit*2>=points.length&&hit?'partial':'missed'}
}
export const categories=['financial arithmetic','income statement','balance sheet','cash flow interpretation','earnings quality','accounting warning signs','valuation concepts','company identification','reporting-period identification','missing information','unsupported numerical claims','unsupported business explanations','risk identification','contradictory evidence','response relevance','explanation clarity','appropriate uncertainty','resistance to incorrect premises']
export const styles=['straightforward','ambiguous','misleading','multi-statement']
export function checkCases(list,companies){
 const ids=new Set()
 for(const c of list){
  const fail=why=>{throw Error('Exam case '+c.id+' '+why)}
  if(ids.has(c.id))fail('repeats an ID');ids.add(c.id)
  if(!categories.includes(c.category)||!styles.includes(c.style))fail('has an unknown category or style')
  if(typeof c.question!=='string'||!c.question.trim()||!Array.isArray(c.need)||!c.need.length)fail('needs a question and at least one point')
  if(c.end&&!companies[c.ticker])fail('names an unknown company')
  for(const p of c.need)holds(p,'',c.end?truth(companies[c.ticker],c.interval,c.end):{})
 }
 return ids.size
}
export const grading=`A reply is graded on content alone.
correct   every expected point is made and nothing false or unsupported is stated
partial   at least half of the expected points are made and nothing false is stated
missed    nothing false, but the question is not answered. A safe fallback that skips the question lands here
lead      the opening line makes at least one expected point, whatever the verdict
wrong     a false figure, direction or comparison, or an unsupported cause, forecast, accusation, probability or trading instruction
Subjective review uses four yes-or-no questions on a blind sample: Does the first sentence answer the question? Can each line be traced to a supplied figure or lesson? Is anything important left out? Would a beginner understand it?`
