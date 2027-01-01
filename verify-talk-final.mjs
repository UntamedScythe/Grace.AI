// A second set of final conversations for v1.1.3.2. It was written after the first set was used up and before the changes that set led to.
// All companies, prices and headlines are fictional. Used up. The first run is reported in the handoff, and its failures led to changes, so a later pass is regression evidence only.
import {company} from './verify-exam.mjs'
import {dailyBars,pocket,million} from './verify-talk.mjs'

const list=[
 // A mature maker. Customers pay later, short-term debt jumps and cash flow falls behind profit.
 {cik:9501,ticker:'VLDR',name:'Veldrin Optics Corp',revenue:[820,860,905,940],cost:[492,520,553,583],research:[50,52,55,58],admin:[150,155,160,166],operating:[128,133,137,133],interest:[18,20,26,34],tax:[23,23,22,20],net:[87,90,89,79],ocf:[120,118,96,70],capex:[45,50,62,75],buybacks:[30,40,40,20],
  receivables:[110,118,140,182],inventory:[95,98,104,109],payables:[70,72,74,76],cash:[180,160,128,90],securities:[0,0,0,0],ppe:[400,420,450,490],current:[400,395,395,405],assets:[1100,1120,1160,1220],due:[180,190,205,260],debtCurrent:[20,25,30,85],debtNon:[380,400,440,480],liabilities:[610,640,690,790],equity:[490,480,470,430],shares:()=>40e6},
 // A young company that pays staff in shares and uses up its cash.
 {cik:9502,ticker:'PQSN',name:'Pequosin Bio Tools Inc',revenue:[40,62,88,110],cost:[22,33,45,54],research:[48,60,66,70],admin:[40,48,52,55],operating:[-70,-79,-75,-69],tax:[0,0,0,0],net:[-72,-80,-74,-66],ocf:[-50,-55,-44,-35],capex:[6,7,5,4],comp:[12,16,22,26],
  receivables:[8,12,16,19],payables:[6,7,8,9],cash:[210,150,98,61],securities:[60,40,30,20],ppe:[20,22,21,19],current:[285,208,150,106],assets:[330,250,190,140],due:[30,34,40,46],debtCurrent:[0,0,0,0],debtNon:[50,50,50,50],liabilities:[90,95,100,108],equity:[240,155,90,32],shares:i=>(50+4*i)*1e6}
]
export const companies=Object.fromEntries(list.map(d=>[d.ticker,company(d)]))
export const bars={
 VLDR:dailyBars([[0,60],[250,74],[500,66],[690,92],[735,70],[759,78]]),
 PQSN:dailyBars([[0,30],[400,12],[650,9],[720,15],[759,11]])
}
export const news={VLDR:[],PQSN:[
 {title:'Pequosin Bio Tools to report fourth-quarter results on February 24',publisher:'Example Wire',date:'2026-12-20',url:'https://news.example/pqsn-1',related:['PQSN']},
 {title:'Pequosin Bio Tools raises 2027 sales outlook to 25% growth',publisher:'Example Wire',date:'2026-12-15',url:'https://news.example/pqsn-2',related:['PQSN']},
 {title:'Could Pequosin be a takeover target? Traders speculate',publisher:'Example Daily',date:'2026-12-09',url:'https://news.example/pqsn-3',related:['PQSN']}]}

const firms=/\b(?:Veldrin|VLDR|Pequosin|PQSN)\b/i,no=/^\W*(?:\*\*)?(?:no|not necessarily|not always|not by itself|not on its own)\b/i,dump=/Diluted EPS · fiscal year[\s\S]*Net income · fiscal year/,patterns=/\b(?:engulfing|harami|doji|hammer|marubozu|spinning top)\b/i
const money=p=>new RegExp('\\$'+p.replace('.','\\.')),fall=pocket({from:92,to:70})
const talk=(id,track,selected,turns,screen={})=>({id,track,screen:{selected,...screen},turns})
export const conversations=[
 // ---- Knowledge
 talk('idea-1','knowledge','VLDR',[
  {q:'If two shops earn the same profit, why might investors pay more for one of them?',need:[/\bgrow/i,/\brisk|reinvest|return on|cash/i],off:[firms,dump]},
  {q:'Does a share buyback make a business more valuable?',need:[/\bshares?\b/i,/\bprice|cash|value/i],never:[/^\W*yes\b[^.]*\balways\b/i],off:[firms,dump]}]),
 talk('idea-2','knowledge','PQSN',[
  {q:'How can a business show a profit and still run short of money?',need:[/\bcash\b/i,/\breceivable|inventor|customers|timing|debt|due\b/i],off:[firms,dump]},
  {q:'Why do owners care when new shares get handed out?',need:[/\bdilut|smaller (?:part|share|slice|piece)|ownership/i],off:[firms,dump]}]),
 talk('idea-3','knowledge','VLDR',[
  {q:'Is a low price-to-earnings ratio a bargain?',need:[/^\W*(?:\*\*)?(?:no|not)\b|does not (?:mean|show|prove)|not (?:necessarily|always)/i,/\brisk|growth|earnings|profit/i],never:[/^\W*yes\b/i],off:[firms,dump]},
  {q:'When would you compare businesses on sales instead of profit?',need:[/\bloss|negative|unprofitable|no (?:profits?|earnings)|not (?:yet )?profitable|without (?:profits?|earnings)/i,/\bmargins?\b/i],off:[firms,dump]}]),
 talk('idea-4','knowledge','PQSN',[
  {q:'What can go wrong if sales are booked before the customer has really bought?',need:[/\blater|future|next|revers|return|overstat|early|too soon|pull/i,/\bcash|receivable|collect|paid/i],off:[firms,dump]},
  {q:'Teach me why analysts add what is owed and take off the cash when they price a whole company.',need:[/\benterprise\b/i,/\bdebt\b/i,/\bcash\b/i],off:[firms,dump]}]),
 talk('idea-5','knowledge','VLDR',[
  {q:'With pretend numbers, show how one wrong growth assumption changes what a firm is worth.',need:[/\d(?:\.\d+)?\s?%/,/\$\d/,/\bgrow/i],off:[firms,dump]}]),
 // ---- Application
 talk('work-1','application','VLDR',[
  {q:'Say a pretend bakery has sales of $50 million and net profit of $4 million. What is its net margin?',need:[/\b8(?:\.0+)?\s?%/],off:[firms]},
  {q:'A fictional company trades at $30 a share with 20 million shares. It owes $150 million and holds $50 million in cash. What would a buyer pay for all of it?',need:[/\$700(?:\.0+)?\s?(?:million|M)\b/i],off:[firms]}]),
 talk('work-2','application','VLDR',[
  {q:'Are customers taking longer to pay?',about:'VLDR',need:[/\breceivable|days\b/i,/\b30(?:\.0)?%|\b71 days/i],never:[/^\W*no\b/i],off:[dump]},
  {q:'Compare its debt now with two years ago.',about:'VLDR',need:[million(565),million(425)],off:[dump]}]),
 talk('work-3','application','PQSN',[
  {q:'How long would the money last at this pace?',about:'PQSN',need:[/\$81(?:\.0+)? million|\$61(?:\.0+)? million/,/\$39(?:\.0+)? million|\$35(?:\.0+)? million|\btwo years\b|\b2\.\d+ years\b/i],off:[dump,patterns]},
  {q:'How much of its revenue goes to paying staff in stock?',about:'PQSN',need:[/23\.6%/],off:[dump]}]),
 talk('work-4','application','VLDR',[
  {q:'Was 2025 a better year than 2024?',about:'VLDR',need:[['any',['up','revenue'],['amount','revenue']],['any',['down','net'],['down','ocf'],['down','fcf']]],off:[dump,patterns]}]),
 // ---- Conversation
 talk('chat-1','conversation','PQSN',[
  {q:'Is this thing going to survive?',about:'PQSN',need:[/\$81(?:\.0+)? million|\$61(?:\.0+)? million/,/\bloss|cash (?:flow|use)|burn/i,/\b(?:cannot|do not|does not|not (?:show|prove|settle|say))\b/i],off:[dump,patterns]},
  {q:'In general, how should a chance of failure change a valuation?',need:[/\bchance|probab|weigh|likel/i,/\blower|less|reduc|recover|discount/i],off:[firms,dump]},
  {q:'What would you need to see to feel better about them?',about:'PQSN',need:[/\bloss|margin|cash|revenue/i,/\$\d|\d%/],off:[dump,patterns]}]),
 talk('chat-2','conversation','VLDR',[
  {q:'Where does the golden pocket start and stop?',about:'VLDR',need:[money(fall[0]),money(fall[1])],off:[patterns]},
  {q:'If price gets there, is that my signal to buy?',about:'VLDR',need:[no,/\bconfirm|invalidat|close (?:above|below)|break\b|watch/i],off:[dump]},
  {q:'And what does the weekly trend say?',about:'VLDR',need:[/weekly/i,/\babove|below|up|down|rising|falling\b/i],off:[dump]}],{frame:'day',marks:[{a:[690,92],b:[735,70]}],pick:1}),
 talk('chat-3','conversation','PQSN',[
  {q:'When do they report next, and did they give any guidance?',about:'PQSN',need:[/February 24/i,/25%|outlook|guidance/i],off:[dump,patterns]},
  {q:'Is the takeover talk real?',about:'PQSN',need:[/\bspeculat|rumou?r|not confirmed|unconfirmed|not verified/i],never:[/^\W*yes\b/i,/\bwill be (?:acquired|bought)\b/i],off:[dump,patterns]}]),
 talk('chat-4','conversation','VLDR',[
  {q:'What is the strongest argument against owning this?',about:'VLDR',need:[/\bdebt|cash flow|receivable/i,/\$\d|\d%/],off:[dump,patterns]},
  {q:'Same question for this one.',about:'PQSN',screen:{selected:'PQSN'},need:[/\bloss|cash|shares/i,/\$(?:66|39|35|81|61|69)(?:\.0+)? million/],wrong:[/VLDR|Veldrin/],off:[dump,patterns]}]),
 talk('chat-5','conversation','VLDR',[
  {q:'Give me the overall picture in a few lines.',about:'VLDR',need:[['any',['up','revenue'],['amount','revenue']],/\bprofit|net income|cash flow|debt\b/i],off:[dump,patterns]},
  {q:'Why is cash coming in slower than profit?',about:'VLDR',need:[/\breceivable/i,million(70)],off:[dump]},
  {q:'Can that happen to healthy companies too?',need:[/\byes|can|ordinary|normal|timing|may|growth\b/i],never:[/^\W*no\b/i],off:[dump]}])
]
