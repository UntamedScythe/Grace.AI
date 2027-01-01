// Picks what a question about one financial period needs before a model sees it. Code compares what the user assumed with the filing,
// names inputs the statements do not have and ranks checked lines. The model then chooses among those lines by number, so it never copies an amount.
import finance from './financial-facts.js'
import {figuresIn} from './claims.mjs'
import {relationships,overview,subjects} from './forensic.mjs'
import {lessonsFor,matchLessons} from './academy.mjs'
const {finNames,finAmount,finChange,finObservations,finLimit}=finance

// "Better or worse?" offers both directions.
const choice=q=>/\b(?:better|stronger|improv\w+|pick\w* up|good)\b[^?]{0,12}\bor\b[^?]{0,16}\b(?:worse|weaker|declin\w+|deteriorat\w+|bad)\b|\b(?:worse|weaker|bad)\b[^?]{0,12}\bor\b[^?]{0,16}\b(?:better|stronger|improv\w+|good)\b/i.test(q)
const nameOf=k=>finNames[k].replace(' + ',' and ').replace(' & ',' and ')
const oneOf=l=>l.length<2?l[0]||'':l.slice(0,-1).join(', ')+' or '+l.at(-1)
// "Receivables were" and "almost unchanged" instead of "receivables was" and "rose 0.0 percentage points".
const polish=t=>t.replace(/^((?:Cash and (?:equivalents|short-term investments)|Short-term investments|Receivables|Accounts payable|Total (?:assets|liabilities)|Current (?:assets|liabilities)|Share repurchases|Dividends(?: paid)?)) was\b/,'$1 were').replace(/ (?:rose|fell) 0\.0 percentage points to /g,' was almost unchanged at ')
const plainChange=(c,name)=>name+' '+(Number.isFinite(c.change)?c.change?finChange(c)+' to '+finAmount(c.now,c.key):'was unchanged at '+finAmount(c.now,c.key):'was '+finAmount(c.now,c.key))+'.'
// "The net loss narrowed" is easier to follow than "net income rose to -$38 million".
export const state=(c,name=nameOf(c.key))=>polish(worded(c,name))
function worded(c,name){
 const size=v=>finAmount(Math.abs(v),c.key),loss={net:'net loss',operating:'operating loss'}[c.key]
 if(loss&&c.now<0&&c.was<0&&c.change)return 'The '+loss+' '+(c.change>0?'narrowed ':'widened ')+size(c.change)+' to '+size(c.now)+'.'
 if(c.key==='ocf'&&c.now<0&&c.was<0&&c.change)return 'Operations used '+size(c.now)+' of cash, '+size(c.change)+(c.change>0?' less':' more')+' than a year earlier.'
 return plainChange(c,name)
}
// "What was free cash flow?" gets the amount first, then the change.
const value=c=>Number.isFinite(c.change)&&c.change&&!(c.now<0&&c.was<0)?polish(nameOf(c.key)+' was '+finAmount(c.now,c.key)+', '+finChange(c).replace(/^rose/,'up').replace(/^fell/,'down')+' from a year earlier.'):state(c)
// What a calculated figure is made of.
const made={fcf:g=>'Free cash flow is operating cash flow of '+g('ocf')+' less capital spending of '+g('capex')+'.',cover:g=>'Cash and short-term investments were '+g('liquid')+' and long-term debt was '+g('debt')+'.',gross:g=>'Gross profit is revenue of '+g('revenue')+' less cost of sales of '+g('cost')+'.',...Object.fromEntries([['gross','Gross profit'],['operating','Operating income'],['net','Net income'],['fcf','Free cash flow']].map(([k,n])=>[k+'Margin',g=>n+' was '+g(k)+' on revenue of '+g('revenue')+'.']))}
export function makeup(s,key){
 let whole=true;const text=made[key]?.(k=>{const c=s.compare(k);if(c.now===undefined)whole=false;return finAmount(c.now,k)})
 return whole&&text||''
}
const balances=['cash','securities','receivables','inventory','payables','debt','ppe']
// Subjects these statements cannot settle, and where the answer would be.
const outside=[
 ['odds',/\b(?:probabilit\w+|likelihood|odds|how likely|what (?:are the )?chances?)\b/i,'No probability can be drawn from these figures. Ratios do not show intent, and they cannot establish manipulation.','changes in accounting policy and the auditor’s report'],
 ['fraud',/\b(?:fraud\w*|manipulat\w+|fake\w*|faking|cook\w* (?:the|its|their) books|fabricat\w+)\b/i,'These figures cannot show whether anything was faked. They can only show what deserves a question.','changes in accounting policy and the auditor’s report'],
 ['forecast',/\b(?:will|won['’]t|going to|next (?:year|quarter)|forecast\w*|predict\w*|count on)\b/i,'The filed figures do not forecast the next period.','the outlook section and the next filing'],
 ['intent',/\b(?:on purpose|deliberate\w*|intend\w*|intentional\w*|purposely)\b/i,'The statements do not show whether it was deliberate.','the liquidity discussion and payment terms in the notes'],
 ['overdue',/\b(?:overdue|past due|age?ing (?:of|schedule)|how old are)\b/i,'The statements give total receivables. They do not show how much is overdue.','the aging of receivables in the notes'],
 ['allowance',/\b(?:allowance|bad debts?|doubtful|uncollect\w+)\b/i,'The allowance for doubtful accounts is not included in the figures Grace reads.','the allowance for doubtful accounts in the receivables note'],
 ['payers',/\bcustomers?\b[^?]{0,40}\b(?:pay\w*|paid|stopped|late)\b/i,'The statements do not show how quickly customers pay.','the aging of receivables in the notes'],
 ['goodwill',/\b(?:goodwill|intangibles?)\b/i,'Goodwill is not included in the figures Grace reads.','the goodwill and acquisitions notes'],
 ['organic',/\b(?:organic\w*|acquired growth|growth from acquisitions?)\b/i,'The statements do not separate organic growth from growth that was acquired.','revenue added by acquired businesses'],
 ['split',/\b(?:which|what) (?:product|segment|region|country|customer|brand|division|store)s?\b|\bby (?:product|segment|region)\b/i,'The statements do not break the change down by product, segment or region.','the segment note and management’s discussion'],
 ['deferred',/\b(?:deferred revenue|backlog|bookings|unbilled|contract (?:assets?|liabilit\w+))\b/i,'Deferred revenue, unbilled amounts and backlog are not included in the figures Grace reads.','the revenue note'],
 ['depreciation',/\b(?:depreciation|amorti[sz]ation|ebitda)\b/i,'Depreciation and amortization are not included in the figures Grace reads, so EBITDA is not available.','the cash flow statement’s non-cash lines'],
 ['policy',/\b(?:accounting polic\w+|accounting estimates?|useful li(?:fe|ves)|changed? (?:its |the )?(?:estimates?|assumptions?|polic\w+))\b/i,'The statements do not list changes in policies or estimates.','the accounting policy and estimates notes'],
 ['value',/\b(?:undervalued|overvalued|cheap|expensive|fair value)\b/i,'Whether it is cheap or expensive depends on the share price, which is not in these statements.','the current price beside earnings and free cash flow'],
 ['safe',/\b(?:safe|safer|good (?:buy|investment)|worth (?:buying|owning|holding)|should i (?:buy|sell|hold|own))\b/i,'These figures cannot show that a company is safe to hold. Price, debt terms and later results matter too.','debt maturities and several years of cash flow'],
 ['reason',/\b(?:because|due to|thanks to)\b/i,'The statements do not give the reason for the change.','management’s discussion of results']
]
// Words between a figure and its verb that do not change what is claimed.
const bridge=/^(?:\s|,|and|both|all|also|has|have|had|is|are|was|were|been|keeps?|really|clearly|just|still|suddenly|strongly|sharply|growth|along with|together with|\w+ly)*$/i
const tentative=/\b(?:if|whether|could|might|would|should|will|won['’]t|next (?:year|quarter)|without|expect\w*|not|n['’]t|never)\b/i
const every=(key,s)=>key==='profitability'?['grossMargin','operatingMargin','netMargin'].filter(k=>Number.isFinite(s.compare(k).change)):key==='cashFlow'?['ocf','fcf'].filter(k=>Number.isFinite(s.compare(k).change)):key==='margin'?['grossMargin','operatingMargin','netMargin','fcfMargin'].filter(k=>Number.isFinite(s.compare(k).change)):finNames[key]?[key]:[]
const fair=/^\W*(?:did|does|do|has|have|had|is|are|was|were)\b/i,filler=new Set('did does do has have had is are was were the its their it this that these year years quarter period over in compared with a an earlier last from by for company fiscal also and both annual trailing twelve months since to of at vs versus before reported actually really'.split(' '))
// What the question takes for granted, checked against the filing. Returns the figures that say otherwise.
// "Did revenue rise?" takes nothing for granted, so its figures are marked as asked. `right` names a figure that settles such a question with yes.
export function wrongPremises(s,question,{spans,moves}){
 const out=[],seen=new Set(),right=[];let asked=false
 const add=(key,kind)=>{if(!seen.has(key)){seen.add(key);out.push({key,kind,asked})}}
 for(const part of question.split(/(?<=[?.!;])\s+|,\s+(?=(?:so|and so|which|but|yet|does|do|is|are|can|did)\b)/)){
  const metrics=spans(part);asked=fair.test(part)&&/\?\s*$/.test(question)
  if(tentative.test(part.replace(/\b(?:isn['’]t|wasn['’]t|doesn['’]t|didn['’]t|aren['’]t) (?:it|that|they)\b/gi,'')))continue
  for(const m of part.matchAll(moves)){
   const end=m.index+m[0].length,before=metrics.filter(x=>x.end<=m.index).at(-1),after=metrics.find(x=>x.start>=end)
   const next=after&&/^\s*(?:(?:in|of|its|the|for)\s+)*$/i.test(part.slice(end,after.start))&&/^(?:higher|lower|rising|falling|increas|decreas|declin|growing|shrink|improv|weak|drop|rise|fall|growth|jump|better)/i.test(m[0])
   const target=before&&bridge.test(part.slice(before.end,m.index))?before:next?after:undefined;if(!target)continue
   // A comparison with another figure is not a claim about direction.
   if(/^\s*(?:than|faster|slower)\b/i.test(part.slice(end))||/^(?:more|less|up|down)$/i.test(m[0])&&!before)continue
   const sign=m[1]?1:-1,keys=every(target.key,s),wrong=keys.filter(k=>{const c=s.compare(k),want=target.loss&&c.now<0&&!/^(?:improv|weaken|deteriorat)/i.test(m[0])?-sign:sign;return Number.isFinite(c.change)&&Math.sign(c.change)!==want})
   if(keys.length&&!wrong.length&&asked&&part.trim()===question.trim()&&metrics.length===1){
    const rest=(part.slice(0,target.start)+' '+part.slice(target.end)).replace(m[0],' ').toLowerCase().match(/[a-z]+/g)||[];if(rest.every(w=>filler.has(w)))right.push(keys[0])
   }
   if(keys.length&&wrong.length===keys.length)for(const k of wrong.slice(0,1))add(k,'direction')
   else if(/^(?:doubled|tripled|halved)$/i.test(m[0])&&keys.length===1){const c=s.compare(keys[0]),want={doubled:2,tripled:3,halved:.5}[m[0].toLowerCase()];if(c.was>0&&Math.abs(c.now/c.was/want-1)>.1)add(keys[0],'size')}
  }
  for(const f of figuresIn(part,[],true)){
   if(f.foreign||!['money','percent'].includes(f.kind))continue
   const metric=metrics.filter(x=>x.end<=f.start).at(-1)||metrics.find(x=>x.start>=f.end&&x.start-f.end<16);if(!metric||!finNames[metric.key])continue
   const c=s.compare(metric.key);if(c.now===undefined)continue
   const near=v=>Number.isFinite(v)&&Math.abs(Math.abs(v)-Math.abs(f.value))<=Math.max(f.step,Math.abs(v)*.006),older=/\b(?:last|prior|previous|earlier|from|ago|20\d\d)\b/i.test(part)
   if(![c.now,c.change,c.pct].some(near)&&!(near(c.was)&&older)&&!(f.kind==='percent'&&!metric.key.endsWith('Margin')&&!Number.isFinite(c.pct)))add(metric.key,'amount')
  }
 }
 return Object.assign(out,{right:out.length?undefined:right[0]})
}
const numbers=text=>figuresIn(text,[],true).filter(f=>f.kind!=='number'||/×/.test(text)).map(f=>f.kind+Math.abs(f.value).toPrecision(4))
// "Is inventory growing faster than sales?" The two changes settle it. Nothing is said when either has no usable percentage.
export function paceOf(s,question,spans){
 const m=question.match(/^\W*(?:(?:and|so|but) )?(?:is|are|was|were|has|have|did|does|do)\b[^?]*?\b(?:(faster|quicker|more quickly|outpac\w+|outgr\w+|outstrip\w*|ahead of)|(slower|more slowly|lag\w*|behind))\b/i);if(!m||/\b(?:fall\w*|fell|declin\w*|drop\w*|shrink\w*|not|n['’]t)\b/i.test(question))return ''
 const keys=[...new Set(spans(question).slice().sort((a,b)=>a.start-b.start).map(x=>x.key))];if(keys.length!==2||keys.some(k=>!finNames[k]||k.endsWith('Margin')))return ''
 const [a,b]=keys.map(s.compare);if(![a,b].every(c=>c.was>0&&c.now>=0&&Number.isFinite(c.pct)))return ''
 const plural=c=>/s$/.test(nameOf(c.key))&&!/^gross/i.test(nameOf(c.key)),move=c=>!c.change?'did not change':(c.change>0?'rose ':'fell ')+Math.abs(c.pct).toFixed(1)+'%',name=c=>nameOf(c.key),low=t=>t[0].toLowerCase()+t.slice(1),[top,rest]=a.pct>=b.pct?[a,b]:[b,a]
 if(top.pct.toFixed(1)===rest.pct.toFixed(1))return name(a)+' and '+low(name(b))+' moved at the same pace. Each '+move(a)+'.'
 // A figure that shrinks is not growing faster, even beside one that shrinks more.
 if(top.change<=0)return 'Neither grew. '+name(a)+' '+move(a)+' and '+low(name(b))+' '+move(b)+'.'
 return name(top)+' grew faster. '+(plural(top)?'They ':'It ')+move(top)+' while '+low(name(rest))+' '+move(rest)+'.'
}
export const cashMoves=/\b(?:burn\w*|bleed\w*|drain\w*|us(?:e|es|ed|ing)|generat\w*|produc\w*|bring\w* in|throw\w* off|churn\w* out)\b[^?]{0,14}\bcash\b(?! flow)|\bcash\b(?! flow)[^?]{0,16}\b(?:burn\w*|us(?:e|es|ed|ing)|generat\w*|produc\w*|mak(?:e|es|ing)|throw\w* off|churn\w* out|bring\w* in)\b/i
// `only` is the one figure a question names, and `covers` tells whether a text speaks of what was asked.
// `lines` are numbered for the model. `opening` is the direct answer when code already knows it. `must` lines appear whatever the model picks.
export function gather(s,{question='',topic='',focus,depth='analyst',challenge=false,spans,moves,reading=''}){
 // "What share of revenue became operating profit?" asks for the margin.
 const ratio=/\b(?:share|percent(?:age)?|portion|part|proportion|much) of (?:its |the |every dollar of )?(?:revenue|sales)\b/i.test(question)?Object.keys(finNames).filter(k=>k.endsWith('Margin')&&spans(question).some(m=>m.key===k.replace('Margin',''))):[]
 // Cash that is used or generated is a flow. The balance is what is left.
 const flow=cashMoves.test(question)?['ocf',...(/\b(?:generat|produc|bring|throw|churn|mak(?:e|es|ing)\b)/i.test(question)&&s.compare('fcf').now!==undefined?['fcf']:[])]:[]
 const asked=ratio.length?ratio:[...new Set([...flow,...spans(question).flatMap(m=>finNames[m.key]?[m.key]:every(m.key,s))])].filter(k=>!(flow.length&&k==='cash'&&!/\b(?:left|remain\w*|has|have|hold\w*|balance)\b/i.test(question))),gone=asked.filter(k=>s.compare(k).now===undefined),here=asked.filter(k=>!gone.includes(k))
 const found=relationships(s.report,s.interval,s.row),all=overview(found),topics=outside.filter(([,re])=>re.test(question)),wrong=wrongPremises(s,question,{spans,moves})
 const signs=/\b(?:scar(?:e|es|ed|y|ing)|alarm\w*|frighten\w*|risk\w*|concern\w*|worr\w*|warning signs?|red flags?|fishy|suspicious|unusual|odd|strange|manipulat\w+|quality|trust|reliab\w*|look at twice|repeatable|question|weak(?:ness|nesses|est|\s+(?:spots?|points?))|wrong with|hid(?:e|ing) (?:any|some)thing)\b/i.test(question),applied=!!topic&&/\b(?:happen\w*|apply|applies|the case|true|going on|here|this company)\b/i.test(question),broad=signs||challenge||!asked.length&&!applied||['overview','downside'].includes(focus)&&asked.length>1
 const lessons=lessonsFor(topic||question,{found:broad?all.watch.map(r=>r.id):[],limit:depth==='deep'?2:1}),linked=lessons.flatMap(l=>l.relations)
 const pool=[],put=(score,raw,more={})=>{const text=polish(raw||'');if(text&&!pool.some(p=>p.text===text))pool.push({score:score-pool.length*.01,text,...more})}
 const lookup=/^\W*(?:what (?:was|is|were|are)|how (?:much|large|big|high|many)|by how much)\b/i.test(question)
 // "How much did revenue grow?" asks for the change instead.
 const plain=lookup&&!question.match(moves),told1=k=>(plain?value:state)(s.compare(k))
 for(const k of here)put(lookup?90:75,told1(k),{keys:[k],must:lookup||here.length===1})
 const whole=/\b(?:made (?:up )?of|break\w* down|consist\w*|calculat\w*|comes? from|composed)\b/i.test(question)
 for(const k of here)put(whole||ratio.length?88:k==='fcf'?72:0,made[k]?makeup(s,k):'',{keys:[k],must:whole||ratio.length>0})
 if(/\bbalance sheet\b/i.test(question)&&/\b(?:most|biggest|largest|main|chang\w*)\b/i.test(question)){
  const top=balances.map(s.compare).filter(c=>c.change).sort((a,b)=>Math.abs(b.change)-Math.abs(a.change))[0]
  if(top)put(95,state(top).replace(/\.$/,', the largest change among the reported balances.'),{keys:[top.key],must:true,leads:true})
 }
 // "How much of A is B" asks for one figure as a part of another.
 if(/\b(?:how much|what (?:share|part|portion|percent(?:age)?)) of\b/i.test(question)&&here.length===2){
  const [a,b]=here.map(s.compare);if(a.now>0&&b.now>0&&!a.key.endsWith('Margin'))put(95,nameOf(b.key)+' was '+finAmount(b.now,b.key)+', or '+(100*b.now/a.now).toFixed(1)+'% of '+nameOf(a.key)[0].toLowerCase()+nameOf(a.key).slice(1)+' of '+finAmount(a.now,a.key)+'.',{keys:here,must:true,leads:true})
 }
 // "Could its cash cover its debt?" is one comparison, not two changes.
 const cover=s.compare('cover');if(here.includes('debt')&&here.some(k=>['cash','liquid'].includes(k))&&Number.isFinite(cover.now)&&/\b(?:cover\w*|enough|pay|repay|exceed\w*|more|less|compare\w*|against|versus|vs|net)\b/i.test(question)){
  const [cash,debt]=['liquid','debt'].map(s.compare);put(95,'Cash and short-term investments were '+finAmount(cash.now,'liquid')+', '+(cover.now?finAmount(Math.abs(cover.now),'cover')+(cover.now>0?' more than':' less than'):'equal to')+' long-term debt of '+finAmount(debt.now,'debt')+'.',{keys:['liquid','debt','cover'],must:true,leads:true})
 }
 const danger=/\b(?:risk\w*|debt|borrow\w*|liquid\w*|balance sheet|flexib\w*)\b/i.test(question)
 // Receivables, inventory and payables are part of operating cash flow, so their total can answer "why did it move?" The largest of them comes with it.
 const total=here.includes('ocf')&&found.items.find(r=>r.id==='working')?.calculated.total,moved=total&&Math.sign(total)===Math.sign(s.compare('ocf').change)
 const largest=moved&&['receivables','inventory','payables'].map(k=>[k,(k==='payables'?1:-1)*(s.compare(k).change||0)*Math.sign(total)]).sort((a,b)=>b[1]-a[1])[0][0],why=/\b(?:why|how (?:come|can|could|did|does)|where|what|behind)\b/i.test(question)
 const watch=r=>r.tone==='watch'
 for(const r of found.items){
  // Profit that moved against operating income is explained by what sits between the two.
  const explainsProfit=r=>why&&!lookup&&r.id==='below'&&watch(r)&&here.includes('net')
  const central=watch(r)&&matchLessons(question)[0]?.lesson.shows===r.id
  const explains=moved&&['working',largest].includes(r.id),touches=explains||r.figures.slice(0,2).some(f=>here.includes(f.key)),i=linked.indexOf(r.id),weight=explains?(r.id==='working'?9:10):watch(r)?8:r.tone==='context'?3:0
  const score=(danger&&watch(r)&&['debt','burn'].includes(r.id)?7:0)+(touches?80+weight+(i>=0?6-i:0):i>=0?70+weight-i*1.5:broad&&watch(r)?68+weight:broad&&r.tone==='steady'&&!all.watch.length&&signs?60:0)
  if(score&&!(r.tone==='steady'&&all.watch.length&&!touches))put(score,depth==='deep'&&r.history?.unusual?r.text+' '+r.history.text:r.text,{relation:r,keys:r.figures.map(f=>f.key),must:touches&&(explains?why:watch(r))&&here.length===1||central||explainsProfit(r)})
 }
 // The relationship already says how its own figure moved, so the plain line is no longer required.
 if(!lookup)for(const p of pool)if(p.must&&!p.relation&&!p.leads&&pool.some(r=>r.must&&r.relation?.figures[0].key===p.keys[0]))p.must=false
 const losses=['net','operating','ocf'].map(s.compare).filter(c=>c.now<0)
 for(const [i,text] of finObservations(s.report,s.interval,s.row,focus).entries()){const c=losses.find(c=>text===plainChange(c,nameOf(c.key)));put(50-i,c?state(c):text)}
 const chosen=[],told=new Set()
 for(const p of pool.sort((a,b)=>b.score-a.score)){
  // A plain line gives way when a relationship already told its change.
  const n=numbers(p.text);if(!p.relation&&!(lookup&&p.must)&&!p.leads&&n.length&&n.every(x=>told.has(x))||p.relation&&chosen.some(c=>c.relation?.id===p.relation.id))continue
  // Two lines about one figure's change say the same thing. The fuller one stays.
  chosen.push(p);n.forEach(x=>told.add(x));if(chosen.length===({quick:4,deep:8}[depth]||6))break
 }
 const lines=chosen.map((p,i)=>({id:'F'+(i+1),...p}))
 // ---- The direct answer, when the filing already settles it
 let opening=''
 // "Is it growing?" is answered with sales, the one figure that shows it. Whether that is growth in a wider sense is left open.
 const sized=/\b(?:is|are|has|have) (?:it|they|this(?: one)?|the (?:company|business|firm))\b[^?]{0,20}\b(?:growing|shrinking|expanding|grown|shrunk)\b/i.test(question)&&here.length===1&&here[0]==='revenue'&&Number.isFinite(s.compare('revenue').change)
 const pace=paceOf(s,question,spans)||(sized?state(s.compare('revenue')):'')||(!here.length&&!challenge&&/\b(?:better|worse|best|worst|good|bad|strong|weak|decent|rough) (?:last )?(?:year|quarter)\b|\b(?:year|quarter)\b[^?]{0,12}\b(?:go|gone|went) (?:well|badly|wrong)\b|\b(?:overall|big|whole|general) picture\b/i.test(question)?['revenue','net','fcf'].map(s.compare).filter(c=>c.change).map(c=>state(c)).join(' '):'')
 if(wrong.length)opening=wrong.slice(0,2).map((w,i)=>(i?'':w.asked?'No. ':w.kind==='direction'?'The filing shows the opposite. ':'The filing gives a different figure. ')+state(s.compare(w.key))).join(' ')
 else if(gone.length&&(gone.length===asked.length||gone.length&&!topics.length&&asked.length<3))opening=gone.slice(0,2).map(k=>k==='debt'?'No long-term debt figure is available, which does not establish that there is none.':s.compare(k).why).join(' ')
 else if(topics.length)opening=topics[0][2]
 else if(wrong.right)opening='Yes. '+state(s.compare(wrong.right))
 // Settled by the direction of the one figure asked about. Less debt or cost is not called better here.
 else if(here.length===1&&choice(question)&&/^(?:revenue|gross|operating|net|eps|ocf|fcf|grossMargin|operatingMargin|netMargin)$/.test(here[0])&&Number.isFinite(s.compare(here[0]).change))opening=({'1':'Better. ','-1':'Worse. ','0':'Unchanged. '})[Math.sign(s.compare(here[0]).change)]+state(s.compare(here[0]))
 else if(pace)opening=pace
 else if(signs&&!all.watch.length&&!here.length)opening=all.text
 // "Is that happening here?" after a lesson. A sign is not proof, and its absence is not a clean bill.
 else if(applied&&linked.length){
  const items=linked.map(id=>found.items.find(r=>r.id===id)).filter(Boolean),sign=items.find(watch)
  if(items.length)opening=sign?'The filings cannot prove it, but one sign to check is there. '+sign.text:'The figures on file show no sign of it. That does not rule it out, because the notes explain the policy.'
 }
 else if(applied&&lessons.length&&!asked.length)opening='The statements alone cannot settle that. '+lessons[0].limits[0]
 // What to say first when the model's own sentence cannot stay and nothing above settled the question.
 // "What contradicts the good news?" asks for the other side, so the good news does not come first.
 const contra=/\b(?:contradict\w*|cuts? against|undermin\w*|counter\w*|offset\w*|other side)\b/i.test(question)&&lines.find(l=>l.relation?.tone==='watch')
 const top=lines[0],lead=contra?contra.text:top?.leads?top.text:signs&&found.items.length&&(all.watch.length||here.length!==1)?all.text:here.length?here.slice(0,/\bprofitability\b/i.test(question)?3:2).map(told1).join(' '):top?.relation&&top.score>=68&&linked.includes(top.relation.id)?top.text:reading
 const shown=wrong.length?topics[0]:topics[1]
 const watched=lines.find(l=>l.relation?.tone==='watch')?.relation
 return {lines,opening,lead,only:asked.length===1?here[0]:undefined,covers:text=>{const named=new Set(spans(text).map(m=>m.key));return !signs&&(here.length?named.has('profitability')||here.slice(0,2).every(k=>named.has(k)):named.size>1)},signs,wrong,gone,topics:topics.map(t=>t[0]),lessons,found,overview:all,
  limitation:used=>{
   // "Did receivables outgrow sales?" needs both changes. The one that is not on file is named.
   const lost=/\b(?:outgr\w+|faster|slower|grow\w*|grew|rise|rose|rising|fall\w*|fell|chang\w*|increas\w*|decreas\w*|up|down|than|compar\w*)\b/i.test(question)&&here.map(s.compare).find(c=>c.now!==undefined&&!Number.isFinite(c.was)&&c.why);if(lost&&!shown)return lost.why
   const r=used.find(l=>l.relation?.tone==='watch')?.relation||(signs?watched:undefined);return shown?shown[2]:r?'On '+subjects[r.id]+', possible explanations include '+oneOf(r.explanations.slice(0,3))+'. The statements do not show which.':finLimit(s.report,s.interval,s.row,focus)},
  next:used=>{const r=used.find(l=>l.relation&&l.relation.tone!=='steady')?.relation,need=topics[0]?.[3]||r?.needs[0]||(lessons[0]&&signs?lessons[0].needs[0]:'');return need?need[0].toUpperCase()+need.slice(1)+'.':''}}
}
