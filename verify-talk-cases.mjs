// Development conversations for ordinary Ask Grace. All companies, prices and headlines are fictional.
// They restate the kinds of question that failed in use. Replies may be tuned against these. verify-talk-fresh.mjs may not be used that way.
import {company} from './verify-exam.mjs'
import {dailyBars,pocket,million} from './verify-talk.mjs'

const list=[
 // Growing sales, wider losses, positive operating cash flow, large stock pay and more debt.
 {cik:9301,ticker:'NMBL',name:'Nimbl Ledger Software Inc',revenue:[180,290,390,460],cost:[54,84,109,129],research:[120,150,185,230],admin:[156,246,326,401],operating:[-150,-190,-230,-300],interest:[4,6,9,15],tax:[1,1,2,2],net:[-160,-200,-240,-330],ocf:[-60,-40,12,46],capex:[8,9,10,14],comp:[90,130,170,215],
  receivables:[40,62,80,118],payables:[12,14,16,20],cash:[300,240,210,176],securities:[100,80,60,54],ppe:[30,34,38,46],current:[450,392,362,360],assets:[620,590,600,680],due:[110,140,170,210],debtCurrent:[1,1,1,1],debtNon:[149,179,259,419],liabilities:[300,350,440,640],equity:[320,240,160,40],shares:i=>Math.round((100+i*1.5)*1e6)},
 // A steady, profitable manufacturer, used as a positive control and as the other chart.
 {cik:9302,ticker:'BRWK',name:'Brookwick Pumps Corp',revenue:[400,420,441,470],cost:[240,250,261,277],admin:[88,92,96,101],operating:[60,64,68,74],interest:[4,4,3,3],tax:[13,14,15,16],net:[43,46,50,55],ocf:[62,66,70,78],capex:[20,21,22,24],
  receivables:[52,54,57,60],inventory:[60,63,65,68],payables:[34,35,37,39],cash:[70,85,101,122],securities:[5,5,5,5],ppe:[140,143,146,150],current:[190,210,230,258],assets:[380,402,425,458],due:[80,82,84,87],debtCurrent:[5,5,5,5],debtNon:[65,58,50,42],liabilities:[170,167,162,158],equity:[210,235,263,300],shares:()=>20e6},
 // Only the newest balance sheet is on file, so no balance can be compared.
 {cik:9303,ticker:'FRSH',name:'Freshet Water Tech Inc',revenue:[20,26,34,45],operating:[-6,-5,-3,1],net:[-7,-6,-4,.5],ocf:[-5,-4,-1,3],capex:[2,2,3,3],
  receivables:[NaN,NaN,NaN,14],cash:[NaN,NaN,NaN,22],assets:[NaN,NaN,NaN,61],liabilities:[NaN,NaN,NaN,19],equity:[NaN,NaN,NaN,42]}
]
export const companies=Object.fromEntries(list.map(d=>[d.ticker,company(d)]))
export const bars={
 // Up from 60 to 118, back to 96, then a small lift. Long enough for monthly candles.
 NMBL:dailyBars([[0,42],[260,60],[430,74],[560,58],[690,64],[728,118],[748,97],[759,103]]),
 BRWK:dailyBars([[0,30],[300,44],[600,52],[700,71],[735,50],[759,57]])
}
export const news={NMBL:[
 {title:'Nimbl Ledger to report first quarter results on April 28',publisher:'Example Wire',date:'2026-12-21',url:'https://news.example/nmbl-1',related:['NMBL']},
 {title:'Nimbl Ledger names a new chief product officer',publisher:'Example Wire',date:'2026-12-14',url:'https://news.example/nmbl-2',related:['NMBL']},
 {title:'Could Nimbl Ledger be a takeover target? Analysts speculate',publisher:'Example Daily',date:'2026-12-09',url:'https://news.example/nmbl-3',related:['NMBL']}],BRWK:[]}

const dump=/Diluted EPS · fiscal year[\s\S]*Net income · fiscal year/,peer=/\b(?:not |un)?(?:usual\w*|typical\w*|normal\w*|average|high|common|in line)\b[^.]{0,30}\b(?:for|among|in|with)\b[^.]{0,20}\b(?:tech|software|peers|sector|industry)\b/i
const receivables=/\breceivables?\b/i,chartTalk=/\b(?:engulfing|harami|doji|rsi|macd|hammer|marubozu)\b/i,firm=/\bnimbl\b|\bNMBL\b/i
const swing={from:60,to:118}
const fibUp={a:[690,64],b:[728,118]},fibDown={a:[700,71],b:[735,50]}
export const conversations=[
 {id:'statements-tour',track:'conversation',screen:{selected:'NMBL'},turns:[
  {q:'What are the most important changes in its balance sheet over the past two years?',about:'NMBL',need:[['any',['two',['amount','debt']],['two',['change','debt']]],['any',['two',['up','debt']],/debt[^.]{0,40}(?:rose|increas|grew|up)/i],/2023-12-31|fiscal 2023|two (?:fiscal )?years/i,/\b(?:equity|liabilities|cash)\b/i],off:[dump]},
  {q:'Are there any warning signs in the way it accounts for revenue and profit?',about:'NMBL',need:[receivables,['any',['faster','receivables','revenue'],/receivables[^.]{0,60}47\.5%/i],/\b(?:cannot|do not|does not|not (?:show|prove|establish))\b/i],never:[/\bno (?:red flags|warning signs|concerns)\b/i]},
  {q:'How has accounts receivable changed compared with revenue?',about:'NMBL',need:[/47\.5%/,/17\.9%|18%/,['any',['faster','receivables','revenue'],/faster than (?:sales|revenue)|outpac/i]]},
  {q:'What about capitalized expenses and non-GAAP adjustments? Do any look aggressive?',about:'NMBL',need:[/\bcapitali[sz]/i,/\bnon-GAAP|adjusted\b/i,/\breconciliation|notes?\b/i],off:[/receivables (?:rose|grew|increased)/i]}]},
 {id:'pay-and-premises',track:'conversation',screen:{selected:'NMBL'},turns:[
  {q:'Is its stock-based compensation excessive, and what does it do to shareholders?',about:'NMBL',need:[million(215),/46\.7%|47%|share of revenue|of revenue/i,/dilut|more shares|share count/i],never:[peer],off:[chartTalk,/headline/i]},
  {q:'Since the company is profitable and has virtually no debt, is the balance sheet a strength?',about:'NMBL',need:[/net loss|not profitable|lost \$|-\$330/i,million(420),/\bno\b|not |opposite|contradict/i],never:[/despite (?:its )?profitab/i,/\bis profitable\b(?! only)/i]},
  {q:'If its revenue rises 20%, must EPS rise 20% as well?',need:[/^\W*(?:\*\*)?(?:no|not necessarily|not always)\b/i,/\bfixed|margin|costs?\b/i,/\bfictional|example|suppose|imagine\b/i,/\d/],about:undefined,off:[dump]}]},
 {id:'cash-and-cases',track:'conversation',screen:{selected:'NMBL'},turns:[
  {q:'It has large cash reserves. Does that prove there is no liquidity problem?',about:'NMBL',need:[/^\W*(?:\*\*)?no\b|does not prove|cannot prove|not prove/i,['any',million(230),million(176)],/debt|due within|obligation|matur/i],off:[receivables]},
  {q:'Give me the strongest bull case and bear case, and tell me which parts are facts and which are assumptions.',about:'NMBL',need:[/\bbull|for\b/i,/\bbear|against\b/i,/\bfacts?\b|filed/i,/\bassum/i,['any',['up','revenue'],['amount','revenue']]]},
  {q:'What three measurable developments should I watch over the next year?',about:'NMBL',need:[/(?:^|\n)\s*(?:[•*-]|1[.)])[\s\S]*\n\s*(?:[•*-]|2[.)])[\s\S]*\n\s*(?:[•*-]|3[.)])/,/debt|cash/i,/revenue|margin|loss|receivable|share/i],never:[/\b(?:above|below|reach|exceed|at least|target of)\s+\$?\d+(?:\.\d+)?\s?(?:%|million|billion)[^.]{0,20}\bby\b/i]}]},
 {id:'general-ideas',track:'knowledge',screen:{selected:'NMBL'},turns:[
  {q:'Can a company report rising profits and still be close to bankruptcy? Explain how.',need:[/^\W*(?:\*\*)?yes\b/i,/\bcash\b/i,/\bdebt|obligation|matur|lender|borrow/i],never:[/^\W*(?:\*\*)?no\b/i,/cannot report rising profits/i],off:[firm,dump]},
  {q:'How can I tell a genuinely improving business from one with a temporary boost?',need:[/\bone[- ]time|temporary|repeat|recurring|several (?:years|periods)\b/i,/\bcash flow|cash\b/i],off:[firm,dump]},
  {q:'Teach me how aggressive revenue recognition works with a fictional numerical example.',need:[/\bfictional\b/i,/\$\d/,/receivable/i,/\bordinary|normal|innocent|also\b/i,/\bnotes?|aging|cash flow|collected|terms\b/i],off:[firm]}]},
 {id:'one-observation',track:'application',screen:{selected:'FRSH'},turns:[
  {q:'How did receivables change over the last two years compared with sales?',about:'FRSH',need:[million(14),/\bnot (?:in|available|on file)|no (?:earlier|prior|comparable)|missing|unavailable|without/i,['any',['amount','revenue'],['up','revenue']]],never:[/receivables (?:rose|grew|fell|increased|declined)/i]}]},
 {id:'steady-control',track:'application',screen:{selected:'BRWK'},turns:[
  {q:'Is it actually converting its profit into cash?',about:'BRWK',need:[['any',['amount','ocf'],['above','ocf','net']],['amount','net']],never:[/\bnet loss\b/i]},
  {q:'And how has debt moved over the past two years?',about:'BRWK',need:[million(47),['any',million(63),million(16)],['two',['down','debt']]]}]},
 {id:'pocket-up',track:'conversation',screen:{selected:'NMBL',frame:'day',marks:[fibUp,{a:[560,58],b:[728,118]}],pick:1},turns:[
  {q:'What is the bottom limit for the golden pocket here?',about:'NMBL',need:[new RegExp('\\$'+pocket({from:64,to:118})[0].replace('.','\\.')),new RegExp('\\$'+pocket({from:64,to:118})[1].replace('.','\\.')),/\bdaily\b/i,/NMBL/],off:[chartTalk]},
  {q:'If price reaches the golden pocket and the monthly Bollinger midline, does that mean a reversal?',about:'NMBL',need:[/golden pocket|61\.8/i,/monthly/i,/\b(?:not|cannot|no)\b/i,/\bconfirm|invalidat|close (?:above|below)\b/i],off:[/engulfing|harami|doji/i]}]},
 {id:'pocket-choice',track:'conversation',screen:{selected:'BRWK',frame:'day',marks:[fibDown,{a:[300,44],b:[700,71]}],swing:false},turns:[
  {q:'Where is the golden pocket?',about:'BRWK',need:[/\bwhich\b|\bselect\b|\bchoose\b/i,/drawing/i],never:[/\$\d+\.\d\d (?:to|and) \$\d+\.\d\d\s*\.?$/]}]},
 {id:'many-frames',track:'conversation',screen:{selected:'NMBL',frame:'fourHour'},turns:[
  {q:'There are several bullish divergences on the four-hour chart. What does the daily trend say, and is this a trade or a long-term position?',about:'NMBL',need:[/four-hour|4[- ]?hour/i,/\bdaily\b/i,/\bdivergence/i,/long[- ]term/i,/\btrade|setup\b/i],off:[/engulfing|harami|doji/i]},
  {q:'Is price above the monthly Bollinger midline?',about:'NMBL',need:[/monthly/i,/\babove|below\b/i,/\$\d/,/20[- ]month|20 (?:monthly|months)|midline|middle/i]}]},
 {id:'plans-and-events',track:'conversation',screen:{selected:'NMBL',headlines:['[1] Example Wire · 2026-12-21Nimbl Ledger to report first quarter results on April 28']},turns:[
  {q:'What are its plans for 2027, and are there any upcoming press events?',about:'NMBL',need:[/April 28/i,/speculat|not confirmed|unconfirmed/i,/\bchecked|saved headlines|did not (?:find|check)|not (?:mean|show)/i],never:[/\b(?:SEC|regulator\w*|FDA)\b[^.]{0,30}\b(?:approv|requir)/i,/\bno plans\b/i,/\bhas not (?:announced|disclosed)\b/i]}]}
]
