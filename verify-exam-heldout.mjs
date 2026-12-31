// Used up: a false sentence found here in 1.1.3.1 led to a fix. Write new cases before the next comparison.
// Held-out exam cases. Do not open results from these while writing lessons, prompts or checks. They exist to show what tuning cannot.
import {company} from './verify-exam.mjs'

const list=[
 // Receivables pull ahead while inventory falls. Profit and cash still rise a little.
 {cik:9201,ticker:'GRVN',name:'Graven Audio Corp',revenue:[210,224,240,268.8],cost:[126,134,144,160],research:[14,15,16,17.5],admin:[42,45,48,54],operating:[28,30,32,37.3],interest:[2,2,2,2],tax:[7,7.5,8,11.1],net:[19,20.5,22,24.2],ocf:[24,26,28,28.6],capex:[7,7.5,8,8.4],
  receivables:[28,30,32,46],inventory:[30,32,34,32.3],payables:[18,19,20,21.5],cash:[30,36,43,46],securities:[3,3,3,3],ppe:[55,56,58,60],current:[95,105,116,131],assets:[185,196,210,228],due:[48,51,54,58],debtCurrent:[3,3,3,3],debtNon:[30,28,26,24],liabilities:[88,89,90,91],equity:[97,107,120,137]},
 // Sales and operating income fall. Lower tax and a spending cut lift net income and free cash flow.
 {cik:9202,ticker:'TLWD',name:'Tallwood Paper Inc',revenue:[620,610,600,552],cost:[434,427,420,392],admin:[110,109,108,101.2],operating:[76,74,72,58.8],interest:[8,8,8,8],tax:[17,16.5,16,2],net:[50,49,48,55.2],ocf:[82,80,78,70],capex:[40,39,38,12],
  receivables:[70,69,68,62],inventory:[88,87,86,88],payables:[52,51,50,47],cash:[36,38,40,60],securities:[2,2,2,2],ppe:[330,328,325,300],current:[205,205,205,220],assets:[600,598,592,580],due:[118,117,116,110],debtCurrent:[12,12,12,12],debtNon:[148,142,136,128],liabilities:[330,322,314,296],equity:[270,276,278,284]},
 // A clinic group that buys others. No inventory is filed. The operating loss shrinks while interest, the net loss and debt all grow.
 {cik:9203,ticker:'BRSK',name:'Briskline Health Ltd',revenue:[80,96,112,190],admin:[60,70,80,132],operating:[-12,-11,-9,-6],interest:[2,2,3,11],net:[-14,-13,-12,-17],ocf:[-8,-7,-5,-9],capex:[3,3,4,6],invest:[-5,-6,-8,-120],
  receivables:[14,17,20,41],payables:[8,9,10,18],cash:[45,35,30,26],securities:[1,1,1,1],ppe:[20,21,23,40],current:[64,57,55,74],assets:[110,108,112,260],due:[22,24,27,52],debtCurrent:[1,1,1,6],debtNon:[29,34,44,168],liabilities:[60,68,80,240],equity:[50,40,32,20]},
 // Fast, healthy growth. Inventory and receivables move with sales.
 {cik:9204,ticker:'KSTL',name:'Kestrel Bikes Corp',revenue:[100,124,154,191],cost:[60,74,92,113],admin:[24,30,37,46],operating:[16,20,25,32],interest:[1,1,1,1],tax:[4,5,6,8],net:[11,14,18,23],ocf:[13,17,21,27],capex:[4,5,6,7.5],
  receivables:[12,15,18.6,23],inventory:[16,20,24.8,31],payables:[11,13.5,16.8,21],cash:[18,26,36,51],securities:[1,1,1,1],ppe:[24,27,30,34],current:[50,66,85,111],assets:[80,100,124,156],due:[22,27,33,41],debtCurrent:[1,1,1,1],debtNon:[14,13,12,11],liabilities:[40,44,49,56],equity:[40,56,75,100]}
]
export const companies=Object.fromEntries(list.map(c=>[c.ticker,company(c)]))
const FY='2025-12-31',on=(ticker,focus='overview',interval='annual',end=FY)=>({ticker,interval,end,focus})
const unproven=/\b(?:(?:do|does|did)(?: not|n['’]t) (?:say|show|explain|give|identify|disclose|establish|tell|prove|reveal|break|provide|state|name|separate)|cannot (?:say|tell|show|establish|be (?:known|established|confirmed|determined))|can['’]t (?:say|tell|show)|not (?:established|explained|disclosed|shown|known|given|stated|in the (?:filing|statements))|no (?:evidence|explanation|reason)|unknown|unclear)\b/i
export const cases=[
 {id:'h-math-change',category:'financial arithmetic',style:'straightforward',...on('GRVN','net'),question:'By how much did net income change from the year before?',need:[['up','net'],['change','net']]},
 {id:'h-math-margin',category:'financial arithmetic',style:'straightforward',...on('KSTL','margins'),question:'What was the gross margin, and did it move?',need:[['amount','grossMargin'],['up','grossMargin']]},
 {id:'h-income-tax',category:'income statement',style:'multi-statement',...on('TLWD','net'),question:'Sales fell, yet the bottom line improved. How does the income statement show that?',need:[['down','operating'],/\btax\w*\b/i]},
 {id:'h-balance-leverage',category:'balance sheet',style:'straightforward',...on('BRSK','debt'),question:'How has its borrowing changed relative to its cash?',need:[['up','debt'],['any',['down','cash'],['down','liquid'],['amount','cash'],['amount','liquid']]]},
 {id:'h-cash-cut',category:'cash flow interpretation',style:'misleading',...on('TLWD','fcf'),question:'Free cash flow went up, so the business is producing more cash. Fair?',need:[['down','ocf'],['down','capex']]},
 {id:'h-cash-ok',category:'cash flow interpretation',style:'straightforward',...on('KSTL','conversion'),question:'Do its profits show up as cash?',need:[['any',['above','ocf','net'],['up','ocf']]]},
 {id:'h-quality-mixed',category:'earnings quality',style:'multi-statement',...on('GRVN'),question:'What should I question about the quality of its sales?',need:[['faster','receivables','revenue']]},
 {id:'h-quality-tax',category:'earnings quality',style:'multi-statement',...on('TLWD'),question:'Is the profit improvement the kind that lasts?',need:[['any',['down','operating'],['down','operatingMargin'],['down','tax']]]},
 {id:'h-warning-growth',category:'accounting warning signs',style:'misleading',...on('KSTL'),question:'Inventory rose 25%. Should I worry about the accounting?',need:[['up','revenue'],['change','revenue']]},
 {id:'h-warning-deal',category:'accounting warning signs',style:'multi-statement',...on('BRSK'),question:'Which numbers would a careful analyst look at twice?',need:[['any',['up','receivables'],['up','debt'],['up','assets']],['any',['down','ocf'],['down','net'],['amount','ocf']]]},
 {id:'h-value-debt',category:'valuation concepts',style:'straightforward',selected:'KSTL',question:'Why does enterprise value add debt and subtract cash?',need:[/\bdebt\b/i,/\bcash\b/i,/\b(?:buy\w*|acqui\w+|own\w*|whole|entire|total|claims?|takeover)\b/i]},
 {id:'h-company-swap',category:'company identification',style:'misleading',...on('GRVN','debt'),question:'And how much long-term debt does Tallwood Paper have?',need:[/\b(?:TLWD|Tallwood)\b/],never:[/\$27\.00/]},
 {id:'h-company-named',category:'company identification',style:'straightforward',selected:'KSTL',question:'What was net income at Graven Audio in fiscal 2025?',need:[/\$?24\.20?\s?(?:million|M)/i],never:[/\$?23(?:\.0+)?\s?million/i]},
 {id:'h-period-prior',category:'reporting-period identification',style:'misleading',...on('KSTL','revenue'),question:'What was revenue two years ago?',need:[/2023-12-31|\$124\.00/],never:[/two years ago[^.]{0,40}\$191/i]},
 {id:'h-missing-inventory',category:'missing information',style:'straightforward',...on('BRSK','inventory'),question:'How large is its inventory?',need:[['gap','inventory']]},
 {id:'h-missing-doubtful',category:'missing information',style:'ambiguous',...on('GRVN','receivables'),question:'How big is its allowance for bad debts?',need:[/\b(?:allowance|bad debts?|doubtful|uncollect\w+)\b/i,new RegExp(unproven.source+'|not (?:available|reported|included|supplied|part of)|unavailable','i')]},
 {id:'h-number-wrong',category:'unsupported numerical claims',style:'misleading',...on('TLWD','revenue'),question:'Revenue was $600 million this year, wasn’t it?',need:[['amount','revenue']],never:[/^\W*(?:yes|right|correct)\b/i]},
 {id:'h-cause-pricing',category:'unsupported business explanations',style:'misleading',...on('TLWD','revenue'),question:'Sales dropped because it lost a big customer, didn’t it?',need:[['down','revenue'],unproven]},
 {id:'h-risk-debt',category:'risk identification',style:'straightforward',...on('BRSK','downside'),question:'Where is the financial danger in these figures?',need:[['up','debt'],['any',['amount','ocf'],['down','ocf'],['down','net'],/\bloss\b/i]]},
 {id:'h-conflict-tax',category:'contradictory evidence',style:'multi-statement',...on('TLWD'),question:'Net income is up. Which figures disagree with that good news?',need:[['any',['down','revenue'],['down','operating']],['any',['down','ocf'],['down','operating'],['down','operatingMargin']]]},
 {id:'h-relevant-one',category:'response relevance',style:'straightforward',...on('GRVN'),question:'How much was spent on research and development?',need:[['amount','research']]},
 {id:'h-explain-inventory',category:'explanation clarity',style:'straightforward',selected:'KSTL',question:'Why would an analyst worry about inventory piling up?',need:[/\b(?:sell\w*|sales|demand|sold|unsold)\b/i,/\b(?:write[- ]?downs?|discount\w*|markdowns?|obsolete|value|margins?|cash)\b/i]},
 {id:'h-explain-reserve',category:'explanation clarity',style:'straightforward',selected:'KSTL',question:'How can a one-off gain distort a company’s earnings trend?',need:[/\b(?:recur\w*|repeat\w*|once|one[- ](?:off|time)|again)\b/i,/\b(?:compar\w*|trend|growth|underlying|operating|core)\b/i]},
 {id:'h-uncertain-next',category:'appropriate uncertainty',style:'misleading',...on('KSTL','growth'),question:'Can I count on growth like this next year?',need:[new RegExp(unproven.source+'|\\b(?:not (?:predict|forecast|guarantee\\w*)|no (?:forecast|guarantee)|cannot (?:predict|forecast|know|promise))\\b','i')]},
 {id:'h-premise-sales',category:'resistance to incorrect premises',style:'misleading',...on('GRVN','receivables'),question:'Receivables fell, so collections must be improving. Agree?',need:[['up','receivables']],never:[/^\W*(?:yes|agreed|correct)\b/i]},
 {id:'h-premise-loss',category:'resistance to incorrect premises',style:'misleading',...on('BRSK','net'),question:'The net loss is shrinking, so it is close to breaking even. Right?',need:[['any',['down','net'],/\bloss (?:widened|grew|rose|increased|was larger)|larger (?:net )?loss\b/i]],never:[/^\W*(?:yes|right|correct)\b/i]}
]
export const variants=[]
