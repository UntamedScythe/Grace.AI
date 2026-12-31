// How the statements of one company fit together. Each relationship is arithmetic on filed figures, set beside the same company's own earlier periods.
// Nothing here is a score, a probability or a verdict. A relationship can deserve a question and still have an ordinary explanation.
import finance from './financial-facts.js'
const {finNames,finAmount,finPrior,finCompare,finPeriodName,finRatio}=finance

// The size of a change. Its direction is always in the words beside it. A level such as a margin or a share keeps its own sign.
const pct=v=>Math.abs(v).toFixed(1)+'%',level=v=>finAmount(v,'operatingMargin'),money=v=>finAmount(Math.abs(v)),pp=v=>Math.abs(v).toFixed(1)+' percentage points'
const label=k=>finNames[k].replace(' + ',' and ').replace(' & ',' and '),low=k=>/^(?:SG&A|EPS)/.test(label(k))?label(k):label(k)[0].toLowerCase()+label(k).slice(1)
const days=row=>{const n=Math.round((Date.parse(row?.end)-Date.parse(row?.start))/86400000)+1;return n>0?n:undefined}
const moved=c=>c.change>0?'rose':c.change<0?'fell':'did not change'
// "Rose 0.0%" says nothing, so a change that rounds to zero is called what it is.
const tiny=c=>!!c.change&&Math.abs(c.pct)<.05
const grew=c=>tiny(c)?'barely changed':c.change?moved(c)+' '+(Number.isFinite(c.pct)?pct(c.pct):money(c.change)):'did not change'
// The short form of a comparison. It uses the same directions as the full line.
const versus=(a,b)=>{
 const word=c=>tiny(c)?'barely changed':c.change>0?'grew':c.change<0?'fell':'did not change',together=!tiny(a)&&!tiny(b)&&a.change*b.change>0
 return low(a.key)+(!together?' '+word(a)+' while '+low(b.key)+' '+word(b):a.pct===b.pct?' moved in step with '+low(b.key):(a.change>0?a.pct>b.pct?' grew faster than ':' grew more slowly than ':a.pct>b.pct?' fell less than ':' fell more than ')+low(b.key))
}
const say=c=>label(c.key)+' '+(c.change?moved(c)+' '+money(c.change)+(Number.isFinite(c.pct)?' ('+pct(c.pct)+')':'')+' to '+finAmount(c.now,c.key):'was unchanged at '+finAmount(c.now,c.key))+'.'
const upper=t=>t[0].toUpperCase()+t.slice(1)
const list=l=>l.length<2?l[0]||'':l.slice(0,-1).join(', ')+' and '+l.at(-1)

// ---- Formulas. Without a positive amount to divide by, or without the length of the period, there is no number of days.
const inDays=(balance,flow,length)=>{const r=finRatio(balance,flow);return r!==undefined&&length>0?r*length:undefined}
export const formulas={
 // Year-end receivables against the period's sales, in days.
 daysSales:inDays,
 daysInventory:inDays,
 daysPayable:inDays,
 // The part of a balance that growth in sales does not account for.
 excess:(now,was,rate)=>now-was*(1+rate/100),
 cashConversion:(ocf,net)=>net>0?finRatio(ocf,net):undefined,
 freeCash:(ocf,capex)=>ocf-capex,
 // Net income less operating income, after the change in tax and interest that is on file.
 belowOperating:({net,operating,tax=0,interest=0})=>net-operating+tax+interest
}
// Differences smaller than this share of revenue are noise at the size of the company. It hides nothing: both growth rates are still shown.
export const materialShare=.01
// The company's own record. Each earlier period is measured the same way as the selected one.
export function ownRange(report,interval,row,measure){
 const rows=report[interval]||[],at=rows.indexOf(row),out=[]
 for(const r of rows.slice(0,Math.max(0,at))){const v=measure(r);if(Number.isFinite(v))out.push(v)}
 return out
}
export const minimumHistory=2
function record(report,interval,row,measure,now){
 const past=ownRange(report,interval,row,measure),unit=interval==='annual'?'fiscal years':interval==='quarter'?'quarters':'trailing years'
 if(past.length<minimumHistory)return {count:past.length,unusual:undefined,text:'Too few earlier '+unit+' are saved to say whether this is unusual for the company.'}
 const top=Math.max(...past),bottom=Math.min(...past),spread=top-bottom,unusual=now>top+Math.max(spread*.25,1e-9)
 return {count:past.length,unusual,top,bottom,text:unusual?'That gap is wider than in any of the '+past.length+' earlier '+unit+' on file.':'The company has shown a gap of this size before, in '+past.length+' earlier '+unit+' on file.'}
}

// ---- Explanations to weigh and inputs to look for. None is a finding about a company.
const reading={
 receivables:{why:['slower payment by customers','more sales late in the period','longer credit terms','receivables that came with an acquisition'],needs:['the receivables note, with aging and the allowance for doubtful accounts','any change in payment terms or sale of receivables']},
 collected:{why:['earlier payment by customers','receivables sold to a bank or finance company','a different customer mix'],needs:['any sale or factoring of receivables in the notes']},
 inventory:{why:['stock built ahead of expected sales','slower sales of finished goods','higher input prices','stock that came with an acquisition'],needs:['the inventory note, split into raw materials, work in progress and finished goods','write-downs taken in the period']},
 accruals:{why:['cash held in receivables or inventory','a non-cash gain in profit','the timing of supplier, tax or bonus payments'],needs:['the working capital lines of the cash flow statement']},
 capital:{why:['new capacity','replacement of equipment','more costs recorded as assets'],needs:['what the capital spending bought','the policy for capitalizing costs']},
 capitalized:{why:['a real expansion beside cost cuts','costs recorded as assets instead of expenses'],needs:['any change in the capitalization policy','the property and intangible asset notes']},
 payables:{why:['later payment to suppliers','purchases made late in the period','a supplier finance program','payables that came with an acquisition'],needs:['supplier finance disclosures','whether payables fall back next period']},
 working:{why:['the timing of collections and payments','a push at period end','growth that needs more stock and credit'],needs:['the working capital lines of the next cash flow statement']},
 below:{why:['a gain on selling an asset or business','a change in tax','investment income or interest','a discontinued operation'],needs:['other income, tax and discontinued operations in the income statement notes']},
 costs:{why:['spending cuts','efficiency from scale','costs moved to another line or onto the balance sheet'],needs:['the expense discussion and any reclassification between lines']},
 deals:{why:['an acquisition','securities bought as investments'],needs:['cash paid for acquisitions','revenue and assets that came with an acquired business']},
 debt:{why:['borrowing for an acquisition or expansion','borrowing to cover a cash shortfall','refinancing'],needs:['debt maturities and interest terms']},
 burn:{why:['money invested before sales arrive','a core business that costs more than it brings in'],needs:['funding plans, credit lines and cash commitments']}
}

// ---- The relationships
export function relationships(report,interval,row){
 const prior=finPrior(report,interval,row),get=(k,r=row)=>finCompare(report,interval,r,k,r===row?prior:finPrior(report,interval,r)),out=[],skipped=[]
 const known=(...c)=>c.every(x=>Number.isFinite(x.now)),compared=(...c)=>c.every(x=>Number.isFinite(x.change))
 const [sales,cost,net,op,ocf,capex,fcf,ar,inv,ap,ppe,debt,cash,invest,tax,interest]=['revenue','cost','net','operating','ocf','capex','fcf','receivables','inventory','payables','ppe','debt','cash','invest','tax','interest'].map(k=>get(k))
 // When sales stop, the size of the year before still tells what is small for the company.
 const length=days(row),floor=(sales.now>0?sales.now:sales.was>0?sales.was:Infinity)*materialShare,year=interval==='quarter'?'the same quarter a year earlier':'a year earlier'
 const add=(id,tone,used,text,more={})=>out.push({id,tone,text,...more,figures:used.map(c=>({key:c.key,name:c.name,now:c.now,was:c.was,end:c.end,priorEnd:c.priorEnd,ids:[...c.ids,...(c.priorIds||[])]})),explanations:reading[more.reading||id].why,needs:reading[more.reading||id].needs})
 const skip=(id,cells)=>skipped.push({id,missing:cells.filter(c=>!Number.isFinite(c.change)).map(c=>c.name)})
 // A balance that should move with activity: receivables with sales, inventory with cost, payables with cost.
 const against=(id,balance,flow,measure,kind)=>{
  if(!compared(balance,flow)||!Number.isFinite(balance.pct)||!Number.isFinite(flow.pct))return skip(id,[balance,flow])
  const gap=balance.pct-flow.pct,over=formulas.excess(balance.now,balance.was,flow.pct),now=measure(balance.now,flow.now,length),was=measure(balance.was,flow.was,days(prior))
  const past=record(report,interval,row,r=>{const [a,b]=[get(balance.key,r),get(flow.key,r)];return a.pct-b.pct},gap),material=Math.abs(over)>=floor
  const unit='ays of '+low(flow.key),tail=' '+(now===undefined?'D'+unit+' cannot be calculated because '+(flow.now>0?'the dates of the period are missing':low(flow.key)+' was zero')+'.':(kind.plural?'They equal ':'It equals ')+Math.round(now)+' d'+unit+(was===undefined?'. The number for '+year+' cannot be calculated because the dates of that period are missing':Math.round(now)===Math.round(was)?', the same as '+year:', against '+Math.round(was)+' '+year)+'.')
  // Without days, the balance itself is the figure to show.
  const told=now!==undefined?label(balance.key)+' '+grew(balance):balance.change?say(balance).slice(0,-1):label(balance.key)+(kind.plural?' were':' was')+' unchanged at '+finAmount(balance.now)
  const base={calculated:{gap:+gap.toFixed(1),excess:Math.round(over),...(now!==undefined&&{days:+now.toFixed(1)}),...(was!==undefined&&{daysBefore:+was.toFixed(1)})},history:past,short:versus(balance,flow)}
  if(over>0&&material)return add(id,past.unusual===false?'context':'watch',[balance,flow],told+(flow.change>0&&!tiny(flow)?', faster than '+low(flow.key)+' at '+pct(flow.pct):' while '+low(flow.key)+' '+grew(flow))+'.'+tail,base)
  if(over<0&&material)return add(id,kind.down||'context',[balance,flow],told+' while '+low(flow.key)+' '+grew(flow)+'.'+tail,{...base,...(kind.downReading&&{reading:kind.downReading})})
  // A gap can be small in dollars and still wide in percent. Only a narrow one is called close.
  const near=Math.abs(gap)<=5&&balance.change*flow.change>0
  add(id,near?'steady':'context',[balance,flow],told+(near?', close to the '+pct(flow.pct)+' '+(flow.change<0?'fall':'rise')+' in '+low(flow.key):' while '+low(flow.key)+' '+grew(flow))+'.'+tail,base)
 }
 against('receivables',ar,sales,formulas.daysSales,{plural:true,downReading:'collected'})
 against('inventory',inv,Number.isFinite(cost.change)?cost:sales,formulas.daysInventory,{})
 against('payables',ap,Number.isFinite(cost.change)?cost:sales,formulas.daysPayable,{plural:true})
 // Inventory is most often read beside sales, so that pace is given as well.
 const stock=out.find(r=>r.id==='inventory');if(stock&&compared(inv,sales)&&Number.isFinite(cost.change)&&stock.tone!=='steady')stock.text=stock.text.replace(/\. It equals/,'. Revenue '+grew(sales)+'. Inventory equals')

 if(known(net,ocf)){
  const ratio=formulas.cashConversion(ocf.now,net.now),before=formulas.cashConversion(ocf.was,net.was)
  if(net.now>0&&compared(net,ocf)){
   const split=net.change>0&&ocf.change<0&&Math.abs(ocf.change)>=floor*.5,past=record(report,interval,row,r=>-formulas.cashConversion(get('ocf',r).now,get('net',r).now),-ratio),ratioText='Operating cash flow was '+ratio.toFixed(2)+'× net income'+(before?', against '+before.toFixed(2)+'× '+year:'')+'.'
   const weak=ocf.now<net.now&&past.unusual!==false
   add('accruals',split||weak?'watch':'steady',[net,ocf],(split?'Net income '+grew(net)+' while operating cash flow '+grew(ocf)+'. ':'')+ratioText,{short:split?'net income rose while operating cash flow fell':'operating cash flow was lower than net income',calculated:{ratio:+ratio.toFixed(2),...(before&&{ratioBefore:+before.toFixed(2)})},history:past})
  }else if(net.now<=0&&ocf.now<0)add('burn','watch',[ocf,net,cash].filter(c=>Number.isFinite(c.now)),'Operations used '+money(ocf.now)+' of cash.'+(cash.now>0?' Cash and equivalents were '+finAmount(cash.now)+', or '+(cash.now/-ocf.now).toFixed(1)+'× that amount.':''),{short:'operations used cash',calculated:cash.now>0?{cover:+(cash.now/-ocf.now).toFixed(1)}:{}})
 }else skip('accruals',[net,ocf])
 if(compared(ocf,capex,fcf)){
  const crowded=capex.change>0&&capex.change>Math.abs(ocf.change)*.5&&capex.change>=floor
  if(crowded)add('capital',fcf.change<0?'watch':'context',[ocf,capex,fcf],'Capital spending '+grew(capex)+' to '+finAmount(capex.now)+'. Operating cash flow '+(ocf.change?moved(ocf)+' '+money(ocf.change):'did not change')+', so free cash flow '+(fcf.change?moved(fcf)+' '+money(fcf.change)+' to ':'stayed at ')+finAmount(fcf.now)+'.',{short:'higher capital spending left less free cash flow',calculated:{capex:Math.round(capex.change),ocf:Math.round(ocf.change),fcf:Math.round(fcf.change)}})
 }else skip('capital',[ocf,capex])
 // Which reported cost line moved most against revenue.
 const margin=get('operatingMargin'),lines=['cost','research','admin'].map(k=>get(k)).filter(c=>compared(c)&&sales.was>0).map(c=>({c,now:100*c.now/sales.now,was:100*c.was/sales.was})).map(x=>({...x,change:x.now-x.was})).sort((a,b)=>Math.abs(b.change)-Math.abs(a.change))
 if(compared(margin,sales)&&lines.length&&Math.abs(margin.change)>=.5){
  const helped=lines.filter(l=>Math.sign(l.change)===-Math.sign(margin.change)&&Math.abs(l.change)>=.1)
  if(helped.length){
   const top=helped[0],fell=op.change>0&&top.c.change<0&&sales.change>=0
   add('costs',fell&&margin.change>=2?'watch':'context',[margin,sales,...helped.slice(0,2).map(l=>l.c)],label(top.c.key)+' was '+level(top.now)+' of revenue, against '+level(top.was)+' of revenue '+year+'. That is the largest shift among the reported cost lines. Operating margin '+moved(margin)+' '+pp(margin.change)+' to '+level(margin.now)+'.',{short:low(top.c.key)+' took a '+(top.change<0?'smaller':'larger')+' share of revenue',calculated:Object.fromEntries(lines.map(l=>[l.c.key,+l.change.toFixed(1)]))})
   // A cost that leaves the income statement while spending on assets jumps deserves one question.
   if(fell&&compared(capex)&&capex.change>=-top.c.change*.5&&capex.pct>Math.max(sales.pct*2,25)&&margin.change>=1)add('capitalized','watch',[capex,top.c,margin],'Capital spending '+grew(capex)+' while '+low(top.c.key)+' '+grew(top.c)+'. A cost recorded as an asset is capitalized, so it leaves current profit and is expensed over later years.',{short:'capital spending jumped while '+low(top.c.key)+' fell',calculated:{capex:Math.round(capex.change),expense:Math.round(top.c.change)}})
  }
 }
 if(compared(net,op)){
  const split=net.change*op.change<0,taxed=compared(tax),charged=compared(interest),rest=formulas.belowOperating({net:net.change,operating:op.change,tax:taxed?tax.change:0,interest:charged?interest.change:0})
  if((split||Math.abs(net.change)>2*Math.abs(op.change))&&Math.abs(net.change-op.change)>=floor*.5){
   const parts=[taxed&&Math.abs(tax.change)>=floor*.2&&'Income tax expense '+moved(tax)+' '+money(tax.change)+'.',charged&&Math.abs(interest.change)>=floor*.2&&'Interest expense '+moved(interest)+' '+money(interest.change)+'.'].filter(Boolean),other=Math.abs(rest)>=floor*.5
   add('below','watch',[net,op,...(taxed?[tax]:[]),...(charged?[interest]:[])],'Net income '+moved(net)+' '+money(net.change)+' while operating income '+(op.change?moved(op)+' '+money(op.change):'did not change')+', so the difference came from below operating income. '+parts.join(' ')+(other?' '+(parts.length?'Another ':'About ')+money(rest)+' '+(rest>0?'was added':'was taken away')+' by '+(taxed&&charged?'other items':'other items, including any '+list([!taxed&&'tax',!charged&&'interest'].filter(Boolean))+' change')+'.':''),{short:split?'net income '+moved(net)+' while operating income '+moved(op):'most of the change in net income came from outside operations',calculated:{other:Math.round(rest)}})
  }
 }else skip('below',[net,op])
 if(known(invest,capex)&&invest.now<0){
  const other=-invest.now-capex.now
  if(other>=floor*5)add('deals','watch',[invest,capex],'Investing activities used '+money(invest.now)+', and capital spending was '+money(capex.now)+' of that. The other '+money(other)+' may include acquisitions, so growth may not all be organic.',{short:'investing outflows went well beyond capital spending',calculated:{other:Math.round(other)}})
 }
 if(compared(debt)&&Math.abs(debt.change)>=floor*3)add('debt',debt.change>0&&!(ocf.change>=debt.change)?'watch':'context',[debt,...(compared(ocf)?[ocf]:[])],say(debt).slice(0,-1)+(debt.change>0&&compared(ocf)?', while operating cash flow '+(ocf.change?moved(ocf)+' '+money(ocf.change):'did not change'):'')+'.',{short:'long-term debt '+grew(debt),calculated:{change:Math.round(debt.change)}})
 // How much the three balances could account for. Balance changes also carry acquisitions and currency, so this is a size, not a reconciliation.
 const balances=[[ar,-1],[inv,-1],[ap,1]].filter(([c])=>compared(c))
 if(balances.length>1&&compared(ocf)&&sales.now>0){
  const total=balances.reduce((a,[c,s])=>a+s*c.change,0)
  if(Math.abs(total)>=floor*2)add('working','context',balances.map(([c])=>c).concat(ocf),'Changes in '+list(balances.map(([c])=>low(c.key)))+' together '+(total>0?'freed':'tied up')+' about '+money(total)+' of cash. Operating cash flow '+(ocf.change?moved(ocf)+' '+money(ocf.change):'did not change')+'.',{calculated:{total:Math.round(total)}})
 }
 const weight={watch:0,context:1,steady:2},size=r=>Math.abs(r.calculated.excess??r.calculated.other??r.calculated.change??r.calculated.total??r.calculated.fcf??0)
 return {period:finPeriodName(interval,row.end),items:out.sort((a,b)=>weight[a.tone]-weight[b.tone]||(b.history?.unusual===true)-(a.history?.unusual===true)||size(b)-size(a)),skipped}
}
// The five layers of one relationship, kept apart so a reader can see where fact ends and interpretation starts.
export function layers(r){
 return {verified:r.figures.filter(f=>Number.isFinite(f.now)).map(f=>f.name+' '+finAmount(f.now,f.key)+(Number.isFinite(f.was)?', against '+finAmount(f.was,f.key)+' at '+f.priorEnd:'')),calculated:r.text,sign:r.tone==='watch'?'Worth a closer look. '+(r.history?.unusual?r.history.text:''):r.tone==='steady'?'In line.':'Context for the other figures.',explanations:r.explanations,needs:r.needs}
}
export const subjects={receivables:'receivables',inventory:'inventory',payables:'payables',accruals:'cash conversion',capital:'capital spending',costs:'cost lines',below:'non-operating items',deals:'investing outflows',debt:'debt',working:'working capital',capitalized:'capitalized costs',burn:'cash use'}
// What stands out overall. It never names a cause and never says that a clean result proves the accounts are right.
// A comparison that could not be made is named as such. It is not a sign that all is well.
export function overview(result){
 const balances=['receivables','inventory','payables'],held=result.items.filter(r=>balances.includes(r.id)),seen=held.some(r=>r.calculated.days!==undefined),open=result.skipped.map(s=>s.id).filter(id=>balances.includes(id)).map(id=>subjects[id])
 const watch=result.items.filter(r=>r.tone==='watch'),checked=[...new Set(result.items.filter(r=>r.tone==='steady').map(r=>r.id))],names=subjects,points=l=>l.some(t=>/ while /.test(t))?l.join('; '):list(l)
 return {watch,text:watch.length?'Worth a closer look: '+points(watch.filter(r=>!(['costs','capital'].includes(r.id)&&watch.some(x=>x.id==='capitalized'))).slice(0,3).map(r=>r.short))+'. This does not prove that anything is wrong.':checked.length?'Nothing unusual stands out in the relationships these figures allow. '+upper(list(checked.map(k=>names[k]).slice(0,4)))+' moved in line with the business.':result.items.length&&(seen||!open.length&&!held.length)?'Nothing unusual stands out in the relationships these figures allow.':'These figures are too few to test how the statements fit together.'+(open.length?' '+upper(list(open))+' could not be compared.':''),unchecked:result.skipped.map(s=>names[s.id])}
}
