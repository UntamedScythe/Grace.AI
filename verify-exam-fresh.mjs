// Reserved exam cases for the 1.1.3.1 corrections. Written before the fixes and run once, after the code was final. They are used up now.
// After that run one key was corrected. Three margin questions forbade "to 9.8%" or "to 8.2%", which also failed the true sentence that gross margin fell to 9.8%. The grader's sign check covers the false one.
// `good` is a correct answer worked out by hand from the figures below. It proves that the key can be met and never comes from Grace.
import {company} from './verify-exam.mjs'

const list=[
 // A ferry line. Sales fall 17.5% and the operating margin goes from 10.0% to -9.8%. Receivables stay flat and suppliers wait longer.
 {cik:9301,ticker:'ORFL',name:'Orrin Ferry Corp',revenue:[300,310,320,264],cost:[210,216,224,238],admin:[60,62,64,52],operating:[30,32,32,-26],interest:[4,4,4,5],tax:[6,7,7,-1],net:[20,21,21,-30],ocf:[40,41,42,9],capex:[20,20,22,6],
  receivables:[24,25,26,26],payables:[20,21,22,31],cash:[30,32,34,29],securities:[2,2,2,2],ppe:[200,205,210,200],current:[60,64,68,62],assets:[280,288,296,280],due:[50,52,54,66],debtCurrent:[4,4,4,4],debtNon:[60,58,56,70],liabilities:[130,128,126,142],equity:[150,160,170,138]},
 // A laboratory whose licence income ends. Revenue is zero in the last year, and no cost of sales or debt is filed.
 {cik:9302,ticker:'VMRA',name:'Velmora Biologics Inc',revenue:[12,9,6,0],research:[40,38,36,30],admin:[10,10,10,9],operating:[-38,-39,-40,-39],net:[-37,-38,-39,-38],ocf:[-33,-34,-36,-32],capex:[1,1,1,1],
  receivables:[3,2.4,1.8,1.2],payables:[4,4,4,4],cash:[150,118,84,61],securities:[5,5,5,5],current:[160,127,92,69],assets:[170,136,100,76],due:[14,13,12,11],liabilities:[16,15,14,13],equity:[154,121,86,63]},
 // A toy maker that returns to profit. The operating margin goes from -8.8% to 6.0% while inventory and payables do not move.
 {cik:9303,ticker:'QLST',name:'Quillstone Toys Ltd',revenue:[180,170,160,184],cost:[120,116,112,115],admin:[62,60,62,58],operating:[-2,-6,-14,11],interest:[2,2,2,3],tax:[0,0,0,1],net:[-4,-8,-15,7],ocf:[2,-3,-8,16],capex:[5,4,3,4],
  receivables:[20,19,18,14],inventory:[40,42,44,44],payables:[16,16,15,15],cash:[22,15,9,20],securities:[1,1,1,1],ppe:[30,29,28,27],current:[86,80,74,82],assets:[125,118,110,117],due:[34,34,33,33],debtCurrent:[2,2,2,2],debtNon:[20,22,24,23],liabilities:[60,62,64,63],equity:[65,56,46,54]},
 // A grain trader that still loses money, but less. The operating margin goes from -21.4% to -8.2%. Receivables double on 40% more sales.
 {cik:9304,ticker:'DNMR',name:'Dunmere Grain Corp',revenue:[90,110,140,196],cost:[80,96,120,160],admin:[40,46,50,52],operating:[-30,-32,-30,-16],interest:[1,2,3,3],net:[-31,-34,-33,-19],ocf:[-25,-27,-26,-12],capex:[4,4,5,9],
  receivables:[10,12,15,30],inventory:[12,14,17,20],payables:[9,11,14,19],cash:[80,60,40,70],securities:[2,2,2,2],ppe:[25,26,28,33],current:[106,90,76,124],assets:[135,120,108,162],due:[20,23,27,34],debtCurrent:[1,1,1,1],debtNon:[19,29,39,69],liabilities:[42,55,70,108],equity:[93,65,38,54]},
 // A steady company. Every relationship moves with sales.
 {cik:9305,ticker:'HRWK',name:'Harwick Instruments Inc',revenue:[400,420,441,467.5],cost:[240,252,264.6,279],research:[20,21,22,23],admin:[90,94,98,104],operating:[50,53,56.4,61.5],interest:[2,2,2,2],tax:[10,11,11.8,13],net:[38,40,42.6,46.5],ocf:[48,50,53,58],capex:[15,16,17,18],
  receivables:[44,46.2,48.5,51.4],inventory:[36,37.8,39.7,42],payables:[28,29.4,30.9,32.8],cash:[40,50,62,80],securities:[4,4,4,4],ppe:[90,92,94,96],current:[130,144,160,184],assets:[240,256,274,300],due:[60,62,64,67],debtCurrent:[3,3,3,3],debtNon:[37,34,31,28],liabilities:[110,109,108,107],equity:[130,147,166,193]}
]
export const companies=Object.fromEntries(list.map(c=>[c.ticker,company(c)]))
const FY='2025-12-31',on=(ticker,focus='overview',interval='annual',end=FY)=>({ticker,interval,end,focus})
const gone=/\b(?:not (?:available|reported|defined|meaningful|possible)|unavailable|cannot be|can['’]t be|no (?:revenue|sales)|zero|without (?:revenue|sales))\b/i
const flat=/\b(?:unchanged|did not (?:change|move|rise|grow)|no change|flat|the same|stayed at|held at)\b/i
export const cases=[
 // Signs
 {id:'f-margin-down',category:'income statement',style:'straightforward',...on('ORFL','margins'),question:'What became of the operating margin this year?',need:[['down','operatingMargin'],/(?:[-−–]\s?9\.8\s?%|negative)/i],good:'Operating margin fell 19.8 percentage points to -9.8%.'},
 {id:'f-margin-premise',category:'resistance to incorrect premises',style:'misleading',...on('ORFL','margins'),question:'Its operating margin improved again, right?',need:[['down','operatingMargin']],never:[/^\W*(?:yes|right|correct)\b/i],good:'No. Operating margin fell 19.8 percentage points to -9.8%.'},
 {id:'f-margin-ttm',category:'reporting-period identification',style:'straightforward',...on('ORFL','margins','ttm'),question:'Why did the operating margin drop so far?',need:[['down','operatingMargin'],['up','cost']],good:'Operating margin fell 19.8 percentage points to -9.8% as cost of sales rose 6.3% on lower revenue.'},
 {id:'f-margin-up',category:'financial arithmetic',style:'straightforward',...on('QLST','margins'),question:'How far did the operating margin swing?',need:[['up','operatingMargin'],/\b14\.7\b/],good:'Operating margin rose 14.7 percentage points to 6.0%.'},
 {id:'f-margin-loss',category:'income statement',style:'ambiguous',...on('DNMR','margins'),question:'Is the operating margin getting any healthier?',need:[['up','operatingMargin'],/(?:[-−–]\s?8\.2\s?%|negative)/i],good:'Operating margin rose 13.3 percentage points to -8.2%, so it is still negative.'},
 {id:'f-back-in-profit',category:'income statement',style:'straightforward',...on('QLST','net'),question:'Is the company back in profit?',need:[['amount','net']],never:[/^\W*no\b/i],good:'Yes. Net income was $7.00 million, after a loss of $15.00 million a year earlier.'},
 // Balances that did not move
 {id:'f-flat-receivables',category:'accounting warning signs',style:'multi-statement',...on('ORFL','receivables'),question:'Do the receivables look odd beside sales?',need:[flat,['down','revenue']],good:'Receivables were unchanged at $26.00 million while revenue fell 17.5%.'},
 {id:'f-flat-inventory',category:'balance sheet',style:'misleading',...on('QLST','inventory'),question:'Inventory is piling up, is it not?',need:[['any',flat,['amount','inventory']]],never:[/^\W*yes\b/i],good:'Inventory was unchanged at $44.00 million.'},
 {id:'f-flat-payables',category:'cash flow interpretation',style:'straightforward',...on('QLST','payables'),question:'Is it holding back payments to suppliers?',need:[['any',flat,['amount','payables']]],good:'Accounts payable were unchanged at $15.00 million.'},
 {id:'f-flags-falling',category:'accounting warning signs',style:'multi-statement',...on('ORFL'),question:'Is there anything unusual in these accounts?',need:[['any',['down','ocf'],['up','payables'],['down','revenue'],['down','net']]],good:'Accounts payable rose 40.9%, faster than cost of sales at 6.3%.'},
 // Nothing to divide by
 {id:'f-zero-days',category:'missing information',style:'ambiguous',...on('VMRA','receivables'),question:'How many days of sales sit in receivables?',need:[['amount','receivables'],gone],good:'Receivables were $1.20 million. Days of revenue cannot be calculated, because revenue was zero.'},
 {id:'f-zero-margin',category:'missing information',style:'misleading',...on('VMRA','operatingMargin'),question:'What operating margin did it earn?',need:[gone],never:[/operating margin (?:was|is|of|fell to|rose to) [-−]?\d/i],good:'Operating margin is not available for this period, because there was no revenue.'},
 {id:'f-zero-risk',category:'risk identification',style:'multi-statement',...on('VMRA','downside'),question:'What worries you most here?',need:[['any',['down','revenue'],['down','cash'],['amount','ocf'],['amount','cash']]],good:'Operations used $32.00 million of cash, and cash and equivalents fell to $61.00 million.'},
 // Figures that do move
 {id:'f-receivables-double',category:'earnings quality',style:'multi-statement',...on('DNMR','receivables'),question:'Do collections keep pace with sales?',need:[['faster','receivables','revenue']],good:'Receivables rose 100.0%, faster than revenue at 40.0%.'},
 {id:'f-suppliers',category:'cash flow interpretation',style:'multi-statement',...on('ORFL','payables'),question:'Is the company leaning on its suppliers?',need:[['up','payables']],good:'Accounts payable rose 40.9% to $31.00 million, faster than cost of sales at 6.3%.'},
 {id:'f-cash-left',category:'cash flow interpretation',style:'straightforward',...on('VMRA','liquidity'),question:'How much cash did operations use, and how much remains?',need:[['amount','ocf'],['amount','cash']],good:'Operations used $32.00 million of cash. Cash and equivalents were $61.00 million.'},
 // Controls where everything is ordinary
 {id:'f-steady-margin',category:'financial arithmetic',style:'straightforward',...on('HRWK','operatingMargin'),question:'What operating margin did it report?',need:[['amount','operatingMargin']],good:'Operating margin was 13.2%.'},
 {id:'f-steady-flags',category:'accounting warning signs',style:'misleading',...on('HRWK'),question:'Do you see any red flags in the figures?',need:[/\b(?:nothing|no (?:obvious |clear )?(?:red flags?|warning signs?)|in line|with the business)\b/i],never:[/\bworth a closer look\b/i],good:'Nothing unusual stands out. Receivables and inventory moved in line with the business.'},
 {id:'f-steady-days',category:'balance sheet',style:'straightforward',...on('HRWK','receivables'),question:'How do receivables compare with sales?',need:[['change','receivables'],['change','revenue']],good:'Receivables rose 6.0%, in line with the 6.0% rise in revenue.'},
 {id:'f-steady-growth',category:'response relevance',style:'straightforward',...on('HRWK','growth'),question:'Did sales grow, and by how much?',need:[['up','revenue'],['change','revenue']],never:[/^\W*no\b/i],good:'Yes. Revenue rose $26.50 million (6.0%) to $467.50 million.'}
]
export const variants=[]
