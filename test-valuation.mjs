// Valuation lessons, formulas and sums a user makes up. Expected numbers were worked out by hand and are written as plain figures. Every company is fictional.
import assert from 'node:assert/strict'
import {formulas,readInputs,workout} from './valuation-math.mjs'
import {module as valuation} from './academy-valuation.mjs'
import {checkModule,lesson,matchLessons,conceptQuestion} from './academy.mjs'
import {checkLesson,lessonReply} from './lesson-answer.mjs'
import {financialReply} from './financial-answer.mjs'
import {statements} from './statements.mjs'
import {company} from './verify-exam.mjs'
let checks=0
const equal=(a,b,why)=>{assert.deepEqual(a,b,why);checks++},near=(a,b,why)=>{assert(Math.abs(a-b)<.005,(why||'')+' '+a+' is not '+b);checks++},ok=(v,why)=>{assert(v,why);checks++},match=(a,b,why)=>{assert.match(a,b,why);checks++},never=(a,b,why)=>{assert.doesNotMatch(a,b,why);checks++}
const f=formulas

// ---- Formulas
near(f.enterpriseValue({equity:300,debt:200,cash:40}),460);near(f.equityValue({enterprise:460,debt:200,cash:40}),300);near(f.perShare({equity:300,shares:20}),15)
near(f.multiple({value:460,measure:115}),4);near(f.cashYield({cash:30,value:600}),5);near(f.presentValue({amount:121,rate:10,years:2}),100)
near(f.perpetuity({next:12,rate:9,growth:3}),200);near(f.reinvestmentRate({growth:6,returnOnCapital:12}),50);near(f.growthFrom({reinvested:50,returnOnCapital:12}),6)
near(f.costOfEquity({riskFree:4,beta:1.2,premium:5}),10)
// 60 of equity at 10% and 40 of debt at 5% before a 20% tax rate: (600 + 160) / 100.
near(f.costOfCapital({equity:60,debt:40,equityCost:10,debtCost:5,tax:20}),7.6)
near(f.survivalValue({going:500,failed:100,chance:25}),400)
// 10 options at $20 raise $200, which buys back 5 shares at $40. Five are new.
near(f.dilutedShares({shares:100,options:10,strike:20,price:40}),105);near(f.dilutedShares({shares:100,options:10,strike:40,price:40}),100);near(f.dilutedShares({shares:100,options:10,strike:50,price:40}),100)
near(f.ownership({held:1000,shares:100000,issued:25000}),.8);near(f.epsFrom({revenue:100,variable:50,fixed:40,shares:10}),1)
// Interest 5 and tax 20% leave (50 − 30 − 5) × 0.8 = 12. A loss gets no tax credit.
near(f.epsFrom({revenue:100,variable:50,fixed:30,interest:5,tax:20,shares:10}),1.2);near(f.epsFrom({revenue:50,variable:50,fixed:40,tax:20,shares:10}),-1.5)
// Growth equal to the discount rate makes each of the ten years worth 100. The rest is 102 / 0.08 = 1,275.
near(f.cashValue({cash:100,growth:10,years:10,rate:10,terminal:2}),2275);near(f.terminalShare({cash:100,growth:10,years:10,rate:10,terminal:2}),56.04)
// No growth at all is a plain perpetuity, however long the forecast is.
near(f.cashValue({cash:100,growth:0,years:5,rate:10,terminal:0}),1000);near(f.cashValue({cash:100,growth:0,years:10,rate:10,terminal:0}),1000)

// ---- Inputs that have no answer. None of them turns into zero or infinity.
for(const [name,input] of [
 ['enterpriseValue',{equity:300,cash:40}],['enterpriseValue',{equity:300,debt:200}],['enterpriseValue',{equity:300,debt:null,cash:40}],['enterpriseValue',{equity:300,debt:-1,cash:0}],['equityValue',{enterprise:300,debt:undefined,cash:40}],
 ['perShare',{equity:300,shares:0}],['perShare',{equity:300,shares:-5}],['multiple',{value:300,measure:0}],['multiple',{value:300,measure:-10}],['multiple',{value:-300,measure:-10}],['cashYield',{cash:10,value:0}],
 ['presentValue',{amount:100,rate:-100,years:1}],['perpetuity',{next:10,rate:5,growth:5}],['perpetuity',{next:10,rate:5,growth:7}],['perpetuity',{next:-10,rate:9,growth:3}],['perpetuity',{next:0,rate:9,growth:3}],
 ['cashValue',{cash:100,growth:5,years:10,rate:2,terminal:2}],['cashValue',{cash:-100,growth:5,years:10,rate:9,terminal:2}],['cashValue',{cash:100,growth:5,years:7,rate:9,terminal:2}],['terminalShare',{cash:0,growth:5,years:10,rate:9,terminal:2}],
 ['reinvestmentRate',{growth:6,returnOnCapital:0}],['reinvestmentRate',{growth:6,returnOnCapital:-4}],['costOfEquity',{riskFree:4,beta:NaN,premium:5}],['costOfCapital',{equity:0,debt:40,equityCost:10,debtCost:5,tax:20}],
 ['survivalValue',{going:500,failed:100,chance:120}],['dilutedShares',{shares:0,options:1,strike:1,price:2}],['dilutedShares',{shares:100,options:10,strike:20}],['ownership',{held:1,shares:0,issued:5}],['epsFrom',{revenue:100,variable:50,fixed:40,shares:0}]
])equal(f[name](input),null,name+' '+JSON.stringify(input))
for(const [name,run] of Object.entries(f))equal(run({}),null,name+' without inputs')

// ---- Every lesson has an example, and its numbers are right
equal(checkModule(valuation),[])
const facts={
 'price-and-value':[[100*(30-18)/30,40,/40% below/]],
 'enterprise-and-equity':[[300+200-40,460,/= \$460 million/]],
 'discounted-cash-flow':[[f.presentValue({amount:110,rate:10,years:1}),100,/\$110 ÷ 1\.10 = \$100/],[f.presentValue({amount:121,rate:10,years:2}),100,/\$121 ÷ 1\.10² = \$100/]],
 'discount-rate':[[f.costOfEquity({riskFree:4,beta:1.2,premium:5}),10,/= 10%/],[f.presentValue({amount:110,rate:15,years:1}),95.65,/\$95\.65 at 15%/]],
 'growth-and-reinvestment':[[f.reinvestmentRate({growth:6,returnOnCapital:30}),20,/6% ÷ 30% = 20%/],[100*(1-.2),80,/\$80 million/],[f.reinvestmentRate({growth:6,returnOnCapital:12}),50,/reinvests 50%/]],
 'terminal-value':[[f.perpetuity({next:12,rate:9,growth:3}),200,/= \$200 million/],[f.perpetuity({next:12,rate:9,growth:5}),300,/\$300 million/]],
 'unprofitable-companies':[[400*.15,60,/\$60 million/],[30*4,120,/\$120 million/]],
 'failure-risk':[[f.survivalValue({going:500,failed:100,chance:25}),400,/= \$400 million/]],
 'stock-pay-and-options':[[f.ownership({held:1000,shares:100000,issued:25000}),.8,/= 0\.8%/],[2000000*.01,20000,/\$20,000/],[2000000*.008,16000,/\$16,000/]],
 'peer-selection':[[(8+9+10+11+42)/5,16,/average is 16×/],[[8,9,10,11,42][2],10,/middle value is 10×/]],
 'choosing-a-multiple':[[f.multiple({value:100,measure:10}),10,/or 10×/],[f.multiple({value:250,measure:10}),25,/or 25×/]],
 'sensitivity-and-scenarios':[[f.perpetuity({next:6,rate:10,growth:2}),75,/\$75 million/],[f.perpetuity({next:6,rate:8,growth:2}),100,/\$100 million/],[f.perpetuity({next:6,rate:12,growth:2}),60,/\$60 million/]],
 'operating-leverage':[[f.epsFrom({revenue:100,variable:50,fixed:40,shares:10}),1,/\$1\.00/],[f.epsFrom({revenue:120,variable:50,fixed:40,shares:10}),2,/= \$2\.00/],[f.epsFrom({revenue:120,variable:50,fixed:55,shares:10}),.5,/\$0\.50/]],
 'profit-and-solvency':[[5-20,-15,/used \$15 million/]],
 'lasting-improvement':[[16-3-2-10,1,/rose \$1 million/]]
}
equal(Object.keys(facts).sort(),valuation.lessons.map(l=>l.id).sort(),'every lesson is checked')
for(const [id,list] of Object.entries(facts))for(const [got,want,text] of list){near(got,want,id);match(lesson(id).example,text,id)}
for(const l of valuation.lessons){
 for(const [,,name] of l.formulas)ok(name in f,l.id+' '+name)
 // The lesson's own words pass its own check, so a correct answer is never refused for agreeing with it.
 for(const text of [l.explain,...l.reading,...l.steps])for(const re of l.wrong)never(text,re,l.id)
}

// ---- Choosing a lesson. The questions are new wordings.
for(const [q,id] of [
 ['Is a falling share price a sign that a stock is cheap compared with its intrinsic value?','price-and-value'],['What does margin of safety mean?','price-and-value'],['Why is enterprise value used in takeovers?','enterprise-and-equity'],['How does a DCF work?','discounted-cash-flow'],
 ['What is a cost of equity?','discount-rate'],['Does growth always add value?','growth-and-reinvestment'],['How is terminal growth chosen?','terminal-value'],['How do you value a company that has negative earnings?','unprofitable-companies'],['How should the chance of bankruptcy change a valuation?','failure-risk'],
 ['How do stock options dilute shareholders?','stock-pay-and-options'],['How do I pick a peer group?','peer-selection'],['Why do some companies deserve higher multiples?','choosing-a-multiple'],['What is a sensitivity table for?','sensitivity-and-scenarios'],['What is operating leverage?','operating-leverage'],
 ['Can a profitable company go bankrupt?','profit-and-solvency'],['How can I tell lasting growth from a temporary boost?','lasting-improvement']
]){equal(matchLessons(q)[0]?.lesson.id,id,q);ok(conceptQuestion(q),q)}
// A question about one company or a chart stays away from the lessons.
for(const q of ['What is its enterprise value?','What was its EPS in 2024?','Is the stock overbought?','What is my margin?'])ok(!conceptQuestion(q),q)
// Nearly the same sentence, once right and once wrong.
for(const [id,right,wrong] of [
 ['growth-and-reinvestment','Growth adds value only when new capital earns more than it costs.','More growth always creates value for shareholders.'],
 ['terminal-value','Lasting growth has to stay below the discount rate, because the sum would never end.','Lasting growth can stay above the discount rate for good.'],
 ['choosing-a-multiple','A low multiple can reflect slow growth or high risk.','A low P/E always means the stock is cheap.'],
 ['stock-pay-and-options','Stock compensation is a real cost that owners pay with a part of the company.','Stock compensation is not a real cost because no cash is paid.'],
 ['discount-rate','A higher discount rate lowers the value of the same cash.','A higher discount rate raises the value of future cash.'],
 ['enterprise-and-equity','Enterprise value adds debt to equity value and subtracts cash.','Adding cash to market cap gives enterprise value.']
]){ok(checkLesson(wrong,lesson(id)),'refused: '+wrong);ok(!lesson(id).wrong.some(re=>re.test(right)),'kept: '+right)}

// ---- Reading made-up numbers
const read=q=>{const {twice,...i}=readInputs(q);return i}
equal(read('A market cap of $300 million, debt of $200 million and cash of $40 million'),{equity:3e8,debt:2e8,cash:4e7})
equal(read('It has $40 million in cash and no debt'),{cash:4e7,debt:0});equal(read('It has $40 million in cash'),{cash:4e7});equal(read('growth of 3% and a discount rate of 9%'),{growth:3,rate:9})
equal(readInputs('debt of $5 million or debt of $9 million').debt,undefined,'two values for one name are not guessed')
const solve=(q,id,answer)=>{const w=workout(q);ok(w,'solved: '+q);equal(w.id,id,q);match([w.answer,...w.steps].join(' '),answer,q);never([w.answer,...w.steps,w.keep].join(' '),/NaN|Infinity|undefined|null/,q);return w}
solve('A firm has a market cap of $300 million, debt of $200 million and cash of $40 million. What is its enterprise value?','enterprise-and-equity',/\$460\.00 million/)
solve('Shares trade at $15 and there are 20 million shares. Debt is $200 million and cash is $40 million. What is the enterprise value?','enterprise-and-equity',/\$460\.00 million/)
solve('Enterprise value is $460 million, debt is $200 million, cash is $40 million and there are 20 million shares. What is the value per share?','enterprise-and-equity',/\$15 per share/)
solve('Free cash flow is $12 million next year, growth is 3% forever and the discount rate is 9%. What is it worth?','terminal-value',/\$200\.00 million/)
// 12 this year is 12.36 next year, and 12.36 / 0.06 is 206.
solve('Free cash flow is $12 million, growth is 3% forever and the discount rate is 9%. What is it worth?','terminal-value',/\$206\.00 million/)
solve('Operating profit is $100 million, growth is 6% and the return on capital is 12%. How much must it reinvest?','growth-and-reinvestment',/50%.*\$50\.00 million/)
solve('A firm has 100 million shares and 10 million options with a strike price of $20. The share price is $40. How much dilution?','stock-pay-and-options',/105\.00 million shares, 5% more/)
solve('A firm is worth $500 million if it survives and $100 million in liquidation. The chance of failure is 25%. What is the value?','failure-risk',/\$400\.00 million/)
// Missing or impossible inputs are named.
// 21 ÷ 7 = 3, and 90 ÷ 6 = 15.
match(workout('A fictional baker makes $21 million and has 7 million shares. What is that per share?').answer,/^EPS is \$3\./);match(workout('An invented firm keeps $6 million as profit and is worth $90 million. What is its P/E?').answer,/15\.00×/)
// 9 ÷ 12% = 75, and 52 ÷ 4 = 13.
match(workout('A firm produces free cash flow of $9 million that will not grow. The discount rate is 12%. What is it worth?').answer,/\$75\.00 million/);match(workout('A made-up firm earned $4 per share and its shares cost $52. What is the P/E?').answer,/13\.00×/)
match(workout('A firm has a market cap of $300 million and cash of $40 million. What is its enterprise value?').answer,/needs debt.*Treating it as zero/)
match(workout('Free cash flow is $12 million, growth is 9% forever and the discount rate is 9%. What is it worth?').answer,/^No value can be calculated/)
match(workout('The share price is $40 and EPS is -$2. What is the P/E?').answer,/no meaningful P\/E.*negative/);match(workout('The share price is $40 and EPS is $0. What is the P/E?').answer,/no meaningful P\/E.*zero/)
for(const q of ['What is its enterprise value?','Revenue rose 20%. Why?','What was net income in 2024?','Is $40 a good price?'])equal(workout(q),undefined,q)

// ---- From the equity to the whole business. Every supplied claim is counted once, and nothing is dropped in silence.
// 500 + 100 − 50 = 550. Net debt of 100 already has the cash taken off, so 500 + 100 = 600. 550 + 20 = 570.
near(f.enterpriseValue({equity:500,netDebt:100}),600);near(f.enterpriseValue({equity:500,netDebt:-80}),420);near(f.enterpriseValue({equity:500,debt:100,cash:50,preferred:20,minority:15}),585);near(f.enterpriseValue({equity:500,debt:150,cash:50,netDebt:100}),600)
near(f.equityValue({enterprise:900,debt:300,cash:120,preferred:60,minority:40}),620);near(f.equityValue({enterprise:900,netDebt:180}),720)
for(const x of [{equity:500,debt:100,cash:50,netDebt:100},{equity:500,netDebt:100,preferred:-5},{equity:500,netDebt:NaN}])equal(f.enterpriseValue(x),null,JSON.stringify(x))
for(const [q,answer] of [
 ['A fictional company has a market cap of $500 million, net debt of $100 million and cash of $50 million. What is its enterprise value?',/^The enterprise value is \$600\.00 million\.[\s\S]*not subtracted again/],
 ['A fictional company has a market cap of $500 million and net debt of $100 million. What is its enterprise value?',/^The enterprise value is \$600\.00 million\./],
 ['Market cap is $500 million, cash is $50 million, debt is $100 million and preferred equity is $20 million. What is enterprise value?',/^The enterprise value is \$570\.00 million\./],
 // 240 + 35 = 275, 240 − 35 = 205, and 240 + 90 − 55 + 12 = 287.
 ['An invented firm has a market value of $240 million and debt, net of cash, of $35 million. What would a buyer pay for the whole company?',/^The enterprise value is \$275\.00 million\./],
 ['An invented firm has a market value of $240 million and net cash of $35 million. What is its enterprise value?',/^The enterprise value is \$205\.00 million\./],
 ['Market cap $240 million, debt $90 million, cash $55 million, minority interest $12 million. What is the enterprise value?',/^The enterprise value is \$287\.00 million\./],
 ['Market cap is $240 million, debt is $90 million, cash is $55 million and there is a noncontrolling interest worth $12 million. What is the enterprise value?',/^The enterprise value is \$287\.00 million\./],
 // Net debt that agrees with the two figures behind it: 90 − 55 = 35.
 ['Market cap is $240 million, gross debt is $90 million, cash is $55 million and net debt is $35 million. What is the enterprise value?',/^The enterprise value is \$275\.00 million\./],
 // 70 + 20 = 90 of debt, and 40 + 15 = 55 of liquid money.
 ['Market cap is $240 million, long-term debt is $70 million, short-term debt is $20 million and cash is $55 million. What is the enterprise value?',/^The enterprise value is \$275\.00 million\./],
 ['Market cap is $240 million, debt is $90 million, cash is $40 million and marketable securities are $15 million. What is the enterprise value?',/^The enterprise value is \$275\.00 million\./],
 ['Market cap is $240 million, debt is $90 million, cash is $55 million and there is no preferred stock. What is the enterprise value?',/^The enterprise value is \$275\.00 million\./],
 ['Market cap is $240 million, debt is $90 million including $30 million of leases and cash is $55 million. What is the enterprise value?',/^The enterprise value is \$275\.00 million\.[\s\S]*already inside/],
 // Practice differs on leases, so both sums are shown: 275 and 275 + 30.
 ['Market cap is $240 million, debt is $90 million, cash is $55 million and lease liabilities are $30 million. What is the enterprise value?',/\$275\.00 million without[\s\S]*\$305\.00 million with/],
 // The other way round: 900 − (300 − 120) − 60 − 40 = 620, and 620 ÷ 20 = 31.
 ['Enterprise value is $900 million, debt is $300 million, cash is $120 million, preferred stock is $60 million, minority interest is $40 million and there are 20 million shares. What is the value per share?',/^That is \$31 per share\./],
 ['An invented firm has an enterprise value of $900 million, $300 million of borrowings and $120 million of cash. What do the owners get?',/^The equity value is \$720\.00 million\./],
 ['Invented numbers: market capitalization $140 million, net debt $35 million, cash on hand $9 million. Work out EV.',/^The enterprise value is \$175\.00 million\./],
 ['Made-up firm: market capitalisation of $260 million, debt of $90 million and $30 million of cash on hand. What is the enterprise value?',/^The enterprise value is \$320\.00 million\./],
 ['Made-up firm: market capitalization $140 million, net debt $35 million. Work out the enterprise value.',/^The enterprise value is \$175\.00 million\./],
 ['Enterprise value is $900 million and net debt is $180 million. What is the equity value?',/^The equity value is \$720\.00 million\./],
 ['The shares of an invented firm are together worth $240 million and its net debt comes to $35 million. What would the whole thing cost?',/^The enterprise value is \$275\.00 million\./],
 ['Enterprise value is $900 million, borrowings are $300 million and cash is $120 million. What is left for the common shareholders?',/^The equity value is \$720\.00 million\./],
 ['Equity is worth $240 million. It owes $90 million and holds $55 million in cash. What is the enterprise value?',/^The enterprise value is \$275\.00 million\./],
 ['Market cap is $240 million and it is debt-free with $55 million of cash. What is the enterprise value?',/^The enterprise value is \$185\.00 million\./],
 ['Market cap is $240 million and net debt is negative $35 million. What is the enterprise value?',/^The enterprise value is \$205\.00 million\./],
 // A part of a figure is never added to it.
 ['Market cap is $240 million, total debt is $90 million, of which $30 million is short-term, and cash is $55 million. What is the enterprise value?',/^The enterprise value is \$275\.00 million\.[\s\S]*already inside/]
])match(solve(q,'enterprise-and-equity',/./).answer+' '+workout(q).steps.join(' '),answer,q)
match(workout('Market cap is €240 million and net debt is €35 million. What is the enterprise value?').answer,/^The enterprise value is €275\.00 million\./);equal(readInputs('Its shares are worth $20 each and there are 5 million shares').equity,undefined)
equal(workout('Market cap is €240 million and net debt is $35 million. What is the enterprise value?'),undefined)
// Multiples stand on the same sum. 275 ÷ 25 = 11, 275 ÷ 110 = 2.5 and 287 ÷ 25 = 11.48.
for(const [q,answer] of [
 ['A made-up firm has a market cap of $240 million, net debt of $35 million and EBITDA of $25 million. What is its EV/EBITDA?',/11\.00×/],
 ['A made-up firm has a market cap of $240 million, debt of $90 million, cash of $55 million and EBITDA of $25 million. What is its enterprise value to EBITDA?',/11\.00×/],
 ['Market cap is $240 million, net debt is $35 million, cash is $55 million and revenue is $110 million. What is the EV/sales multiple?',/2\.50×/],
 ['Market cap is $240 million, debt is $90 million, cash is $55 million, minority interest is $12 million and EBITDA is $25 million. What is EV/EBITDA?',/11\.48×/],
 ['A made-up firm has an equity value of $240 million, net debt of $35 million and EBITDA of $25 million. What multiple of EBITDA does it trade on?',/11\.00×/],
 // Both multiples asked for are given.
 ['Market cap is $240 million, net debt is $35 million, revenue is $110 million and EBITDA is $25 million. What are EV/sales and EV/EBITDA?',/EV\/EBITDA[^.]*11\.00×[\s\S]*EV\/sales[^.]*2\.50×/]
])match(solve(q,'choosing-a-multiple',/./).answer,answer,q)
// A clarification instead of a number. The question says what is unclear.
for(const [q,answer] of [
 ['Market cap is $240 million, gross debt is $90 million, cash is $55 million and net debt is $60 million. What is the enterprise value?',/conflict[\s\S]*\$35\.00 million[\s\S]*\$60\.00 million/i],
 ['Market cap is $240 million, debt is $90 million, debt is $70 million and cash is $55 million. What is the enterprise value?',/more than one figure for debt/i],
 ['Market cap is $240 million, debt is $90 million, cash is $55 million and litigation reserves are $25 million. What is the enterprise value?',/\$25\.00 million/],
 ['Market cap is $240 million, debt is $90 million, cash is $55 million and it also has preferred stock. What is the enterprise value?',/preferred equity[\s\S]*no amount/i],
 ['Market cap is $240 million and net debt is $35 million, with a minority interest. What is the enterprise value?',/minority interest[\s\S]*no amount/i],
 ['Net debt is $35 million and cash is $55 million. What is the enterprise value?',/needs the market value of the equity/],
 ['Market cap is $240 million and preferred equity is $20 million. What is the enterprise value?',/needs debt and cash, or net debt/],
 ['Market cap is $240 million, the share price is $20, there are 10 million shares and net debt is $35 million. What is the enterprise value?',/conflict[\s\S]*\$200\.00 million/i],
 ['Market cap is $240 million, debt is $90 million, cash is $55 million, a pension item is $5 million and other claims are $8 million. What is EV/EBITDA if EBITDA is $25 million?',/\$8\.00 million/],
 ['Market cap is $240 million, net debt is $35 million and revenue is $110 million. What is EV/EBITDA?',/needs EBITDA/],
 ['Enterprise value is $300 million, market cap is $240 million, net debt is $35 million and EBITDA is $25 million. What is EV/EBITDA?',/conflict/i]
]){const w=workout(q);ok(w,q);match(w.answer,answer,q);never(w.answer,/^The (?:enterprise value|equity value|multiple) is/,q);never([w.answer,...w.steps,w.keep].join(' '),/NaN|undefined|Infinity/,q)}

// Every amount the user gives is used or explained. Debt beside net debt is the same debt.
for(const [q,re] of [['Invented company with market cap of $190 million, total debt $80 million, net debt $62 million and $7 million of preferred stock. EV?',/\$80\.00 million of debt is not added/],['Invented company with market cap of $190 million, total debt $80 million, cash $18 million, net debt $62 million and $7 million of preferred stock. EV?',/\$80\.00 million of debt is not added/]]){const r=workout(q);match(r.answer,/^The enterprise value is \$259\.00 million\./,q);match(r.steps.join(' '),re,q)}
// ---- Profit is sales less costs, so a claim about all three can be checked. Worked by hand: 100 - 80 = 20, 200 - 160 = 40, 300 - 240 = 60, 50 - 40 = 10.
{
 const {profitConflict}=await import('./valuation-math.mjs')
 for(const s of ['Sales double, costs double, profit stays the same.','Doubling revenue and costs leaves profit unchanged.','If revenue and expenses both triple, earnings remain flat.','Revenue doubles. Costs double too. Profit does not change.','When sales and costs rise by 30%, profit stays constant.','If sales halve and costs halve, profit is unaffected.','Costs grow at the same rate as sales, so profit stays the same when sales rise.','If revenue and costs both double, profit triples.','Sales rise while costs stay the same, so profit does not change.','If costs double and sales stay flat, profit rises.','If both sales and costs double, losses stay the same.'])ok(profitConflict(s),'refused: '+s)
 for(const s of ['Sales double, costs double, profit doubles.','Doubling revenue and costs doubles profit.','If sales and costs rise by the same dollar amount, profit stays the same.','If revenue and costs both double, profit does not stay the same.','Revenue can double while losses stay the same if costs rise by as much as revenue.','If costs rise faster than sales, profit falls.','Sales rise and costs rise, so profit may stay the same.','Revenue doubles, costs double and the profit margin stays the same.','Fixed costs stay the same when sales double, so profit more than doubles.','Sales rise while costs stay the same, so profit rises.','Profit is what is left of sales after costs.','If sales and costs rise by the same amount, profit stays the same. If both double, profit doubles.'])ok(!profitConflict(s),'kept: '+s)
 ok(profitConflict('If sales and costs rise by the same percentage, profit stays the same.'));ok(!profitConflict('If sales and costs rise by the same percentage, profit rises by that percentage too.'))
 match(workout('When sales and costs fall by the same percentage, what happens to profit?').answer,/^Profit moves by the same percentage\./)
 match(workout('Revenue triples and costs triple. True or false: profit is unchanged.').answer,/^No\. Profit triples as well\./);match(workout('How can sales and costs double while profit stays the same?').answer,/^It cannot, unless profit starts at zero\./)
 // A word that is not known to be a cost is never left out of the sum. Then there is no sum.
 match(workout('If sales and outlays triple, is profit unchanged?').answer,/^No\. Profit triples as well\./)
 for(const q of ['If sales and headcount double, is profit flat?','If volume and costs double, does profit stay the same?'])equal(workout(q),undefined,q)
 // The same arithmetic answers the question itself, before a model is asked.
 const say=q=>workout(q)
 for(const q of ['If revenue and costs both double, does profit stay the same?','Sales double and so do costs. Does that leave profit unchanged?','A bakery doubles sales and expenses. Is profit still the same?'])match(say(q)?.answer||'',/^No\. Profit doubles as well\./,q)
 match(say('If revenue and costs both double, does profit double?').answer,/^Yes\. Profit doubles as well\./)
 {const r=say('Sales and expenses each triple. What happens to profit?');match(r.answer,/^Profit triples as well\./);match(r.steps.join(' '),/\$300 − \$240 = \$60/)}
 match(say('What happens to profit if revenue and costs both halve?').answer,/^Profit halves as well\./)
 match(say('If sales and costs both grow 10%, what happens to profit?').answer,/^Profit rises by 10(?:\.0)?% as well\./)
 {const r=say('How can revenue double while losses stay the same?');match(r.answer,/^Costs have to rise by the same dollar amount as sales\./);match(r.steps.join(' '),/\$200 − \$210 = -\$10/)}
 match(say('What happens to profit when sales rise but costs do not?').answer,/^Profit rises by the full amount of the added sales\./)
 match(say('If costs double and revenue stays flat, what happens to profit?').answer,/^Profit falls by the full amount of the added costs\./)
 match(say('If sales double and costs triple, what happens to profit?').answer,/^It depends on the starting margin\./)
 for(const q of ['Why did revenue and costs double last year?','Does EPS double if sales double?','Does profit double if sales double?','Why is profit shrinking?','Revenue doubled and costs doubled. Was profit flat?'])equal(say(q),undefined,q)
 // A model's wrong sentence does not stand in any route that writes prose of its own.
 const l=lesson('operating-leverage'),q='Why does profit move more than sales?'
 ok(checkLesson('Sales double, costs double, profit stays the same.',l,{question:q}));equal(checkLesson('Fixed costs do not grow with sales, so profit moves by more than sales in both directions.',l,{question:q}),undefined)
}
// A sum that no formula here settles gets no result from the model, whether the amount comes from the lesson's example or from the question.
{
 const l=lesson('enterprise-and-equity'),question='An invented firm has an enterprise value of $900 million, $300 million of borrowings and $120 million of cash. How much of it is not the lenders’ part?'
 for(const text of ['The equity value is what remains of enterprise value after debt, so the owners have $300 million of equity.','Subtract debt from enterprise value and add cash, which leaves equity value of $900 million for shareholders.'])equal(checkLesson(text,l,{question}),'figure',text)
 equal(checkLesson('Equity value is enterprise value less debt plus cash, and it belongs to the shareholders.',l,{question}),undefined)
 const r=await lessonReply(question,{chat:async()=>({message:{content:JSON.stringify({answer:'The equity value is what remains of enterprise value after debt, so the owners have $300 million of equity.',points:['L1','L2']})},done_reason:'stop'})})
 equal(workout(question),undefined);never(r.answer,/owners have \$300/);match(r.answer,/have not worked out a result from your numbers/)
}

// ---- A company's own cash flow with the user's assumptions
const lines=(ocf,more={})=>company({cik:9420,ticker:'WRTH',name:'Worth Test Corp',shares:50e6,revenue:[900,950,980,1000],net:[80,85,90,95],ocf:[ocf-20,ocf-10,ocf-5,ocf],capex:[100,100,100,100],...more})
const ask=async(question,{ocf=200,interval='annual',end='2025-12-31',meta={},more}={})=>{
 const c=lines(ocf,more),report={...statements(c.facts,'WRTH'),qualitySplits:[],splitCoverage:{through:'2030-01-01'},...meta}
 return (await financialReply({question,financial:{ticker:'WRTH',interval,end,focus:'overview'}},report,{directory:{0:{cik_str:9420,ticker:'WRTH',title:c.name}},chat:()=>{throw Error('fetch failed')}})).answer
}
// Free cash flow of 100 grows 10% for ten years at a 10% return: 1,000 + 1,275. Over 50 million shares that is $45.50.
const sum=await ask('What would it be worth with growth of 10% and a required return of 10%?')
match(sum,/^On your assumptions the equity would be worth \$2\.2[78] billion or \$45\.50 per share\./);match(sum,/2\.0%, a default you did not set/);match(sum,/56% of the value comes after year ten/);match(sum,/not a forecast or a fair value/)
match(await ask('What would it be worth with growth of 10%, a required return of 10% and terminal growth of 0%?'),/worth \$2\.00 billion or \$40\.00 per share/)
const open=await ask('How much is it worth?');match(open,/^The filings cannot give one value\./);match(open,/\$100\.00 million, or \$2\.00 for each share/);never(open,/worth \$|fair value (?:is|of) \$/)
match(await ask('What would it be worth with growth of 5% and a discount rate of 1%?'),/^Those assumptions give no value\./)
match(await ask('How much is it worth?',{ocf:60}),/^No value can be worked out from this cash flow/)
match(await ask('What growth is priced in?'),/^The filings cannot show what growth is priced in\. That takes the share price/)
// A split after the period, or an unchecked split history, leaves the total and drops the figure per share.
for(const meta of [{qualitySplits:['2026-03-01']},{splitCoverage:undefined}])never(await ask('What would it be worth with growth of 10% and a required return of 10%?',{meta}),/per share\.|for each share/)
match(await ask('How much is it worth?',{interval:'quarter'}),/^One quarter of cash flow cannot support a value/)
console.log(checks+' valuation checks passed over '+valuation.lessons.length+' lessons')
