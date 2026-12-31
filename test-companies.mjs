import assert from 'node:assert/strict'
import {resolveCompanies,findCompanies,scopeRows,scopeHistory} from './companies.mjs'
// A fictional directory. Several names and symbols double as ordinary or financial words.
const directory=Object.fromEntries([
 [1,'DEMO','Demo Robotics Inc'],[2,'OTHR','Other Widgets Corp'],[3,'EPS','Epsilon Fund'],[4,'ALL','Allfiction Corp'],[5,'TRGT','Target Corp'],
 [6,'GOOD','Goodfiction Realty Inc'],[7,'NRTA','North River Air Lines, Inc.'],[8,'NRTB','North River Apparel Inc'],[9,'DUA','Dual Share Holdings Inc.'],[9,'DUB','Dual Share Holdings Inc.'],[10,'BRK-B','Fictional Holdings /DE/'],[11,'F','Fable Motors Co']
].map(([cik_str,ticker,title],i)=>[i,{cik_str,ticker,title}]))
const ask=(question,extra={})=>resolveCompanies(question,{directory,selected:'DEMO',...extra})
const targets=(question,list,extra)=>assert.deepEqual(ask(question,extra).targets,list,question)
{
 const dir={...directory,ion:{ticker:'IONQ',title:'IonQ, Inc.',cik_str:91},bull:{ticker:'BLSH',title:'Bullish',cik_str:92}}
 const opts={directory:dir,selected:'IONQ'}
 for(const pattern of ['Bullish Engulfing','Bullish RSI divergence','Hidden Bullish Divergence','Bullish reversal']){
  const supplied='Assess this day setup for IONQ. '+pattern+' · Confirmed 2026-12-15.'
  targets('What is this company? '+supplied,['IONQ'],{...opts,supplied})
  targets(supplied,['IONQ'],opts)
 }
 targets('Compare IONQ and BLSH',['IONQ','BLSH'],opts)
 targets('What is the P/E of Bullish?',['BLSH'],opts)
 const setup='Assess this day setup for GME and explain the Fibonacci evidence, conflicting signals, uncertainty and invalidation. Piercing Line · 2026-12-14 → 2026-12-15 · Confirmed 2026-12-15 · A gap past the previous close reversed through the midpoint of the prior body. A close below $20.10 would challenge this reading. Fib at 2026-12-15 · Auto · 2026-09-25 $23.06 → 2026-10-15 $28.30 · 78.6% Retracement $24.18 · Above price · close -14.6% from level · tolerance ±$0.24. No directional confirmation.'
 const market={...dir,gme:{ticker:'GME',title:'GameStop Corp.',cik_str:93},food:{ticker:'ABVEF',title:'Above Food Ingredients Inc.',cik_str:94}}
 const chart={directory:market,selected:'GME',supplied:setup}
 targets(setup,['GME'],chart)
 targets(setup,['GME'],{...chart,supplied:''})
 targets(setup+' Compare with ABVEF.',['GME','ABVEF'],chart)
 targets('What about Above Food Ingredients?',['ABVEF'],chart)
 const collision=setup.replace('Piercing Line','Demo Robotics')
 targets(collision,['GME'],{...chart,selected:'IONQ',supplied:collision})
}

// Tickers, cashtags, names and lower-case lookups.
for(const q of ['What is the P/E of OTHR?','othr pe','$OTHR P/E','$othr valuation','What is the P/E of Other Widgets?','other widgets eps','Is Other Widgets cheap?',"OTHR's margin",'WHAT IS THE P/E OF OTHR?'])targets(q,['OTHR'])
targets('Compare DEMO and OTHR',['DEMO','OTHR']);targets('BRK.B price',['BRK-B']);targets('P/E of F',['F']);targets('$F stock',['F'])
targets('Demo Robotics revenue',['DEMO'])
assert.equal(ask('What is the P/E of Other Widgets?').lookup,'What is the P/E of OTHR?')

// Words that are also symbols or company names need clear context.
for(const q of ['latest EPS?','all eps','is this a good pe','Target price for this stock','Is it ALL priced in?','What is the EV?','current P/E','Is the P/E justified?','What does the FDA decision mean for the stock?','What is the outlook for revenue in China?'])targets(q,[])
targets('What is the P/E of Target?',['TRGT']);targets('$ALL P/E',['ALL']);targets('P/E of ALL',['ALL']);targets('Target price for OTHR',['OTHR'])
for(const q of ['Is it ALL priced in?','What does the FDA decision mean for the stock?'])assert.deepEqual(ask(q).unmatched,[])

// Unknown companies are named, never replaced.
for(const [q,name] of [['What is the P/E of ZZZQ?','ZZZQ'],['EPS for ZZZQ','ZZZQ'],['$ZZZQ outlook','ZZZQ'],['ZZZQ P/E','ZZZQ'],['P/E of Unknownco','Unknownco']]){
 const r=ask(q);assert.deepEqual([r.targets,r.unmatched],[[],[name]],q)
}
assert.deepEqual(ask('Compare OTHR and ZZZQ').unmatched,['ZZZQ'])
 assert.deepEqual(resolveCompanies('What was net income for Zephyr Dynamics?',{selected:'DEMO'}).unmatched,[])
 // A named company outside the directory is never answered with the selected one. Segments, periods and places are not companies.
 for(const [q,name] of [['What were the latest earnings of Zephyr Dynamics?','Zephyr Dynamics'],['What was net income for Zephyr Dynamics in 2025?','Zephyr Dynamics'],['Show the balance sheet of Kestrel Harbor and Rail','Kestrel Harbor and Rail'],['What was free cash flow at Zephyr Dynamics Inc.?','Zephyr Dynamics Inc']])assert.deepEqual([ask(q).targets,ask(q).unmatched],[[],[name]],q)
 for(const q of ['What was net income for Fiscal Year 2025?','What was net income for Data Center?','Explain free cash flow for Small Businesses.','What was EPS for the Third Quarter?','What was free cash flow for North America?','What is the price of Crude Oil?','What were earnings for Q3 2025?','What were the latest earnings of the company?','What was revenue for Zephyr Series Products?'])assert.deepEqual(ask(q).unmatched,[],q)
assert.deepEqual(resolveCompanies('P/E of MSFT',{selected:'DEMO'}).unmatched,['MSFT'])
assert.deepEqual(resolveCompanies('P/E of MSFT',{selected:'DEMO',known:['MSFT']}).targets,['MSFT'])

// A shared first name asks which company. One share class is enough, and the open one wins.
const river=ask('What is the P/E of North River?')
assert.deepEqual(river.targets,[]);assert.deepEqual(river.ambiguous.map(c=>c.ticker),['NRTA','NRTB'])
targets('P/E of North River',['NRTB'],{known:['NRTB']})
assert.deepEqual(ask('Review my portfolio against SPY and QQQ').targets,[]);assert.deepEqual(ask('Review my portfolio against SPY and QQQ').unmatched,[])
targets('P/E of Dual Share',['DUA']);targets('P/E of Dual Share',['DUB'],{selected:'DUB'})

// Follow-ups keep the company the user named, unless they moved the chart or named two.
const turn=(content,topic='DEMO')=>({role:'user',content:'['+topic+'] '+content}),reply={role:'assistant',content:'[DEMO] OTHR P/E 200.00×'}
targets('What about its PEG?',['OTHR'],{history:[turn('P/E of OTHR?'),reply]})
targets('and its EPS?',['OTHR'],{history:[turn('P/E of OTHR?'),reply,turn('What about its PEG?'),reply]})
targets('What about its PEG?',[],{history:[turn('P/E of OTHR?','OTHR'),reply]})
targets('P/E for this stock',[],{history:[turn('P/E of OTHR?'),reply]})
targets('Explain the P/E',[],{history:[turn('P/E of OTHR?'),reply]})
const pair=ask('What about its PEG?',{history:[turn('Compare DEMO and OTHR'),reply]})
assert.deepEqual(pair.targets,[]);assert.deepEqual(pair.ambiguous.map(c=>c.ticker),['DEMO','OTHR'])

// Only shared fields reach a question about a company that is not on screen.
const rows={selected:'DEMO',mode:'Balanced',profile:'long term',thesis:'secret',entryPrice:77,latestDaily:{c:80},chart:{},headlines:['x'],priorAnalysis:'x',alerts:{signals:[{text:'DEMO'}]},futureField:1,simulation:{cash:1},
 companies:[{ticker:'DEMO'},{ticker:'OTHR'}],quotes:[{ticker:'DEMO'},{ticker:'OTHR'}],pastDecisions:[{ticker:'DEMO'},{ticker:'OTHR'}],portfolio:{cash:5,latestJournal:[{note:'DEMO note'}],positions:[{ticker:'DEMO'},{ticker:'OTHR'}]}}
const one=scopeRows(rows,['OTHR'],'OTHR risk to me')
assert.deepEqual(Object.keys(one).sort(),['companies','mode','pastDecisions','portfolio','profile','quotes','selected'].sort())
assert(!JSON.stringify(one).includes('DEMO'))
assert.equal(scopeRows(rows,['OTHR'],'How does OTHR fit my portfolio?').portfolio.positions.length,2)
assert.equal(scopeRows(rows,['DEMO'],'DEMO').thesis,'secret')
const both=scopeRows(rows,['DEMO','OTHR'],'compare');assert.equal(both.companies.length,2);assert.equal(both.screenBelongsTo,'DEMO')
assert.equal(rows.portfolio.positions.length,2)

// Earlier replies lose their figures, and other companies' turns are left out.
const past=scopeHistory([turn('My DEMO entry is $77'),{role:'assistant',content:'[DEMO] P/E is 20.00× and revenue rose 12%.'},turn('OTHR looks risky')],['OTHR'])
assert.deepEqual(past.map(m=>m.content),['[DEMO] OTHR looks risky'])
const same=scopeHistory([{role:'assistant',content:'[DEMO] P/E is 20.00× and revenue rose 12%.'}],[])
assert(!/20\.00|12%/.test(same[0].content)&&same[0].content.includes('revenue rose'))
// Question length never changes the answer. 240 characters was once a shortcut.
const pad=(text,size)=>{const lead='Please keep this short and explain your reasoning in plain language for a careful long term reader. ';return (lead.repeat(9).slice(0,size-text.length-1).replace(/\S*$/,m=>'x'.repeat(m.length)).replace(/ x+$/,m=>' '.repeat(m.length))+' '+text).padStart(size)}
for(const size of [239,240,241,242,600,1700]){
 for(const q of ['What is the P/E of ZZZQ?','Is ZZZQ undervalued?','Is zzzq undervalued today?','Should I buy ZZZQ?','Tell me about ZZZQ.']){
  const text=pad(q,size),r=ask(text);assert.equal(text.length,size);assert.deepEqual([r.targets,r.unmatched.map(x=>x.toUpperCase())],[[],['ZZZQ']],size+' '+q)
 }
 targets(pad('What is the P/E of OTHR?',size),['OTHR'])
}
// Pasted data is skipped, but a company named after it is not.
const data='{"note":"'+'fictional sample '.repeat(8)+'","ABCQ":1}'
assert.deepEqual(ask(data+' What is the P/E of ZZZQ?').unmatched,['ZZZQ']);targets(data+' What is the P/E of OTHR?',['OTHR'])
assert.deepEqual(ask('[this is a bracketed remark that runs well past forty characters] P/E of ZZZQ?').unmatched,['ZZZQ'])
// Text the dashboard drafted names its company. Its labels are not unknown symbols, and the user's own words still count.
const draft='Review DEMO SEC TTM figures. Check the NWC price and QTD revenue. '+JSON.stringify([{WXYZ:1,note:'price of QQXX'}])
let mixed=ask(draft,{supplied:draft});assert.deepEqual([mixed.targets,mixed.unmatched],[['DEMO'],[]])
mixed=ask(draft+' What about the P/E of ZZZQ?',{supplied:draft});assert.deepEqual([mixed.targets,mixed.unmatched],[['DEMO'],['ZZZQ']])
assert.deepEqual(ask('What is the P/E of ZZZQ?',{supplied:'not in the question'}).unmatched,['ZZZQ'])

// Typed and spoken questions rarely use capitals. Names are fictional.
const market=Object.fromEntries([[1,'DEMO','Demo Robotics Inc'],[2,'NVDA','Novadyne Corp'],[3,'MP','Mineral Peak Materials Corp'],[4,'GME','Gamefiction Corp'],[5,'F','Fable Motor Co'],[6,'NOW','Nowfiction Inc'],[7,'TGT','Target Corp'],[8,'U','Unityfiction Inc'],
 [9,'A','Agilefiction Inc'],[10,'CASH','Cashfiction Inc'],[11,'IT','Itfiction Inc'],[12,'SEE','Seefiction Corp'],[13,'T','Telefiction Inc'],[14,'GOLD','Goldfiction Inc'],[15,'BIG','Bigfiction Inc'],[16,'ANY','Anyfiction Inc'],[17,'B','Barfiction Co'],[18,'V','Visafiction Inc']].map(([cik_str,ticker,title],i)=>[i,{cik_str,ticker,title}]))
const say=(q,extra={})=>resolveCompanies(q,{directory:market,selected:'DEMO',...extra}),hear=(q,list,extra)=>{const r=say(q,extra);assert.deepEqual([r.targets,r.unmatched,r.ambiguous.length],[list,[],0],q)}
for(const [q,list] of [['Is nvda undervalued today?',['NVDA']],['Is mp a buy?',['MP']],['Compare F and GME.',['F','GME']],['Should I buy F?',['F']],['How does nvda compare to GME?',['NVDA','GME']],
 ['is nvda a good buy right now',['NVDA']],['should i buy f',['F']],['compare f and gme',['F','GME']],['nvda vs gme',['NVDA','GME']],['nvda or gme?',['NVDA','GME']],['f vs t',['F','T']],['whats going on with nvda',['NVDA']],['hey grace how is nvda doing today',['NVDA']],
 ['what do you think about mp',['MP']],['Tell me about F',['F']],['Is F cheap?',['F']],['Is T still overvalued?',['T']],['Should I sell GME or hold F?',['GME','F']],['compare nvda, gme and mp',['NVDA','GME','MP']],['how did f and gme do this year',['F','GME']],
 ["nvda's margins",['NVDA']],['Nvda earnings',['NVDA']],['IS NVDA UNDERVALUED TODAY?',['NVDA']],['SHOULD I BUY F?',['F']],['should i buy fable motor',['F']],['is novadyne overvalued',['NVDA']],['is N V D A undervalued',['NVDA']],['Is M P a buy?',['MP']],
 ['Would you buy nvda at this price?',['NVDA']],['has nvda been falling',['NVDA']],['Is Target a buy?',['TGT']],['compare target and nvda',['TGT','NVDA']],['Should I buy A?',['A']],['Compare A and T',['A','T']],['is v expensive',['V']]])hear(q,list)
// Ordinary words, slang and financial terms stay ordinary, in either case.
for(const q of ['Should I buy now?','should i buy more','should i buy any','is it a buy','Is it cheap?','is this a buy','Is a buy signal showing?','What is a stock?','should u buy this','do u think it is cheap','is now a good time to buy','is it a big risk','compare cash and debt','compare growth and margins','Compare class A and class B shares','Compare Series A and Series B',
 'should i buy the dip','should i buy puts','should i hold','is there any gold exposure here','what do you see on the chart','is the big move over','is tech overvalued?','Is the market expensive?','is growth expensive','Should I buy a stock like this?','is a stock split a buy signal','how does it compare to peers','See the chart. Is it a buy?','Is this cheap for a reason?'])hear(q,[])
// Real doubt gets a question, with the open company as one choice.
for(const [q,ticker] of [['Should I buy NOW?','NOW'],['is target a buy?','TGT'],['is gold a buy?','GOLD']]){const r=say(q);assert.deepEqual([r.targets,r.unmatched,r.ambiguous.map(c=>c.ticker)],[[],[],[ticker,'DEMO']],q)}
// An unknown symbol is reported in any case, alone or beside a known one. A missing directory is no excuse to guess.
for(const q of ['is zzzq a buy?','should i buy zzzq','How does zzzq compare to its peers?','Is ZZZQ cheap?','zzzq vs peers'])assert.deepEqual([say(q).targets,say(q).unmatched.map(x=>x.toUpperCase())],[[],['ZZZQ']],q)
for(const q of ['nvda','whats nvda trading at','so um is nvda like undervalued right now?','is nvda kinda cheap'])hear(q,['NVDA'])
for(const q of ['should i buy covered calls','is lithium overvalued','are semis cheap','honestly should i sell dude','is it cheap or basically fair','cool','hello'])hear(q,[])
{const coins={...market,90:{ticker:'BIXI',title:'Bitcoin Infinity Corp'},91:{ticker:'LTUM',title:'Lithium Corp Holdings'}},coin=(q,selected='DEMO')=>resolveCompanies(q,{directory:coins,selected})
// Coins are not the small company that shares the word.
assert.deepEqual([coin('is bitcoin a buy?').targets,coin('is bitcoin a buy?').unmatched],[[],['bitcoin']])
assert.deepEqual([coin('is bitcoin a buy?','BTC-USD').targets,coin('is bitcoin a buy?','BTC-USD').unmatched],[['BTC-USD'],[]])
assert.deepEqual(coin('is lithium overvalued').targets,[]);assert.deepEqual(coin('Is Bitcoin Infinity a buy?').targets,['BIXI'])}
assert.deepEqual(['is x a buy?','Should I buy X?'].map(q=>say(q).unmatched.join().toUpperCase()),['X','X'])
for(const q of ['compare nvda and zzzq','zzzq vs nvda'])assert.deepEqual([say(q).targets,say(q).unmatched.map(x=>x.toUpperCase())],[['NVDA'],['ZZZQ']],q)
assert.deepEqual(resolveCompanies('Is nvda undervalued today?',{selected:'DEMO'}).unmatched.map(x=>x.toUpperCase()),['NVDA'])
// Comparisons in lower case, typed or spoken. Names are fictional, so nothing is matched by symbol alone.
const shops=Object.fromEntries([[1,'DEMO','Demo Robotics Inc'],[2,'AAX','Applefic Inc.'],[3,'F','Fordfic Motor Co'],[4,'MSX','Microfic Corp'],[5,'TGT','Target Corp'],[6,'WMX','Walfic Inc.'],[7,'GNM','General Fictors Co'],[8,'FDX','Fordfic Corp'],[9,'E','Enific Spa'],[10,'P','Purefic Inc'],[11,'S','Sentific Inc'],[12,'PLX','Palafic Technologies Inc.'],[13,'OTX','Outlook Fictions, Inc.'],[14,'GRX','Grown Fictions Corp']].map(([cik_str,ticker,title],i)=>[i,{cik_str,ticker,title}])),shop=q=>resolveCompanies(q,{directory:shops,selected:'DEMO'})
for(const [q,list] of [['is fordfic or applefic cheaper?',['FDX','AAX']],['is applefic cheaper than fordfic?',['AAX','FDX']],['is applefic or microfic the better buy?',['AAX','MSX']],['what is the p/e for applefic and fordfic?',['AAX','FDX']],['Is Applefic or Microfic the better buy?',['AAX','MSX']],['which is cheaper, applefic or fordfic',['AAX','FDX']],['applefic or fordfic, which is cheaper?',['AAX','FDX']],
 ['is applefic more expensive than microfic',['AAX','MSX']],['hey grace um is applefic or microfic cheaper right now',['AAX','MSX']],['is applefic a better buy than microfic',['AAX','MSX']],['whats the p/e of applefic and microfic',['AAX','MSX']],['is general fictors or applefic cheaper',['GNM','AAX']],['is target or walfic cheaper',['TGT','WMX']],['is applefic, microfic or walfic the best buy',['AAX','MSX','WMX']],
 ['does applefic have better margins than microfic',['AAX','MSX']],['is applefic safer than microfic',['AAX','MSX']],['is aax or msx cheaper',['AAX','MSX']],['is f cheaper than aax',['F','AAX']],['what is the p/s of applefic and fordfic',['AAX','FDX']],['whats the p/e for palafic and applefic',['PLX','AAX']],['should i pick applefic over fordfic',['AAX','FDX']],['is e cheaper than s',['E','S']],['applefic microfic or walfic which one',['AAX','MSX','WMX']],['pick one applefic or walfic',['AAX','WMX']],['has applefic grown faster than microfic',['AAX','MSX']],['is the p/e lower than palafic',['PLX']],['show me revenue for applefic and microfic',['AAX','MSX']]]){const r=shop(q);assert.deepEqual([r.targets,r.unmatched,r.ambiguous],[list,[],[]],q)}
// A name that cannot be found is reported, never replaced by the open company.
for(const [q,list,missing] of [['is hyunfic cheaper than applefic',['AAX'],['hyunfic']],['is applefic cheaper than hyunfic',['AAX'],['hyunfic']],['is hyunfic or kiafic cheaper?',[],['hyunfic','kiafic']],['is hyunfic cheaper than kiafic',[],['hyunfic','kiafic']],['is applefic or kiafic the better buy',['AAX'],['kiafic']],['is applefic or united cheaper',['AAX'],['united']],['is applefic bigger than hyunfic',['AAX'],['hyunfic']],['what is the p/e for applefic and hyunfic?',['AAX'],['hyunfic']],['applefic or hyunfic?',['AAX'],['hyunfic']]]){const r=shop(q);assert.deepEqual([r.targets,r.unmatched],[list,missing],q)}
for(const q of ['what is the outlook for revenue and margins','is revenue growing faster than expected','is it cheaper than peers','is it cheaper than last year','is it cheaper than usual','is growth or value better','are margins better than expected','is debt cheaper than equity','are calls or puts cheaper','is now or later the better time to buy','is it cheaper or more expensive than before','what is the p/e for this and last year','is revenue or income the better measure','is this cheaper than its rivals','is the stock cheaper than the industry average'])assert.deepEqual([shop(q).targets,shop(q).unmatched,shop(q).ambiguous],[[],[],[]],q)
// Replies use single letters too. Only companies already in the answer count.
assert.deepEqual(findCompanies('F trades at 12×, while GME trades at 30×. A gap that size matters.',{directory:market,known:['F','GME'],strict:true}).found.map(x=>x.symbol),['F','GME'])
assert.deepEqual(findCompanies('A fair reading is that A trades at 12×.',{directory:market,known:['A'],strict:true}).found.map(x=>x.start),[23])
hear('What about its PEG?',['F'],{history:[turn('Should I buy F?')]})
// Quarter and fiscal year labels are periods, not symbols.
for(const q of ['What was Q3 revenue?','Compare Q1 2026 with Q1 2025','How did Q1 compare with Q4?','FY25 revenue?','Compare FY2025 with FY2024']){const r=resolveCompanies(q,{directory:{0:{cik_str:1,ticker:'DEMO',title:'Demo Robotics Inc'}},selected:'DEMO',known:[],history:[]});assert.deepEqual([r.targets,r.unmatched],[[],[]],q)}
console.log('Company names, unknown symbols, common words, share classes, follow-ups, scoped context and history passed')
