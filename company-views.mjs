// Questions about one company that its saved statements can settle by arithmetic. Each view starts with the direct answer.
// No model is involved. A missing input is named, and nothing here compares with peers, sets a target or explains a cause.
import finance from './financial-facts.js'
import {state} from './statement-evidence.mjs'
import {relationships} from './forensic.mjs'
import {readInputs,formulas} from './valuation-math.mjs'
import dcf from './dcf.js'
const {finNames,finAmount,finCompare,finPeriodName,finBalances}=finance

const day=86400000,known=c=>Number.isFinite(c?.now),compared=c=>Number.isFinite(c?.change)
const label=k=>finNames[k].replace(' + ',' and ').replace(' & ',' and '),low=k=>label(k)[0].toLowerCase()+label(k).slice(1)
const amt=c=>finAmount(c.now,c.key),usd=v=>finAmount(v),pct=v=>v.toFixed(1)+'%'
const list=l=>l.length<2?l[0]||'':l.slice(0,-1).join(', ')+' and '+l.at(-1),upper=t=>t[0].toUpperCase()+t.slice(1)
const noDebt='No long-term debt figure is available, which does not establish that there is none.'
// A profit or a loss in words, with its size.
const result=(c,name=c.key==='net'?'net':'operating')=>c.now<0?'a'+(name==='net'?' net':'n operating')+' loss of '+usd(-c.now):(name==='net'?'net income':'operating income')+' of '+usd(c.now)

// ---- How far back the question looks
const counts=Object.fromEntries('one two three four five six seven eight nine ten'.split(' ').map((w,i)=>[w,i+1])),number='('+Object.keys(counts).join('|')+'|10|[1-9])'
export function yearsAsked(question,s){
 const m=question.match(new RegExp('\\b(?:past|last|previous|over|in|across|during|for)\\s+(?:the\\s+)?(?:(?:past|last|previous)\\s+)?'+number+'\\s+(?:full\\s+|fiscal\\s+)?years?\\b|\\b'+number+'[- ]years?(?:\\s+ago|\\s+earlier|\\s+back)?\\b','i'))
 if(m){const w=(m[1]||m[2]).toLowerCase();return counts[w]||Number(w)}
 const from=question.match(/\b(?:since|from|against|with|versus|vs\.?|than(?: in)?)\s+(?:the end of\s+)?(?:fiscal\s+(?:year\s+)?|FY ?)?(20\d\d)\b/i)
 if(from){const n=Number(s.row.end.slice(0,4))-Number(from[1]);if(n>0&&n<=10)return n}
}
// The same span that many years earlier. A period that is not on file stays missing.
export function yearsBack(s,years){
 const at=new Date(s.row.end);at.setUTCFullYear(at.getUTCFullYear()-years)
 return {row:s.report[s.interval].find(r=>r!==s.row&&Math.abs(Date.parse(r.end)-at)<=20*day),date:at.toISOString().slice(0,10)}
}
const since=(s,key,row)=>row?finCompare(s.report,s.interval,s.row,key,row):{...s.compare(key),was:undefined,change:undefined}
// A move over several years, with the years between so that two adjacent years are not mistaken for one change.
function move(s,key,years,row,from=false){
 const c=since(s,key,row),point=finBalances.includes(key),many=/s$/.test(low(key)),at=r=>(point?' at ':' for the period ended ')+r.end
 const between=s.report[s.interval].filter(r=>r.end>row.end&&r.end<s.row.end).map(r=>({r,v:finCompare(s.report,s.interval,r,key,undefined).now})).filter(x=>Number.isFinite(x.v))
 let text=state(c).replace('than a year earlier','than in the period ended '+row.end).replace(/\.$/,'')
 if(from&&c.change&&/ to -?\$?[\d.,]+\D*$/.test(text)&&!/^The /.test(text))text=text.replace(/ to (?=-?\$?[\d.,]+\D*$)/,' from '+finAmount(c.was,key)+' to ')
 return text+'.'+(years<2||!between.length?'':between.length===1?' '+(many?'They were ':point?'It stood at ':'It was ')+finAmount(between[0].v,key)+at(between[0].r)+'.':' In between, by period end: '+between.map(x=>x.r.end+' '+finAmount(x.v,key)).join(', ')+'.')
}

// ---- Changes in the balance sheet
const parts=['liquid','cash','receivables','inventory','payables','debt','ppe'],follow={debt:'the debt note, for what was borrowed, the terms and the dates it falls due',liquid:'the cash flow statement, for where the cash went',cash:'the cash flow statement, for where the cash went',receivables:'the receivables note, with aging and the allowance for doubtful accounts',inventory:'the inventory note, split by stage of production',payables:'payment terms and any supplier finance program',ppe:'what the capital spending bought'}
function balances(s,question,{shown}){
 const years=yearsAsked(question,s)||1,{row:base,date}=yearsBack(s,years),totals=['liabilities','assets','equity']
 let from=base,opening=''
 const some=row=>row&&[...totals,...parts].some(k=>compared(since(s,k,row)))
 if(!some(base)){
  from=years>1&&some(s.prior)?s.prior:undefined
  opening='The saved filings have no balance sheet figures for '+date+', so '+(years>1?'the '+years+'-year change':'the change')+' cannot be calculated without them.'+(from?' This is the change from '+from.end+' instead.':'')
 }
 if(!from){
  const have=['liquid','cash','receivables','inventory','debt','liabilities','equity'].map(s.compare).filter(known).filter((c,i,a)=>!(c.key==='cash'&&a.some(x=>x.key==='liquid')))
  if(!have.length)return
  return {opening,lines:have.slice(0,shown).map(c=>({text:label(c.key)+' '+(/s$/.test(label(c.key))?'were ':'was ')+amt(c)+' at '+s.end+'.',keys:[c.key]})),limitation:'One balance sheet shows where the company stood on that day. It shows no trend.',next:'Refresh SEC financials to look for the earlier year-end.'}
 }
 const span=from===base?years:1,all=[...totals,...parts].map(k=>since(s,k,from)).filter(compared),c=k=>all.find(x=>x.key===k)
 const brief=c=>low(c.key).replace('total ','total ')+' '+(c.change?(c.change>0?'rose ':'fell ')+usd(Math.abs(c.change))+(Number.isFinite(c.pct)?' ('+pct(Math.abs(c.pct))+')':'')+' to '+amt(c):(/s$/.test(low(c.key))?'were':'was')+' unchanged at '+amt(c))
 const frame=totals.map(c).filter(Boolean)
 opening+=(opening?' ':'')+(frame.length?'From '+from.end+' to '+s.end+', '+list(frame.map(brief))+'.':'')
 const ranked=parts.map(c).filter(x=>x?.change).filter((x,i,a)=>!(x.key==='cash'&&a.some(y=>y.key==='liquid'))).sort((a,b)=>Math.abs(b.change)-Math.abs(a.change)).slice(0,shown)
 const gaps=['debt','receivables'].filter(k=>!compared(since(s,k,from))).map(k=>known(s.compare(k))?label(k)+' cannot be compared, because the '+from.end+' figure is not on file':k==='debt'?noDebt.slice(0,-1):'').filter(Boolean)
 return {base:from,opening,lines:ranked.map((x,i)=>({text:move(s,x.key,span,from).replace(/^(\S.*?)(\.)(?= (?:It|They) (?:stood|were)| In between|$)/,(m,a)=>i||ranked.length<2?m:a+', the largest move among the balances below.'),keys:[x.key]})),limitation:(gaps.length?gaps.join('. ')+'. ':'')+'The statements show how each balance moved. They do not give the reason.',next:follow[ranked[0]?.key]}
}
// "How has debt moved over two years?" for any figure on file.
function history(s,question,{shown,spans}){
 const years=yearsAsked(question,s),named=[...new Set(spans(question).map(m=>m.key))].filter(k=>finNames[k]),keys=named.length?named:['revenue','net','fcf','debt'].filter(k=>known(s.compare(k)));if(!(years>1)||!keys.length)return
 const {row:base,date}=yearsBack(s,years),said=[],without=[]
 for(const k of keys.slice(0,shown)){
  const now=s.compare(k),c=since(s,k,base)
  if(compared(c))said.push({text:move(s,k,years,base,true),keys:[k]})
  else if(!known(now))said.push({text:k==='debt'?noDebt:now.why,keys:[]})
  else{
   // The nearest comparison that is on file, under its own date.
   const near=compared(now);without.push(k);said.push({text:near?state(now).replace(/\.$/,'')+', compared with '+s.prior.end+'.':label(k)+' '+(/s$/.test(label(k))?'were ':'was ')+amt(now)+(now.point?' at '+s.end:'')+'.',keys:[k]})
  }
 }
 const have=said.filter(x=>x.keys.length&&!without.includes(x.keys[0])),gap=without.length?'The saved filings have no '+list(without.map(low))+' figure for '+date+'. Without it, '+(without.length>1?'those '+years+'-year changes':'that '+years+'-year change')+' cannot be calculated.':''
 const [first,...rest]=[...have,...said.filter(x=>!have.includes(x))]
 const debt=keys.slice(0,shown).includes('debt')&&['debtCurrent','debtNon'].every(k=>compared(since(s,k,base)))?[{text:'Of the latest total, '+amt(s.compare('debtCurrent'))+' is due within a year.',keys:['debtCurrent']}]:[]
 return {base,opening:gap?gap+' '+first.text:first.text,lines:[...rest,...debt].slice(0,shown),keys:first.keys,limitation:'The statements show what changed. They do not give the business reason.',next:follow[keys[0]]}
}

// ---- Can it pay what it owes?
function liquidity(s,question,{shown}){
 const [liquid,cash,due,debt,ocf,fcf,current,soon]=['liquid','cash','due','debt','ocf','fcf','current','debtCurrent'].map(s.compare),held=known(liquid)?liquid:cash
 if(!known(held)&&!known(ocf))return
 const owed=[known(due)&&'current liabilities of '+amt(due),known(debt)&&'long-term debt of '+amt(debt)].filter(Boolean)
 const settles=/\b(?:prove|proves|mean|means|guarantee\w*|show|shows|so|therefore|enough|safe|no (?:liquidity )?(?:problem|risk))\b/i.test(question),claimed=!/\b(?:enough|safe)\b/i.test(question)
 const opening=(settles?claimed?'No, cash alone does not settle that. ':'Cash alone does not settle that. ':'The filings do not prove it either way. ')+(known(held)?label(held.key)+' were '+amt(held)+(owed.length?', against '+list(owed):'')+'.':'No cash balance is available for this period.')+(known(debt)?'':' '+noDebt)
 const lines=[]
 if(known(ocf))lines.push({text:ocf.now<0?'Operations used '+usd(-ocf.now)+' of cash in the period.'+(held.now>0?' At that pace the balance would cover about '+(held.now/-ocf.now*(s.interval==='quarter'?.25:1)).toFixed(1)+' years, if nothing else changed.':''):known(fcf)?'Operating cash flow was '+amt(ocf)+' and free cash flow was '+finAmount(fcf.now)+', so the business '+(fcf.now>0?'added':'used')+' cash after capital spending.':'Operating cash flow was '+amt(ocf)+'.',keys:['ocf','fcf']})
 if(compared(debt)&&debt.change)lines.push({text:state(debt).replace(/\.$/,'')+(known(soon)?', of which '+amt(soon)+' is due within a year.':'.'),keys:['debt','debtCurrent']})
 if(compared(held)&&held.change)lines.push({text:state(held),keys:[held.key]})
 if(current.now>0&&due.now>0)lines.push({text:'Current assets were '+(current.now/due.now).toFixed(2)+'× current liabilities.',keys:['current','due']})
 return {opening,keys:[held.key,'due','debt'],lines:lines.slice(0,shown),limitation:'These figures leave out undrawn credit, loan conditions, leases and the exact dates when debt is due.',next:'the debt and liquidity notes, for maturities, credit lines and covenants'}
}

// ---- What the question takes for granted about profit and debt
const profitWords=/\b(?:(not |never |n['’]t |no longer )(?:\w+ )?)?(?:(un)?profitable|(?:makes?|making|earns?|earning|earned) (?:money|a profit|profits)|turn(?:ed|s|ing)? a (?:net )?profit|in the black)\b/i
const lossWords=/\b(?:loss[- ]making|los(?:es|ing|t) money|in the red|runs? at a loss)\b/i
const debtWords=/\b(no|zero|without(?: any)?|(?:virtually|almost|practically|basically|essentially|hardly|barely|next to) (?:no|any|zero|nothing in)|negligible|minimal|(?:very |so )?(?:little|low))(?: long[- ]term| real| meaningful| significant| net)? (?:debt|borrowings?)\b|\bdebt[- ]free\b|\b(?:doesn['’]t|does not|don['’]t) (?:have|carry|owe) (?:any |much )?(?:long[- ]term )?debt\b|\b(?:hardly|barely) owes? (?:anything|a (?:thing|cent|dime))|\bowes? (?:almost|virtually|practically|basically|next to) nothing\b/i
export function premisesIn(question){
 const out=[],p=question.match(profitWords),l=question.match(lossWords),d=question.match(debtWords)
 // "Getting closer to making money" takes nothing for granted. It asks for a direction.
 const toward=/\b(?:closer|nearer|near|path|way|track)\b/i.test(question)
 if(toward&&(p||l));else if(p)out.push({about:'profit',claims:!(p[1]||p[2])||!!(p[1]&&p[2])})
 else if(l)out.push({about:'profit',claims:false})
 if(d)out.push({about:'debt',small:/little|low|virtually|almost|practically|basically|essentially|hardly|barely|next to|negligible|minimal|much/i.test(d[0]),none:/virtually|almost|practically|basically|essentially|hardly|barely|next to|negligible/i.test(d[0])})
 return out
}
function premises(s,question,{shown}){
 const claims=premisesIn(question);if(!claims.length)return
 // The cutoffs are a judgement, so the reply says so and shows both figures behind it.
 const cutoffs=none=>(none?'The cutoff of 5% for “close to none” is':'The cutoffs, up to 5% for “little” and more than 20% for “not little”, are')+' my rule of thumb, not an accounting standard.'
 const [net,op,ocf,debt,assets,liquid,liabilities,equity,comp]=['net','operating','ocf','debt','assets','liquid','liabilities','equity','comp'].map(s.compare),said=[]
 for(const c of claims){
  if(c.about==='profit')said.push(!known(net)?{text:'Net income is not available for this period.'}:{ok:net.now>0===c.claims,text:net.now>0?'It was profitable, with '+result(net)+' in the '+finPeriodName(s.interval,s.end)+'.':'It was not profitable. It reported '+result(net)+' in the '+finPeriodName(s.interval,s.end)+'.',keys:['net']})
  else{
   // "Little debt" has no fixed meaning, while "virtually none" does. Between the clear cases, or without total assets, the figures stand without a yes or no.
   const part=debt.now>0&&assets.now>0?100*debt.now/assets.now:undefined
   said.push(!known(debt)?{text:noDebt}:!debt.now?{ok:true,text:'The filing reports no long-term debt at '+s.end+'.',keys:['debt']}:{ok:!c.small?false:part<=5?true:part>(c.none?5:20)?false:undefined,text:'Long-term debt was '+amt(debt)+' at '+s.end+(part!==undefined?', or '+pct(part)+' of total assets of '+amt(assets):'')+'.',keys:['debt','assets'],rule:!!c.small&&part!==undefined})
  }
 }
 const judged=said.filter(x=>x.ok!==undefined),wrong=judged.filter(x=>!x.ok)
 const lead=!judged.length?'':wrong.length===said.length?said.length>1?'No. Neither point holds. ':'No. ':wrong.length?'Not entirely. ':judged.length===said.length?'Yes. ':''
 const lines=[]
 if(known(net)&&known(ocf))lines.push({text:net.now<0&&ocf.now>0?'Operating cash flow was '+amt(ocf)+' despite the loss.'+(comp.now>0?' Stock compensation of '+amt(comp)+' is an expense that uses no cash, which accounts for part of the gap.':''):ocf.now<0?'Operations used '+usd(-ocf.now)+' of cash, beside '+result(net)+'.':'Operating cash flow was '+amt(ocf)+', '+(ocf.now>=net.now?'above':'below')+' '+result(net)+'.',keys:['net','ocf','comp']})
 if(known(debt)&&known(liquid)&&claims.some(c=>c.about==='debt'))lines.push({text:'Cash and short-term investments were '+amt(liquid)+', '+usd(Math.abs(liquid.now-debt.now))+(liquid.now>=debt.now?' more':' less')+' than long-term debt.',keys:['liquid','debt']})
 if(/\b(?:balance sheet|strength|strong|solid|healthy|weak)\b/i.test(question)&&known(liabilities)&&known(equity))lines.push({text:'Total liabilities were '+amt(liabilities)+' beside shareholders’ equity of '+finAmount(equity.now)+'.',keys:['liabilities','equity']})
 else if(compared(net)&&net.change)lines.push({text:state(net),keys:['net']})
 return {opening:lead+said.map(x=>x.text).join(' '),keys:said.flatMap(x=>x.keys||[]),lines:lines.slice(0,shown),limitation:claims.some(c=>c.about==='debt')&&known(debt)?(said.some(x=>x.rule)?cutoffs(claims.some(c=>c.none))+' ':'')+'Long-term debt leaves out short-term borrowing, leases and undrawn credit.':'Reported profit, adjusted profit and cash flow are different measures. These are the reported ones.',next:claims.some(c=>c.about==='debt')?'the debt note, for maturities and terms':''}
}

// ---- Stock compensation
function pay(s,question,{shown}){
 const [comp,sales,ocf,shares,buybacks]=['comp','revenue','ocf','shares','buybacks'].map(s.compare)
 if(!known(comp))return {opening:'Stock compensation is not available in the saved filings for this period, so its size cannot be judged.',keys:[],lines:compared(shares)&&shares.change?[{text:state(shares),keys:['shares']}]:[],limitation:'A missing figure does not show that the company pays nothing in stock.',next:'the stock compensation note'}
 const share=(a,b)=>b>0?100*a/b:undefined,now=share(comp.now,sales.now),was=share(comp.was,sales.was),lines=[]
 lines.push(compared(shares)?{text:shares.change>0?state(shares).replace(/\.$/,'')+', so each existing share owns a smaller part of the company. That is dilution.':shares.change<0?state(shares).replace(/\.$/,'')+', so repurchases more than offset new shares.':'The share count did not change, so there was no net dilution in the period.',keys:['shares']}:{text:'New shares dilute existing holders, but the change in the share count cannot be confirmed here. '+(shares.why||''),keys:[]})
 if(known(ocf))lines.push({text:'It is an expense without a cash payment, so operating cash flow of '+finAmount(ocf.now)+' does not carry its cost. Less stock compensation it would be '+finAmount(ocf.now-comp.now)+'.',keys:['ocf','comp']})
 if(buybacks.now>0)lines.push({text:'The company spent '+amt(buybacks)+' on its own shares in the period.',keys:['buybacks']})
 return {opening:'Stock compensation was '+amt(comp)+(now!==undefined?', or '+pct(now)+' of revenue'+(was!==undefined?', against '+pct(was)+' a year earlier':''):'')+'. It is a real cost to shareholders, paid in ownership instead of cash.',keys:['comp','revenue'],lines:lines.slice(0,shown),limitation:'Whether that is excessive cannot be settled here. No peer figures are attached, and there is no universal limit.',next:'the stock compensation note, for unvested awards and expected dilution'}
}

// ---- Adjusted figures and costs recorded as assets
const capitalWords=/\bcapitali[sz]\w*/i,adjustWords=/\bnon-?gaap\b|\badjust(?:ed|ments?)\b|\badd[- ]?backs?\b|\bpro forma\b/i
function adjusted(s,question,{shown}){
 const both=!capitalWords.test(question)&&!adjustWords.test(question),cap=both||capitalWords.test(question),adj=both||adjustWords.test(question),[op,comp,capex,sales,ppe]=['operating','comp','capex','revenue','ppe'].map(s.compare),lines=[]
 if(adj&&known(op)&&comp.now>0)lines.push({text:'Stock compensation is a common adjustment. Adding back '+amt(comp)+' alone would turn '+result(op)+' into '+(op.now+comp.now<0?'a loss of '+usd(-op.now-comp.now):usd(op.now+comp.now))+'.',keys:['operating','comp']})
 if(cap&&compared(capex)&&compared(sales)&&Number.isFinite(capex.pct)&&Number.isFinite(sales.pct))lines.push({text:'Capital spending '+(capex.change?(capex.change>0?'rose ':'fell ')+pct(Math.abs(capex.pct)):'was unchanged')+' to '+amt(capex)+' while revenue '+(sales.change>0?'rose ':'fell ')+pct(Math.abs(sales.pct))+'. This total can include capitalized costs, but it does not separate them.',keys:['capex','revenue']})
 if(cap&&compared(ppe)&&ppe.change)lines.push({text:state(ppe),keys:['ppe']})
 const what=[cap&&'capitalized costs',adj&&'non-GAAP adjustments'].filter(Boolean)
 return {opening:'The filed figures cannot show whether the '+list(what)+' look aggressive. Grace reads the reported GAAP totals, and they do not itemize '+(what.length>1?'either one':'them')+'.',keys:[],lines:lines.slice(0,shown),limitation:'Neither practice is aggressive by itself. A policy that changed, or a cost that is excluded every year, deserves a closer look.',next:list([adj&&'the reconciliation of non-GAAP figures in the earnings release',cap&&'the notes on capitalized software, contract costs and property'].filter(Boolean))}
}

// ---- Two sides, with fact and assumption kept apart
function evidence(s){
 const [sales,net,op,margin,ocf,fcf,liquid,debt,shares]=['revenue','net','operating','operatingMargin','ocf','fcf','liquid','debt','shares'].map(s.compare),good=[],bad=[]
 const add=(c,better,text=state(c))=>{if(compared(c)&&c.change)(c.change>0===better?good:bad).push({text,keys:[c.key]})}
 add(sales,true);add(known(net)?net:op,true)
 if(known(fcf))(fcf.now>0?good:bad).push({text:fcf.now>0?'Free cash flow was '+amt(fcf)+'.':'Free cash flow was '+finAmount(fcf.now)+', so spending exceeded the cash from operations.',keys:['fcf','ocf','capex']})
 if(known(liquid)&&known(debt)&&debt.now>0)(liquid.now>=debt.now?good:bad).push({text:'Cash and short-term investments of '+amt(liquid)+' were '+(liquid.now>=debt.now?'above':'below')+' long-term debt of '+amt(debt)+'.',keys:['liquid','debt']})
 add(margin,true)
 // Only what stands out counts as evidence against. One figure is not used twice.
 for(const r of relationships(s.report,s.interval,s.row).items.filter(r=>r.tone==='watch'&&['receivables','inventory','accruals','below','burn'].includes(r.id)).slice(0,2))bad.splice(1,0,{text:r.text,keys:r.figures.map(f=>f.key)})
 return {good,bad,sales,net,debt,liquid,shares}
}
function cases(s,question,{shown}){
 const {good,bad,sales,net,debt}=evidence(s);if(!good.length&&!bad.length)return
 const n=Math.max(2,shown-1),hope='Assumption: '+(sales.change>0?'sales keep growing':'sales recover')+(net.now<0?' and costs grow more slowly, so the losses end.':' and margins hold.'),fear='Assumption: '+(net.now<0?'losses continue and new funding costs more or dilutes holders.':debt.now>0?'growth or margins weaken while the debt still has to be served.':'growth or margins weaken.')
 const side=(title,facts,guess)=>'**'+title+'**\n'+[...facts.slice(0,n).map(f=>'• Fact: '+f.text),...(facts.length?[]:['• Fact: none of the compared figures supports this side.']),'• '+guess].join('\n')
 const one=/\b(?:bear(?:ish)?|downside|worst|avoid|(?:go|going|goes) wrong|shouldn['’]t|wouldn['’]t|(?:not|never) (?:to )?(?:buy|own)|(?:out of|against))\b/i.test(question)&&!/\b(?:bull(?:ish)?|upside|for and against|both|best|pros)\b/i.test(question)
 // A quick reply keeps to three points. The opening already says that what comes next is an assumption.
  if(shown===2){
   const none='none of the compared figures supports this side.',first=one?[...bad.slice(0,2).map(f=>'• Fact: '+f.text),...(bad.length?[]:['• Fact: '+none]),'• '+fear]:['• **For** '+(good[0]?.text||upper(none)),'• **Against** '+(bad[0]?.text||upper(none))]
   return {opening:one?'The case against rests on filed facts and one assumption about the future.':'The filed figures support parts of both sides. What happens next is an assumption in either case.',body:first.join('\n'),keys:[...(one?[]:good.slice(0,1)),...bad.slice(0,one?2:1)].flatMap(x=>x.keys),lines:[],limitation:'The facts cover the filing period only. Neither case includes the share price or a probability.',next:''}
  }
  return {opening:one?'The case against rests on filed facts and one assumption about the future.':'The filed figures support parts of both sides. What happens next is an assumption in either case.',body:[...(one?[]:[side('Case for',good,hope)]),side('Case against',bad,fear)].join('\n\n'),keys:[...good.slice(0,n),...bad.slice(0,n)].flatMap(x=>x.keys),lines:[],limitation:'The facts cover the filing period only. Neither case includes the share price or a probability.',next:''}
}

// ---- What to check next
function watch(s,question){
 const asked=question.match(/\b(two|three|four|five|[2-5])\s+(?:\w+\s+){0,3}(?:things?|developments?|figures?|metrics?|numbers?|signs?|signals?|items?|points?|checks?|facts?|indicators?|risks?|measures?|milestones?)\b/i),count=asked?counts[asked[1].toLowerCase()]||Number(asked[1]):3
 const [sales,net,margin,fcf,debt,liquid,shares,ocf]=['revenue','net','operatingMargin','fcf','debt','liquid','shares','ocf'].map(s.compare),found=relationships(s.report,s.interval,s.row).items,out=[],add=(id,rank,title,text,keys)=>out.push({id,rank,text:'**'+title+'** '+text,keys})
 for(const r of found.filter(r=>['receivables','inventory'].includes(r.id)&&r.calculated.days!==undefined))add(r.id,r.tone==='watch'?1:6,upper(r.id)+' in days of '+(r.id==='inventory'?low(r.figures[1].key):'revenue')+'.','The figure is '+Math.round(r.calculated.days)+(r.calculated.daysBefore!==undefined?', against '+Math.round(r.calculated.daysBefore)+' a year earlier':'')+'. A further rise would tie up more cash.',r.figures.map(f=>f.key))
 if(known(net)&&net.now<0)add('loss',0,'Net loss beside revenue.','The loss was '+usd(-net.now)+(compared(net)&&net.was<0?', against '+usd(-net.was)+' a year earlier':'')+(Number.isFinite(sales.pct)?', while revenue '+(sales.change>=0?'grew ':'fell ')+pct(Math.abs(sales.pct)):'')+'. Check whether it narrows.',['net','revenue'])
 else if(Number.isFinite(sales.pct))add('growth',2,'Revenue growth.','It was '+pct(sales.pct)+'. Compare the next filing with the same period a year earlier.',['revenue'])
 if(known(debt)&&debt.now>0)add('debt',debt.change>0?1.5:4,'Long-term debt against cash.','Debt was '+amt(debt)+(known(liquid)?' and cash with short-term investments was '+amt(liquid):'')+'. Check the balance and the maturity dates.',['debt','liquid'])
 if(known(fcf))add('cash',2.5,'Free cash flow.','It was '+finAmount(fcf.now)+(compared(fcf)?', against '+finAmount(fcf.was)+' a year earlier':'')+'. Check that cash moves with reported profit.',['fcf','ocf'])
 if(known(margin))add('margin',net.now<0?5:3,'Operating margin.','It was '+amt(margin)+(compared(margin)?', against '+finAmount(margin.was,'operatingMargin')+' a year earlier':'')+'. See which cost line moves it.',['operatingMargin'])
 if(compared(shares)&&shares.change>0)add('shares',4.5,'Share count.','It rose '+pct(shares.pct)+' in the year. A faster rise leaves holders with a smaller part.',['shares'])
 if(!known(ocf)&&!out.length)return
 const picked=out.sort((a,b)=>a.rank-b.rank).slice(0,count),words=['','One','Two','Three','Four','Five'],against=/\b(?:wrong|prevent|stop|avoid|against|change your mind|worr\w*|break)\b/i.test(question)
 return {opening:words[picked.length]+' figure'+(picked.length>1?'s':'')+' in the next filings would test '+(against?'whether the case is wrong':'the case')+'. The filings give no target, so each starts from its latest value.',body:picked.map((p,i)=>(i+1)+'. '+p.text).join('\n'),keys:picked.flatMap(p=>p.keys),lines:[],limitation:picked.length<count?'Only '+picked.length+' of the '+count+' checks you asked for can be measured with the figures on file.':'These are checks, not forecasts or thresholds for buying or selling.',next:''}
}

// ---- Where the money goes, whether it ever made a profit, and profit beside cash
function costs(s,question,{shown}){
 const sales=s.compare('revenue'),all=['cost','research','admin','interest','tax'].map(s.compare).filter(c=>c.now>0).sort((a,b)=>b.now-a.now);if(!all.length)return
 const part=c=>sales.now>0?', or '+pct(100*c.now/sales.now)+' of revenue':'',say=c=>label(c.key)+' '+(/s$/.test(label(c.key))&&c.key!=='cost'?'were ':'was ')+amt(c)+part(c)+'.',[top,...rest]=all,capex=s.compare('capex')
 const lines=rest.map(c=>({text:say(c),keys:[c.key,'revenue']}));if(capex.now>0)lines.splice(Math.max(0,shown-1),0,{text:'Capital spending took '+amt(capex)+'. It is cash spent on assets and not one of the expenses above.',keys:['capex']})
 return {opening:'The largest cost line on file was '+low(top.key)+' at '+amt(top)+part(top)+'.',keys:[top.key,'revenue'],lines:lines.slice(0,shown),limitation:'Companies group costs differently, and only the lines Grace reads are ranked here. The filed totals do not show what the money bought.',next:'the notes that break operating expenses down by type'}
}
function ever(s,question,{shown}){
 const rows=s.report[s.interval].filter(r=>r.end<=s.row.end).map(r=>({r,c:finCompare(s.report,s.interval,r,'net',undefined)})).filter(x=>known(x.c)).sort((a,b)=>a.r.end<b.r.end?1:-1);if(!rows.length)return
 const good=rows.filter(x=>x.c.now>0),unit={annual:'fiscal year',quarter:'quarter'}[s.interval]||'period',span=rows.length>1?rows.length+' '+unit+'s':'one '+unit,loss=/\b(?:los(?:t|s|ing|es)|loss[- ]making|in the red)\b/i.test(question),each=x=>'For the period ended '+x.r.end+' it reported '+result(x.c)+'.'
 const always=/\balways\b/i.test(question),hits=loss?rows.length-good.length:good.length,first=(loss?rows.find(x=>x.c.now<=0):good[0])||rows[0]
 const opening=(!hits?(always?'No, in none':'Not in any')+' of the '+span+' on file. ':hits===rows.length?'Yes, in '+(rows.length>1?'all '+span:'the '+span)+' on file. ':always?'No. It was so in '+hits+' of the '+span+' on file. ':'Yes, in '+hits+' of the '+span+' on file. ')+upper(each(first))
 return {opening,keys:['net'],lines:rows.filter(x=>x!==first).slice(0,shown).map(x=>({text:each(x),keys:['net']})),limitation:'The saved figures start with the period ended '+rows.at(-1).r.end+'. They say nothing about the years before.',next:''}
}
function profitAndCash(s,question,{shown}){
 const [net,ocf,comp]=['net','ocf','comp'].map(s.compare);if(!known(net)||!known(ocf))return
 const gap=ocf.now-net.now,was=Number.isFinite(ocf.was)&&Number.isFinite(net.was)?ocf.was-net.was:undefined,side=g=>g>=0?'above':'below',flow=ocf.now<0?'Operations used '+usd(-ocf.now)+' of cash':'Operating cash flow was '+amt(ocf)
 const same=was!==undefined&&(gap>=0)===(was>=0),wider=Math.abs(gap)>Math.abs(was)
 const opening=(was===undefined||!/\b(?:wid\w*|narrow\w*|grow\w*|shrink\w*|clos\w*|bigger|smaller|larger|worse|better)\b/i.test(question)?'':!same?'Cash moved to the other side of profit. ':gap===was?'The gap did not change. ':wider?'The gap widened. ':'The gap narrowed. ')+flow+', '+usd(Math.abs(gap))+' '+side(gap)+' '+result(net)+'.'+(was!==undefined?' A year earlier it was '+usd(Math.abs(was))+' '+side(was)+'.':' '+(net.why||ocf.why||''))
 const lines=[...(comp.now>0&&gap>0?[{text:'Stock compensation of '+amt(comp)+' lowers profit without using cash, so it accounts for part of the gap.',keys:['comp']}]:[]),...[ocf,net].filter(c=>compared(c)&&c.change).map(c=>({text:state(c),keys:[c.key]}))]
 return {opening:opening.trim(),keys:['ocf','net'],lines:lines.slice(0,shown),limitation:'Timing of payments, depreciation and one-time items can all separate the two. The totals do not show how much each one adds.',next:'the reconciliation at the top of the cash flow statement'}
}

// ---- What the shares are worth
// Filed cash flow stays apart from the user's assumptions. Nothing is valued until the user gives both rates, and the result is called a scenario.
const worthWords=/\b(?:intrinsic value|fair (?:value|price)|dcf|discounted cash flows?)\b|\b(?:what|how much)\b[^?]{0,30}\b(?:is|are|would|should|could)\b[^?]{0,30}\bworth\b(?! (?:buying|it|watching|a |the ))|\b(?:growth|expectations?)\b[^?]{0,30}\b(?:priced in|implied|baked in)\b/i
function worth(s,question){
 const [fcf,comp,shares,liquid,debt]=['fcf','comp','shares','liquid','debt'].map(s.compare),{growth,rate,terminal,twice}=readInputs(question),lines=[],keys=['fcf','ocf','capex','shares']
 if(!known(fcf))return
 if(s.interval==='quarter')return {opening:'One quarter of cash flow cannot support a value, because a single quarter can be unusually strong or weak.',lines:[{text:'Free cash flow in this quarter was '+finAmount(fcf.now)+'.',keys}],keys:[],limitation:'Multiplying it by four would treat one season as the whole year.',next:'the full fiscal year or the trailing twelve months'}
 // The same rule as the dashboard. A split after the period, or an unchecked split history, leaves no usable share count.
 const split=s.report.qualitySplits?.some(d=>d>s.row.end),counted=known(shares)&&shares.now>0&&!split&&s.report.splitCoverage?.through>=s.row.end,implied=/\b(?:priced in|implied|baked in)\b/i.test(question)
 const each=counted?fcf.now/shares.now:undefined,where='The Intrinsic valuation panel in Financials sets growth, required return and terminal growth side by side.'
 lines.push({text:'Free cash flow was '+finAmount(fcf.now)+(each!==undefined?', or '+finAmount(each,'eps').replace(' per share','')+' for each share outstanding':'')+'.'+(split?' A stock split followed, so there is no figure per share.':''),keys})
 if(comp.now>0&&fcf.now>0)lines.push({text:'That adds back '+amt(comp)+' of stock compensation, a real cost to holders'+(comp.now>=fcf.now?'. Without the add-back it would be zero or negative.':'.'),keys:['comp']})
 if(fcf.now<=0)return {opening:'No value can be worked out from this cash flow, because it is not positive.',lines,keys:[],limitation:'A value would rest on when cash flow turns positive and how much money is needed before then. The filings do not say either.',next:'cash on hand, yearly cash use and the margin the business could reach'}
 if(Number.isFinite(growth)&&Number.isFinite(rate)&&!twice.length){
  const end=Number.isFinite(terminal)?terminal:dcf.dcfDefaults.terminal,run=r=>formulas.cashValue({cash:fcf.now,growth,years:10,rate:r,terminal:end}),v=run(rate),up=run(rate+1),share=formulas.terminalShare({cash:fcf.now,growth,years:10,rate,terminal:end})
  if(v===null)return {opening:'Those assumptions give no value. The required return of '+pct(rate)+' has to be above the lasting growth of '+pct(end)+'.',lines,keys:[],limitation:'This is a limit of the arithmetic, not a statement about the company.',next:''}
  const per=x=>counted?' or '+finAmount(x/shares.now,'eps').replace(' per share','')+' per share':''
  return {opening:'On your assumptions the equity would be worth '+usd(v)+per(v)+'.',lines:[{text:'The sum grows filed free cash flow of '+finAmount(fcf.now)+' by '+pct(growth)+' a year for ten years, then by '+pct(end)+(Number.isFinite(terminal)?'':', a default you did not set,')+' for good, and discounts it at '+pct(rate)+'.',keys},{text:'At '+pct(rate+1)+' it would be '+usd(up)+per(up)+'. '+Math.round(share)+'% of the value comes after year ten.',keys},...lines.slice(1)],keys:[],limitation:'This is your scenario applied to filed cash flow. It is not a forecast or a fair value.',next:''}
 }
 if(known(debt)&&debt.now>0&&known(liquid))lines.push({text:'Long-term debt was '+amt(debt)+' beside '+amt(liquid)+' of cash and short-term investments.',keys:['debt','liquid']})
 if(implied)return {opening:'The filings cannot show what growth is priced in. That takes the share price and the return you require.',lines,keys:[],limitation:'An implied growth rate is what the price needs, not what will happen.',next:'the implied growth line of the Intrinsic valuation panel in Financials, which uses the saved price'}
 return {opening:'The filings cannot give one value. It depends on future growth and the return you require, and both are assumptions.',lines,keys:[],limitation:'Name both and I can work it out, for example growth of 6% and a required return of 10%.',next:where}
}

// ---- Which view a question needs
// "What do you think of this company?" and "Would you buy it?" get both sides from the filings. A question about the user's own position, a chart or one figure is something else.
const opinion=/\bwhat (?:do|would) you (?:think|make) (?:of|about) (?:it|this|them|(?:this|the) (?:company|stock|business)|(?!Its?\b|The\b|This\b|That\b)[A-Z][\w&.' -]{0,40}?)(?: (?:right now|today|overall|as (?:a|an) (?:company|business|stock|investment)))?\s*[?.!]*$/,verdict=/\byour (?:honest |overall )?(?:take|view|opinion|thoughts)\b|\b(?:is|are) (?:it|this|they|the company|[A-Z]{1,5}) (?:still |really )?a (?:good|bad|solid|great|decent|strong|weak) (?:company|business|investment|stock|buy)\b|\b(?:would|should) (?:you|i|we|anyone) (?:buy|own|invest in|avoid) (?:it|this|them|(?:this|the) (?:company|stock)|[A-Z]{1,5})\b|\bworth (?:buying|owning|holding|the risk)\b|\b(?:go|going|goes) wrong\b/i
const otherwise=/\b(?:my|more|position|shares|chart|setup|pattern|trade|trend|drawing|levels?|news|headlines?|pocket|call|put|options?)\b/i,opines=q=>{const t=q.trim();return (opinion.test(t)||opinion.test(t[0]?.toLowerCase()+t.slice(1))||verdict.test(t))&&!otherwise.test(t)}
const companyBalance=/\bbalance sheets?\b|\b(?:which|what)\b[^?]{0,20}\bbalances?\b/i,changing=/\b(?:chang\w*|mov(?:e|ed|es|ing)|differen\w*|evolv\w*|develop\w*|compar\w*|shift\w*|trend\w*|over the (?:past|last)|since)\b/i
const judging=/\b(?:excessive|too (?:much|high|big)|high|large|heavy|unusual|normal|reasonable|concern\w*|worr\w*|bad|shareholders?|holders|owners?|dilut\w*|hurt\w*|cost|effect|affect\w*|mean|impact)\b/i
const views=[
 ['worth',worth,q=>worthWords.test(q)],
 ['adjusted',adjusted,q=>capitalWords.test(q)&&/\b(?:cost|expens|software|develop|aggressive|spend)\w*/i.test(q)||adjustWords.test(q)&&!/\badjust(?:ed|ing) for\b/i.test(q)],
 ['costs',costs,q=>/\bwhere (?:does|do|did|is|are) (?:most of |all (?:of )?|all that )?(?:the|its|their|that) (?:money|cash|spending) (?:go|going|end up|spent)\b|\b(?:biggest|largest|main|highest|heaviest) (?:costs?|expenses?|cost lines?|expense lines?)\b(?![^?]{0,30}\b(?:grew|grow\w*|rose|chang\w*|increas\w*)\b)|\bspend(?:s|ing)? (?:the )?most(?: of (?:its|the|their) money)? on\b|\bspend(?:s|ing)? (?:most of )?(?:its|the|their) money on\b/i.test(q)],
 ['ever',ever,q=>/\b(?:ever|always)\b[^?]{0,20}\b(?:(?:made|make|earned|turned|had|posted|reported) (?:a |any )?(?:net |annual )?(?:profits?|money|loss)|been (?:profitable|in the black|loss[- ]making)|lost money)\b/i.test(q)&&!/\bwill\b/i.test(q)],
 ['profit-and-cash',profitAndCash,q=>/\b(?:gap|difference|distance|mismatch|divide)\b[^?]{0,20}\bbetween\b/i.test(q)&&/\b(?:profits?|earnings|net income|net loss(?:es)?)\b/i.test(q)&&/\bcash\b/i.test(q)&&!/\b(?:a|an|any) (?:company|business|firm)\b/i.test(q)],
 ['pay',pay,q=>/\b(?:stock|share|equity)[- ](?:based )?(?:comp(?:ensation)?|pay|awards?|grants?)\b|\bSBC\b/i.test(q)&&judging.test(q)],
 ['premises',premises,q=>premisesIn(q).length>0&&!/\b(?:more|less|most|least|how) profitable\b|\bwhen (?:will|did|does)\b|\bbecome profitable\b|\bhow (?:do|does|did|can|will)\b[^?]{0,30}\bmak(?:e|es|ing) (?:its |their )?money\b/i.test(q)],
 ['cases',cases,q=>opines(q)||/\b(?:bull|bear)(?:ish)?\b(?! (?:divergence|cross|engulf|harami|flag|market))[^?.]{0,60}\b(?:case|bull|bear|thesis|scenario|argument)\b|\b(?:for and against|both sides|pros and cons|upside and downside)\b|\b(?:downside|worst|bear|best|upside)[- ]?(?:case|scenario)s?\b|\b(?:bull|bear) thesis\b|\b(?:convince|talk) me\b|\bwhy (?:should(?:n['’]t| not)?|would(?:n['’]t| not)?) (?:i|anyone|someone) (?:not )?(?:buy|own|avoid|sell)\b|\bfacts?\b[^?.]{0,60}\b(?:assum\w*|guess\w*|opinions?|speculat\w*)\b/i.test(q)],
 ['watch',watch,q=>/\b(?:need|want|like|have) to see\b|\bfeel (?:better|more (?:confident|comfortable))\b|\b(?:know|check|find out|look (?:at|into)|ask|verify)\b[^?]{0,30}\bbefore (?:buying|investing|owning|(?:i|you|we) (?:buy|invest|own))\b|\b(?:numbers?|figures?|metrics?|things?)\b[^?]{0,20}\bmatters?\b[^?]{0,30}\b(?:next|coming|ahead|from here)\b|\b(?:monitor|keep an eye on|watch(?: for| over| next| in| out)?|track|look (?:for|out for)|check)\b[^?]{0,60}\b(?:next|coming|upcoming|future|ahead|quarters?|developments?|over the)\b|\b(?:developments?|milestones?|metrics?|things|figures|indicators?|signs?|measures?)\b[^?]{0,40}\b(?:monitor|watch|track|check|look for)\b|\bwhat (?:would|could|should|might) (?:\w+ ){0,2}(?:change your mind|make (?:you|me)|prove (?:me|you|this|us|it) wrong|prevent|stop (?:you|me)|keep (?:you|me))\b|\b(?:see|tell|know)\b[^?]{0,20}\b(?:i am|i['’]m|you['’]re|we['’]re) wrong\b/i.test(q)],
 ['liquidity',liquidity,q=>/\b(?:struggl\w*|trouble|difficult\w*|unable|able|hard)\b[^?.]{0,25}\b(?:pay(?:ing)?|repay(?:ing)?|cover(?:ing)?|meet(?:ing)?|fund(?:ing)?)\b[^?.]{0,25}\b(?:bills?|debts?|loans?|creditors|lenders|suppliers|staff|obligations?|itself|interest|owe[sd]?)\b|\b(?:liquidity|solven\w*|insolven\w*|bankrupt\w*|run(?:ning|s)? (?:out of|low on) (?:cash|money)|runway|how long\b[^?]{0,40}\b(?:cash|money|funds)\b[^?]{0,20}\blast|how long can (?:it|they|the (?:company|business)) (?:last|keep going|go on)|stay afloat|survive|going concern|cash (?:reserves?|cushion|pile))\b|\b(?:pay|meet|cover|afford|repay|service|handle)\b[^?.]{0,20}\b(?:bills|obligations?|commitments|what it owes|its debts?)\b|\b(?:pay (?:back|off)|repay|clear|settle)\b[^?.]{0,25}\b(?:loans?|borrowings?|debts?|lenders|creditors|what (?:it|they) (?:owes?|borrowed))\b|\benough (?:cash|money)\b/i.test(q)&&!/^\W*(?:what (?:was|is|were|are)|how (?:much|large|big|high))\b/i.test(q)],
 ['balances',balances,q=>companyBalance.test(q)&&changing.test(q)],
 ['history',history,(q,s)=>yearsAsked(q,s)>1]
]
// Returns nothing when no view fits, so the question goes to the ordinary checks.
export function companyView(s,question,{depth='analyst',spans=()=>[]}={}){
 const shown={quick:2,deep:5}[depth]||3
 for(const [id,build,fits] of views)if(fits(question,s)){const v=build(s,question,{shown,spans});if(v)return {id,...v,next:v.next&&depth!=='quick'?upper(v.next).replace(/\.?$/,'.'):''}}
}
export const asksView=(question,s)=>views.some(([,,fits])=>fits(question,s))
// Only the plain subject of a question. Used before any filing is read.
export const viewWords=question=>views.some(([id,,fits])=>id==='history'?false:fits(question))
// Names the company and the exact dates under an answer. An ordinary question did not choose the period, so a newer one is mentioned.
export function basis(s,base,{auto=false}={}){
 const from=base||s.prior,newer=auto&&s.interval==='annual'&&s.newest?s.report.quarter.at(-1):undefined
 return '**Basis** SEC figures for '+s.ticker+', '+finPeriodName(s.interval,s.end)+(from?', compared with '+from.end:', with no earlier period on file')+'.'+(newer?.end>s.end?' A newer quarter, ended '+newer.end+', is on file. Ask for the latest quarter to use it.':'')
}
export const writeView=(s,v,options)=>[v.opening,v.body,v.lines.map(l=>'• '+l.text).join('\n'),v.limitation&&'**Keep in mind** '+v.limitation,v.next&&'**Next check** '+v.next,basis(s,v.base,options)].filter(Boolean).join('\n\n')
