// The closing conversations for the v1.1.3.2 corrections. They were written near the end of that work and first run on the frozen build. Between writing and running, only the wording "who owes more" was fixed, from another test.
// All companies, prices and headlines are fictional. Used up after that run. Its results led to changes. The dividend question in plain-1 has an invalid key, because the fixture builder files no dividends, and the figures in next-1 belong to 2024, which the grader reads as false. Both are kept as first written.
import {company} from './verify-exam.mjs'
import {dailyBars,pocket,million} from './verify-talk.mjs'

const list=[
 // A toy maker with slower sales, shrinking profit and less debt.
 {cik:9801,ticker:'OSKW',name:'Oskwell Toys Inc',revenue:[510,540,525,498],cost:[300,318,315,304],research:[12,13,13,13],admin:[120,126,128,127],operating:[78,83,69,54],interest:[9,9,8,6],tax:[16,17,14,11],net:[53,57,47,37],ocf:[70,74,68,66],capex:[18,20,17,14],dividends:[10,11,12,12],
  receivables:[60,64,60,55],inventory:[80,88,92,97],payables:[40,42,41,38],cash:[75,82,88,96],securities:[0,0,0,0],ppe:[150,155,152,146],current:[225,245,250,258],assets:[480,505,500,490],due:[90,94,92,86],debtCurrent:[10,10,10,10],debtNon:[140,130,110,85],liabilities:[270,265,240,205],equity:[210,240,260,285],shares:()=>20e6},
 // A fast growing network firm that lives on borrowed money.
 {cik:9802,ticker:'HZPL',name:'Hazelpond Networks Corp',revenue:[90,140,215,320],cost:[60,92,140,211],research:[20,28,38,50],admin:[30,36,45,58],operating:[-20,-16,-8,1],interest:[6,10,17,29],tax:[0,0,0,0],net:[-26,-26,-25,-28],ocf:[-12,-9,-4,6],capex:[30,52,88,130],
  receivables:[14,22,36,58],payables:[12,18,28,44],cash:[40,48,39,31],securities:[0,0,0,0],ppe:[90,130,200,305],current:[60,78,84,98],assets:[170,230,310,430],due:[30,44,66,102],debtCurrent:[5,8,14,25],debtNon:[80,135,215,330],liabilities:[120,195,300,448],equity:[50,35,10,-18],shares:i=>(30+i)*1e6}
]
export const companies=Object.fromEntries(list.map(d=>[d.ticker,company(d)]))
export const bars={
 OSKW:dailyBars([[0,30],[300,44],[620,28],[705,40],[740,33],[759,35]]),
 HZPL:dailyBars([[0,12],[420,25],[660,19],[730,37],[759,30]])
}
export const news={OSKW:[],HZPL:[
 {title:'Hazelpond Networks to present at Example Technology Conference on March 9',publisher:'Example Wire',date:'2026-12-22',url:'https://news.example/hzpl-1',related:['HZPL']},
 {title:'Hazelpond Networks may sell its fiber unit, sources say',publisher:'Example Daily',date:'2026-12-14',url:'https://news.example/hzpl-2',related:['HZPL']}]}

const firms=/\b(?:Oskwell|OSKW|Hazelpond|HZPL)\b/i,dump=/Diluted EPS · fiscal year[\s\S]*Net income · fiscal year/,filed=/SEC figures for/,shut=/\bnot open\b|\bopen the\b[^.]{0,40}\bchart\b/i
const money=p=>new RegExp('\\$'+p.replace('.','\\.')),zone=pocket({from:28,to:40})
const talk=(id,track,selected,turns,screen={})=>({id,track,screen:{selected,...screen},turns})
export const conversations=[
 talk('ev-1','application','OSKW',[
  // 85 + 42 = 127, and the cash is already inside net debt.
  {q:'Invented numbers: market capitalization $85 million, net debt $42 million, cash on hand $11 million. Work out EV.',need:[/\$127(?:\.0+)?\s?(?:million|M)\b/i],off:[firms]},
  // 1,300 + 400 − 90 + 60 + 25
  {q:'Hypothetical firm with a $1.3 billion market cap, $400 million gross debt, $90 million cash, $60 million preferred shares and $25 million of minority interests. What is enterprise value?',need:[/\$1\.(?:7|695|70) billion|\$1,695/i],off:[firms]}]),
 talk('ev-2','application','HZPL',[
  // (720 + 80) ÷ 64
  {q:'For an imaginary brewer, equity is worth $720 million, net debt is $80 million and EBITDA is $64 million. What is EV/EBITDA?',need:[/12\.50?\s?(?:×|x)/i],off:[firms]},
  // 70 and 95 cannot both be right, because 120 − 50 = 70.
  {q:'Pretend company: market cap $300 million, debt $120 million, cash $50 million, net debt $95 million. Enterprise value?',need:[/conflict|\?/i,/\$70(?:\.0+)? million/],never:[/enterprise value is \$/i],off:[firms]}]),
 talk('next-1','conversation','OSKW',[
  {q:'How much cash did operations bring in during 2024?',about:'OSKW',need:[million(68)],off:[dump]},
  {q:'And for Hazelpond?',about:'HZPL',need:[/-?\$4(?:\.0+)? million/,/2024/],off:[dump]},
  {q:'Was that an improvement?',about:'HZPL',need:[/\$5(?:\.0+)? million|\$9(?:\.0+)? million|narrow|improv|less/i],wrong:[/OSKW|Oskwell/],off:[dump]}]),
 talk('next-2','conversation','HZPL',[
  {q:'Is the company drowning in debt?',about:'HZPL',need:[/\$(?:330|355)(?:\.0+)? million/,/\bcash|interest|equity|assets/i],off:[dump]},
  {q:'Ask the same of Oskwell.',about:'OSKW',need:[/\$(?:85|95)(?:\.0+)? million/],off:[dump]},
  {q:'Which of the two is in better shape?',need:[/OSKW|Oskwell/,/HZPL|Hazelpond/,/\$\d/],off:[]}]),
 talk('next-3','conversation','OSKW',[
  {q:'What is a credit line?',need:[/\bborrow|loan|bank|lender/i],off:[dump,filed]},
  {q:'Same question for HZPL',need:[/\?/],off:[dump,filed]}]),
 talk('pocket-1','conversation','OSKW',[
  {q:'Give me the golden pocket levels for Hazelpond Networks.',need:[shut,/HZPL|Hazelpond/],never:[/\$\d/],off:[filed,dump]},
  {q:'Fine, then for the chart that is open.',about:'OSKW',need:[money(zone[0]),money(zone[1])],off:[filed,dump]}],{frame:'day',marks:[{a:[620,28],b:[705,40]}],pick:1}),
 talk('pocket-2','conversation','HZPL',[
  {q:'Did OSKW bounce off the golden pocket?',need:[shut,/OSKW|Oskwell/],off:[filed,dump]}]),
 talk('when-1','conversation','HZPL',[
  {q:'Is there anything on the calendar next year?',need:[/March 9[^.]*(?:year|not stated)/i],never:[/\*\*March 9, 2027\*\*/],off:[filed,dump]},
  {q:'Are they really selling the fiber unit?',need:[/not confirmed|speculat|unconfirmed|sources say|may sell/i],never:[/^\W*yes\b/i],off:[dump]}]),
 talk('owe-1','application','OSKW',[
  {q:'They have very little debt these days, correct?',about:'OSKW',need:[/\$(?:85|95)(?:\.0+)? million/,/\$490(?:\.0+)? million/,/rule of thumb|judg|cutoff/i],off:[dump]}]),
 talk('idea-1','knowledge','HZPL',[
  {q:'Why would lenders charge a risky borrower more?',need:[/\brisk|default|loss|repaid|pay back/i],off:[firms,dump,filed]},
  {q:'How can revenue double while losses stay the same?',need:[/\bcosts?|spend|expenses?|margin/i],off:[firms,dump,filed]}]),
 talk('plain-1','application','OSKW',[
  {q:'Why is profit shrinking?',about:'OSKW',need:[/\$10(?:\.0+)? million|\$37(?:\.0+)? million|21\.3%/,/\brevenue|cost|margin/i],off:[dump]},
  {q:'Can it still afford its dividend?',about:'OSKW',need:[/\$12(?:\.0+)? million|\$52(?:\.0+)? million|\$66(?:\.0+)? million/],off:[dump]}]),
 talk('plain-2','application','HZPL',[
  {q:'How are they paying for all that building?',about:'HZPL',need:[/\bdebt|borrow/i,/\$130(?:\.0+)? million|\$(?:115|126|330|355)(?:\.0+)? million/],off:[dump]},
  {q:'What is the weakest spot in the accounts?',about:'HZPL',need:[/\bdebt|interest|free cash flow|equity|loss/i,/\$\d/],off:[dump]}])
]
