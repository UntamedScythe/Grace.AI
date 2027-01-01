// Valuation arithmetic for lessons and for numbers a user makes up. Nothing here reads a company, and a missing or impossible input returns null.
// Percentages are written as whole numbers, so 8 means 8%.
import dcf from './dcf.js'
const {cashValue}=dcf
const real=(...v)=>v.every(Number.isFinite)
// Net debt already has the cash taken off. Given both ways, the two have to agree.
const apart=(a,b)=>Math.abs(a-b)>Math.max(Math.abs(a),Math.abs(b))*.01
function otherClaims({debt,cash,netDebt,preferred=0,minority=0}){
 const parts=real(debt,cash)&&debt>=0&&cash>=0?debt-cash:null
 if(netDebt!==undefined&&!real(netDebt)||netDebt!==undefined&&parts!==null&&apart(netDebt,parts))return null
 const net=netDebt??parts;return net!==null&&real(preferred,minority)&&preferred>=0&&minority>=0?net+preferred+minority:null
}
export const formulas={
 // What the whole business costs: common equity plus every claim that ranks beside or before it, less the cash that comes with it.
 enterpriseValue:({equity,...claims})=>{const c=otherClaims(claims);return real(equity)&&c!==null?equity+c:null},
 equityValue:({enterprise,...claims})=>{const c=otherClaims(claims);return real(enterprise)&&c!==null?enterprise-c:null},
 perShare:({equity,shares})=>real(equity,shares)&&shares>0?equity/shares:null,
 // A price multiple needs something positive underneath. Zero and losses have no meaningful multiple.
 multiple:({value,measure})=>real(value,measure)&&value>0&&measure>0?value/measure:null,
 cashYield:({cash,value})=>real(cash,value)&&value>0?100*cash/value:null,
 presentValue:({amount,rate,years})=>real(amount,rate,years)&&rate>-100&&years>=0?amount/(1+rate/100)**years:null,
 // Cash that grows at one pace for good. Growth has to stay below the discount rate, or the sum never ends.
 perpetuity:({next,rate,growth})=>real(next,rate,growth)&&next>0&&rate>0&&rate>growth&&growth>-100?100*next/(rate-growth):null,
 // The dashboard's cash value model. Five or ten years of growth, then the terminal rate.
 cashValue:({cash,growth,years,rate,terminal})=>cashValue(cash,growth,{years,rate,terminal})?.value??null,
 terminalShare:({cash,growth,years,rate,terminal})=>{const v=cashValue(cash,growth,{years,rate,terminal});return v?100*v.tail/v.value:null},
 // The part of after-tax operating profit that growth uses up.
 reinvestmentRate:({growth,returnOnCapital})=>real(growth,returnOnCapital)&&returnOnCapital>0&&growth>=0?100*growth/returnOnCapital:null,
 growthFrom:({reinvested,returnOnCapital})=>real(reinvested,returnOnCapital)?reinvested*returnOnCapital/100:null,
 costOfEquity:({riskFree,beta,premium})=>real(riskFree,beta,premium)?riskFree+beta*premium:null,
 costOfCapital:({equity,debt,equityCost,debtCost,tax})=>real(equity,debt,equityCost,debtCost,tax)&&equity>0&&debt>=0&&tax>=0&&tax<100?(equity*equityCost+debt*debtCost*(1-tax/100))/(equity+debt):null,
 // Value if it survives and value if it does not, weighted by the chance of each.
 survivalValue:({going,failed,chance})=>real(going,failed,chance)&&chance>=0&&chance<=100&&failed>=0?going*(1-chance/100)+failed*chance/100:null,
 // Options in the money add shares, less the shares their exercise price could buy back.
 dilutedShares:({shares,options,strike,price})=>real(shares,options,strike,price)&&shares>0&&options>=0&&strike>=0&&price>0?shares+(price>strike?options*(1-strike/price):0):null,
 ownership:({held,shares,issued})=>real(held,shares,issued)&&shares>0&&held>=0&&issued>=0?100*held/(shares+issued):null,
 // Earnings per share when part of the cost does not move with sales. No tax credit is assumed on a loss.
 epsFrom:({revenue,variable,fixed,interest=0,tax=0,shares})=>{if(!real(revenue,variable,fixed,interest,tax,shares)||shares<=0||tax<0||tax>=100)return null;const before=revenue*(1-variable/100)-fixed-interest;return before*(before>0?1-tax/100:1)/shares}
}

// ---- Numbers the user made up
const unit=u=>({k:1e3,thousand:1e3,m:1e6,mm:1e6,mn:1e6,million:1e6,b:1e9,bn:1e9,billion:1e9,trillion:1e12})[(u||'').toLowerCase()]||1
// "Enterprise value to EBITDA" is a multiple and not an enterprise value.
const whole=/\b(?:enterprise value|EV)\s*(?:\/|-to-|to|over|divided by)\s*(?=(?:sales|revenues?|EBITDA|EBIT|operating (?:income|profit)|free cash flow|FCF)\b)/gi
const ofEarnings=/\bmultiple of (?=(?:EBITDA|EBIT|operating (?:income|profit))\b)/gi
const figure=/(?<![\w.])(?<sign>[-−])?(?<usd>\$)?\s?(?<n>\d[\d,]*(?:\.\d+)?)\s?(?:(?<pct>%|percent\b)|(?<unit>thousand|million|billion|trillion|bn|mn|mm|[kmb])\b)?/gi
// Each input, the words that name it and the kind of number it takes.
// The claims come first, so "net debt" is never read as debt and "preferred shares" never as shares.
const inputs=[
 ['netDebt','money','net (?:financial )?(?:debt|borrowings?)|(?:debt|borrowings?),? net of cash,?'],['netCash','money','net cash(?: position| balance)?(?! (?:flows?|from|provided|used|generated))'],
 ['preferred','claim','preferred (?:equity|stock|shares?)|preference shares?|preferreds?'],['minority','claim','(?:minority|non-?\\s?controlling) (?:interests?|stakes?|shareholders?)|\\bNCI\\b'],
 ['leases','claim','(?:(?:operating|finance|financing|capital) )?leases?(?: (?:liabilit(?:y|ies)|obligations?|debt))?'],['pension','claim','(?:(?:unfunded|underfunded|net) )?pensions?(?: (?:deficits?|shortfalls?|gaps?|liabilit(?:y|ies)|obligations?))?'],
 ['shortDebt','money','(?:short[- ]term|current) (?:debt|borrowings?)|current portion of (?:long[- ]term )?debt'],['longDebt','money','long[- ]term (?:debt|borrowings?)'],
 ['enterprise','money','enterprise value|\\bEV\\b(?!\\/)'],['ocf','money','operating cash flows?|cash (?:flow )?from operations'],['capex','money','capital (?:spending|expenditures?)|\\bcapex\\b'],['equity','money','market (?:cap|value)|market cap(?:itali[sz]ation)?|equity value|(?:market )?value of (?:the |its )?equity|(?<!(?:shareholders|stockholders|owners)[\\u2019\']? )(?:common )?equity(?= (?:is |was )?(?:worth|valued))|shares(?: of [\\w ]{1,30}?)? (?:are |is )?(?:all )?(?:together|combined|in total)(?= (?:are |is )?(?:worth|valued))'],
 ['fcf','money','free cash flows?|\\bFCF\\b|cash flows?'],['ebitda','money','\\bEBITDA\\b'],['operating','money','operating (?:income|profit)|\\bEBIT\\b|\\bNOPAT\\b'],
 ['eps','money','(?:diluted )?(?:EPS|earnings per share)'],['net','money','net (?:income|profit)|earnings|earns?|earned|makes?|made(?!-| up)|profits?'],['revenue','money','revenues?|sales'],
 ['debt','money','(?:(?:total|gross) )?(?:debt|borrowings?)|owes?|owed'],['fixed','money','fixed costs?'],['cash','money','cash(?: balance| (?:on|in) hand| (?:in|at) (?:the )?banks?|,? (?:and|&|plus) (?:cash )?(?:equivalents|(?:short[- ]term |liquid )?investments|marketable securities))*(?! flow)'],['securities','money','(?:short[- ]term|liquid) investments|marketable securities|(?:short[- ]term )?securities'],
 ['strike','money','(?:strike|exercise)(?: price)?'],['price','money','(?:share|stock) price|price per share|trades? at|priced? at|\\bprice\\b'],
 ['failed','money','(?:in|if|after|on|value in|value on) (?:it )?(?:fail\\w*|bankruptcy|distress|liquidation)|(?:distress|liquidation) (?:value|sale)|recover\\w*'],['going','money','(?:as )?a going concern|going[- ]concern value|if it (?:survives|lives)|(?:is )?worth|valued at'],
 ['terminal','percent','(?:terminal|perpetual|long[- ]run|forever|stable) (?:growth(?: rate)?|rate)'],['rate','percent','discount rate|cost of (?:capital|equity)|required (?:rate of )?return|discount(?:ed|ing)?(?: it)? at|\\bWACC\\b'],
 ['roc','percent','returns? on (?:invested |new )?(?:capital|investments?)|\\bROIC\\b|\\bROC\\b'],['growth','percent','grow(?:s|ing|th)?(?: rate)?(?: forever| a year)?'],['chance','percent','(?:chance|probability|odds|risk) of (?:fail\\w*|bankruptcy|default|distress|not surviving)'],['tax','percent','tax(?: rate)?'],['variable','percent','variable costs?'],
 ['options','count','(?:stock |share )?options|warrants'],['issued','count','issues?|issued|issuing|new shares|shares? (?:are |is )?issued|more shares'],['shares','count','(?:diluted |common |existing )?shares(?: outstanding)?']
]
const link='(?:\\s|of|is|are|was|were|at|a|an|the|=|:|about|around|equal to|totals?|totaling|totalling|worth|valued at|stands? at|amounts? to|amounting to|comes? to|came to|in|by|per year|and it|it|only|just)*'
// What each part of the step from equity to enterprise value is called in a reply.
const claims={equity:'the equity value',netDebt:'net debt',netCash:'net cash',debt:'debt',cash:'cash',preferred:'preferred equity',minority:'minority interests',leases:'leases',pension:'pension obligations',shortDebt:'short-term debt',longDebt:'long-term debt',securities:'short-term investments'}
// Every number in the text, tied to the one name beside it. A number with no name, or a name with two numbers, leaves that input out.
export function readInputs(text){const {out,clash}=readAll(text);return {...out,twice:Object.keys(clash)}}
// The same, with what was left out: names with two numbers, amounts without a name, claims without an amount and parts already inside another figure.
function readAll(text){
 const s=String(text).replace(/−/g,'-').replace(/\b(?:no|zero|without(?: any)?) growth\b|\b(?:does|do|will) not grow\b|\b(?:doesn|won|don)['’]t grow\b|\bnever grows\b/gi,'0% growth').replace(/\b(?:earns?|earned|earning|makes?|profit of) (\$\s?\d[\d.,]*) (?:a|per|for each|for every) share\b/gi,'EPS of $1').replace(/\b(shares?|stock)( each)? (?:costs?|sells? (?:for|at)|go(?:es)? for|changes? hands at) (?=\$)/gi,'$1 price of ').replace(/\b(?:no|zero|without(?: any)?) (debt|cash|preferred (?:equity|stock|shares?)|(?:minority|non-?\s?controlling) interests?|leases|pension obligations?)\b/gi,'$$0 $1').replace(/\bdebt[- ]free\b/gi,'$0 debt').replace(/\b(?:negative|minus) \$(?=\s?\d)/gi,'-$$').replace(whole,'EV/'),found=[...s.matchAll(figure)].filter(m=>m.groups.n).map(m=>{const g=m.groups;return {start:m.index,end:m.index+m[0].length,kind:g.pct?'percent':g.usd?'money':'number',v:parseFloat(g.n.replaceAll(',',''))*unit(g.unit)*(g.sign?-1:1)}})
 const names=[];for(const [key,kind,re] of inputs)for(const m of s.matchAll(new RegExp('(?:'+re+')(?!(?<=\\w)\\w)','gi'))){const a=m.index,b=a+m[0].length;if(/\w/.test(s[a-1]||'')||/\w/.test(s[b]||'')&&/\w$/.test(m[0]))continue;if(!names.some(x=>a<x.end&&b>x.start))names.push({key,kind,start:a,end:b})}
 // "Minority interest worth $12 million" names the interest, not a value of the business.
 for(const n of names.filter(n=>n.key==='going'&&/^(?:(?:is|are|was|were) )?(?:worth|valued)/i.test(s.slice(n.start,n.end))&&names.some(m=>m.key in claims&&/^\s*(?:(?:is|are|was|were)\s*)?$/.test(s.slice(m.end,n.start)))))names.splice(names.indexOf(n),1)
 const out={},clash={},loose=[],used=[],dollars=found.some(f=>f.kind==='money'),fits=(f,n)=>n.kind==='claim'?f.kind==='money'||!dollars&&f.kind==='number':f.kind==='percent'?n.kind==='percent':n.kind==='money'?true:n.kind==='count'&&f.kind==='number'
 for(const f of found){
  // "$500 million of debt" and "10 million shares" put the name after the number. That reading is tried first when the two touch.
  const after=names.filter(n=>n.start>=f.end&&new RegExp('^\\s*(?:(?:of|in|a|its|the|per|annual|for|as)\\s+)*$','i').test(s.slice(f.end,n.start))&&fits(f,n)).sort((a,b)=>a.start-b.start)[0]
  const before=names.filter(n=>n.end<=f.start&&new RegExp('^'+link+'$','i').test(s.slice(n.end,f.start))&&fits(f,n)).sort((a,b)=>b.start-a.start)[0]
  const n=before&&/^\s*(?:of|is|was|at|=|:)?\s*$/i.test(s.slice(before.end,f.start))?before:after||before
  // "Of which $30 million is short-term" is a part of the figure before it.
  const past=used.at(-1);if(!n&&past&&/^[^.;]{0,12}\bof which\W*$/i.test(s.slice(past.end,f.start))){(out.inside??=[]).push({key:past.key,part:true,end:f.end,v:f.v,host:past.key});continue}
  if(!n){if(f.kind==='money'||!dollars&&f.kind==='number'&&f.v>=1e5)loose.push({v:f.v,near:s.slice(Math.max(0,f.start-40),f.start).split(/[,.;]\s|\band\b/).at(-1).replace(/\b(?:is|are|was|were|of|worth|at)\s*$/i,'').trim()});continue}
  // "Debt of $90 million, including $30 million of leases" holds the leases already.
  const host=used.at(-1),gap=host&&s.slice(host.end,Math.min(f.start,n.start)),mark={key:n.key,end:Math.max(f.end,n.end),v:f.v}
  if(host&&/^[^.;]{0,20}\b(?:includ(?:es|ing)|of which)\b[^.;]{0,20}$/i.test(gap)&&!/\b(?:not|before|without)\b/i.test(gap)&&(/^(?:debt|netDebt|longDebt)$/.test(host.key)&&/^(?:leases|pension|shortDebt|longDebt)$/.test(n.key)||host.key==='cash'&&n.key==='securities')){(out.inside??=[]).push({...mark,host:host.key});continue}
  used.push(mark)
  if(n.key in out&&out[n.key]!==f.v)(clash[n.key]??=[out[n.key]]).push(f.v);out[n.key]=f.v
 }
 for(const k in clash)delete out[k]
 const inside=out.inside||[];delete out.inside
 return {out,clash,loose,inside,bare:[...new Set(names.filter(n=>n.kind==='claim'&&!(n.key in out)&&!(n.key in clash)&&!inside.some(p=>p.key===n.key)).map(n=>n.key))]}
}
const usd=v=>{const a=Math.abs(v),[n,u]=a>=1e12?[a/1e12,' trillion']:a>=1e9?[a/1e9,' billion']:a>=1e6?[a/1e6,' million']:[a,''];return (v<0?'-':'')+'$'+n.toLocaleString('en-US',{minimumFractionDigits:u||n%1?2:0,maximumFractionDigits:2})+u}
const count=v=>v>=1e9?(v/1e9).toFixed(2)+' billion':v>=1e6?(v/1e6).toFixed(2)+' million':v.toLocaleString('en-US',{maximumFractionDigits:2}),pct=v=>+v.toFixed(2)+'%',x=v=>v.toFixed(2)+'×'
const missing={debt:'debt',cash:'cash',equity:'the equity value or the share price and share count',shares:'the number of shares',enterprise:'the enterprise value',price:'the share price',eps:'earnings per share',rate:'the discount rate',growth:'the growth rate',fcf:'the cash flow',roc:'the return on capital',failed:'the value if it fails',chance:'the chance of failure',strike:'the exercise price',options:'the number of options',ebitda:'EBITDA',operating:'operating profit',revenue:'revenue'}
const need=(i,...keys)=>keys.filter(k=>!Number.isFinite(i[k])),lack=(what,keys)=>({answer:what+' needs '+keys.map(k=>missing[k]||k).join(' and ')+', which your question does not give. Treating it as zero would change the result.',steps:[],keep:''})
const list=l=>l.length<2?l[0]||'':l.slice(0,-1).join(', ')+' and '+l.at(-1),unsure=answer=>({answer,steps:[],keep:'',unsure:true})
// Two routes to one figure have to agree. The user knows which one is right.
const conflict=(what,a,how,b)=>unsure('These figures conflict. '+how+' gives '+what+' of '+usd(a)+', but you also give '+usd(b)+'. Which one should I use?')
// The step between equity value and enterprise value, from everything the user gave. Each claim is counted once. What cannot be placed leads to a question.
function bridge(i,what){
 const {clash={},loose=[],bare=[],inside=[]}=i.left||{},double=Object.keys(clash).find(k=>k in claims||k==='enterprise')
 if(double)return unsure('You give more than one figure for '+(claims[double]||'enterprise value')+': '+list(clash[double].map(usd))+'. Should I add them, or use one of them?')
 if(loose.length)return unsure('I cannot tell where '+list(loose.map(l=>usd(l.v)+(l.near?' (“'+l.near+'”)':'')))+(loose.length>1?' belong in ':' belongs in ')+what+', and leaving '+(loose.length>1?'them':'it')+' out could change the result. Is it debt, cash, preferred equity, a minority interest or something else?')
 if(bare.length)return unsure('You mention '+list(bare.map(k=>claims[k]))+' but give no amount. '+what[0].toUpperCase()+what.slice(1)+' would be different with it, so give the amount or say that it is zero.')
 const notes=inside.map(p=>'The '+usd(p.v)+(p.part?'':' of '+claims[p.key])+' is already inside the '+(claims[p.host]||'earlier')+' figure.'),net=i.netDebt??(i.netCash===undefined?undefined:-i.netCash)
 if(i.netDebt!==undefined&&i.netCash!==undefined&&apart(i.netDebt,-i.netCash))return unsure('You give both net debt and net cash. Only one of them can be right, so which one should I use?')
 let {debt,cash}=i
 if(i.shortDebt!==undefined||i.longDebt!==undefined){
  const parts=(i.shortDebt||0)+(i.longDebt||0),both=i.shortDebt!==undefined&&i.longDebt!==undefined
  if(debt!==undefined&&(both?apart(debt,parts):!/\b(?:total|gross) (?:debt|borrowings)\b/i.test(i.text)||parts>debt))return conflict('debt',parts,both?'Adding short-term and long-term debt':'The '+(i.longDebt===undefined?'short':'long')+'-term debt',debt)
  if(debt===undefined){debt=parts;notes.push(both?'Debt: '+usd(i.shortDebt)+' short-term + '+usd(i.longDebt)+' long-term = '+usd(debt)+'.':'Only '+(i.longDebt===undefined?'short':'long')+'-term debt is in your numbers.')}
 }
 if(i.securities!==undefined&&cash!==undefined){notes.push('Cash and short-term investments: '+usd(cash)+' + '+usd(i.securities)+' = '+usd(cash+i.securities)+'.');cash+=i.securities}
 if(net!==undefined){
  if(debt!==undefined&&cash!==undefined&&apart(debt-cash,net))return conflict('net debt',debt-cash,'Debt less cash',net)
  if(debt!==undefined&&net>debt&&apart(net,debt))return unsure('These figures conflict. Net debt of '+usd(net)+' cannot be more than debt of '+usd(debt)+'. Which one should I use?')
  if(debt!==undefined&&debt!==net)notes.push('Net debt is the same debt after cash, so the '+usd(debt)+' of debt is not added as well.')
  if(cash!==undefined)notes.push('Net debt already has the cash taken off, so the '+usd(cash)+' of cash is not subtracted again.')
  debt=cash=undefined
 }else{
  const gone=need({debt,cash},'debt','cash');if(gone.length)return {...lack(what[0].toUpperCase()+what.slice(1),gone),unsure:true,...(gone.length>1&&{answer:what[0].toUpperCase()+what.slice(1)+' needs debt and cash, or net debt, which your question does not give. Treating them as zero would change the result.'})}
 }
 const extra=['preferred','minority'].filter(k=>i[k]),open=['leases','pension'].filter(k=>i[k]),sums={debt,cash,netDebt:net,preferred:i.preferred??0,minority:i.minority??0}
 const terms=[...(net!==undefined?[[net<0?-1:1,Math.abs(net),net<0?'net cash':'net debt']]:[[1,debt,'debt'],[-1,cash,'cash']]),...extra.map(k=>[1,i[k],claims[k]])]
 const absent=[...['preferred','minority'].filter(k=>i[k]===undefined),...(open.length||inside.some(p=>p.key==='leases')?[]:['leases'])].map(k=>k==='leases'?'often leases':claims[k])
 return {sums,notes,terms,open,more:open.reduce((a,k)=>a+i[k],0),names:list(open.map(k=>claims[k])),keep:open.length?'Practice differs on '+list(open.map(k=>claims[k]))+'. Count them when the profit you compare with leaves out their cost.':absent.length?absent.join(', ').replace(/, ([^,]*)$/,' and $1').replace(/^./,c=>c.toUpperCase())+' belong in the sum as well when a company has them.':''}
}
const written=(terms,turn=1)=>terms.map(([sign,v,name])=>(sign*turn<0?' − ':' + ')+usd(v)+' of '+name).join('')
// Equity value, given or worked out from the price. Both at once have to agree.
function equityOf(i){
 const each=Number.isFinite(i.price)&&Number.isFinite(i.shares)?i.price*i.shares:undefined
 if(i.equity!==undefined&&each!==undefined&&apart(i.equity,each))return conflict('an equity value',each,'The share price times the share count',i.equity)
 return {equity:i.equity??each,steps:i.equity===undefined&&each!==undefined?['Equity value: '+usd(i.price)+' × '+count(i.shares)+' shares = '+usd(each)+'.']:[]}
}
// Enterprise value from the user's numbers, or the question that has to come first. Every multiple uses this one.
function enterpriseOf(i){
 const e=equityOf(i);if(e.unsure)return e
 if(e.equity===undefined&&!i.left?.clash.equity)return i.enterprise===undefined&&['debt','cash','netDebt','netCash'].filter(k=>i[k]!==undefined).length?unsure('Enterprise value needs the market value of the equity, which your question does not give. Treating it as zero would change the result.'):undefined
 const b=bridge(i,'enterprise value');if(b.unsure)return b
 const v=formulas.enterpriseValue({equity:e.equity,...b.sums});if(v===null)return
 return {...b,v,steps:[...e.steps,...b.notes,'Enterprise value: '+usd(e.equity)+' of equity'+written(b.terms)+' = '+usd(v)+'.',...(b.open.length?['With '+b.names+': '+usd(v)+' + '+usd(b.more)+' = '+usd(v+b.more)+'.']:[])]}
}
const measures=[['ebitda',/\bEBITDA\b/i,'EV/EBITDA'],['operating',/\bEBIT\b|\boperating (?:income|profit)\b/i,'EV/operating profit'],['fcf',/\b(?:free cash flow|FCF)\b/i,'EV/free cash flow'],['revenue',/\b(?:sales|revenues?)\b/i,'EV/sales']]
// One worked answer for one kind of question. The steps show each number, so a reader can check them.
const jobs=[
 {id:'enterprise-and-equity',asks:/\benterprise value\b|\bEV\b(?!\/)|\bwhole (?:business|company)\b|\btakeover (?:cost|price)\b|\b(?:buyer|acquirer|bidder|someone)\b[^?]{0,20}\bpay\b|\b(?:pay|cost) (?:for|to buy) (?:all|the whole|the entire)\b|\b(?:the )?(?:whole|entire) (?:thing|firm|business|company)\b[^?]{0,12}\bcost\b/i,run:i=>{
  if(Number.isFinite(i.enterprise))return
  const e=enterpriseOf(i);if(!e||e.unsure)return e
  return {answer:'The enterprise value is '+usd(e.v)+(e.open.length?' without the '+e.names+' and '+usd(e.v+e.more)+' with them':'')+'.',steps:e.steps,keep:e.keep}}},
 {id:'enterprise-and-equity',asks:/\b(?:equity value|value of (?:the |its )?equity|(?:value|worth) per share|per[- ]share value|each share (?:is )?worth|share (?:is )?worth|for (?:the )?(?:common )?(?:shareholders|stockholders|owners)|(?:shareholders|stockholders|owners) (?:get|have|own|receive|keep))\b/i,run:i=>{
  if(!Number.isFinite(i.enterprise))return
  const b=bridge(i,'equity value');if(b.unsure)return b
  const v=formulas.equityValue({enterprise:i.enterprise,...b.sums}),each=/\bshare/i.test(i.question)?formulas.perShare({equity:v,shares:i.shares}):null;if(v===null)return
  if(each===null&&/\bper[- ]share|each share|share (?:is )?worth\b/i.test(i.question))return lack('A value per share',['shares'])
  return {answer:each!==null?'That is '+usd(+each.toFixed(2))+' per share.':'The equity value is '+usd(v)+'.',steps:[...b.notes,'Equity value: '+usd(i.enterprise)+written(b.terms,-1)+' = '+usd(v)+'.',...(b.open.length?['With '+b.names+' taken off as well: '+usd(v)+' − '+usd(b.more)+' = '+usd(v-b.more)+'.']:[]),...(each!==null?['Per share: '+usd(v)+' ÷ '+count(i.shares)+' shares = '+usd(+each.toFixed(2))+'.']:[])],keep:(b.open.length?b.keep+' ':'')+'Shares that options and stock awards will add are not in this count, so they would lower the value per share.'}}},
 {id:'terminal-value',asks:/\b(?:perpetu\w*|forever|terminal value|worth|valued?|present value)\b/i,run:i=>{
  const g=i.terminal??i.growth;if(![i.fcf,g,i.rate].every(Number.isFinite)||i.terminal!==undefined&&i.growth!==undefined)return
  if(g>=i.rate)return {answer:'No value can be calculated. Growth of '+pct(g)+' for good is not below the discount rate of '+pct(i.rate)+'.',steps:['With growth at or above the discount rate, each later year is worth as much as the one before or more, so the sum never ends.'],keep:'Growth that lasts forever cannot stay above the growth of the whole economy.'}
  const next=/\bnext year\b/i.test(i.text)?i.fcf:i.fcf*(1+g/100),v=formulas.perpetuity({next,rate:i.rate,growth:g});if(v===null)return {answer:'No value can be calculated from a cash flow that is zero or negative.',steps:[],keep:'Forecast the year in which cash flow turns positive first.'}
  return {answer:'With that growth lasting forever, the value is '+usd(v)+'.',steps:[...(next!==i.fcf?['Next year’s cash flow: '+usd(i.fcf)+' × '+(1+g/100).toFixed(3).replace(/0$/,'')+' = '+usd(next)+'.']:[]),'Value: '+usd(next)+' ÷ ('+pct(i.rate)+' − '+pct(g)+') = '+usd(v)+'.'],keep:'A small change in either rate moves this a lot. At '+pct(i.rate+1)+' the value would be '+usd(formulas.perpetuity({next,rate:i.rate+1,growth:g}))+'.'}}},
 {id:'growth-and-reinvestment',asks:/\breinvest\w*\b|\b(?:how much|what (?:share|part|portion))\b[^?]{0,60}\b(?:invest|growth|grow)\b/i,run:i=>{
  if(need(i,'growth','roc').length)return
  const v=formulas.reinvestmentRate({growth:i.growth,returnOnCapital:i.roc});if(v===null)return {answer:'That growth cannot be paid for from a return on capital of zero or less.',steps:[],keep:''}
  return {answer:'It has to reinvest '+pct(v)+' of its after-tax operating profit.',steps:['Reinvestment: '+pct(i.growth)+' growth ÷ '+pct(i.roc)+' return on capital = '+pct(v)+'.',...(Number.isFinite(i.operating)?['On '+usd(i.operating)+' of profit, '+usd(i.operating*(1-v/100))+' is left for investors.']:[]),...(v>100?['That is more than it earns, so it needs outside money.']:[])],keep:'This holds only while new investment earns the same return.'}}},
 {id:'stock-pay-and-options',asks:/\b(?:dilut\w*|options?|warrants?)\b/i,run:i=>{
  if(need(i,'shares','options').length)return
  const gone=need(i,'strike','price');if(gone.length)return lack('The dilution from options',gone)
  const v=formulas.dilutedShares(i);if(v===null)return
  return {answer:i.price<=i.strike?'Those options add no shares at this price, because the exercise price is not below it.':'The diluted count is '+count(v)+' shares, '+pct(100*(v/i.shares-1))+' more than before.',steps:i.price<=i.strike?[]:['Exercise pays in '+count(i.options)+' × '+usd(i.strike)+' = '+usd(i.options*i.strike)+', which buys back '+count(i.options*i.strike/i.price)+' shares at '+usd(i.price)+'.','New shares: '+count(i.options)+' − '+count(i.options*i.strike/i.price)+' = '+count(v-i.shares)+'.'],keep:'This is the treasury stock method. Options below the exercise price today can still become valuable later.'}}},
 {id:'failure-risk',asks:/\b(?:worth|value|adjust\w*|expected)\b/i,run:i=>{
  const going=i.going??i.enterprise??i.equity;if(!Number.isFinite(going)||need(i,'chance').length)return
  if(!Number.isFinite(i.failed))return lack('A value adjusted for failure',['failed'])
  const v=formulas.survivalValue({going,failed:i.failed,chance:i.chance});if(v===null)return
  return {answer:'Weighted for the risk of failure, the value is '+usd(v)+'.',steps:['Survives: '+pct(100-i.chance)+' × '+usd(going)+' = '+usd(going*(1-i.chance/100))+'.','Fails: '+pct(i.chance)+' × '+usd(i.failed)+' = '+usd(i.failed*i.chance/100)+'.'],keep:'Raising the discount rate for the same risk as well would count it twice.'}}},
 {id:'choosing-a-multiple',asks:/\bp\/?e\b|\bprice[- ]to[- ]earnings\b|\bearnings multiple\b/i,run:i=>{
  const equity=i.equity??i.going,per=Number.isFinite(i.price)&&Number.isFinite(i.eps);if(!per&&!(Number.isFinite(equity)&&Number.isFinite(i.net)))return
  const [a,b]=per?[i.price,i.eps]:[equity,i.net],v=formulas.multiple({value:a,measure:b})
  return v===null?{answer:'There is no meaningful P/E, because earnings are '+(b?'negative':'zero')+'.',steps:[],keep:'Sales, margins on the way to profit and cash needs say more about a company at this stage.'}:{answer:'The P/E is '+x(v)+'.',steps:[usd(a)+' ÷ '+usd(b)+' = '+x(v)+'.'],keep:'One year of earnings can be unusually high or low.'}}},
 {id:'choosing-a-multiple',asks:/\bEV\s?\/\s?(?:sales|revenues?|EBITDA|EBIT|operating|free|FCF)\b|\b(?:sales|revenue|EBITDA|EBIT) multiple\b/i,run:function multiples(i){
  const said=[...i.question.matchAll(/\bEV\s?\/\s?([\w ]+?)(?= (?:and|or|if|when|with|on)\b|[^\w ]|$)|\b(\w+) multiple\b/gi)].map(m=>m[1]||m[2]),asked=measures.filter(([,re])=>said.some(t=>re.test(t)))
  if(asked.length>1&&!i.only){
   const all=asked.map(([k])=>multiples({...i,only:k})),stop=all.find(r=>!r||r.unsure);if(stop||all.some(r=>!r))return stop
   return {answer:all.map(r=>r.answer).join(' '),steps:[...new Set(all.flatMap(r=>r.steps))],keep:all.at(-1).keep}
  }
  const [key,,name]=(i.only?asked.find(([k])=>k===i.only):asked[0])||[];if(!key)return
  if(i.left.clash[key])return unsure('You give more than one figure for '+(missing[key]||key)+': '+list(i.left.clash[key].map(usd))+'. Which one should I use?')
  const e=i.enterprise===undefined||i.equity!==undefined?enterpriseOf(i):{v:i.enterprise,steps:[],open:[]};if(!e)return
  // An enterprise value and all the parts of one have to agree. Too few parts settle nothing against it.
  const given=i.enterprise!==undefined;if(e.unsure&&!(given&&!i.left.loose.length))return e
  if(given&&!e.unsure&&apart(i.enterprise,e.v)&&!(e.open.length&&!apart(i.enterprise,e.v+e.more)))return conflict('an enterprise value',e.v,'Adding up the parts',i.enterprise)
  if(!Number.isFinite(i[key]))return {...lack(name,[key]),unsure:true}
  const ev=given?i.enterprise:e.v,more=given?0:e.more||0,v=formulas.multiple({value:ev,measure:i[key]})
  return v===null?{answer:'There is no meaningful multiple of a figure that is zero or negative.',steps:[],keep:''}:{answer:'The '+name+' multiple is '+x(v)+(more?' without the '+e.names+' and '+x((ev+more)/i[key])+' with them':'')+'.',steps:[...(given?[]:e.steps),usd(ev)+' ÷ '+usd(i[key])+' = '+x(v)+'.'],keep:(more?e.keep+' ':'')+(key==='revenue'?'A sales multiple ignores margins, so compare it only with businesses that can earn similar ones.':'Compare it only with multiples built from the same parts.')}}},
 {id:'operating-leverage',asks:/\b(?:eps|earnings per share|profits?|earnings)\b/i,run:i=>{
  if(need(i,'revenue','fixed','variable','shares','growth').length)return
  const base={variable:i.variable,fixed:i.fixed,tax:i.tax??0,shares:i.shares},a=formulas.epsFrom({...base,revenue:i.revenue}),b=formulas.epsFrom({...base,revenue:i.revenue*(1+i.growth/100)});if(a===null||b===null)return
  return {answer:'EPS moves from '+usd(+a.toFixed(2))+' to '+usd(+b.toFixed(2))+(a>0?', a change of '+pct(100*(b/a-1))+' on '+pct(i.growth)+' more revenue':'')+'.',steps:['Before: '+usd(i.revenue)+' × '+pct(100-i.variable)+' − '+usd(i.fixed)+' of fixed cost'+(i.tax?', less '+pct(i.tax)+' tax':'')+', over '+count(i.shares)+' shares.','After: the same sum on '+usd(i.revenue*(1+i.growth/100))+' of revenue.'],keep:'Fixed cost stays fixed only up to a point.'}}}
]
// Plain ratios. Each says what it measures, because no single lesson owns it.
const shareCount=i=>Number.isFinite(i.shares)&&i.shares>0
jobs.push(
 {id:'choosing-a-multiple',asks:/\b(?:market cap(?:itali[sz]ation)?|market value)\b/i,run:i=>{
  if(!Number.isFinite(i.price)||!shareCount(i)||i.price<=0||Number.isFinite(i.equity))return
  return {answer:'The market value is '+usd(i.price*i.shares)+'.',steps:[usd(i.price)+' × '+count(i.shares)+' shares = '+usd(i.price*i.shares)+'.'],means:'Market value is what all shares cost at today’s price. Debt and cash are not in it.',keep:'Shares from options and awards are not in this count.'}}},
 {id:'stock-pay-and-options',asks:/\b(?:eps|earnings per share|(?:profit |earns? |is (?:that|it) |that |comes? to )per share)\b/i,run:i=>{
  if(!Number.isFinite(i.net)||!shareCount(i)||Number.isFinite(i.growth))return
  const a=i.net/i.shares;if(!Number.isFinite(i.issued))return {answer:'EPS is '+usd(+a.toFixed(2))+'.',steps:[usd(i.net)+' ÷ '+count(i.shares)+' shares = '+usd(+a.toFixed(2))+'.'],means:'EPS is the part of the profit that belongs to one share.',keep:'Companies use the average share count over the period.'}
  if(i.issued<=0)return
  const b=i.net/(i.shares+i.issued);return {answer:'EPS '+(a>0?'falls':'moves')+' from '+usd(+a.toFixed(2))+' to '+usd(+b.toFixed(2))+(a>0?', a drop of '+pct(100*(1-b/a)):'')+'.',steps:['Before: '+usd(i.net)+' ÷ '+count(i.shares)+' shares = '+usd(+a.toFixed(2))+'.','After: '+usd(i.net)+' ÷ '+count(i.shares+i.issued)+' shares = '+usd(+b.toFixed(2))+'.'],means:'The same profit is spread over more shares, so each one gets less.',keep:'Money raised by the new shares could lift profit later. This sum leaves profit unchanged.'}}},
 {id:'earnings-multiple',asks:/\b(?:net|operating|profit)\s(?:profit )?margin\b|\bmargin\b/i,run:i=>{
  const op=/\boperating\b/i.test(i.question),top=op?i.operating:i.net;if(/\b(?:gross|cash flow|fcf)\b/i.test(i.question)||!Number.isFinite(top)||!Number.isFinite(i.revenue)||i.revenue<=0)return
  const name=op?'operating margin':'net margin';return {answer:'The '+name+' is '+pct(100*top/i.revenue)+'.',steps:[usd(top)+' ÷ '+usd(i.revenue)+' of sales = '+pct(100*top/i.revenue)+'.'],means:'The '+name+' is the part of each dollar of sales left as '+(op?'operating':'net')+' profit.',keep:'One year can be unusually good or bad.'}}},
 {id:'free-cash',asks:/\b(?:free cash flow|fcf)\b/i,run:i=>{
  if(Number.isFinite(i.fcf)||!Number.isFinite(i.ocf)||!Number.isFinite(i.capex))return
  const v=i.ocf-Math.abs(i.capex);return {answer:'Free cash flow is '+usd(v)+'.',steps:[usd(i.ocf)+' of operating cash flow − '+usd(Math.abs(i.capex))+' of capital spending = '+usd(v)+'.'],means:'Free cash flow is the cash left after the spending that keeps and grows the business.',keep:'Companies define it in different ways.'}}}
)
// The sums this file can check, in words a reader knows.
export const known=['enterprise value','equity value per share','P/E and sales multiples','EPS and dilution','net and operating margin','free cash flow','the value of steady cash flow','reinvestment for growth']
// ---- Profit when sales and costs move
// Profit is sales less costs. Scale both and profit scales with them. Move both by the same dollars and it stays. So a sentence about all three is right or wrong by arithmetic.
// A sentence is read as names, moves and breaks. A move belongs to the names before it, or to the names after it when it comes first ("doubling sales and costs").
const pieces=[
 ['skip',/\b(?:fixed|variable|operating|interest|marketing|unit|some|other) (?:costs?|expenses?|spending)\b|\bcosts? of (?:revenues?|sales|goods|capital)\b|\b(?:profit|net|operating|gross) margins?\b|\bcapital spending\b|\b(?:earnings|profits?) per share\b/],
 ['alike',/\b(?:at|by) (?:exactly )?the same (?:rate|pace|speed|percentage|percent|proportion)\b(?: (?:as|of) (?:revenues?|sales|costs?|expenses?))?|\b(?:just )?as (?:fast|quickly) as (?:revenues?|sales|costs?|expenses?)|\bin proportion(?: to (?:revenues?|sales|costs?|expenses?))?|\bproportionally\b|\bso do (?=(?:the )?(?:costs?|expenses?|revenues?|sales)\b)/],
 ['still',/\b(?:stay|remain|keep|hold|is|are|be)(?:s|ing)? (?:exactly |about |roughly |still )?(?:the same|flat|unchanged|constant|steady|level|unaffected)\b|\b(?:do|does|did|will|would) ?(?:not|n['’]t) (?:change|move|budge)\b|\b(?:do|does) ?(?:not|n['’]t)(?=\s*(?:[.,;?!]|$))|\bstill (?:the same|flat)\b|\bunchanged\b|\bunaffected\b|\bflat\b/],
 ['size',/\b(?:doubl|tripl|quadrupl)(?:es?|ed|ing)\b|\bhal(?:f|ves?|ved|ving)\b|\b(?:ris|grow|increas|climb|jump|gain|fall|drop|declin|decreas|shrink)\w*(?: both| each)?(?: by)? \d+(?:\.\d+)? ?%|\b(?:go(?:es)? )?(?:up|down)(?: by)? \d+(?:\.\d+)? ?%/],
 ['way',/\b(?:ris(?:es?|ing)|grow(?:s|ing)?|increas(?:es?|ing)|climb(?:s|ing)?|go(?:es)? up|fall(?:s|ing)?|drop(?:s|ping)?|declin(?:es?|ing)|decreas(?:es?|ing)|shrink(?:s|ing)?|go(?:es)? down)\b/],
 ['R',/\b(?:revenues?|sales|turnover)\b/],['C',/\b(?:costs?|expenses?|outgoings|outlays)\b/],['P',/\b(?:net income|earnings|bottom line|profits?)\b/],['L',/\bloss(?:es)?\b/],
 ['break',/[,.;:?!]|\b(?:but|while|because|if|when|so|then|does|do|would|will|leav(?:es?|ing)|means?|makes?|keeps?|that)\b/]
],piece=new RegExp(pieces.map(([k,re])=>'(?<'+k+'>'+re.source+')').join('|'),'gi')
const downward=/^(?:fall|drop|declin|decreas|shrink|hal|go(?:es)? down|down)/i,sizeOf=t=>/^doubl/i.test(t)?2:/^tripl/i.test(t)?3:/^quadrupl/i.test(t)?4:/^hal/i.test(t)?.5:1+(downward.test(t)?-1:1)*parseFloat(t.match(/\d+(?:\.\d+)?/)[0])/100
function movesIn(sentence){
 const out={};let names=[],ahead
 const give=(list,move)=>{for(const n of list)if(!out[n])out[n]=move}
 for(const m of sentence.matchAll(piece)){
  const [kind,text]=Object.entries(m.groups).find(([,v])=>v!==undefined),before=sentence.slice(Math.max(0,m.index-24),m.index)
  if('RCPL'.includes(kind)){const n=kind==='L'?'P':kind;if(kind==='L')out.loss=true;names.push(n);continue}
  if(kind==='skip'){names.push('other');continue}
  if(kind==='break'){
   if(ahead&&names.length){give(names,ahead);names=[];ahead=undefined}
   // A comma can stand inside a list of names. Any other break ends it.
   else if(!/^(?:,|do|does|would|will)$/i.test(text))names=[]
   continue
  }
  const move=/(?:\b(?:not|never|cannot|nor)|n['’]t)(?:\s+\w+){0,2}\s+$/i.test(before)?{}:kind==='size'?{by:sizeOf(text),way:Math.sign(sizeOf(text)-1)}:kind==='still'?{by:1,way:0}:kind==='alike'?{alike:true}:{way:downward.test(text)?-1:1}
  if(kind==='alike'&&/^so do/i.test(text)){ahead=move;continue}
  if(kind==='alike'){const n=names.at(-1)||Object.keys(out).filter(k=>/^[RC]$/.test(k)).at(-1);if(n)out[n]=move;names=[];continue}
  if(names.length){give(names,move);names=[]}else ahead=move
 }
 if(ahead&&names.length)give(names,ahead)
 return out
}
// "At the same rate" and "so do costs" copy the other side's move.
function settle(m){
 const {R,C}=m
 if(C?.alike)return {...m,C:R&&!R.alike?R:undefined,even:!!R&&!R.alike}
 if(R?.alike)return {...m,R:C,even:!!C}
 return {...m,even:!!R&&!!C&&R.by!==undefined&&C.by!==undefined&&Math.abs(R.by-C.by)<1e-9}
}
const sameDollars=/\b(?:same|equal) (?:dollar |absolute )?amounts?\b|\bas much\b|\bsame (?:number of )?dollars\b|\bdollar for dollar\b/i
// Whether a text makes a claim about sales, costs and profit that cannot be. A claim about profit alone leans on the sentence before it.
export function profitConflict(text){
 let set={}
 for(const s of String(text).split(/(?<=[.!?;])\s+/)){
  const own=movesIn(s);if(sameDollars.test(s)){set={};continue}
  const now=own.R&&own.C?own:{...(set.R&&{R:set.R}),...(set.C&&{C:set.C}),...own},{R,C,P,even,loss}=settle(now);set=own.R||own.C?{R:now.R,C:now.C}:set
  if(!P||P.way===undefined||!R||!C||R.way===undefined||C.way===undefined)continue
  const sign=loss?-1:1
  if(even&&R.way&&(P.way!==R.way||P.by!==undefined&&R.by!==undefined&&Math.abs(P.by-R.by)>1e-9))return true
  if(!C.way&&R.way&&P.way!==R.way*sign||!R.way&&C.way&&P.way!==-C.way*sign)return true
 }
 return false
}
const verb=k=>({2:'doubles',3:'triples',4:'quadruples',.5:'halves'})[k]||(k>1?'rises':'falls')+' by '+pct(+Math.abs((k-1)*100).toFixed(2)),round=v=>+v.toFixed(2)
// "Sales and headcount double" pairs sales with a word that has no place in the sum.
const named=/^(?:revenues?|sales|turnover|costs?|expenses?|outgoings|outlays|net|income|earnings|profits?|loss(?:es)?)$/i,moving=pieces.filter(([k])=>['size','way','still'].includes(k)).map(([,re])=>re.source).join('|'),pair=new RegExp('\\b(\\w+) and (?:(?:the|its|their|all|total) )*(\\w+) (?:both |each |all )?(?:'+moving+')','gi'),moved=new RegExp('^(?:'+moving+')$','i')
const halfRead=q=>[...q.matchAll(pair)].some(m=>!moved.test(m[1])&&named.test(m[1])!==named.test(m[2]))
// Answers a question about what profit does, without a company and without amounts.
function profitShift(question){
 const q=String(question);if(/[$€£¥]\s?\d|\b(?:did|was|were|has|have|had|last|19\d\d|20\d\d)\b|\b(?:doubled|tripled|rose|fell|grew)\b/i.test(q)||sameDollars.test(q)||halfRead(q))return
 const read={};for(const s of q.split(/(?<=[.!?;])\s+/)){const m=movesIn(s);for(const k of ['R','C','P','loss'])read[k]??=m[k]}
 const {R,C,P,even,loss}=settle(read);if(!P&&!/\b(?:profits?|earnings|net income|bottom line|loss(?:es)?)\b(?! per share)/i.test(q))return
 const word=loss?'A loss':'Profit',base=loss?110:80,sum=(r,c)=>usd(round(r))+' − '+usd(round(c))+' = '+usd(round(r-c)),start='Example: '+sum(100,base)+'.',means='Profit is sales less costs.'
 const say=(answer,after,keep)=>({id:'operating-leverage',answer,steps:[start,...after],means,keep,made:true})
 const yesNo=/(?:^|[.!?,;]\s*)(?:(?:so|then|and) )?(?:does|do|will|would|is|are|can|could)\b/i.test(q)&&!/\b(?:how|what|why)\b/i.test(q)
 if(even&&R.way){
  const k=R.by;if(k===undefined)return say(word+' moves by the same percentage.',['Both 50% higher: '+sum(150,base*1.5)+'.'],'If both moved by the same dollar amount instead, profit would not change.')
  const right=P?.way===undefined?undefined:P.way===R.way&&(P.by===undefined||Math.abs(P.by-k)<1e-9),lead=right===undefined?'':yesNo?right?'Yes. ':'No. ':right?'':/\b(?:how|why)\b/i.test(q)?'It cannot, unless profit starts at zero. ':'No. '
  return say(lead+word+' '+verb(k)+' as well.',['After: '+sum(100*k,base*k)+'.'],'If both moved by the same dollar amount instead, profit would not change.')
 }
 if(R?.way&&C?.way===0)return say((loss?'The result':'Profit')+(R.way>0?' rises':' falls')+' by the full amount of the '+(R.way>0?'added':'lost')+' sales.',['After: '+sum(100*(R.by??(R.way>0?1.5:.5)),base)+'.'],'In practice some costs move with sales.')
 if(C?.way&&R?.way===0)return say((loss?'The result':'Profit')+(C.way>0?' falls':' rises')+' by the full amount of the '+(C.way>0?'added':'saved')+' costs.',['After: '+sum(100,base*(C.by??(C.way>0?1.5:.5)))+'.'],'Costs can also move because sales do.')
 if(R?.by!==undefined&&C?.by!==undefined)return say('It depends on the starting margin.',['After: '+sum(100*R.by,base*C.by)+'.','With costs of only $30 at the start: '+sum(100,30)+' becomes '+sum(100*R.by,30*C.by)+'.'],'Compare the added dollars of sales and of costs, not only the percentages.')
 // "How can sales double while losses stay the same?" leaves the third one to work out.
 if(P?.way===0&&!!R!==!!C&&(R||C).way){
  const known=R||C,k=known.by??(known.way>0?1.5:.5),moved=R?100*(k-1):base*(k-1),r=100+moved,c=base+moved
  return say((R?'Costs have':'Sales have')+' to '+(known.way>0?'rise':'fall')+' by the same dollar amount as '+(R?'sales':'costs')+'.',['After: '+sum(r,c)+'. '+(R?'Sales moved '+pct(round(moved))+' and costs '+pct(round(100*moved/base)):'Costs moved '+pct(round(100*moved/base))+' and sales '+pct(round(moved)))+'.'],'The same percentage on both sides would change the '+(loss?'loss':'profit')+' by that percentage too.')
 }
}
// An answer worked out from the user's own numbers, or nothing when they do not fit one of these sums.
export function workout(question){
 const shift=profitShift(question);if(shift)return shift
 // One foreign currency throughout is worked the same way and shown in its own symbol. Two currencies are never mixed.
 const signs=[...new Set(String(question).match(/[$€£¥]/g)||[])];if(signs.length>1)return
 if(signs[0]&&signs[0]!=='$'){const w=workout(String(question).replaceAll(signs[0],'$')),own=t=>t.replaceAll('$',signs[0]);return w&&{...w,answer:own(w.answer),steps:w.steps.map(own),keep:own(w.keep)}}
 const text=String(question).replace(whole,'EV/').replace(ofEarnings,'EV/'),{out:i,...left}=readAll(text);if(Object.keys(i).length+Object.keys(left.clash).length<2)return
 // The question comes last, so its words decide. The set-up before it only gives the numbers.
 const ask=text.split(/(?<=[.!;])\s+/).filter(p=>/\?|\b(?:calculate|compute|work out|find|what|how)\b/i.test(p)).at(-1)||text
 for(const part of ask===text?[text]:[ask,text])for(const job of jobs)if(job.asks.test(part)){const r=job.run({...i,left,question:part,text});if(r)return {id:job.id,...r}}
}
