// New conversations for the v1.1.3.2 corrections. They were written after the candidate was frozen and before any of its answers to them were seen.
// All companies, prices and headlines are fictional. Used up after the first run, so a later pass is regression evidence only.
import {company} from './verify-exam.mjs'
import {dailyBars,pocket,million} from './verify-talk.mjs'

const list=[
 // A profitable roaster. Stock and unpaid bills grow faster than sales in 2025, so free cash flow falls from 37 to 22.
 {cik:9701,ticker:'TMLO',name:'Tamarlo Coffee Roasters Corp',revenue:[300,330,372,410],cost:[180,200,223,250],research:[0,0,0,0],admin:[70,76,84,92],operating:[50,54,65,68],interest:[4,4,5,6],tax:[10,11,13,13],net:[36,39,47,49],ocf:[48,50,61,52],capex:[20,22,24,30],
  receivables:[30,33,38,52],inventory:[40,44,50,71],payables:[28,30,33,36],cash:[60,66,80,74],securities:[0,0,0,0],ppe:[230,240,255,275],current:[140,155,180,210],assets:[420,450,495,540],due:[60,64,70,88],debtCurrent:[5,5,5,10],debtNon:[80,75,70,90],liabilities:[200,205,215,250],equity:[220,245,280,290],shares:()=>25e6},
 // A young robot maker. The loss narrows from 34 to 26 and free cash flow is −28, then −20.
 {cik:9702,ticker:'GVNT',name:'Grevent Robotics Inc',revenue:[55,71,96,130],cost:[38,47,60,78],research:[30,36,41,44],admin:[25,28,30,33],operating:[-38,-40,-35,-25],tax:[0,0,0,0],net:[-36,-38,-34,-26],ocf:[-30,-28,-19,-8],capex:[5,6,9,12],comp:[6,8,11,15],
  receivables:[9,12,17,24],payables:[6,7,9,12],cash:[150,112,90,72],securities:[50,40,20,10],ppe:[20,23,28,35],current:[215,170,135,115],assets:[250,210,185,200],due:[25,30,36,48],debtCurrent:[0,0,0,0],debtNon:[20,20,20,20],liabilities:[60,62,66,80],equity:[190,148,119,120],shares:i=>(40+3*i)*1e6}
]
export const companies=Object.fromEntries(list.map(d=>[d.ticker,company(d)]))
export const bars={
 TMLO:dailyBars([[0,40],[300,55],[560,48],[700,84],[735,66],[759,71]]),
 GVNT:dailyBars([[0,22],[350,10],[640,31],[720,18],[759,21]])
}
export const news={GVNT:[],TMLO:[
 {title:'Tamarlo Coffee Roasters annual meeting scheduled for May 14, 2027',publisher:'Example Wire',date:'2026-12-18',url:'https://news.example/tmlo-1',related:['TMLO']},
 {title:'Tamarlo Coffee Roasters to open a second roasting plant on June 3',publisher:'Example Wire',date:'2026-12-12',url:'https://news.example/tmlo-2',related:['TMLO']}]}

const firms=/\b(?:Tamarlo|TMLO|Grevent|GVNT)\b/i,dump=/Diluted EPS · fiscal year[\s\S]*Net income · fiscal year/,filed=/SEC figures for/,shut=/\bnot open\b|\bopen the\b[^.]{0,40}\bchart\b/i
const money=p=>new RegExp('\\$'+p.replace('.','\\.')),zone=pocket({from:84,to:66})
const talk=(id,track,selected,turns,screen={})=>({id,track,screen:{selected,...screen},turns})
export const conversations=[
 // ---- Sums on invented numbers, beside an open company
 talk('sum-1','application','TMLO',[
  // 620 + 140
  {q:'I am sketching a made-up chocolate company. Its shares together are worth $620 million and borrowings net of cash come to $140 million. What does the whole thing cost?',need:[/\$760(?:\.0+)?\s?(?:million|M)\b/i],off:[firms]},
  // 90 + 25 − 40 + 5
  {q:'Toy example. Market value is $90 million, bank debt $25 million, cash $40 million, and outside owners of a subsidiary hold $5 million. What is the enterprise value?',need:[/\$80(?:\.0+)?\s?(?:million|M)\b|\$5(?:\.0+)? million[^?]*\?/i],never:[/\bis \$75(?:\.0+)? million/i],off:[firms]}]),
 talk('sum-2','application','GVNT',[
  // (2,000 − 300) ÷ 170
  {q:'An imaginary retailer has an equity value of $2 billion, net cash of $300 million and EBITDA of $170 million. What multiple of EBITDA is it on?',need:[/\b10(?:\.0+)?\s?(?:×|x|times)/i],off:[firms]},
  // 450 − 120 + 30 − 10
  {q:'A pretend firm has an enterprise value of $450 million, $120 million of borrowings, $30 million of cash and $10 million of preferred stock. What is left for the common shareholders?',need:[/\$350(?:\.0+)?\s?(?:million|M)\b/i],off:[firms]}]),
 talk('idea-1','knowledge','TMLO',[
  {q:'Why would it be a mistake to subtract cash from net debt again?',need:[/\balready|twice|double/i,/\bcash\b/i],off:[firms,dump,filed]},
  {q:'Is paying down debt always the best use of spare money?',need:[/^\W*(?:\*\*)?(?:no|not)\b|depends|not always/i,/\binterest|return|invest/i],off:[firms,dump,filed]}]),
 talk('idea-2','knowledge','GVNT',[
  {q:'How can profit go up while the share price goes down?',need:[/\bexpect|priced|forecast|outlook|growth|multiple|risk/i],off:[firms,dump,filed]}]),
 // ---- The last question for another company
 talk('again-1','conversation','TMLO',[
  {q:'What did they spend on capital projects in 2024?',about:'TMLO',need:[million(24)],off:[dump]},
  {q:'Could you run that for Grevent too?',about:'GVNT',need:[million(9),/2024/],off:[dump]},
  {q:'How has that changed since?',about:'GVNT',need:[million(12)],off:[dump]}]),
 talk('again-2','conversation','GVNT',[
  {q:'Did it burn cash in 2025?',about:'GVNT',need:[/-?\$20(?:\.0+)? million|-?\$8(?:\.0+)? million/],off:[dump]},
  {q:'What about Tamarlo Coffee?',about:'TMLO',need:[/\$(?:22|52)(?:\.0+)? million/],off:[dump]},
  {q:'Why was it weaker than the year before?',about:'TMLO',need:[/\binventor|receivable|capital spending|customers/i,/\$\d|\d%/],off:[dump]}]),
 talk('again-3','conversation','TMLO',[
  {q:'Explain what retained earnings are.',need:[/\bprofit|earnings/i,/\bkept|keep|retain|not paid|dividend/i],off:[dump,filed]},
  {q:'Repeat that for GVNT.',need:[/\?/],off:[dump,filed]}]),
 talk('again-4','conversation','TMLO',[
  {q:'Who has more cash, TMLO or GVNT?',need:[/\$74(?:\.0+)? million/,/\$(?:72|82)(?:\.0+)? million/],off:[/\bEPS\b/]},
  {q:'And who owes more?',need:[/\$(?:90|100)(?:\.0+)? million/,/\$20(?:\.0+)? million/],off:[/\bEPS\b/]}]),
 // ---- Charts
 talk('chart-1','conversation','TMLO',[
  {q:'What price range is the golden pocket on Grevent?',need:[shut,/GVNT|Grevent/],never:[/\$\d/],off:[filed,dump]},
  {q:'And on the chart I have open?',about:'TMLO',need:[money(zone[0]),money(zone[1])],off:[filed,dump]}],{frame:'day',marks:[{a:[700,84],b:[735,66]}],pick:1}),
 talk('chart-2','conversation','GVNT',[
  {q:'Has Tamarlo reached its golden pocket yet?',need:[shut,/TMLO|Tamarlo/],off:[filed,dump]},
  {q:'Where do the 0.618 and 0.65 levels sit for TMLO?',need:[shut,/TMLO|Tamarlo/],off:[filed,dump]}]),
 // ---- Dates
 talk('dates-1','conversation','TMLO',[
  {q:'Which dates should I put in my diary for this company?',need:[/May 14, 2027/,/June 3[^.]*(?:year|not stated)/i],never:[/June 3, 2027\*\*/],off:[filed,dump]},
  {q:'Which of those are certain?',need:[/May 14/,/June 3/,/not (?:stated|confirmed|certain)|no year|unclear/i],off:[filed,dump]},
  {q:'Does anything happen in 2027?',need:[/May 14, 2027/],off:[filed,dump]}]),
 // ---- Judgement about debt
 talk('debt-1','application','GVNT',[
  {q:'It hardly owes anything, does it?',about:'GVNT',need:[million(20),/\$200(?:\.0+)? million|10(?:\.0)?%/,/rule of thumb|judg|cutoff/i],off:[dump]}]),
 talk('debt-2','application','TMLO',[
  {q:'Would you call its borrowing heavy?',about:'TMLO',need:[/\$(?:90|100)(?:\.0+)? million/,/\bcash|assets|equity|interest/i],off:[dump]}]),
 // ---- Ordinary questions
 talk('plain-1','application','TMLO',[
  {q:'Why did free cash flow drop even though sales went up?',about:'TMLO',need:[/\$22(?:\.0+)? million/,/\binventor|receivable|capital spending/i],off:[dump]},
  {q:'Should that worry me?',about:'TMLO',need:[/\bcash|inventor|receivable/i,/\b(?:cannot|do not|does not|not (?:show|prove|settle|by itself))\b|depends|watch|check/i],off:[dump]}]),
 talk('plain-2','application','GVNT',[
  {q:'Are they getting closer to making money?',about:'GVNT',need:[/\bloss\b/i,/\$26(?:\.0+)? million|\$25(?:\.0+)? million/],off:[dump]},
  {q:'At this pace, when would the cash run out?',about:'GVNT',need:[/\$(?:82|72)(?:\.0+)? million/,/\byears?\b/i],off:[dump]}]),
 talk('plain-3','application','TMLO',[
  {q:'What changed most on the balance sheet?',about:'TMLO',need:[/\binventor|receivable/i,/\$\d|\d%/],off:[dump]},
  {q:'How much of each sales dollar is left after making the product?',about:'TMLO',need:[/39(?:\.0)?%|39 cents/],off:[dump]}])
]
