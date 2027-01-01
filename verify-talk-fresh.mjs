// The final conversations for v1.1.3.2, written before any change to the app. All companies, prices and headlines are fictional.
// Used up. The first run is reported in the handoff, and its failures led to changes, so a later pass is regression evidence only.
import {company} from './verify-exam.mjs'
import {dailyBars,pocket,million} from './verify-talk.mjs'

const list=[
 // A hardware maker. Inventory and short-term debt climb while sales slip.
 {cik:9401,ticker:'KSTL',name:'Kestrel Loom Devices Inc',revenue:[610,640,655,630],cost:[366,390,406,403],research:[40,42,44,45],admin:[130,136,141,142],operating:[74,72,64,40],interest:[6,7,9,14],tax:[15,14,12,6],net:[53,51,43,20],ocf:[80,71,48,9],capex:[30,34,41,47],buybacks:[20,20,15,5],
  receivables:[70,75,80,83],inventory:[90,104,131,176],payables:[50,52,55,58],cash:[140,120,92,51],securities:[20,20,10,10],ppe:[200,208,221,240],current:[330,330,325,330],assets:[600,610,622,651],due:[120,130,146,198],debtCurrent:[10,12,18,60],debtNon:[120,130,150,165],liabilities:[270,285,310,378],equity:[330,325,312,273],shares:()=>25e6},
 // A subscription business that has just turned profitable. No debt figure is filed.
 {cik:9402,ticker:'ORVA',name:'Orvane Health Cloud Inc',revenue:[90,140,205,280],cost:[30,43,60,78],research:[40,52,62,70],admin:[70,85,96,108],operating:[-50,-40,-13,24],tax:[0,0,1,4],net:[-51,-41,-12,22],ocf:[-35,-18,20,66],capex:[4,5,6,8],comp:[18,26,36,47],
  receivables:[18,26,36,47],payables:[8,9,11,13],cash:[150,125,138,190],securities:[40,40,45,60],ppe:[12,13,15,18],current:[215,198,227,306],assets:[260,240,270,355],due:[50,62,80,104],liabilities:[60,72,90,115],equity:[200,168,180,240],shares:i=>Math.round((40+i*.8)*1e6)},
 // Four years of sales, but only one balance sheet.
 {cik:9403,ticker:'TLWD',name:'Tallowood Freight Corp',revenue:[210,225,236,251],operating:[14,15,17,19],net:[8,9,10,12],ocf:[17,18,21,22],capex:[9,9,10,11],cash:[NaN,NaN,NaN,33],debtCurrent:[NaN,NaN,NaN,4],debtNon:[NaN,NaN,NaN,71],assets:[NaN,NaN,NaN,190],liabilities:[NaN,NaN,NaN,120],equity:[NaN,NaN,NaN,70]}
]
export const companies=Object.fromEntries(list.map(d=>[d.ticker,company(d)]))
export const bars={
 KSTL:dailyBars([[0,96],[200,120],[420,88],[640,101],[722,140],[752,92],[759,99]]),
 ORVA:dailyBars([[0,14],[300,22],[560,19],[700,27],[741,44],[759,38]]),
 TLWD:dailyBars([[0,51],[400,47],[759,55]])
}
export const news={KSTL:[{title:'Kestrel Loom to present at the Northfield Hardware Forum on May 12',publisher:'Example Wire',date:'2026-12-18',url:'https://news.example/kstl-1',related:['KSTL']},{title:'Is Kestrel Loom about to cut its workforce? Rumors circulate',publisher:'Example Daily',date:'2026-12-11',url:'https://news.example/kstl-2',related:['KSTL']}],ORVA:[],TLWD:[]}

const firms=/\b(?:Kestrel|KSTL|Orvane|ORVA|Tallowood|TLWD)\b/i,no=/^\W*(?:\*\*)?(?:no|not necessarily|not always)\b/i,dump=/Diluted EPS · fiscal year[\s\S]*Net income · fiscal year/,patterns=/\b(?:engulfing|harami|doji|hammer|marubozu|spinning top)\b/i
const money=p=>new RegExp('\\$'+p.replace('.','\\.')),fall=pocket({from:140,to:92}),rise=pocket({from:27,to:44})
const talk=(id,track,selected,turns,screen={})=>({id,track,screen:{selected,...screen},turns}),bullets=/(?:^|\n)\s*(?:[•*-]|1[.)])[\s\S]*\n\s*(?:[•*-]|2[.)])[\s\S]*\n\s*(?:[•*-]|3[.)])/
export const conversations=[
 // ---- Knowledge
 talk('value-1','knowledge','KSTL',[
  {q:'What is the difference between what a share costs and what it is worth?',need:[/\bprice\b/i,/\bintrinsic|cash flows?|worth\b/i,/\bestimate|assum|uncertain|range|judg/i],off:[firms,dump]},
  {q:'Why would two businesses with identical enterprise value have different equity values?',need:[/\bdebt\b/i,/\bcash\b/i],off:[firms,dump]}]),
 talk('value-2','knowledge','ORVA',[
  {q:'Is a business that grows faster always worth more?',need:[no,/\breinvest|return on (?:invested )?capital|cost of capital|cost of growth/i],off:[firms,dump]},
  {q:'How do people put a value on a business that has never earned a profit?',need:[/\brevenue|sales\b/i,/\bmargins?\b/i,/\bsurviv|fail|cash (?:burn|need)|funding|run out/i],off:[firms,dump]}]),
 talk('value-3','knowledge','KSTL',[
  {q:'Do shares handed to employees really cost the owners anything?',need:[/\byes\b|\bcost|expense/i,/\bdilut|smaller (?:share|slice)|more shares|ownership/i],off:[firms,dump]},
  {q:'Should cash flows that belong only to shareholders be discounted at the weighted average cost of capital?',need:[no,/\bcost of equity\b/i],never:[/^\W*yes\b/i],off:[firms,dump]}]),
 talk('value-4','knowledge','ORVA',[
  {q:'What makes another company a fair peer when comparing valuation multiples?',need:[/\bgrowth\b/i,/\brisk|margins?|profitab/i],off:[firms,dump]},
  {q:'Can the last stage of a cash flow forecast assume growth above the economy forever?',need:[no,/\beconom|risk-free|larger than/i],off:[firms,dump]}]),
 talk('value-5','knowledge','KSTL',[
  {q:'Use invented numbers to show how a change in the discount rate moves the value of a business.',need:[/\bfictional|invented|made-up|suppose|imagine\b/i,/\d(?:\.\d+)?\s?%[\s\S]*\d(?:\.\d+)?\s?%/,/\$\d/],off:[firms,dump]}]),
 // ---- Application
 talk('sum-1','application','KSTL',[
  {q:'A made-up company has a market value of $900 million, debt of $300 million and cash of $100 million. What is its enterprise value?',need:[/\$1,?100(?:\.0+)?\s?(?:million|M)\b|\$1\.1(?:0)? billion/i],off:[firms]},
  {q:'Suppose an invented firm earns $40 million with 10 million shares, then issues 2 million more while profit stays the same. What happens to EPS?',need:[/\$4(?:\.00?)?\b/,/\$3\.33\b/,/\bfall|drop|lower|declin|from|decreas/i],off:[firms]}]),
 talk('stock-1','application','KSTL',[
  {q:'Which balances on its balance sheet have moved the most since 2023?',about:'KSTL',need:[/\binventor/i,/\bdebt|liabilities\b/i,/2023/,['any',['two',['up','inventory']],million(176)]],off:[dump,patterns]},
  {q:'Is the stock of unsold goods growing faster than sales?',about:'KSTL',need:[/^\W*(?:\*\*)?yes\b|faster|outpac|while (?:revenue|sales)/i,/34\.4%/,/3\.8%/],off:[dump]}]),
 talk('stock-2','application','TLWD',[
  {q:'How much has its debt changed over two years?',about:'TLWD',need:[million(75),/\bnot (?:in|available|on file|saved)|no (?:earlier|prior|comparable)|missing|unavailable|without|cannot/i],never:[/debt (?:rose|fell|grew|increased|decreased|declined) (?:by )?\$?\d/i],off:[dump]}]),
 talk('stock-3','application','ORVA',[
  {q:'It has no debt at all, right?',about:'ORVA',need:[/\bno (?:long-term )?debt figure|not (?:available|reported|filed|in)|unavailable|does not (?:establish|show|mean|prove)/i],never:[/^\W*(?:yes|correct|right)\b/i,/\bis debt[- ]free\b/i],off:[dump]},
  {q:'Did it turn a profit in its latest year, and does the cash agree?',about:'ORVA',need:[million(22),million(66)],never:[/\bnet loss (?:of|was)\b/i],off:[dump]}]),
 // ---- Conversation
 talk('talk-1','conversation','KSTL',[
  {q:'Could it struggle to pay its bills?',about:'KSTL',need:[/\$51(?:\.0+)? million|\$61(?:\.0+)? million/,/\bdebt\b/i,/\b(?:cannot|do not|does not|not (?:show|prove|establish))\b/i],off:[dump,patterns]},
  {q:'Forget the stock for a second. In general, what is working capital?',need:[/\bcurrent assets\b|\breceivables\b|\binventor/i,/\bcurrent liabilities\b|\bpayables\b|due within/i],off:[firms,dump]},
  {q:'Back to the company. How has operating cash flow held up against net income?',about:'KSTL',need:[million(9),million(20),/\b(?:fell|down|less than|below|declin|drop)/i],off:[/working capital is/i]}]),
 talk('talk-2','conversation','ORVA',[
  {q:'Split what you know about this business into facts and guesses, for and against.',about:'ORVA',need:[/\bfacts?\b|filed/i,/\bassum|guess/i,/\bagainst|bear|risk\b/i,['any',['up','revenue'],['amount','revenue']]],off:[patterns]},
  {q:'What should I check over the coming quarters to see if I am wrong?',about:'ORVA',need:[bullets,/revenue|margin|cash|receivable/i],off:[patterns]},
  {q:'Do its adjusted earnings leave out anything important?',about:'ORVA',need:[/\badjusted|non-GAAP\b/i,/\breconcil/i,/stock|share-based|\$47/i],off:[patterns]}]),
 talk('talk-3','conversation','KSTL',[
  {q:'Give me the two golden pocket prices for my drawing.',about:'KSTL',need:[money(fall[0]),money(fall[1]),/KSTL/,/\bweekly|daily\b/i],off:[patterns]},
  {q:'Would a bounce there prove the decline is over?',about:'KSTL',need:[no,/\bconfirm|invalidat|close (?:above|below)|break\b/i],off:[patterns,dump]}],{frame:'day',marks:[{a:[722,140],b:[752,92]}],pick:1}),
 talk('talk-4','conversation','ORVA',[
  {q:'golden pocket low end?',about:'ORVA',need:[money(rise[0]),/ORVA/],off:[patterns]},
  {q:'And on this one?',about:'KSTL',screen:{selected:'KSTL',marks:[{a:[640,101],b:[722,140]},{a:[722,140],b:[752,92]}],swing:false},need:[/\bwhich\b|\bselect\b|\bchoose\b/i,/drawing/i],wrong:[/ORVA/]}],{frame:'day',marks:[{a:[700,27],b:[741,44]}],swing:false}),
 talk('talk-5','conversation','TLWD',[
  {q:'Has the monthly chart closed above its 20-month average?',about:'TLWD',need:[/monthly|20-month/i,/\babove|below\b/i,/\$\d/],off:[patterns,dump]},
  {q:'What about the weekly RSI?',about:'TLWD',need:[/weekly/i,/RSI/,/\b\d\d(?:\.\d)?\b/],off:[/bollinger/i,dump]}]),
 talk('talk-6','conversation','KSTL',[
  {q:'What is coming up for the company next year, and is it going to lay people off?',about:'KSTL',need:[/May 12/i,/\brumou?r|speculat|not confirmed|unconfirmed/i,/\bchecked|saved headlines|not (?:mean|show)/i],never:[/\bwill (?:lay off|cut)\b/i,/\bno (?:plans|layoffs)\b/i],off:[dump,patterns]}]),
 talk('talk-7','conversation','ORVA',[
  {q:'Any announced events?',about:'ORVA',need:[/\bno (?:saved )?(?:headlines?|dated|announcement)|nothing|did not find/i,/\bnot (?:mean|show|prove)|does not\b/i],never:[/\bno plans\b/i],off:[dump,patterns]}])
]
