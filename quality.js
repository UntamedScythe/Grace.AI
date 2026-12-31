// The score uses observations only. A null grade never turns into a zero.
function qualityReport(data,interval,row){
 const rows=data[interval],years=[row]
 for(let i=1;i<=3;i++){
  const prev=years.at(-1)
  years.push(prev&&rows.find(x=>Date.parse(prev.start)-Date.parse(x.end)===86400000))
 }
 const v=(key,i=0)=>years[i]?.d[key]?.v
 const pct=n=>Number.isFinite(n)?n.toFixed(1)+'%':'—'
 const pp=n=>Number.isFinite(n)?n.toFixed(1)+' pp':'—'
 // Changed revenue or spending definitions leave a check unscored.
 const same=(k,n=1)=>years.slice(0,n+1).every(y=>y?.d[k]?.basis===years[0]?.d[k]?.basis)
 const growth=k=>v(k,1)>0&&same(k)?100*(v(k)/v(k,1)-1):NaN
 const groups=[],reviews=[]
 function group(name){groups.push({name,tests:[]})}
 function add(label,value,grade,rule,keys,n=1){
  const inputs=years.slice(0,n).flatMap(y=>y?keys.split(' ').map(k=>({row:y,k})):[])
  const missing=inputs.length<n*keys.split(' ').length||inputs.some(x=>!Number.isFinite(x.row.d[x.k]?.v))||n>1&&!keys.split(' ').every(k=>same(k,n-1))
  groups.at(-1).tests.push({label,value:missing?'—':value,grade:missing?null:grade,rule,inputs})
 }
 function warn(label,value,rule,keys){
  reviews.push({label,value,rule,inputs:years.slice(0,2).filter(Boolean).flatMap(y=>keys.split(' ').map(k=>({row:y,k})))})
 }
 const sales=growth('revenue'),net=v('net'),ocf=v('ocf'),fcf=v('fcf')
 const delta=v('netMargin')-v('netMargin',1)
 const count=(k,n,fn)=>Array.from({length:n},(_,i)=>fn(v(k,i),v(k,i+1))).filter(Boolean).length
 const rises=count('revenue',3,(a,b)=>a>b)
 group('Revenue growth')
 add('Sales change',pct(sales),!Number.isFinite(sales)?null:sales>=10?2:sales>0?1:0,'2 points for growth of at least 10%, 1 for smaller gains. Requires positive prior sales.','revenue',2)
 add('Years of rising sales',rises+' of 3',rises===3?2:rises===2?1:0,'2 points for three increases, 1 for two. Requires four consecutive annual windows.','revenue',4)
 group('Profitability')
 add('Operating margin',pct(v('operatingMargin')),v('operatingMargin')>=10?2:v('operatingMargin')>0?1:0,'2 points at 10% or more, 1 above zero. Compare with industry norms.','operatingMargin')
 add('Net margin change',pp(delta),delta>=0?2:delta>=-2?1:0,'2 points for flat or rising margins, 1 for a decline of up to 2 percentage points.','netMargin',2)
 group('Cash generation')
 const conversion=net>0?ocf/net:NaN
 add('Operating cash / income',net>0?pct(100*conversion):'N/M',net>0?conversion>=1?2:conversion>=.75?1:0:null,'2 points at 100% or above, 1 at 75% or above. Losses and zero income have no meaningful conversion ratio.','ocf net')
 add('Free cash flow',fcf>0?'Positive':fcf===0?'Zero':'Negative',fcf>0?2:fcf===0?1:0,'Operating cash less capital spending. Select the figure to see which purchases it covers. Positive earns 2 points, zero earns 1. Check expansion spending.','fcf')
 group('Financial stability')
 const leverage=i=>v('assets',i)>0?100*v('debt',i)/v('assets',i):NaN
 const shift=leverage(0)-leverage(1)
 add('LT debt / assets change',pp(shift),!Number.isFinite(shift)?null:shift<=0?2:shift<=3?1:0,'Long-term debt including current portion. 2 points for flat or falling leverage, 1 for an increase up to 3 points. Excludes short-term borrowing.','debt assets',2)
 const ratio=v('due')>0?v('current')/v('due'):NaN
 add('Current ratio',Number.isFinite(ratio)?ratio.toFixed(2)+'×':'N/M',!Number.isFinite(ratio)?null:ratio>=1.5?2:ratio>=1?1:0,'Current assets divided by current liabilities. 2 points at 1.5× or above, 1 at 1× or above.','current due')
 group('Shareholder dilution')
 const shares=growth('shares')
 const split=data.qualitySplits?.some(d=>d>years[1]?.end&&d<=row.end)
 const filing=i=>data.refs?.[years[i]?.d.shares?.ids?.[0]]?.accn
 const unverified=!(filing(0)&&filing(0)===filing(1))&&!(data.splitCoverage?.through>=row.end)
 const uncertain=split||unverified||Math.abs(shares)>=50
 add('Share count change',uncertain?'Verify split':pct(shares),uncertain||!Number.isFinite(shares)?null:shares<=0?2:shares<=3?1:0,'Period-end common shares. 2 points for flat or falling counts, 1 for increases up to 3%. Known split periods, unverified split history and moves of 50% or more are excluded. Check acquisitions and issuance.','shares',2)
 const comp=v('revenue')>0?100*v('comp')/v('revenue'):NaN
 add('Stock compensation / sales',pct(comp),!Number.isFinite(comp)?null:comp<=3?2:comp<=8?1:0,'2 points up to 3%, 1 up to 8%. Compensation expense measures cost and may differ from actual shares issued.','comp revenue')
 group('Earnings consistency')
 const profits=count('net',3,n=>n>0),gains=count('net',3,(a,b)=>a>b)
 add('Profitable years',profits+' of 3',profits===3?2:profits===2?1:0,'2 points for three profitable periods, 1 for two.','net',3)
 add('Years of improving income',gains+' of 3',gains===3?2:gains===2?1:0,'2 points for three increases, 1 for two. Smaller losses count as improvements.','net',4)
 for(const [k,name] of [['receivables','Receivables'],['inventory','Inventory']]){
  const g=growth(k)
  if(Number.isFinite(sales)&&g-sales>10)warn(name+' outpaced sales',pp(g-sales),name+' grew '+pct(g)+' versus '+pct(sales)+' sales growth. Check collections or inventory turnover.',k+' revenue')
 }
 const avg=(v('assets')+v('assets',1))/2,accrual=avg>0?100*(net-ocf)/avg:NaN
 if(accrual>10)warn('Earnings exceed operating cash',pct(accrual),'Net income less operating cash exceeds 10% of average assets. Check working capital and noncash items.','net ocf assets')
 if(net>v('net',1)&&ocf<v('ocf',1))warn('Profit and cash diverged','Income up · cash down','Inspect the operating cash reconciliation and timing of payments.','net ocf')
 if(v('netMargin')-v('fcfMargin')>10)warn('Net margin exceeds FCF margin',pp(v('netMargin')-v('fcfMargin')),'A gap over 10 points can reflect heavy investment or weak cash conversion.','netMargin fcfMargin')
 if(growth('debt')>20&&growth('debt')>sales+10)warn('Long-term debt rose quickly',pct(growth('debt')),'Debt rose over 20% and outpaced sales growth by over 10 points. Check interest and maturities.','debt revenue')
 const tests=groups.flatMap(g=>g.tests),graded=tests.filter(t=>t.grade!==null)
 const points=list=>list.reduce((n,t)=>n+t.grade,0)
 for(const g of groups){
  const covered=g.tests.filter(t=>t.grade!==null)
  g.score=covered.length?points(covered)*5/covered.length:null
  g.count=covered.length
 }
 const usable=graded.length>=8&&groups.filter(g=>g.count).length>=5
 const score=usable?Math.round(points(graded)*50/graded.length):null
 const declining=['net','ocf','netMargin'].filter(k=>Number.isFinite(v(k))&&Number.isFinite(v(k,1))&&same(k)&&v(k)<v(k,1))
 const concerns=tests.filter(t=>t.grade===0)
 return {groups,score,declining,covered:graded.length,reviews,concerns,end:row.end,interval}
}
function recentSales(data,now=Date.now()){
 return (data.insiderSample?.rows||[]).filter(r=>r.ticker===data.ticker&&r.side==='Sell'&&r.form==='4'&&
  now>=Date.parse(r.filed)&&now>=Date.parse(r.date)&&now-Date.parse(r.date)<90*86400000&&/^https:\/\/www\.sec\.gov\/Archives\//.test(r.url))
}

// `pick` opens the same fiscal or trailing year when it is scored here. `ask` sends a question about the period on show.
function renderQuality(data,names,format,trace,pick,ask){
 const desk=$('qualityDesk'),root=$('qualityContent'),years=$('qualityYears')
 const periods=data.annual.slice(-5).map(row=>({row,interval:'annual'}))
 const tail=data.ttm.at(-1)
 if(tail&&(!periods.length||tail.end>periods.at(-1).row.end))periods.push({row:tail,interval:'ttm'})
 if(!periods.length)return
 desk.hidden=false;years.replaceChildren()
 const reports=periods.map(({row,interval})=>qualityReport(data,interval,row))
 const label=r=>(r.interval==='ttm'?'TTM ':'FY ')+r.end
 const points=n=>n===null?'—':String(n)
 const list=reports.map((r,i)=>{
  const b=act(label(r)+' · '+points(r.score),()=>select(i))
  b.title=r.covered+' of 12 checks available';years.append(b);return b
 })
 function select(i){
  const r=reports[i],latest=i===reports.length-1,total=r.concerns.length+r.reviews.length
  const score=r.score===null?'Limited coverage':r.score+'/100'
  $('qualityTitle').textContent='Earnings quality · '+score+' · '+label(r)+' · '+total+' checks to review'
  list.forEach((b,j)=>b.setAttribute('aria-pressed',j===i))
  root.replaceChildren()
  const intro=element('div'),rating=element('strong',score),copy=element('div')
  intro.className='qualityIntro'
  copy.append(element('b',r.covered+' of 12 checks scored · '+label(r)),element('div','Growth and business quality screen using SEC figures. Select a category for its rules and filing links.'))
  intro.append(rating,copy);root.append(intro)
  if(!latest||Date.now()-Date.parse(r.end)>(r.interval==='ttm'?180:500)*86400000)root.append(element('small','Historical period · check for newer results before relying on these figures.'))
  const grid=element('div');grid.className='qualityGrid'
  const audit=element('div');audit.hidden=true;audit.className='finDetail'
  function explain(container,t){
   const block=element('div');block.className='qualityTest'
   const amount=t.grade===undefined?'Review':t.grade===null?'Unscored':t.grade+'/2'
   block.append(element('b',t.label+' · '+t.value+' · '+amount),element('small',t.rule))
   for(const input of t.inputs){
    const {row,k}=input,cell=row.d[k]
    const b=act(row.end+' · '+names[k]+' '+format(cell?.v,k),()=>{
     audit.hidden=false
     trace({...row,interval:r.interval},k,true,audit)
    })
    b.disabled=!cell;block.append(b)
   }
   container.append(block)
  }
  for(const g of r.groups){
   const box=element('details'),head=element('summary')
   const line=element('div'),bar=element('div')
   line.className='line';line.append(element('span',g.name),element('strong',g.score===null?'—':g.score+'/10'+(g.count<2?' · partial':'')))
   bar.className='qualityBar';bar.style.setProperty('--amount',(g.score??0)*10+'%')
   bar.style.setProperty('--tone',g.score>=7.5?'#62dbb8':g.score>=5?'#e6b361':'#fe8e86')
   head.append(line,bar,element('small',g.tests.map(t=>t.label+' '+t.value).join(' · ')+' · '+g.count+'/2 scored'))
   box.append(head);for(const t of g.tests)explain(box,t)
   grid.append(box)
  }
  root.append(grid)
  if(total)root.append(element('small','Review first · '+[...r.reviews,...r.concerns].slice(0,4).map(t=>t.label+' ('+t.value+')').join(' · ')))
  const review=element('details');review.className='qualityReview'
  review.append(element('summary','Review · '+r.concerns.length+' zero-point checks · '+r.reviews.length+' additional warnings'))
  if(!total)review.append(element('small','No triggered concerns in the available checks. Missing data can conceal risks.'))
  for(const t of [...r.concerns,...r.reviews])explain(review,t)
  root.append(review,audit)
  const prev=periods[i].row,prior=data[r.interval].find(p=>Date.parse(prev.start)-Date.parse(p.end)===86400000)
  const watch=['inventory','receivables','assets','ocf','net','debt','revenue','netMargin','fcfMargin']
  const gaps=watch.filter(k=>!prev.d[k]||!prior?.d[k]).map(k=>names[k])
  if(gaps.length)root.append(element('small','Some additional comparisons unavailable · '+gaps.join(', ')))
  const sales=latest?recentSales(data):[],sample=data.insiderSample
  const overlap=latest&&sales.length&&r.declining.length
  if(latest){
   const note=element('div');note.className='qualityInsiders'
   note.append(element('b','Insider activity · unscored'),element('div',overlap?'Recent sales appear alongside weaker financials. Check each filing for context.':sales.length?'Recent sales in the saved sample.':sample?.updated?'No matching sales in the saved sample.':'No saved Form 4 sample.'))
   if(overlap)note.append(element('div','Lower year over year · '+r.declining.map(k=>names[k]).join(', ')))
   for(const s of sales.slice(0,5))note.append(filingLink(s.date+' · '+s.person+' · '+(s.shares?.toLocaleString()??'Unknown')+' shares',s.url))
   note.append(element('small','Limited SEC Form 4 sample'+(sample?.updated?' saved '+sample.updated.slice(0,10):'')+' · transactions in the last 90 days. Refresh Insiders in Disclosures and reopen the company. Sales alone do not establish motive.'))
   root.append(note)
  }
  const rules=element('details')
  rules.append(element('summary','How scoring works'),element('p','Each available check contributes 0, 1 or 2 points. The total is earned points divided by available points, scaled to 100. At least eight checks in five categories are required. Each category is scaled to 10 independently. Extra warnings never deduct points. Missing inputs and nonmeaningful ratios are unscored.'))
  rules.append(element('p','FY covers a fiscal year. TTM covers the trailing twelve months. A change of 1 pp means one percentage point. N/M means a ratio is not meaningful. These are screening thresholds chosen for Grace. They are not calibrated to returns or tailored to financial institutions and other specialized sectors. Compare periods with similar coverage. The latest comparable SEC figures can include restatements. TTM uses a trailing year and compares it with preceding nonoverlapping years. Share checks use available split records only.'))
  root.append(rules)
  $('qualityAsk').onclick=()=>{
   if(ask){ask({interval:r.interval,end:r.end},'Review the quality of these earnings. '+(total?'Checks flagged here are '+[...r.reviews,...r.concerns].slice(0,4).map(t=>t.label.toLowerCase()).join(', ')+'. ':'')+'What should I verify in the filing?');return}
   const summary=r.groups.flatMap(g=>g.tests.map(t=>t.label+' '+t.value+' '+(t.grade===null?'unscored':t.grade+'/2')))
   const warnings=r.reviews.map(t=>t.label+' '+t.value)
   researchDraft(data.ticker,'Review '+data.ticker+' earnings quality for '+label(r)+' from SEC statements. Screening score '+score+' with '+r.covered+'/12 checks. Prioritize concrete weaknesses, counterevidence and what to verify in filings. Distinguish missing figures from deterioration. No claims of fraud or motive. '+summary.join('; ')+'. Other flags '+(warnings.join('; ')||'none observed')+'. Coverage gaps '+gaps.join(', ')+(latest?' · Limited saved Form 4 sample, recent sell rows '+sales.length:''),'',true)
  }
 }
 const same=reports.findIndex(r=>r.interval===pick?.interval&&r.end===pick.end)
 select(same<0?reports.length-1:same)
 // A quarter is not scored, so the period on show is named instead of passed off as the one selected.
 if(pick&&same<0)root.prepend(element('small','Earnings quality needs a full year. This shows '+label(reports.at(-1))+', not the period selected above.'))
}
