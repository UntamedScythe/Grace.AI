// Period matching, comparisons and readings of saved SEC statements. The dashboard, its questions and the server's checks share these.
// Every amount here comes from a statement row. Nothing is estimated, and a missing input stays missing.
const finNames={cover:'After long-term debt',revenue:'Revenue',cost:'Cost of sales',gross:'Gross profit',grossMargin:'Gross margin',research:'Research & development',admin:'Selling, general & admin',operating:'Operating income',operatingMargin:'Operating margin',interest:'Interest expense',tax:'Income tax expense',net:'Net income',netMargin:'Net margin',basicEPS:'Basic EPS',eps:'Diluted EPS',cash:'Cash & equivalents',securities:'Short-term investments',liquid:'Cash + short-term investments',receivables:'Receivables',inventory:'Inventory',current:'Current assets',ppe:'Property & equipment, net',assets:'Total assets',payables:'Accounts payable',due:'Current liabilities',short:'Short-term borrowings',paper:'Commercial paper',debtCurrent:'Long-term debt due soon',debtNon:'Noncurrent long-term debt',debt:'Long-term debt',liabilities:'Total liabilities',equity:'Shareholders’ equity',shares:'Common shares outstanding',ocf:'Operating cash flow',capex:'Capital spending',fcf:'Free cash flow',fcfMargin:'Free cash flow margin',invest:'Investing cash flow',finance:'Financing cash flow',comp:'Share-based compensation',buybacks:'Share repurchases',dividends:'Dividends paid'}
// Balances describe one day. Everything else covers the whole period.
const finBalances=['cover','cash','securities','liquid','receivables','inventory','current','ppe','assets','payables','due','short','paper','debtCurrent','debtNon','debt','liabilities','equity','shares']
const finIntervals={annual:'fiscal year',quarter:'quarter',ttm:'trailing twelve months'}
const finUnit=k=>k.endsWith('Margin')?'%':k==='eps'||k==='basicEPS'?'USD per share':k==='shares'?'shares':'USD'
const finPeriodName=(interval,end)=>finIntervals[interval]+' ended '+end
function finAmount(v,k='net'){
 if(!Number.isFinite(v))return 'unavailable'
 const unit=finUnit(k),a=Math.abs(v),sign=v<0?'-':''
 if(unit==='%')return sign+a.toFixed(1)+'%'
 const [size,word]=unit==='USD per share'?[1,'']:a>=1e12?[1e12,' trillion']:a>=1e9?[1e9,' billion']:a>=1e6?[1e6,' million']:[1,'']
 return sign+(unit==='shares'?'':'$')+(a/size).toLocaleString('en-US',unit==='shares'&&size===1?{maximumFractionDigits:0}:{minimumFractionDigits:2,maximumFractionDigits:2})+word
}
// The same span one year earlier. Quarters match the same fiscal quarter, never the quarter before.
function finPrior(data,interval,row){
 const gap=(a,b)=>(Date.parse(a)-Date.parse(b))/86400000
 const near=(data[interval]||[]).filter(r=>r!==row&&Math.abs(gap(row.end,r.end)-365)<=16&&Math.abs(gap(row.start,r.start)-365)<=22)
 return near.sort((a,b)=>Math.abs(gap(row.end,a.end)-365)-Math.abs(gap(row.end,b.end)-365))[0]
}
// One figure beside its comparable. `why` explains a missing value or comparison.
function finCompare(data,interval,row,key,prior=finPrior(data,interval,row)){
 const cell=row?.d[key],old=prior?.d[key],out={key,name:finNames[key],unit:finUnit(key),point:finBalances.includes(key),interval,end:row?.end,now:cell?.v,ids:cell?.ids||[],note:cell?.note}
 if(!Number.isFinite(out.now))return {...out,now:undefined,why:finNames[key]+' is not available for this period.'}
 if(!prior)return {...out,why:'No comparable period one year earlier is saved.'}
 if(!Number.isFinite(old?.v))return {...out,priorEnd:prior.end,why:finNames[key]+' is not available for the period ended '+prior.end+'.'}
 if(cell.basis!==old.basis)return {...out,priorEnd:prior.end,why:'The filings define '+finNames[key]+' differently in the two periods.'}
 if(['eps','basicEPS','shares'].includes(key)){
  const [a,b]=[old,cell].map(c=>data.refs[c.ids[0]]),[first,last]=[a.filed,b.filed].sort()
  if(a.accn!==b.accn){
   if(data.qualitySplits?.some(d=>d>first&&d<=last))return {...out,priorEnd:prior.end,why:'A stock split falls between the two filings.'}
   if(!(data.splitCoverage?.through>=last))return {...out,priorEnd:prior.end,why:'Split history is not verified between the two filings.'}
  }
 }
 const change=+(out.now-old.v).toFixed(8)
 return {...out,was:old.v,priorEnd:prior.end,priorIds:old.ids,change,...(out.unit!=='%'&&old.v>0&&out.now>=0&&{pct:100*(out.now/old.v-1)})}
}
// "+12.0%", "+3.0 pp" or a plain amount when a percentage would mislead.
function finDelta(c){
 if(!Number.isFinite(c.change))return ''
 const sign=c.change>0?'+':c.change<0?'−':''
 if(c.unit==='%')return sign+Math.abs(c.change).toFixed(1)+' pp'
 if(Number.isFinite(c.pct))return sign+Math.abs(c.pct).toFixed(1)+'%'
 return sign+finAmount(Math.abs(c.change),c.key)
}
const finMoved=(c,up='rose',down='fell')=>c.change>0?up:c.change<0?down:'did not change'
function finChange(c){
 if(!Number.isFinite(c.change))return ''
 if(!c.change)return 'was unchanged'
 const size=c.unit==='%'?Math.abs(c.change).toFixed(1)+' percentage points':finAmount(Math.abs(c.change),c.key)
 return finMoved(c)+' '+size+(Number.isFinite(c.pct)?' ('+Math.abs(c.pct).toFixed(1)+'%)':'')
}
// Free cash flow is operating cash less capital spending, so its change splits exactly between the two.
function finCashBridge(data,interval,row,prior){
 const [ocf,capex,fcf]=['ocf','capex','fcf'].map(k=>finCompare(data,interval,row,k,prior)),gap=[ocf,capex].find(c=>!Number.isFinite(c.change))
 if(gap)return {ocf,capex,fcf,missing:gap.why}
 if(!Number.isFinite(fcf.change))return {ocf,capex,fcf,missing:fcf.why}
 const part=(c,word)=>c.change?word+' '+finMoved(c)+' '+finAmount(Math.abs(c.change)):word+' did not change'
 return {ocf,capex,fcf,text:'Free cash flow '+finChange(fcf)+(fcf.change?' to '+finAmount(fcf.now):'')+'. '+part(ocf,'Operating cash flow')+' and '+part(capex,'capital spending')+'.'}
}
const finRatio=(a,b)=>Number.isFinite(a)&&b>0?a/b:undefined
const finList=list=>list.length<2?list[0]||'':list.slice(0,-1).join(', ')+' and '+list.at(-1)
// Which figures belong to each question.
const finFocus={
 growth:['revenue','net','operating','eps'],conversion:['net','ocf','capex','fcf','receivables','inventory'],margins:['revenue','gross','operating','net','grossMargin','operatingMargin','netMargin','fcfMargin'],
 liquidity:['liquid','cash','debt','cover','current','due','ocf','fcf'],downside:['revenue','net','ocf','fcf','netMargin','debt','receivables','inventory'],overview:['revenue','net','ocf','capex','fcf','liquid','debt']
}
// Short answers to the questions on the overview. Code writes them, so they need no model.
function finReadings(data,interval,row){
 const prior=finPrior(data,interval,row),get=k=>finCompare(data,interval,row,k,prior),has=c=>Number.isFinite(c.now)
 const sales=get('revenue'),net=get('net'),ocf=get('ocf'),fcf=get('fcf'),capex=get('capex'),liquid=get('liquid'),cash=get('cash'),debt=get('debt'),current=get('current'),due=get('due')
 // A loss that shrinks is not growth, so losses keep their own words.
 const profit=()=>net.now<0?'the net loss was '+(net.was===net.now?'unchanged at ':'')+finAmount(-net.now)+(net.was===net.now?'':net.was<0?', against '+finAmount(-net.was)+' a year earlier':net.was>=0?', after net income of '+finAmount(net.was)+' a year earlier':''):'net income '+(Number.isFinite(net.change)?net.was<0?'was '+finAmount(net.now)+', after a loss of '+finAmount(-net.was)+' a year earlier':net.change?finChange(net)+' to '+finAmount(net.now):'was unchanged at '+finAmount(net.now):'was '+finAmount(net.now))
 const capital=s=>s[0].toUpperCase()+s.slice(1)
 const growth=[has(sales)?'Revenue '+(Number.isFinite(sales.change)&&sales.change?finChange(sales)+' to ':Number.isFinite(sales.change)?'was unchanged at ':'was ')+finAmount(sales.now):'',has(net)?profit():''].filter(Boolean)
 const answers={
  growth:growth.length?capital(growth.join(', and '))+'.'+(Number.isFinite(sales.change)||!has(sales)?'':' '+sales.why):'Revenue and net income are not available for this period.',
  cash:!has(ocf)?ocf.why:!has(net)?'Operating cash flow was '+finAmount(ocf.now)+'. '+net.why:
   (net.now<=0?ocf.now<0?'Operations used '+finAmount(-ocf.now)+' of cash beside a net loss of '+finAmount(-net.now)+'.':'There is no profit to convert. Operating cash flow was '+finAmount(ocf.now)+'.':
    'Operating cash flow was '+finAmount(ocf.now)+' beside net income of '+finAmount(net.now)+'.')+(has(fcf)?' Free cash flow was '+finAmount(fcf.now)+(Number.isFinite(fcf.change)&&fcf.change?', '+(fcf.change>0?'up ':'down ')+finAmount(Math.abs(fcf.change)):'')+'.':' '+(has(capex)?fcf.why:capex.why)),
  flexibility:[has(liquid)?'Cash and short-term investments were '+finAmount(liquid.now)+'.':has(cash)?'Cash was '+finAmount(cash.now)+'. Short-term investments are not reported separately.':'Cash is not available for this period.',
   has(debt)?'Long-term debt was '+finAmount(debt.now)+'.':'No long-term debt figure is available, which does not establish that there is none.',
   finRatio(current.now,due.now)?'Current assets were '+finRatio(current.now,due.now).toFixed(2)+'× current liabilities.':''].filter(Boolean).join(' ')
 }
 return [{id:'growth',focus:'growth',title:'Is the business growing?',text:answers.growth},{id:'cash',focus:'conversion',title:'Is profit turning into cash?',text:answers.cash},{id:'flexibility',focus:'liquidity',title:'How much financial flexibility does it have?',text:answers.flexibility}]
}
// Observations a reply can lean on, most relevant first. Each one is checked arithmetic, not an explanation of the business.
function finObservations(data,interval,row,focus='overview'){
 const prior=finPrior(data,interval,row),get=k=>finCompare(data,interval,row,k,prior),out=[],say=(when,text)=>{if(when&&!out.includes(text))out.push(text)}
 const state=k=>{const c=get(k);return Number.isFinite(c.now)?finNames[k].replace(' + ',' and ').replace(' & ',' and ')+' '+(Number.isFinite(c.change)&&c.change?finChange(c)+' to '+finAmount(c.now,k):'was '+finAmount(c.now,k))+'.':''}
 const bridge=finCashBridge(data,interval,row,prior),net=get('net'),ocf=get('ocf'),sales=get('revenue')
 const cash=()=>{say(bridge.text,bridge.text);say(net.now>0&&Number.isFinite(ocf.now),'Operating cash flow was '+finRatio(ocf.now,net.now)?.toFixed(2)+'× net income.');say(!bridge.text,bridge.missing);say(true,state('net'));say(true,state('ocf'))}
 const margins=()=>{for(const c of ['operatingMargin','netMargin','grossMargin','fcfMargin'].map(get).filter(c=>c.change).sort((a,b)=>Math.abs(b.change)-Math.abs(a.change)))say(true,state(c.key));for(const k of ['operatingMargin','netMargin','grossMargin'])say(true,state(k))}
 const liquidity=()=>{
  const cover=get('cover'),current=get('current'),due=get('due')
  say(Number.isFinite(cover.now),cover.now>=0?'Cash and short-term investments exceeded long-term debt by '+finAmount(cover.now)+'.':'Long-term debt exceeded cash and short-term investments by '+finAmount(-cover.now)+'.')
  say(finRatio(current.now,due.now),'Current assets were '+finRatio(current.now,due.now)?.toFixed(2)+'× current liabilities.')
  for(const k of ['liquid','cash','debt','fcf'])say(true,state(k))
 }
 const downside=()=>{
  for(const [k,bad] of [['fcf',-1],['ocf',-1],['revenue',-1],['net',-1],['netMargin',-1],['debt',1]])say(Math.sign(get(k).change)===bad,k==='fcf'&&bridge.text?bridge.text:state(k))
  // A balance that fell less than sales did not rise, and one that stood still did neither.
  const went=c=>!c.change?'did not change':Math.abs(c.pct)<.05?'barely changed':finMoved(c)+' '+Math.abs(c.pct).toFixed(1)+'%'
  for(const k of ['receivables','inventory']){const c=get(k);say(c.pct>sales.pct,finNames[k]+' '+went(c)+' while revenue '+went(sales)+'.')}
  say(ocf.now<0,state('ocf'));cash();liquidity()
 }
 const growth=()=>{for(const k of ['revenue','net','operating','eps'])say(true,state(k))}
 if(finNames[focus]){say(true,state(focus));if(['fcf','capex','ocf','fcfMargin'].includes(focus))cash();else if(focus.endsWith('Margin')){margins();say(true,state('revenue'))}else if(finBalances.includes(focus))liquidity();else growth()}
 else ({conversion:cash,margins,liquidity,downside,growth}[focus]||(()=>{say(true,state('revenue'));say(bridge.text,bridge.text);say(true,state('net'));liquidity()}))()
 return out.filter(Boolean)
}
// What the figures cannot settle, or which input is missing.
function finLimit(data,interval,row,focus='overview'){
 const prior=finPrior(data,interval,row),get=k=>finCompare(data,interval,row,k,prior),keys=finNames[focus]?[focus]:finFocus[focus]||finFocus.overview
 const gaps=keys.map(get).filter(c=>c.now===undefined).map(c=>c.name)
 if(!prior)return 'No comparable period one year earlier is saved, so these figures show no trend.'
 if(gaps.length)return finList(gaps.slice(0,3).map((n,i)=>i?n[0].toLowerCase()+n.slice(1):n))+(gaps.length>1?' are':' is')+' not available in the saved filings for this period.'
 if(focus==='liquidity'||finBalances.includes(focus))return 'These balances describe '+row.end+' only. Long-term debt excludes short-term borrowing, leases and undrawn credit.'
 if(interval==='quarter')return 'One quarter can reflect seasonality or payment timing. The statements do not give the business reason.'
 return 'The statements show what changed. They do not give the business reason.'
}
// Questions offered for a period. A question that assumes something appears only while that is true.
function finActions(data,interval,row){
 const prior=finPrior(data,interval,row),get=k=>finCompare(data,interval,row,k,prior),net=get('net'),ocf=get('ocf'),fcf=get('fcf'),out=[],add=(id,focus,label)=>out.push({id,focus,label})
 const moved=c=>c.change>0?'rise':'fall',split=(a,b)=>Number.isFinite(a.change)&&Number.isFinite(b.change)&&a.change*b.change<0
 const profit=net.now>0&&net.was>0
 if(profit&&split(net,fcf))add('profit-cash','conversion','Why did profit '+moved(net)+' while free cash flow '+(fcf.change>0?'rose':'fell')+'?')
 else if(profit&&split(net,ocf))add('profit-cash','conversion','Why did profit '+moved(net)+' while operating cash flow '+(ocf.change>0?'rose':'fell')+'?')
 else if(Number.isFinite(net.now)&&Number.isFinite(ocf.now))add('conversion','conversion',net.now>0?'Is profit turning into cash?':'How much cash do operations use?')
 const margin=['operatingMargin','netMargin','grossMargin'].map(get).filter(c=>Math.abs(c.change)>=.5).sort((a,b)=>Math.abs(b.change)-Math.abs(a.change))[0]
 if(margin)add('margins','margins','What changed as '+margin.name.toLowerCase()+' '+finMoved(margin)+' '+Math.abs(margin.change).toFixed(1)+' points?')
 else if(Number.isFinite(get('netMargin').now))add('margins','margins','How profitable is each dollar of revenue?')
 if(Number.isFinite(get('cash').now))add('liquidity','liquidity','How much financial flexibility does it have?')
 add('downside','downside','What could undermine this reading?')
 return out
}
if(typeof module!=='undefined')module.exports={finNames,finBalances,finIntervals,finUnit,finPeriodName,finAmount,finPrior,finCompare,finDelta,finChange,finCashBridge,finReadings,finObservations,finLimit,finActions,finFocus,finRatio}
