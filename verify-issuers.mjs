// Invented SEC filings for the financial checks. No real company, price or person is described here.
const day=86400000,iso=t=>new Date(t).toISOString().slice(0,10),after=(date,n)=>iso(Date.parse(date)+n*day)
const incomeTags={revenue:'Revenues',cost:'CostOfRevenue',research:'ResearchAndDevelopmentExpense',admin:'SellingGeneralAndAdministrativeExpense',operating:'OperatingIncomeLoss',interest:'InterestExpense',tax:'IncomeTaxExpenseBenefit',net:'NetIncomeLoss'}
const cashTags={ocf:'NetCashProvidedByUsedInOperatingActivities',capex:'PaymentsToAcquirePropertyPlantAndEquipment',invest:'NetCashProvidedByUsedInInvestingActivities',buybacks:'PaymentsForRepurchaseOfCommonStock',comp:'ShareBasedCompensation'}
const pointTags={cash:'CashAndCashEquivalentsAtCarryingValue',securities:'ShortTermInvestments',receivables:'AccountsReceivableNetCurrent',inventory:'InventoryNet',current:'AssetsCurrent',ppe:'PropertyPlantAndEquipmentNet',assets:'Assets',payables:'AccountsPayableCurrent',due:'LiabilitiesCurrent',debtCurrent:'LongTermDebtCurrent',debtNon:'LongTermDebtNoncurrent',liabilities:'Liabilities',equity:'StockholdersEquity'}
export const quarterEnd=(year,q)=>year+['-03-31','-06-30','-09-30','-12-31'][q-1]
// `from` is the first fiscal year. Each list holds one amount in $ millions per quarter, oldest first. Cash flows are filed as year-to-date totals.
export function filing({cik,name,from,flows,points={},shares=10e6,skip=[]}){
 const gaap={},count=Math.max(...Object.values(flows).map(l=>l.length)),accn=n=>String(cik).padStart(10,'0')+'-26-'+String(n).padStart(6,'0')
 const add=(tag,unit,fact)=>((gaap[tag]??={units:{}}).units[unit]??=[]).push(fact)
 for(let i=0;i<count;i++){
  const year=from+Math.floor(i/4),q=i%4+1,end=quarterEnd(year,q),open=year+'-01-01',start=q===1?open:after(quarterEnd(year,q-1),1)
  if(skip.includes(end))continue
  const base={form:q===4?'10-K':'10-Q',filed:after(end,q===4?50:38),accn:accn(i+1)}
  const sum=list=>list.slice(i-q+1,i+1).reduce((a,b)=>a+b,0),M=n=>Math.round(n*1e6)
  for(const [group,cash] of [[incomeTags,false],[cashTags,true]])for(const [k,tag] of Object.entries(group)){
   if(!Number.isFinite(flows[k]?.[i]))continue
   if(!cash&&q<4||q===1)add(tag,'USD',{...base,start,end,val:M(flows[k][i])})
   if(q>1)add(tag,'USD',{...base,start:open,end,val:M(sum(flows[k]))})
  }
  if(Number.isFinite(flows.net?.[i])){
   const held=typeof shares==='function'?shares(i):shares,eps=n=>+(n*1e6/held).toFixed(4)
   if(q<4)add('EarningsPerShareDiluted','USD/shares',{...base,start,end,val:eps(flows.net[i])})
   if(q>1)add('EarningsPerShareDiluted','USD/shares',{...base,start:open,end,val:eps(sum(flows.net))})
   add('CommonStockSharesOutstanding','shares',{...base,end,val:held})
  }
  for(const [k,tag] of Object.entries(pointTags))if(Number.isFinite(points[k]?.[i]))add(tag,'USD',{...base,end,val:M(points[k][i])})
 }
 return {cik,entityName:name,facts:{'us-gaap':gaap}}
}
const ramp=(a,b,n)=>Array.from({length:n},(_,i)=>+(a+(b-a)*i/(n-1)).toFixed(1))
// The three issuers used by the tests. `last` is the newest full fiscal year. Three later quarters follow it.
export function issuers(last=2025){
 const from=last-3,n=19
 // AAA grows steadily and turns profit into cash.
 const aaa=filing({cik:101,name:'Aster Analog Inc',from,shares:50e6,flows:{revenue:ramp(200,344,n),cost:ramp(120,190,n),operating:ramp(30,62,n),interest:ramp(2,2,n),net:ramp(22,48,n),ocf:ramp(28,60,n),capex:ramp(8,12,n),comp:ramp(3,6,n),buybacks:ramp(0,4,n)},
  points:{cash:ramp(150,320,n),securities:ramp(60,120,n),receivables:ramp(70,100,n),inventory:ramp(80,100,n),current:ramp(380,670,n),assets:ramp(900,1400,n),due:ramp(180,240,n),debtCurrent:ramp(10,10,n),debtNon:ramp(190,140,n),liabilities:ramp(420,440,n),equity:ramp(480,960,n)}})
 // BBB has the brief's two years. Net income $10M to $14M, operating cash $16M to $15M and capital spending $4M to $8M.
 const bbb=filing({cik:102,name:'Birch Bearings Corp',from,flows:{
  revenue:[18,19,19,20, 23,24,26,27, 26,27,29,30, 32,34,35].reduce((a,b)=>[...a,b],[17,17,18,18]),cost:[11,11,11,11, 11,12,12,12, 14,14,15,15, 15,16,16,17, 18,19,19],
  operating:[1,1,1.2,1.2, 1.8,1.8,2,2, 2.5,3,3,3.5, 3.9,4,4.3,4.6, 5,5.2,5.6],interest:ramp(.4,.6,n),net:[.8,.8,1,1, 1.4,1.4,1.6,1.6, 2,2.5,2.5,3, 3,3.5,3.5,4, 4.2,4.4,4.6],
  ocf:[2,2,2,2, 3,3,3,3, 4,4,4,4, 3,4,4,4, 5,5,6],capex:[1,1,1,1, 1,1,1,1, 1,1,1,1, 2,2,2,2, 1.5,1.5,1.5],comp:ramp(.5,1,n)},
  points:{cash:ramp(20,38,n),securities:ramp(5,5,n),receivables:ramp(10,19,n),inventory:ramp(12,22,n),current:ramp(50,88,n),assets:ramp(120,190,n),due:ramp(26,44,n),debtCurrent:ramp(2,2,n),debtNon:ramp(28,38,n),liabilities:ramp(62,92,n),equity:ramp(58,98,n)}})
 // CCC loses money, does not report capital spending or debt, and is missing one quarter.
 const ccc=filing({cik:103,name:'Cinder Clinical Ltd',from:last-1,skip:[quarterEnd(last,2)],flows:{revenue:[2,2,2,3, 3,3,4,4, 4,5,5],operating:[-5,-5,-6,-6, -7,-7,-7,-8, -8,-7,-7],net:[-5,-5,-6,-6, -7,-7,-7,-8, -8,-7,-7],ocf:[-4,-4,-5,-5, -6,-6,-6,-7, -7,-6,-6]},
  points:{cash:ramp(90,30,11),assets:ramp(100,38,11),liabilities:ramp(10,14,11),equity:ramp(90,24,11)}})
 return {AAA:aaa,BBB:bbb,CCC:ccc}
}
export const directory=facts=>Object.fromEntries(Object.entries(facts).map(([ticker,f],i)=>[i,{cik_str:f.cik,ticker,title:f.entityName}]))
