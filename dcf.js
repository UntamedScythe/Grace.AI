const dcfDefaults={years:5,rate:10,terminal:2,buffer:25,bear:0,base:7,bull:14}
function cashValue(cash,growth,{years,rate,terminal}){
 if(![cash,growth,rate,terminal].every(Number.isFinite)||cash<=0||growth<=-100||rate<=terminal||rate<=0||terminal<=-100||![5,10].includes(years))return null
 const path=[]
 let flow=cash,pv=0
 for(let year=1;year<=years;year++){
  flow*=1+growth/100
  const discounted=flow/(1+rate/100)**year
  path.push({flow,discounted})
  pv+=discounted
 }
 const tail=flow*(1+terminal/100)/((rate-terminal)/100)/(1+rate/100)**years
 return Number.isFinite(pv+tail)&&pv+tail>0?{path,pv,tail,value:pv+tail}:null
}
function impliedGrowth(cash,price,settings){
 let lo=-99,hi=200
 if(!Number.isFinite(price)||price<=0)return null
 const at=g=>cashValue(cash,g,settings)?.value
 if(!(at(lo)<=price&&price<=at(hi)))return null
 for(let i=0;i<60;i++){
  const mid=(hi+lo)/2
  if(at(mid)<price)lo=mid
  else hi=mid
 }
 return (hi+lo)/2
}
function dcfInputs(data,quote,now=Date.now()){
 const annual=data.annual.at(-1),ttm=data.ttm.at(-1)
 const row=ttm&&(!annual||ttm.end>=annual.end)?ttm:annual
 const split=data.qualitySplits?.some(date=>date>row?.end)
 const unverified=!(data.splitCoverage?.through>=(quote.date||row?.end))
 const fcf=row?.d.fcf?.v,shares=row?.d.shares?.v
 const reported=Number.isFinite(fcf)&&shares>0?fcf/shares:null
 const age=date=>(now-Date.parse(date))/86400000
 const stale=!(age(row?.end)>=0&&age(row?.end)<=(row===ttm?190:500))
 const price=quote.price>0&&age(quote.date)>=0&&age(quote.date)<=7&&(!row||quote.date>=row.end)?quote.price:null
 return {row,interval:row===ttm?'ttm':'annual',reported,split,unverified,stale,price,cash:!split&&!unverified&&!stale&&reported>0?reported:null}
}
function renderDCF(data,names,format,trace){
 const desk=$('dcfDesk'),facts=$('dcfFacts'),root=$('dcfResults'),notice=$('dcfNotice'),audit=$('dcfTrace')
 const quote=valuation(data),source=dcfInputs(data,quote),{row,interval}=source
 const key='dcf.'+data.ticker,saved=savedJSON(key,null)
 const input=k=>$('dcf'+k[0].toUpperCase()+k.slice(1))
 const money=n=>Number.isFinite(n)?'$'+n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:Math.abs(n)<1?4:2}):'—'
 const percent=n=>Number.isFinite(n)?n.toFixed(1)+'%':'—'
 const fields=Object.keys(dcfDefaults)
 desk.dataset.ticker=data.ticker;desk.hidden=false;audit.hidden=true;facts.replaceChildren()
 facts.append(element('b',data.ticker+' · '+(row?interval.toUpperCase()+' ending '+row.end:'Annual cash flow unavailable')))
 for(const k of ['ocf','capex','fcf','shares']){
  const cell=row?.d[k]
  const b=act(names[k]+' '+format(cell?.v,k),()=>{audit.hidden=false;trace({...row,interval},k,true,audit)})
  b.disabled=!cell;facts.append(b)
 }
 if(quote.price>0)facts.append(filingLink('Yahoo '+money(quote.price)+' · '+quote.date,'https://finance.yahoo.com/quote/'+data.ticker+'/history/'))
 input('cash').placeholder=source.reported==null||source.split||source.unverified?'Enter assumption':money(source.reported)
 input('price').placeholder=source.price?money(source.price):'Enter assumption'
 function populate(options){
  for(const k of fields)input(k).value=options[k]
  input('cash').value=input('price').value=''
 }
 populate(saved||dcfDefaults)
 $('dcfSaved').textContent=saved?'Saved rates · '+data.ticker:'Illustrative rates'
 function update(){
  const cfg=Object.fromEntries(fields.map(k=>[k,input(k).value===''?NaN:Number(input(k).value)]))
  const manual=k=>input(k).value!==''
  const cash=manual('cash')?input('cash').valueAsNumber:source.cash
  const price=manual('price')?input('price').valueAsNumber:source.price
  root.replaceChildren();notice.textContent=''
  $('dcfAsk').disabled=true;$('dcfSave').disabled=true
  if([...fields,'cash','price'].some(k=>!input(k).validity.valid)||!Object.values(cfg).every(Number.isFinite)){
   notice.textContent='Complete all rates within the input limits. Growth −80 to 100%, return 1 to 50%, terminal −5 to 6%, safety 0 to 90%.';return
  }
  if(cfg.rate<=cfg.terminal){notice.textContent='Required return must exceed terminal growth.';return}
  if(cfg.bear>cfg.base||cfg.base>cfg.bull){notice.textContent='Order growth rates from bear through base to bull.';return}
  if(manual('cash')&&!(cash>0&&cash<=1e9)||manual('price')&&!(price>0&&price<=1e9)){notice.textContent='Enter positive per-share amounts up to $1 billion or clear the override.';return}
  $('dcfSave').disabled=false
  $('dcfSave').onclick=async()=>{
   storeJSON(key,cfg)
   try{await flushPrefs();if($('dcfDesk').dataset.ticker===data.ticker)$('dcfSaved').textContent='Rates saved for '+data.ticker+' · overrides excluded'}
   catch{if($('dcfDesk').dataset.ticker===data.ticker)$('dcfSaved').textContent='Rates could not be saved. Check sync status.'}
  }
  const notes=[]
  if(source.split)notes.push('A split follows the share date. Verify per-share values.')
  else if(source.unverified&&row)notes.push('Split history is not verified through the price date. Refresh SEC with online data enabled.')
  if(source.stale&&row)notes.push('Financial period is stale.')
  if(source.reported===null)notes.push('Comparable FCF or share count missing.')
  else if(source.reported<=0)notes.push('Reported FCF per share is '+money(source.reported)+'.')
  if(manual('cash'))notes.push('Hypothetical starting cash flow overrides reported data.')
  if(manual('price'))notes.push('Using a hypothetical reference price.')
  else if(!price)notes.push('Quote missing, older than seven days or earlier than the financial period. Enter a price to compare.')
  if(!cash)notes.push('Enter positive hypothetical FCF per share for a turnaround scenario. No automatic fair value.')
  if(cfg.rate-cfg.terminal<2)notes.push('Very small discount spread. Terminal value is highly sensitive.')
  notice.textContent=notes.join(' ')
  const reverse=element('div');reverse.className='dcfReverse'
  const required=price?price/cashValue(1,cfg.base,cfg).value:null
  const implied=impliedGrowth(cash,price,cfg)
  if(price){
   if(cash)reverse.append(element('strong',implied===null?'Outside −99% to 200% search range':percent(implied)+' implied annual growth'),element('span',' over '+cfg.years+' years at '+money(price)+' per share. '))
   reverse.append(element('span','At '+percent(cfg.base)+' growth the model needs '+money(required)+' starting FCF per share.'))
   root.append(reverse)
  }
  const results=[]
  if(cash){
   const grid=element('div');grid.className='dcfGrid'
   const cases=['bear','base','bull'].map(k=>({k,...cashValue(cash,cfg[k],cfg)}))
   const scale=Math.max(price||0,...cases.map(c=>c.value))
   for(const c of cases){
    const {k,value,pv,tail}=c
    const card=element('div'),bar=element('div')
    card.className='dcfCase '+k;bar.className='dcfBar'
    bar.style.setProperty('--pv',100*pv/scale+'%');bar.style.setProperty('--total',100*value/scale+'%')
    if(price){const marker=element('i');marker.style.left=100*price/scale+'%';bar.append(marker)}
    const margin=price?100*(1-price/value):null,gap=price?100*(value/price-1):null
    const buffered=value*(1-cfg.buffer/100)
    card.append(element('small',k.toUpperCase()+' · '+percent(cfg[k])+' growth'),element('strong',money(value)),bar,
     element('div','Gap to value '+percent(gap)),element('div',margin<0?'Price premium over value '+percent(-margin):'Margin of safety '+percent(margin)),element('div','At '+percent(cfg.buffer)+' safety · '+money(buffered)),
     element('small','Terminal share '+percent(100*tail/value)))
    grid.append(card)
    results.push(k+' '+money(value)+' · terminal '+percent(100*tail/value)+' · buffered '+money(buffered))
   }
   root.append(grid,element('small','Per share · solid bar = discounted forecast, shaded = discounted terminal value'+(price?', white line = reference price.':'.')))
   if(cases[1].tail/cases[1].value>.75)root.append(element('p','Over 75% of the base value depends on cash flows after the forecast. Test the terminal assumptions.'))
   const details=element('details'),wrap=element('div'),table=element('table')
   wrap.className='finNumbers';wrap.append(table)
   const line=(name,vals)=>{const tr=table.insertRow();tr.append(element('th',name));for(const x of vals)tr.insertCell().textContent=x}
   line('FCF / share',['Bear','Base','Bull'])
   for(let i=0;i<cfg.years;i++)line('Year '+(i+1),cases.map(c=>money(c.path[i].flow)))
   line('Forecast PV',cases.map(c=>money(c.pv)))
   line('Terminal PV',cases.map(c=>money(c.tail)))
   details.append(element('summary','Year-by-year cash flows and present values'),wrap)
   root.append(details)
   const sensitivity=element('details'),matrix=element('table'),box=element('div')
   box.className='finNumbers';box.append(matrix)
   sensitivity.append(element('summary','Sensitivity · annual growth vs required return'),box)
   const steps=[-2,-1,0,1,2],head=matrix.insertRow()
   head.append(element('th','Growth ↓ / Return →'))
   for(const d of steps)head.append(element('th',percent(cfg.rate+d)))
   for(const g of steps){
    const tr=matrix.insertRow();tr.append(element('th',percent(cfg.base+g*2)))
    for(const d of steps){
     const td=tr.insertCell()
     td.textContent=money(cashValue(cash,cfg.base+g*2,{...cfg,rate:cfg.rate+d})?.value)
     if(!d&&!g)td.className='dcfCenter'
    }
   }
   root.append(sensitivity)
  }
  $('dcfAsk').disabled=false
  $('dcfAsk').onclick=()=>researchDraft(data.ticker,'Challenge my illustrative equity DCF for '+data.ticker+'. SEC '+(row?.end||'period unavailable')+', reported FCF/share '+money(source.reported)+', modeled starting FCF/share '+money(cash)+' and reference price '+money(price)+(manual('price')?' override':' Yahoo '+(quote.date||'unavailable'))+'. Assumptions (% except years) '+JSON.stringify(cfg)+'. OCF less capex, flat shares and zero net borrowing. '+results.join('; ')+'. '+reverse.textContent+' '+notice.textContent+' Explain fragile assumptions, dilution risk, and what would need to change. Do not infer a fair value from nonpositive cash flow.','',true)
 }
 for(const k of [...fields,'cash','price'])input(k).oninput=()=>{$('dcfSaved').textContent='Editing · '+data.ticker;update()}
 $('dcfReset').onclick=()=>{prefs.removeItem('grace.'+key);populate(dcfDefaults);$('dcfSaved').textContent='Illustrative rates';update()}
 update()
}
// The page loads this as a plain script. Node reads the arithmetic for lessons and tests.
if(typeof module!=='undefined')module.exports={cashValue,impliedGrowth,dcfInputs,dcfDefaults}
