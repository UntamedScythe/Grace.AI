import assert from 'node:assert/strict'
import {companyFacts,contextFacts,questionFacts,checkReply,factLines,askedPeriods} from './claims.mjs'
import {statements} from './statements.mjs'
// Fictional companies. DEMO: P/E 20×, $8.0B market cap, $80 price. OTHR: P/E 200×.
const year=(y,val)=>({start:y+'-01-01',end:y+'-12-31',val,filed:(y+1)+'-02-01',accn:'y'+y,form:'10-K'}),usd=list=>({units:{USD:list}})
const quarter={start:'2026-01-01',end:'2026-03-31',val:270e6,filed:'2026-05-01',accn:'q',form:'10-Q'}
const report=statements({cik:1,facts:{'us-gaap':{Revenues:usd([year(2023,800e6),year(2024,1000e6),year(2025,950e6),quarter]),NetIncomeLoss:usd([year(2024,300e6),year(2025,400e6)]),
 EarningsPerShareDiluted:{units:{'USD/shares':[year(2024,3),year(2025,4)]}}}}},'DEMO')
const metric=(name,label,status='Calculated')=>({name,label,status})
const values={date:'2026-06-01',price:80,cap:8e9,metrics:[metric('Trailing P/E','20.00×'),metric('Forward P/E','≈ 16.00×','Estimated'),metric('Price / sales','8.42×'),metric('PEG','—','Unavailable')]}
const demo=companyFacts('DEMO',report,values),other=companyFacts('OTHR',null,{date:'2026-06-01',price:80,cap:2e9,metrics:[metric('Trailing P/E','200.00×')]})
const screen=contextFacts({selected:'DEMO',companies:[{ticker:'DEMO',growth:-5,margin:31.5,end:'2025-12-31'}],latestDaily:{c:80,rsi:55.2,ma50:76.5,h:82,l:79,rvol:1.4},chart:{high:95,low:61,visibleRangeChangePct:8.3},portfolio:{total:12345.67,positions:[{ticker:'DEMO',qty:10,avg:70.5,value:800}]},headlines:['DEMO signs $5 billion order'],priorAnalysis:'DEMO P/E is 99.00×',patterns:{support:71.25}})
const find=(text,symbol)=>text.matchAll(new RegExp('\\b(DEMO|OTHR|AAPL)\\b','g'))
const mentions=text=>[...find(text)].map(m=>({symbol:m[1],start:m.index,end:m.index+m[0].length}))
const run=(text,{question='Why?',targets=['DEMO'],facts=[...demo,...screen]}={})=>checkReply(text,{facts:[...facts,...questionFacts(question,targets.length>1||question.includes('DEMO'))],targets,mentions})
const ok=(text,opt)=>assert.equal(run(text,opt)?.text,text,'should pass: '+text),no=(text,opt)=>assert.equal(run(text,opt),null,'should fail: '+text)

// Supported figures, rounding, units and harmless numbers pass.
for(const t of ['DEMO trades at a trailing P/E of **20.00×**.','The P/E is about 20.','Its market cap is $8.0 billion.','Its market cap is $8,000 million.','The forward P/E is 16×.','Revenue fell 5% to $950 million in fiscal 2025.','Revenue was $1.0 billion in 2024.',
 'Quarterly revenue was $270 million.','Diluted EPS was $4.00 for the year ended 2025-12-31.','Operating margin is 31.5%.','RSI is 55.2 and the 50-day average is $76.50.','An RSI above 70 is usually called overbought.','The chart high is $95.','Support sits near $71.25.',
 'Your portfolio total is $12,345.67.','Compare it with 3 peers over four quarters.','Recheck after the next 10-Q in 2027.','It trades at $80 with volume 1.4× normal.','Price is below the S&P 500 trend.'])ok(t)

// Invented, rescaled or unit-swapped figures fail.
for(const t of ['DEMO trades at a P/E of 5.00×.','Its market cap is $8.0 trillion.','Its market cap is $8,000 million million.','It trades at 80×.','Margins reached 63.7%.','There is a 70% chance of a rally.','Similar companies average a P/E of 15-20.','A fair P/E range is 15–20×.','The P/E is 20%.','DEMO has a P/E of 15.','RSI is 75.'])no(t)
// A real number under the wrong label, period, year, sign or company fails.
for(const t of ['Revenue was $8.0 billion.','Enterprise value is $8.0 billion.','The forward P/E is 20.00×.','Price / sales is 20.00×.','Net income was $950 million.','Quarterly revenue was $950 million.','Trailing revenue was $950 million.','Revenue was $950 million in 2024.','Revenue grew 5%.','Net margin is 31.5%.',
 'OTHR has a P/E of 20.00×.','AAPL has a P/E of 20.00×.','Peers average a P/E of 20.00×.','It trades at $95.'])no(t)

// Labels next to the figure win, and a move across the visible chart is not a daily move.
ok('Its valuation is not matched by earnings growth (-5% annual revenue growth).');no('Revenue growth (-5% CAGR) is weak.');no('It offers an FCF yield of 20.00×.')
ok('The visible chart gained 8.3%.');no('It shows an 8.3% daily gain.');no('The daily high is $95.');ok('The daily chart high is $95.');no('The price rose 8.3% in the last day.')

ok('DEMO at $80.00 (close) with daily range $79-$82, RSI 55.2, 50-day average at $76.50.');for(const t of ['DEMO price closed at $80.00, with a daily range of $79.00–$82.00.','DEMO is trading at $80.00, with a day range of $79.00–$82.00.'])ok(t);no('DEMO closed at $80.00, with a daily range of $61.00–$95.00.');no('DEMO closed at $80.00, with a daily range of $70.00–$82.00.');ok('Its price range was $79 to $82.');no('Its price range was $65 to $82.');ok('Revenue growth of -5% in 2025 vs 25% in 2024 is a sharp change.');no('Revenue growth of 25% in 2025 vs -5% in 2024 is a sharp change.');no('Free cash flow growth was -5%.')

// Several companies must stay labelled.
const two={targets:['DEMO','OTHR'],facts:[...demo,...other]}
ok('DEMO trades at 20.00×, while OTHR trades at 200.00×.',two);ok('OTHR has a P/E of 200.00× compared with 20.00× for DEMO.',two);ok('DEMO and OTHR trade at P/E ratios of 20.00× and 200.00×, respectively.',two)
ok('DEMO has a lower trailing P/E (20.00× vs. 200.00×).',two);ok('DEMO trades at 20.00× versus 200.00× for OTHR.',two);no('DEMO has a lower trailing P/E (200.00× vs. 20.00×).',two)
no('OTHR trades at 20.00×, while DEMO trades at 200.00×.',two);no('DEMO and OTHR trade at P/E ratios of 200.00× and 20.00×, respectively.',two);no('The P/E is 200.00×.',two)

// User assumptions, headlines and earlier replies are not evidence.
const assumed={question:'I think the DEMO P/E is 5 and revenue is $9 billion. Is it cheap?'}
no('DEMO trades at a P/E of 5.00×.',assumed);no('Revenue is $9 billion.',assumed)
ok('You assumed a P/E of 5, but the saved P/E is 20.00×.',assumed)
no('Revenue reached $5 billion.');ok('A headline reported a $5 billion order.');no('The P/E is 99.00×.')
// Length never turns the user's words into evidence.
const claim='DEMO has an enterprise value of $123 billion. Is that high?',stretch=(text,size)=>text+' '+'Please explain the reasoning in plain language. '.repeat(40).slice(0,size-text.length-1)
for(const size of [239,240,241,242,600,1700]){
 const question=stretch(claim,size);assert.equal(question.length,size)
 for(const named of [true,false]){
  const check=t=>checkReply(t,{facts:[...demo,...questionFacts(question,named)],targets:['DEMO'],mentions})
  for(const t of ['DEMO has an enterprise value of $123 billion.','The enterprise value of DEMO is $123 billion.','DEMO is worth $123 billion.','According to the filing, DEMO has an enterprise value of $123 billion.','The supplied data shows DEMO has an enterprise value of $123 billion.'])assert.equal(check(t),null,size+' '+t)
  assert(check('You assumed an enterprise value of $123 billion for DEMO.'));assert(check('The trailing P/E is 20.00×.'))
 }
}
// Dashboard material is a third kind of evidence. It must be credited, keeps its labels and never covers the user's additions.
const attached='Review DEMO records. '+JSON.stringify([{date:'2026-05-29',enterpriseValue:'$123 billion',drawdownPct:14.2,revenue:'$777 million'}]),sent=attached+' I think debt is $55 billion.'
const paper=(t,supplied=attached)=>checkReply(t,{facts:[...demo,...questionFacts(sent,true,supplied)],targets:['DEMO'],mentions})
for(const t of ['The supplied data shows revenue of $777 million.','The attached record lists a drawdown of 14.2%.'])assert(paper(t),t)
for(const t of ['Revenue is $777 million.','You assumed revenue of $777 million.','The supplied data shows debt of $777 million.','The supplied data shows debt of $55 billion.','The supplied data shows revenue of $777 million in 2020.'])assert.equal(paper(t),null,t)
assert(paper('You assumed debt of $55 billion.'));assert.equal(paper('The supplied data shows revenue of $777 million.','altered text'),null)
// Credit must belong to the figure. A stray "if" or "your" elsewhere in the sentence is not enough.
const typed=t=>checkReply(t,{facts:[...demo,...questionFacts(claim,true)],targets:['DEMO'],mentions})
for(const t of ['The enterprise value of $123 billion for DEMO is potentially high if the market is overvalued.','DEMO has an enterprise value of $123 billion, if you look closely.','Your thesis looks weak because DEMO has an enterprise value of $123 billion.','Your position is exposed, and DEMO has an enterprise value of $123 billion.','You assumed too little, but the enterprise value is $123 billion.','The enterprise value is $123 billion, and debt is not verified.'])assert.equal(typed(t),null,t)
for(const t of ['If the enterprise value is $123 billion, the shares look expensive.','Assuming an enterprise value of $123 billion, the shares look expensive.','Your figure of $123 billion does not match the saved market cap of $8.0 billion.','The $123 billion enterprise value is not supported by the saved data.','I cannot verify the $123 billion enterprise value.','The $123 billion figure you gave is far above the market cap of $8.0 billion.','The stated enterprise value of $123 billion is unverified.'])assert(typed(t),t)
for(const t of ['If the market recovers DEMO keeps its enterprise value of $123 billion.','Suppose sentiment turns and DEMO defends its enterprise value of $123 billion.'])assert.equal(typed(t),null,t)
for(const t of ['If DEMO has an enterprise value of $123 billion, the shares look expensive.','If the company really had an enterprise value of $123 billion, the shares would look expensive.'])assert(typed(t),t)
// Yesterday is a date too.
{const close=days=>companyFacts('DEMO',null,{...values,date:new Date(Date.now()-days*864e5).toISOString().slice(0,10)}),said=(t,days)=>checkReply(t,{facts:close(days),targets:['DEMO'],mentions})
assert(said('Yesterday the P/E was 20.00×.',1));assert(said('The P/E was 20.00× yesterday.',3));assert.equal(said('Yesterday the P/E was 20.00×.',40),null);assert.equal(said('The P/E was 20.00× yesterday.',40),null)}
// Plain results the dashboard calculated need no credit. Labelled company figures do.
const trade='Review this closed simulated position. '+JSON.stringify({entry:18.4,netPct:8.7,spyPct:2.1,days:31,enterpriseValue:'$123 billion'}),trial=t=>checkReply(t,{facts:[...demo,...questionFacts(trade,true,trade)],targets:['DEMO'],mentions})
assert(trial('The position gained 8.7%, against 2.1% for SPY.'));for(const t of ['The position gained 9.7%.','DEMO has an enterprise value of $123 billion.','DEMO is worth $123 billion.'])assert.equal(trial(t),null,t)
assert(!factLines(screen,'DEMO P/E looks too high').some(l=>l.startsWith('Daily high')))
// A headline is not the user's claim, and the user's claim is not a headline.
no('You assumed a $5 billion order for revenue.');no('A headline puts the P/E at 5.',assumed)

// Dates on prices, multiples and balances need evidence from that date. These figures are from 2026-06-01, on 2026-03-31 earnings.
const dated=companyFacts('DEMO',{...report,annual:report.annual.map((r,i,a)=>i===a.length-1?{...r,d:{...r.d,debt:{v:55e6,ids:[0]}}}:r)},{...values,end:'2026-03-31'})
const history=contextFacts({selected:'DEMO',latestDaily:{date:'2026-06-01',c:80,rsi:55.2},chart:{start:'2024-01-02',end:'2026-06-01',high:95,low:61,endBar:{date:'2026-06-01',c:80}},quotes:[{ticker:'DEMO',price:81,asOf:'2026-06-01T15:00:00Z'}],review:{items:[{date:'2020-06-01',price:33.5}]}})
const when=(t,facts=[...dated,...history])=>checkReply(t,{facts,targets:['DEMO'],mentions})
for(const t of ['The P/E was 20.00× in 2020.','In 2020, the P/E was 20.00×.','DEMO traded at 20.00× earnings in 2020.','The P/E was 20.00× as of 2020-06-01.','The P/E was 20.00× on June 1, 2020.','On June 1, 2020, the P/E was 20.00×.','The P/E was 20.00× on 1 June 2020.','The P/E was 20.00× on Jun. 1, 2020.','P/E (2020-06-01): 20.00×.','The P/E was 20.00× in June 2020.','The P/E was 20.00× on 6/1/2020.',
 'The P/E was 20.00× in March 2026.','The P/E was 20.00× in Q3 2020.','The P/E was 20.00× a year ago.','Five years ago the P/E was 20.00×.','The P/E was 20.00× last year.','The P/E has been 20.00× since 2020.','The market cap was $8.0 billion in 2020.','The market cap was $8.0 billion as of 2020-06-01.','DEMO closed at $80 on 2020-06-01.','DEMO closed at $80 on May 1, 2026.','The price was $81 in 2020.','RSI was 55.2 in 2020.','The chart high of $95 was in 2020.',
 'Forward P/E was 16.00× in 2020.','**2020**\nThe P/E was 20.00×.','In 2020 DEMO looked cheap. Its P/E was 20.00×.','Debt was $55 million as of 2020-12-31.','Debt was $55 million on December 31, 2020.','Debt was $55 million in 2020.','Revenue was $950 million for the year ended December 31, 2020.'])assert.equal(when(t),null,t)
for(const t of ['In 2025, revenue was $950 million.','Revenue fell from $1.0 billion in 2024 to $950 million in 2025.','The P/E is 20.00×.','The P/E was 20.00× in 2026.','The P/E was 20.00× as of 2026-06-01.','On June 1, 2026, the P/E was 20.00×.','The P/E was 20.00× on Jun. 1, 2026.','P/E (2026-06-01): 20.00×.','In June 2026 the market cap was $8.0 billion.','The P/E is 20.00× on earnings for the year ended 2026-03-31.','DEMO closed at $80 on 2026-06-01.','The chart high of $95 falls between 2024 and 2026.','The chart high was $95 in 2025.','The price was $81 on June 1, 2026.',
 'The P/E is 20.00×, while revenue was $1.0 billion in 2024.','The P/E is 20.00× and revenue fell from $1.0 billion in 2024 to $950 million in 2025.','Revenue was $950 million for the year ended December 31, 2025.','The P/E of 20.00× reflects 2025 net income of $400 million.','At 20.00×, the price assumes growth through 2028.','Debt was $55 million as of 2025-12-31.','Debt was $55 million on December 31, 2025.','Revenue was $1.0 billion in 2024 versus $950 million in 2025.','The price is $80, and the filing is dated 2026-05-01.'])assert.equal(when(t)?.text,t,t)
// Historical evidence with a date supports that date only.
const past=[...dated,{symbol:'DEMO',metric:'pe',kind:'multiple',value:12.5,period:'point',end:'2020-06-01'}]
for(const date of ['in Q2 2020','in 2020','in June 2020','on June 1, 2020']){
 const opts={facts:past,targets:['DEMO'],mentions,asked:askedPeriods('What was DEMO P/E '+date+'?')}
 assert.equal(checkReply('The P/E was 20.00×.',opts),null,date)
 assert(checkReply('The P/E was 12.50×.',opts),date)
}
assert(when('The P/E is 20.00×, compared with 12.50× in 2020.',past));assert(when('The P/E rose from 12.50× in June 2020 to 20.00× in 2026.',past))
for(const t of ['The P/E was 12.50× in 2021.','The P/E is 12.50×, compared with 20.00× in 2020.'])assert.equal(when(t,past),null,t)
// Arithmetic on the user's own numbers is allowed when no company data is involved.
const sums={question:'Revenue was 100 million last year and 120 million this year. What was the percentage increase?',facts:[]}
ok('Revenue increased by 20%.',sums);no('Revenue increased by 25%.',sums)

// Leaving out the ticker does not turn a question into a maths exercise.
const reply=(question,t,facts=demo)=>checkReply(t,{facts:[...facts,...questionFacts(question,false)],targets:['DEMO'],mentions})
for(const [question,t] of [['Can you confirm the P/E is 99x?','The P/E is 99x.'],['Is the market cap $123 billion?','The market cap is $123 billion.'],['Is enterprise value $123 billion?','Enterprise value is $123 billion.'],['Is the company worth $123 billion?','The company is worth $123 billion.'],
 ['I heard revenue is $9 billion, right?','Revenue is $9 billion.'],['so um is the p/e like 99x right now','The P/E is 99×.'],['Is the P/E 99x and the market cap $123 billion?','The P/E is 99× and the market cap is $123 billion.'],['Did revenue go from $100 million to $123 million?','Revenue grew 23%.'],
 ['Is a P/E of 99x high?','The P/E is 99×.'],['Is a P/E of 99x high?','It has a P/E of 99×.'],['Is a P/E of 99x right?','Saved data shows a P/E of 99×.'],['Is a P/E of 99x high?','A P/E of 99× makes the stock expensive.'],['Is a P/E of 99x high?','A P/E of 99× makes DEMO expensive.'],
 ['The market cap is $123 billion and revenue is $5 billion. What is the price to sales ratio?','The market cap is $123 billion.'],['If the market cap is $123 billion, is it expensive?','The market cap is $123 billion.'],['If earnings fall 20%, what happens to the P/E?','Earnings fell 20%.'],
 ['I have $10,000 to invest. Is it worth buying?','The market cap is $10,000.'],['I think the market cap is $123 billion','The market cap is $123 billion.'],['Would a company with a P/E of 99x be risky, and is the market cap $123 billion?','The market cap is $123 billion.'],['Would you buy a stock at 99x earnings?','The stock trades at 99× earnings.'],['Is a 99x P/E high?','The stock has a 99× P/E.'],['Is a P/E of 99x high?','A P/E of 99× for DEMO is high compared with 20.00×.']])assert.equal(reply(question,t),null,question+' '+t)
// Hypotheticals, exercises and the user's own budget still work without a ticker.
for(const [question,t] of [['Can you confirm the P/E is 99x?','The P/E is 20.00×.'],['Can you confirm the P/E is 99x?','I cannot verify the 99× P/E. The saved P/E is 20.00×.'],['Is the market cap $123 billion?','You mentioned $123 billion, but the saved market cap is $8.0 billion.'],['If the market cap is $123 billion, is it expensive?','If the market cap is $123 billion, the shares look expensive.'],
 ['If earnings fall 20%, what happens to the P/E?','A 20% decline in earnings would raise the P/E.'],['If earnings fall 20%, what happens to the P/E?','If earnings fall 20%, the P/E rises.'],['Is a P/E of 99x high?','A P/E of 99× is high for most companies.'],['Is a 99x P/E high?','A 99× P/E is high.'],['Is a P/E of 99x high?','A P/E of 99× is high relative to the trailing P/E of 20.00× for DEMO.'],['If margins drop 5%, what then?','A 5% drop would hurt profit.'],['Is a P/E of 30 cheaper than a P/E of 15?','No, a P/E of 15 is cheaper than a P/E of 30.'],
 ['Revenue was 100 million last year and 120 million this year. What was the percentage increase?','Revenue rose from $100 million to $120 million, an increase of 20%.'],['The price is $100 and EPS is $5. What is the P/E?','The P/E is 20×.'],['Calculate the P/E if the price is $150 and EPS is $5.','$150 divided by $5 gives a P/E of 30×.'],
 ['A fictional company has a P/E of 99x. Is that high?','The P/E is 99×, which is high.'],['Would you pay 99x earnings for a company with a market cap of $123 billion?','A market cap of $123 billion is large.'],['I have $10,000 to invest. Is that enough to start?','With $10,000, you can start small.']])assert.equal(reply(question,t)?.text,t,question+' '+t)

// A quarter needs a balance from that fiscal quarter and year.
const sheet=(close,rows)=>({ticker:'DEMO',refs:{},ttm:[],annual:[{end:close,d:{equity:{v:rows.annual,ids:[0]}}}],quarter:rows.quarter.map(([end,v])=>({end,d:{equity:{v,ids:[0]}}}))}),equity=(report,t)=>checkReply(t,{facts:companyFacts('DEMO',report),targets:['DEMO'],mentions})
const plainYear=sheet('2025-12-31',{annual:50e6,quarter:[['2026-03-31',55e6]]}),september=sheet('2025-09-27',{annual:50e6,quarter:[['2025-12-27',55e6]]}),january=sheet('2026-01-25',{annual:50e6,quarter:[['2026-04-26',55e6]]})
for(const [report,t] of [[plainYear,'Equity was $55 million in Q1 2020.'],[plainYear,'In Q1 2020, equity was $55 million.'],[plainYear,'Equity was $55 million in Q2 2026.'],[plainYear,'Equity was $55 million in Q1 2025.'],[plainYear,'Equity was $55 million in the first quarter of 2020.'],[plainYear,'Equity was $55 million in the third quarter of 2026.'],[plainYear,'Equity was $55 million in Q1 FY2020.'],[plainYear,'Equity was $55 million in Q1 of fiscal 2020.'],[plainYear,'Equity was $55 million in 2020 Q1.'],[plainYear,'**Q1 2020**\nEquity was $55 million.'],[plainYear,'Equity was $50 million in Q3 2025.'],
 [september,'Equity was $55 million in Q4 2025.'],[september,'Equity was $55 million in Q1 2025.'],[september,'Equity was $50 million in Q3 2025.'],[january,'Equity was $55 million in Q2 2026.'],[january,'Equity was $55 million in Q1 2020.']])assert.equal(equity(report,t),null,t)
for(const [report,t] of [[plainYear,'Equity was $55 million in Q1 2026.'],[plainYear,'Equity was $55 million in the first quarter of 2026.'],[plainYear,'In Q1 2026, equity was $55 million.'],[plainYear,'Equity rose from $50 million in Q4 2025 to $55 million in Q1 2026.'],[plainYear,'Equity rose from $50 million in 2025 to $55 million in Q1 2026.'],[plainYear,'Equity was $50 million at the end of fiscal 2025.'],[plainYear,'**Q1 2026**\nEquity was $55 million.'],[plainYear,'Equity is $55 million.'],[plainYear,'Equity was $55 million as of March 31, 2026.'],
 [september,'Equity was $55 million in Q1 2026.'],[september,'Equity was $55 million in Q1 of fiscal 2026.'],[september,'Equity was $55 million in calendar Q4 2025.'],[september,'Equity was $50 million in Q4 2025.'],[january,'Equity was $55 million in Q1 FY2027.']])assert.equal(equity(report,t)?.text,t,t)

// A sound conclusion survives a bad point. A bad conclusion does not.
assert.deepEqual(run('The P/E is 20.00×.\n\n• Enterprise value is $123 billion.\n• Check the filing date.'),{text:'The P/E is 20.00×.\n\n• Check the filing date.',dropped:1})
assert.equal(run('Enterprise value is $123 billion.\n\n• The P/E is 20.00×.'),null)
assert.equal(run('The P/E is 20.00×. Peers trade at 12.00×.').text,'The P/E is 20.00×.')
// A longer analysis may lose its opening sentence. A short answer may not.
assert.equal(checkReply('Debt is $77 billion.\nThe P/E is 20.00×.',{facts:demo,targets:['DEMO'],opening:false}).text,'The P/E is 20.00×.')
// Longer analysis keeps verified lines, drops empty headings, and is rejected when most figures fail.
assert.deepEqual(run('**Valuation**\nThe P/E is 20.00×.\n**Debt**\nDebt is $77 billion.\n**Next**\nRead the next 10-Q.'),{text:'**Valuation**\nThe P/E is 20.00×.\n**Next**\nRead the next 10-Q.',dropped:1})
assert.equal(run('**View**\nIt is mature.\nDebt is $77 billion.\nCash is $66 billion.\nThe P/E is 20.00×.'),null)

// Finished lines carry company, metric, period and unit.
const lines=factLines(demo,'revenue and EPS')
assert(lines.includes('Revenue · fiscal year ended 2025-12-31 · $950.00 million')&&lines.includes('Diluted EPS · fiscal year ended 2025-12-31 · $4.00 per share'))
assert(factLines(demo,'DEMO P/E').includes('Trailing P/E · 2026-06-01 · 20.00×'));assert(!factLines(demo,'DEMO P/E').some(l=>l.startsWith('PEG')))
for(const line of ['Close · $80.00','Daily high · $82.00','RSI · 55.20'])assert(factLines(screen,'Summarize the chart').includes(line))
assert(factLines(demo,'analyze this').length<=12);assert(factLines(demo,'Is it expensive?').some(l=>l.startsWith('Price / sales')))
assert.equal(factLines(demo,'revenue trend',12,3).filter(l=>/^Revenue · fiscal/.test(l)).length,3)
console.log('Metric, company, period, unit, scale, sign, range, assumption, headline and arithmetic claim checks passed')
