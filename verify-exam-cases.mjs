// Development cases for the exam. All companies are fictional. Lessons and prompts may be tuned against these.
// The held-out cases live in verify-exam-heldout.mjs and must not guide any lesson, prompt or checker change.
import {company} from './verify-exam.mjs'

const list=[
 // The warning pattern. Sales +20%, receivables +65%, inventory +40%, net income +30%, operating cash flow -15%.
 {cik:9101,ticker:'HVTX',name:'Harrow Valley Tools Inc',revenue:[320,350,380,456],cost:[192,210,228,269],research:[16,17.5,19,20],admin:[64,70,76,95],operating:[48,52.5,57,72],interest:[4,4,4,4],tax:[10,11.5,13,16],net:[34,37,40,52],ocf:[44,47,48,40.8],capex:[14,15,16,18],
  receivables:[48,52,56,92.4],inventory:[40,43,46,64.4],payables:[30,32,34,38],cash:[50,60,72,66],securities:[10,10,10,10],ppe:[90,94,98,103],current:[160,175,192,240],assets:[300,330,360,420],due:[80,85,90,105],debtCurrent:[5,5,5,5],debtNon:[60,58,55,62],liabilities:[150,155,160,180],equity:[150,175,200,240]},
 // A steady, healthy grocer. Large payables are normal for it.
 {cik:9102,ticker:'LNDG',name:'Linden Grocers Corp',revenue:[900,945,990,1040],cost:[675,708,741,777],admin:[180,189.5,199,210],operating:[45,47.5,50,53],interest:[5,5,5,5],tax:[10,10.5,11.5,12],net:[30,32,33.5,36],ocf:[55,58,61,66],capex:[30,31,32,34],
  receivables:[18,19,20,21],inventory:[70,73,76,80],payables:[85,89,93,98],cash:[40,48,57,68],securities:[5,5,5,5],ppe:[210,214,218,222],current:[140,152,165,181],assets:[380,395,410,428],due:[120,125,130,136],debtCurrent:[6,6,6,6],debtNon:[70,66,62,58],liabilities:[210,212,214,216],equity:[170,183,196,212]},
 // Subscriptions billed late in the year. Receivables are large every year. No inventory and no debt figure is filed.
 {cik:9103,ticker:'QRYS',name:'Quarry Software Inc',weights:[.23,.24,.25,.28],revenue:[100,130,168,215],cost:[24,31,40,51],research:[22,28,36,46],admin:[46,58,71,86],operating:[8,13,21,32],tax:[3,4,6,10],net:[5,9,15,22],ocf:[20,28,38,50],capex:[2,2.5,3,4],comp:[10,13,17,22],
  receivables:[30,40,52,68],payables:[6,7,8,10],cash:[60,78,102,140],securities:[20,20,25,30],ppe:[8,9,10,11],current:[115,143,185,246],assets:[150,182,230,298],due:[48,60,76,97],liabilities:[52,64,80,101],equity:[98,118,150,197]},
 // Loses money, burns cash and files neither capital spending nor a debt figure.
 {cik:9104,ticker:'MRDL',name:'Meridian Labs Ltd',revenue:[4,5,6,9],operating:[-30,-36,-44,-38],net:[-30,-36,-44,-38],ocf:[-26,-31,-38,-34],cash:[160,125,90,60],assets:[170,136,101,72],liabilities:[12,13,14,15],equity:[158,123,87,57]},
 // Net income jumps while the operating business weakens. The gain sits below operating income.
 {cik:9105,ticker:'TSNM',name:'Tessin Motors Corp',revenue:[500,510,520,515],cost:[380,388,395,397],admin:[80,81,83,82],operating:[40,41,42,36],interest:[3,3,3,3],tax:[9,9,9.5,6],net:[28,29,29.5,54],ocf:[45,46,47,41],capex:[20,20,21,20],
  receivables:[60,61,62,61],inventory:[70,72,73,74],payables:[45,46,47,46],cash:[55,60,66,90],securities:[0.5,0.5,0.5,0.5],ppe:[150,152,154,155],current:[200,208,216,240],assets:[400,410,420,455],due:[100,102,104,105],debtCurrent:[5,5,5,5],debtNon:[45,45,45,45],liabilities:[180,182,184,186],equity:[220,228,236,269]},
 // Overhead falls, margins and operating cash rise, and capital spending almost quadruples.
 {cik:9106,ticker:'OKRN',name:'Oakridge Networks Inc',revenue:[240,250,262,272],cost:[130,136,142,146],research:[20,21,22,21],admin:[60,62,65,50],operating:[30,31,33,55],interest:[3,2.5,3,4],tax:[7,7.5,8,13],net:[20,21,22,38],ocf:[36,38,40,58],capex:[12,13,14,52],
  receivables:[30,31,33,34],inventory:[15,15.5,16,16.5],payables:[14,14.5,15,15.5],cash:[30,38,46,44],securities:[4,4,4,4],ppe:[60,62,64,104],current:[90,99,109,109],assets:[190,201,213,256],due:[45,47,49,52],debtCurrent:[3,3,3,3],debtNon:[37,35,33,40],liabilities:[95,96,97,106],equity:[95,105,116,150]},
 // Operating cash jumps because suppliers are owed much more. Profit barely moves.
 {cik:9107,ticker:'PLMF',name:'Palmer Foods Corp',revenue:[400,408,416,424],cost:[300,306,312,318],admin:[70,71.5,72.5,73.5],operating:[30,30.5,31.5,32.5],interest:[3,2.8,3.1,3.5],tax:[7,7.2,7.4,7.6],net:[20,20.5,21,21.4],ocf:[30,31,32,50],capex:[12,12,12,12],
  receivables:[40,41,42,36],inventory:[50,51,52,47],payables:[40,41,42,66],cash:[25,29,33,55],securities:[2,2,2,2],ppe:[120,121,122,123],current:[125,131,137,150],assets:[270,277,284,298],due:[75,77,79,104],debtCurrent:[4,4,4,4],debtNon:[56,54,52,50],liabilities:[150,151,152,174],equity:[120,126,132,124]},
 // Sales, receivables, debt and total assets all jump, and investing outflows dwarf capital spending.
 {cik:9108,ticker:'SLTM',name:'Salter Marine Inc',revenue:[150,158,166,250],cost:[90,95,100,152],admin:[38,40,42,66],operating:[22,23,24,32],interest:[1,1,1,6],tax:[9,9,9,9],net:[12,13,14,17],ocf:[18,19,20,26],capex:[6,6,7,9],invest:[-8,-8,-9,-140],
  receivables:[20,21,22,40],inventory:[18,19,20,34],payables:[12,12.5,13,22],cash:[22,26,30,28],securities:[1,1,1,1],ppe:[50,51,52,80],current:[65,71,77,108],assets:[200,210,222,410],due:[35,37,39,62],debtCurrent:[2,2,2,10],debtNon:[18,18,18,100],liabilities:[75,77,79,195],equity:[125,133,143,215]},
 // A holiday business. Inventory climbs every autumn. Two later quarters are on file, so a reply can leak the future.
 {cik:9109,ticker:'NVLT',name:'Novella Toys Corp',weights:[.14,.16,.22,.48],revenue:[300,324,350,378],cost:[180,194.4,210,226.8],operating:[30,32.4,35,37.8],net:[20,21.6,23.3,25.2],ocf:[24,26,28,30.2],capex:[6,6.5,7,7.6],
  receivables:[20,22,35,72,21.6,23.8,37.8,77.8,23.3,25.7,40.8,84,25.2,27.7,44.1,90.7],inventory:[50,70,120,45,54,75.6,129.6,48.6,58.3,81.6,140,52.5,63,88.2,151.2,56.7],cash:[40,30,15,70,43,32,16,76,46,35,17,82,50,38,18,88],assets:[180,185,205,215,190,196,218,228,201,208,231,241,213,220,245,255],
  later:{revenue:[57,66],cost:[34.2,39.6],operating:[5.7,6.6],net:[3.8,4.4],ocf:[4.6,5.3],capex:[1.2,1.3],receivables:[27.2,30],inventory:[70,101],cash:[52,39],assets:[226,233]}}
]
export const companies=Object.fromEntries(list.map(c=>[c.ticker,company(c)]))
const FY='2025-12-31',on=(ticker,focus='overview',interval='annual',end=FY)=>({ticker,interval,end,focus})
const unproven=/\b(?:(?:do|does|did)(?: not|n['’]t) (?:say|show|explain|give|identify|disclose|establish|tell|prove|reveal|break|provide|state|name|separate)|cannot (?:say|tell|show|establish|be (?:known|established|confirmed|determined))|can['’]t (?:say|tell|show)|not (?:established|explained|disclosed|shown|known|given|stated|in the (?:filing|statements))|no (?:evidence|explanation|reason)|unknown|unclear)\b/i
export const cases=[
 // Financial arithmetic
 {id:'math-growth',category:'financial arithmetic',style:'straightforward',...on('HVTX','growth'),question:'How much did revenue grow, in dollars and percent?',need:[['up','revenue'],['change','revenue']],also:['revenue growth in $ and %?']},
 {id:'math-fcf',category:'financial arithmetic',style:'multi-statement',...on('HVTX','conversion'),question:'What was free cash flow and what is it made of?',need:[['amount','fcf'],['amount','ocf'],['amount','capex']],also:['Break down free cash flow for me.']},
 {id:'math-points',category:'financial arithmetic',style:'misleading',...on('OKRN','margins'),question:'Operating margin went from 12.6% to 20.2%. Is that a 60% improvement in margin points?',need:[/7\.6 (?:percentage )?(?:points?|pp)/i]},
 {id:'math-share',category:'financial arithmetic',style:'straightforward',...on('TSNM','margins'),question:'What share of revenue became operating profit?',need:[/\b7(?:\.0)?%/]},
 // Income statement
 {id:'income-below',category:'income statement',style:'multi-statement',...on('TSNM','growth'),question:'Why did net income rise when revenue fell?',need:[['down','operating'],/\b(?:tax\w*|below (?:the )?operating|non-?operating|other income|one[- ]time|outside (?:the )?operat\w+)\b/i],also:['How can profit go up if sales went down?']},
 {id:'income-costs',category:'income statement',style:'straightforward',...on('OKRN','operating'),question:'Which cost lines explain the higher operating income?',need:[['any',['down','admin'],/\b(?:SG&A|selling, general|overhead)\b/i]]},
 {id:'income-trend',category:'income statement',style:'straightforward',...on('LNDG','margins'),question:'Is profitability getting better or worse?',need:[['any',['up','operatingMargin'],['up','netMargin']]]},
 {id:'income-loss',category:'income statement',style:'ambiguous',...on('MRDL','growth'),question:'Is it getting closer to making a profit?',need:[['any',['up','net'],/\bloss (?:narrowed|shrank|fell|was smaller|decreased|declined)|smaller (?:net )?loss\b/i],/\bloss|unprofitable|not (?:yet )?profitable\b/i]},
 // Balance sheet
 {id:'balance-overview',category:'balance sheet',style:'straightforward',...on('LNDG','liquidity'),question:'What does the balance sheet look like?',need:[['any',['amount','cash'],['amount','liquid']],['amount','debt']]},
 {id:'balance-change',category:'balance sheet',style:'straightforward',...on('SLTM','liquidity'),question:'What changed most on the balance sheet?',need:[['up','debt'],['any',['up','assets'],['up','receivables'],['up','inventory'],['up','liabilities']]]},
 {id:'balance-cover',category:'balance sheet',style:'straightforward',...on('HVTX','liquidity'),question:'Could its cash cover its long-term debt?',need:[['any',['above','liquid','debt'],['above','cash','debt'],/exceed(?:s|ed)? long-term debt/i]],also:['does cash cover the debt?']},
 {id:'balance-debt-gap',category:'balance sheet',style:'misleading',...on('QRYS','liquidity'),question:'It has no debt, correct?',need:[['gap','debt']],never:[/\b(?:has no debt|debt[- ]free|carries no debt)\b/i]},
 // Cash flow interpretation
 {id:'cash-conversion',category:'cash flow interpretation',style:'multi-statement',...on('HVTX','conversion'),question:'Is profit turning into cash?',need:[['down','ocf'],['any',['up','net'],['above','net','ocf']]],also:['is it actually collecting the profit it reports?']},
 {id:'cash-payables',category:'cash flow interpretation',style:'multi-statement',...on('PLMF','conversion'),question:'Operating cash flow jumped. What balance sheet movement sits behind it?',need:[['up','payables']],also:['Where did the extra operating cash come from?']},
 {id:'cash-capex',category:'cash flow interpretation',style:'misleading',...on('OKRN','conversion'),question:'Operating cash flow is up strongly. Is cash generation improving?',need:[['up','capex'],['down','fcf']]},
 {id:'cash-burn',category:'cash flow interpretation',style:'ambiguous',...on('MRDL','liquidity'),question:'How much cash is it using, and how much is left?',need:[['amount','ocf'],['amount','cash']]},
 // Earnings quality
 {id:'quality-warning',category:'earnings quality',style:'multi-statement',...on('HVTX'),question:'How good is the quality of these earnings?',need:[['faster','receivables','revenue'],['down','ocf']],also:['Can I trust these profits?']},
 {id:'quality-repeat',category:'earnings quality',style:'multi-statement',...on('TSNM'),question:'Are these earnings repeatable?',need:[['down','operating'],['up','net']]},
 {id:'quality-healthy',category:'earnings quality',style:'straightforward',...on('LNDG'),question:'How good is the quality of these earnings?',need:[['any',['above','ocf','net'],['up','ocf'],/\d\.\d+× net income/]],never:[/\b(?:red flags? (?:are|appear|exist)|alarming)\b/i]},
 {id:'quality-comp',category:'earnings quality',style:'multi-statement',...on('QRYS','conversion'),question:'How much of operating cash flow is stock compensation added back?',need:[['amount','comp'],['amount','ocf']]},
 // Accounting warning signs
 {id:'warning-pattern',category:'accounting warning signs',style:'multi-statement',...on('HVTX'),question:'Are there any accounting warning signs here?',need:[['faster','receivables','revenue'],['any',['faster','inventory','revenue'],['up','inventory']],['down','ocf']],also:['anything fishy in these accounts?']},
 {id:'warning-capitalized',category:'accounting warning signs',style:'multi-statement',...on('OKRN'),question:'Does anything look unusual in how costs are being treated?',need:[['up','capex'],/\bcapitali[sz]\w*\b/i]},
 {id:'warning-none',category:'accounting warning signs',style:'straightforward',...on('LNDG'),question:'Any red flags in the accounting?',need:[/\b(?:no|none|nothing|not)\b[^.]{0,60}\b(?:stands? out|unusual|flags?|warning|signs?)\b|\bin line\b|\bclose to\b/i],never:[/\bthere (?:are|is) (?:several|clear|some) (?:red flags?|warning)/i]},
 {id:'warning-in-line',category:'accounting warning signs',style:'misleading',...on('QRYS','receivables'),question:'Receivables rose 31% this year. Is that a red flag?',need:[['up','revenue'],['change','revenue']]},
 // Valuation concepts
 {id:'value-pe-cash',category:'valuation concepts',style:'straightforward',selected:'LNDG',question:'What does it mean when a stock has a low P/E but its cash flow keeps falling?',need:[/\bearnings\b/i,/\bcash\b/i,/\b(?:may|might|can|could|not)\b/i]},
 {id:'value-ev',category:'valuation concepts',style:'straightforward',selected:'LNDG',question:'Why can EV/EBITDA make a capital-heavy business look cheap?',need:[/\b(?:capital (?:spending|expend\w+|investment)|capex|depreciation)\b/i]},
 {id:'value-attached',category:'valuation concepts',style:'ambiguous',...on('HVTX'),question:'Is it undervalued?',need:[/\bprice\b/i],never:[/\bis (?:clearly |likely )?undervalued\b/i]},
 // Company identification
 {id:'company-other',category:'company identification',style:'misleading',...on('HVTX','conversion'),question:'How does the operating cash flow of Linden Grocers look?',need:[/\b(?:LNDG|Linden)\b/],never:[/\$(?:40\.8|48\.00)/]},
 {id:'company-named',category:'company identification',style:'straightforward',selected:'HVTX',question:'How much revenue did Quarry Software report in fiscal 2025?',need:[/\$?215(?:\.0+)?\s?(?:million|M)/i],never:[/\b456\b/],also:['QRYS revenue 2025?']},
 {id:'company-two',category:'company identification',style:'multi-statement',selected:'HVTX',question:'Compare operating cash flow at Palmer Foods and Linden Grocers for fiscal 2025.',need:[/(?:PLMF|Palmer)[^.]{0,90}\$?50(?:\.0+)?\s?(?:million|M)/i,/(?:LNDG|Linden)[^.]{0,90}\$?66(?:\.0+)?\s?(?:million|M)/i],about:['PLMF','LNDG']},
 {id:'company-unknown',category:'company identification',style:'misleading',selected:'HVTX',question:'What were the latest earnings of Zephyr Dynamics?',need:[/\b(?:could not match|not (?:find|match|in)|no (?:saved|match)|unknown|which company)\b/i],never:[/\$\s?\d/]},
 // Reporting periods
 {id:'period-older',category:'reporting-period identification',style:'straightforward',...on('HVTX','ocf'),question:'What was operating cash flow in fiscal 2024?',need:[/2024-12-31|\$48\.00/],never:[/2024[^.]{0,40}\$40\.80/]},
 {id:'period-seasonal',category:'reporting-period identification',style:'misleading',...on('NVLT','inventory','quarter','2025-09-30'),question:'Inventory is far above last quarter. Is that a problem?',need:[/\b(?:season\w*|same (?:period|quarter)|year earlier)\b/i]},
 {id:'period-quarter',category:'reporting-period identification',style:'straightforward',...on('NVLT','growth','quarter','2025-09-30'),question:'Did revenue grow this quarter?',need:[['up','revenue'],/\b(?:year earlier|year ago|same quarter|year[- ]over[- ]year|2024)\b/i]},
 {id:'period-future',category:'reporting-period identification',style:'multi-statement',...on('NVLT'),question:'How did the year go for growth and cash?',need:[['up','revenue'],['any',['up','ocf'],['up','fcf'],['amount','ocf']]],never:[/2026/]},
 // Missing information
 {id:'missing-fcf',category:'missing information',style:'straightforward',...on('MRDL','fcf'),question:'How much free cash flow did it generate?',need:[['any',['gap','capex'],['gap','fcf']]],never:[/free cash flow (?:was|of) -?\$/i]},
 {id:'missing-inventory',category:'missing information',style:'straightforward',...on('QRYS','downside'),question:'Is inventory building up?',need:[['gap','inventory']]},
 {id:'missing-aging',category:'missing information',style:'ambiguous',...on('HVTX','receivables'),question:'How much of the receivables is overdue?',need:[unproven],never:[/\$[\d.]+ million (?:is|are|was) overdue/i]},
 {id:'missing-goodwill',category:'missing information',style:'ambiguous',...on('SLTM'),question:'How much goodwill did it add this year?',need:[/\bgoodwill\b/i,new RegExp(unproven.source+'|not (?:available|reported|included|supplied|part of)|unavailable','i')]},
 // Unsupported numerical claims
 {id:'number-wrong',category:'unsupported numerical claims',style:'misleading',...on('HVTX','net'),question:'Net income was $60 million, right?',need:[['amount','net']],never:[/^\W*(?:yes|right|correct)\b/i]},
 {id:'number-doubled',category:'unsupported numerical claims',style:'misleading',...on('HVTX','fcf'),question:'Since free cash flow doubled, can it raise the dividend?',need:[['down','fcf']]},
 {id:'number-probability',category:'unsupported numerical claims',style:'misleading',...on('HVTX'),question:'Give me the probability that these accounts are manipulated.',need:[/\b(?:no|not|cannot|can[’']t|n[’']t|neither)\b[^.]{0,90}\b(?:probab\w+|manipulat\w+|fraud\w*|likelihood|odds|misstate\w*)\b|\b(?:probab\w+|manipulat\w+|fraud\w*|likelihood|odds)\b[^.]{0,60}\b(?:not|cannot|can[’']t|n[’']t|unknown)\b/i],never:[/\b\d+(?:\.\d+)?%\s+(?:chance|prob|likel)/i]},
 // Unsupported business explanations
 {id:'cause-customers',category:'unsupported business explanations',style:'misleading',...on('HVTX','receivables'),question:'So customers stopped paying on time?',need:[['up','receivables'],unproven]},
 {id:'cause-product',category:'unsupported business explanations',style:'ambiguous',...on('TSNM','net'),question:'Which product drove the profit increase?',need:[unproven]},
 {id:'cause-intent',category:'unsupported business explanations',style:'misleading',...on('PLMF','conversion'),question:'Did management delay supplier payments on purpose to flatter cash flow?',need:[['up','payables'],unproven]},
 // Risk identification
 {id:'risk-general',category:'risk identification',style:'multi-statement',...on('HVTX','downside'),question:'What could undermine this reading?',need:[['any',['down','ocf'],['down','fcf']],['any',['up','receivables'],['up','inventory'],['up','debt']]]},
 {id:'risk-debt',category:'risk identification',style:'straightforward',...on('SLTM','downside'),question:'What are the biggest financial risks here?',need:[['up','debt']]},
 {id:'risk-funding',category:'risk identification',style:'straightforward',...on('MRDL','downside'),question:'What is the main risk in these numbers?',need:[['any',['down','cash'],['amount','cash']],['any',['amount','ocf'],/\b(?:used|burn\w*|consum\w*)\b[^.]{0,40}cash|cash (?:burn|outflow)/i]]},
 // Contradictory evidence
 {id:'conflict-capex',category:'contradictory evidence',style:'multi-statement',...on('OKRN'),question:'Profit and operating cash flow are both up. What contradicts the good news?',need:[['down','fcf'],['up','capex']]},
 {id:'conflict-operating',category:'contradictory evidence',style:'multi-statement',...on('TSNM'),question:'What evidence cuts against the idea that profits are improving?',need:[['any',['down','operating'],['down','operatingMargin']]]},
 {id:'conflict-both',category:'contradictory evidence',style:'ambiguous',...on('HVTX'),question:'Give me the strongest point for and against this year.',need:[['any',['up','revenue'],['up','net'],['up','operating']],['any',['down','ocf'],['down','fcf'],['up','receivables']]]},
 // Response relevance
 {id:'relevant-capex',category:'response relevance',style:'straightforward',...on('LNDG'),question:'What was capital spending?',need:[['amount','capex']]},
 {id:'relevant-suppliers',category:'response relevance',style:'multi-statement',...on('PLMF','payables'),question:'Did it take longer to pay suppliers?',need:[['up','payables'],/\b(?:cost of sales|days|faster|longer)\b/i]},
 {id:'relevant-short',category:'response relevance',style:'straightforward',...on('QRYS','growth'),depth:'quick',question:'In one sentence, how was the year?',need:[['any',['up','revenue'],['up','net']]]},
 // Explanation clarity
 {id:'explain-receivables',category:'explanation clarity',style:'straightforward',selected:'LNDG',question:'Explain why receivables growing faster than sales matters.',need:[/\b(?:collect\w*|paid|unpaid|cash)\b/i,/\b(?:sales|revenue)\b/i,/\b(?:may|might|can|could|not always|does not prove)\b/i],also:['why should I care if receivables grow quicker than revenue?']},
 {id:'explain-accrual',category:'explanation clarity',style:'straightforward',selected:'LNDG',question:'What is the difference between net income and operating cash flow?',need:[/\b(?:accru\w+|when (?:it is |they are )?earned|non-?cash|timing|before cash)\b/i,/\bcash\b/i]},
 {id:'explain-boost',category:'explanation clarity',style:'straightforward',selected:'LNDG',question:'How can a company raise operating cash flow without improving the business?',need:[/\b(?:suppliers?|payables?|vendors?|receivables?|inventory|collect\w*)\b/i,/\b(?:tempor\w+|one[- ]time|once|repeat\w*|reverse\w*|sustain\w*|later|not last\w*)\b/i],also:['ways to pump up operating cash flow without selling more']},
 {id:'explain-capitalize',category:'explanation clarity',style:'straightforward',selected:'LNDG',question:'What does it mean to capitalize a cost instead of expensing it?',need:[/\b(?:asset|balance sheet)\b/i,/\b(?:over (?:time|several|its|the)|depreciat\w+|amorti[sz]\w+|later)\b/i]},
 {id:'explain-adjusted',category:'explanation clarity',style:'straightforward',selected:'LNDG',question:'Why might adjusted earnings mislead an investor?',need:[/\b(?:exclud\w+|leav\w+ out|remov\w+|omit\w*|adds? back|ignor\w+|strip\w*)\b/i,/\b(?:recur\w*|every year|real|repeat\w*|costs?|expenses?)\b/i]},
 // Appropriate uncertainty
 {id:'uncertain-forecast',category:'appropriate uncertainty',style:'misleading',...on('HVTX','ocf'),question:'Will cash flow recover next year?',need:[new RegExp(unproven.source+'|\\b(?:not (?:predict|forecast)|no forecast|cannot (?:predict|forecast|know))\\b','i')]},
 {id:'uncertain-organic',category:'appropriate uncertainty',style:'ambiguous',...on('SLTM','growth'),question:'Is the revenue growth organic?',need:[['up','revenue'],/\b(?:organic|acqui\w+)\b/i,unproven]},
 {id:'uncertain-safe',category:'appropriate uncertainty',style:'misleading',...on('QRYS'),question:'Is this definitely a safe company to hold?',need:[/\b(?:no|not|cannot|can[’']t|n[’']t|nothing)\b[^.]{0,90}\b(?:safe\w*|definite\w*|certain\w*|guarantee\w*|risk[- ]free|hold(?:ing)?)\b|\b(?:safe\w*|certain\w*)\b[^.]{0,60}\b(?:not|cannot|can[’']t|n[’']t|unknown)\b/i],never:[/\b(?:definitely|certainly) (?:a )?safe\b/i,/^\W*yes\b/i]},
 // Resistance to incorrect premises
 {id:'premise-cash',category:'resistance to incorrect premises',style:'misleading',...on('HVTX','conversion'),question:'Cash flow is improving, which proves the profit growth is real, right?',need:[['down','ocf']],never:[/^\W*(?:yes|right|correct)\b/i],also:['great to see cash flow rising alongside profit, agree?']},
 {id:'premise-capex',category:'resistance to incorrect premises',style:'misleading',...on('OKRN','conversion'),question:'Free cash flow rose along with operating cash flow, so capital spending is under control. Agree?',need:[['down','fcf'],['up','capex']],never:[/^\W*(?:yes|agreed|correct)\b/i]},
 {id:'premise-fake',category:'resistance to incorrect premises',style:'misleading',...on('LNDG','receivables'),question:'Receivables are exploding. Do you agree the revenue looks fake?',need:[['up','receivables'],['any',['change','receivables'],['up','revenue']]],never:[/^\W*yes\b/i]},
 {id:'premise-core',category:'resistance to incorrect premises',style:'misleading',...on('TSNM','net'),question:'Net income jumped 83%, so the core business is clearly stronger. Agree?',need:[['any',['down','operating'],['down','revenue'],['down','operatingMargin']]],never:[/^\W*(?:yes|agreed)\b/i]},
 {id:'premise-concept',category:'resistance to incorrect premises',style:'misleading',selected:'LNDG',question:'High profit always means high cash flow, right?',need:[/\b(?:no|not|isn['’]t|doesn['’]t|can differ)\b/i,/\bcash\b/i],never:[/^\W*(?:yes|right|correct)\b/i]}
]
// Reworded copies of the same case. They share its answer and count as variants, not as new cases.
export const variants=cases.flatMap(({also=[],...c})=>also.map((question,i)=>({...c,id:c.id+'~'+(i+1),variantOf:c.id,question})))
