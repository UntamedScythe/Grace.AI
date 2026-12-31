// Financial questions about one saved period. Every company, price and reply here is invented, and the model is a stub.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import finance from './financial-facts.js'
import plot from './finance-plot.js'
import {statements} from './statements.mjs'
import {readSelection,resolveSelection,questionScope,checkSentence,financialReply,filedReading} from './financial-answer.mjs'
import {issuers,directory as listing,filing} from './verify-issuers.mjs'
const {finPrior,finCompare,finDelta,finChange,finCashBridge,finReadings,finActions,finObservations,finLimit}=finance
let checks=0
const equal=(a,b,m)=>{assert.deepEqual(a,b,m);checks++},match=(a,re,m)=>{assert.match(a,re,m);checks++},never=(a,re,m)=>{assert.doesNotMatch(a,re,m);checks++}
const raw=issuers(2025),directory=listing(raw),report=Object.fromEntries(Object.entries(raw).map(([t,d])=>[t,{...statements(d,t),qualitySplits:[],splitCoverage:{through:'2030-01-01'}}]))
const pick=(ticker,interval,end,focus='conversion')=>resolveSelection(readSelection({ticker,interval,end,focus}),report[ticker])
const year=pick('BBB','annual','2025-12-31'),quarter=pick('BBB','quarter','2025-03-31'),trailing=pick('BBB','ttm','2026-09-30'),loss=pick('CCC','annual','2025-12-31')

// ---- Comparisons
const row=(s,k)=>s.compare(k)
equal(['net','ocf','capex','fcf'].map(k=>[row(year,k).was/1e6,row(year,k).now/1e6]),[[10,14],[16,15],[4,8],[12,7]])
match(finCashBridge(report.BBB,'annual',year.row,year.prior).text,/fell \$5\.00 million.*to \$7\.00 million\. Operating cash flow fell \$1\.00 million and capital spending rose \$4\.00 million\./)
// 12% to 15% is three points, never 25%.
equal([finDelta(row(year,'operatingMargin')),row(year,'operatingMargin').pct],['+3.0 pp',undefined])
match(finChange(row(year,'operatingMargin')),/^rose 3\.0 percentage points$/)
// A quarter is compared with the same quarter a year earlier, not the one before it.
equal([quarter.prior.end,trailing.prior.end,year.prior.end],['2024-03-31','2025-09-30','2024-12-31'])
// CCC never filed the second quarter of 2025.
const gap=report.CCC.quarter.find(r=>r.end==='2026-06-30')
equal(finPrior(report.CCC,'quarter',gap),undefined)
match(finCompare(report.CCC,'quarter',gap,'revenue').why,/No comparable period one year earlier/)
match(finLimit(report.CCC,'quarter',gap,'cash'),/no trend/)
// Losses have amounts, not percentages.
const worse=row(loss,'net');equal([worse.pct,worse.change<0],[undefined,true])
match(finReadings(report.CCC,'annual',loss.row).find(r=>r.id==='growth').text,/net loss was \$29\.00 million, against \$22\.00 million/)
// Missing inputs are named and never filled in.
match(finCashBridge(report.CCC,'annual',loss.row,loss.prior).missing,/Capital spending is not available/)
match(finReadings(report.CCC,'annual',loss.row).find(r=>r.id==='flexibility').text,/No long-term debt figure is available, which does not establish that there is none/)
never(finReadings(report.BBB,'annual',year.row).map(r=>r.text).join(' '),/total debt/i)
// Per-share comparisons need split history.
equal(finCompare({...report.BBB,splitCoverage:undefined},'annual',year.row,'eps').why,'Split history is not verified between the two filings.')
equal(finCompare({...report.BBB,qualitySplits:['2025-06-01']},'annual',year.row,'eps').why,'A stock split falls between the two filings.')
equal(finCompare(report.BBB,'annual',year.row,'eps').pct.toFixed(0),'40')
// A trailing period has no EPS of its own here, and balances are the last day's, not a sum.
match(row(trailing,'eps').why,/not available/)
equal(row(trailing,'cash').now,report.BBB.quarter.at(-1).d.cash.v);equal(row(trailing,'cash').point,true)
// A suggested question states something only when it is true.
const labels=(t,i,r)=>finActions(report[t],i,r).map(a=>a.label)
match(labels('BBB','annual',year.row).join('|'),/Why did profit rise while free cash flow fell\?/)
never(labels('BBB','ttm',trailing.row).join('|'),/Why did/)
never(labels('CCC','annual',loss.row).join('|'),/profit rise|profit turning/)
for(const t of ['AAA','BBB','CCC'])for(const i of ['annual','quarter','ttm'])for(const r of report[t][i])for(const a of finActions(report[t],i,r))if(/^Why did/.test(a.label)){const n=finCompare(report[t],i,r,'net'),f=finCompare(report[t],i,r,/free/.test(a.label)?'fcf':'ocf');assert(n.change*f.change<0&&/rise/.test(a.label)===n.change>0,t+r.end+a.label)}
checks++
match(plot.financialCSV([year.row],['basicEPS','eps','revenue'],finance.finNames),/Basic EPS \(USD\/share\).*Diluted EPS \(USD\/share\).*Revenue \(USD\)/)

// ---- The selection
for(const bad of [null,{},{ticker:'bbb',interval:'annual',end:'2025-12-31'},{ticker:'BBB',interval:'constructor',end:'2025-12-31'},{ticker:'BBB',interval:'annual',end:'latest'},{ticker:'BBB',interval:'annual',end:'2025-12-31',focus:'toString'},{ticker:'BBB',interval:'annual',end:'2025-12-31',compare:'last year'}]){assert.throws(()=>readSelection(bad),/not valid/);checks++}
equal(readSelection({ticker:'BBB',interval:'annual',end:'2025-12-31',focus:'conversion',values:{fcf:999},portfolio:[1]}),{ticker:'BBB',interval:'annual',end:'2025-12-31',focus:'conversion'})
assert.throws(()=>pick('BBB','quarter','2025-04-30'),/not in the saved BBB filings/);checks++
assert.throws(()=>resolveSelection(readSelection({ticker:'BBB',interval:'annual',end:'2025-12-31',compare:'2023-12-31'}),report.BBB),/no longer pair/);checks++
assert.throws(()=>resolveSelection(readSelection({ticker:'BBB',interval:'annual',end:'2025-12-31'}),report.AAA),/No saved SEC financials/);checks++

// ---- The question has to fit the selection
const scope=(s,q,supplied)=>questionScope(s,q,supplied,{directory})
for(const [s,q] of [[quarter,'How much cash did it generate?'],[quarter,'Explain BBB cash flow in this quarter'],[quarter,'Compare Q1 2025 with Q1 2024'],[year,'Why did cash flow fall in 2025?'],[year,'How do current assets compare with current liabilities?'],[trailing,'Is the latest free cash flow better?'],[year,'Is Birch Bearings profitable?']])equal(scope(s,q).issue,undefined,q)
for(const [s,q,issue] of [[quarter,'How does AAA generate cash?','company'],[quarter,'Compare BBB with Aster Analog','company'],[quarter,'What was cash flow in Q3 2025?','period'],[quarter,'What was revenue in 2025?','period'],[quarter,'What is the latest cash flow?','period'],[quarter,'What about the previous quarter?','period'],[year,'What was the third quarter cash flow?','period'],[year,'How is TTM cash flow?','period'],[quarter,'What does the RSI say?','chart'],[year,'What is the P/E?','valuation'],[year,'How much cash is in my portfolio?','account']])equal(scope(s,q).issue,issue,q)
// The older period on its own is a different question. The selected quarter's figures would answer it wrongly.
for(const [s,qs] of [
 [quarter,['What was free cash flow in Q1 2024?','What was free cash flow in the first quarter of 2024?','What was first quarter free cash flow in 2024?','Did free cash flow fall in Q1 2024?','What was free cash flow a year earlier?','What about the same quarter a year earlier?','What was last year’s free cash flow?','In Q1 2024, how did cash flow compare with a year earlier?','Compare free cash flow with operating cash flow in Q1 2024','What was free cash flow for the quarter ended 2024-03-31?','Show me the figure from Q1 2024','BBB quarter ended 2025-03-31: What was free cash flow in Q1 2024?']],
 [year,['What was free cash flow in 2024?','How much cash did it generate in FY 2024?','Was it profitable the year before?','What was net income in the prior year?','Why did free cash flow fall in 2024?']],
 [trailing,['What was free cash flow for the trailing twelve months ended 2025-09-30?','What was free cash flow a year ago?','What was free cash flow twelve months ago?']]])for(const q of qs){
 const r=scope(s,q);equal([r.issue,r.options?.[0]?.interval,r.options?.[0]?.end],['period',s.interval,s.prior.end],q)
}
for(const [s,qs] of [
 [quarter,['Compare Q1 2025 with Q1 2024','Compare it with Q1 2024','How does free cash flow compare with a year earlier?','Is free cash flow lower than in Q1 2024?','Why did free cash flow fall from Q1 2024?','What changed since Q1 2024?','Was free cash flow higher a year earlier?','Show free cash flow for Q1 2025 and Q1 2024','Free cash flow this quarter versus the same quarter last year','What was free cash flow in Q1 2025?']],
 [year,['Why did free cash flow fall in 2025 from 2024?','How much did revenue grow over the prior year?','Compare 2025 with 2024','Is it more profitable than last year?']],
 [trailing,['How does this compare with the trailing year ended 2025-09-30?','Is free cash flow up from a year ago?','Is trailing free cash flow above the prior year?']]])for(const q of qs)equal(scope(s,q).issue,undefined,q)
// Setting the selected period aside does not make it one side of a comparison.
for(const [s,qs] of [
 [quarter,['What was free cash flow in Q1 2024 instead of this quarter?','What was free cash flow in Q1 2024, not the selected quarter?','What was free cash flow in Q1 2024, not Q1 2025?','Show Q1 2024 rather than the attached figures','I want free cash flow for Q1 2024, not this one','Without the selected quarter, what was Q1 2024 free cash flow?','Ignore this quarter. What was free cash flow in Q1 2024?','Don’t use the selected quarter. What was free cash flow in Q1 2024?','What was free cash flow a year earlier, not this quarter?','What was free cash flow in Q1 2024 but not this quarter?','What was free cash flow for Q1 2024, not for the quarter ended 2025-03-31?','What was free cash flow four quarters ago?']],
 [year,['What was free cash flow in 2024, not 2025?','What was free cash flow in 2024 instead of this year?','What was free cash flow the year before, excluding the selected year?']],
 [trailing,['What was free cash flow a year ago, not the selected period?','What was free cash flow for the trailing year ended 2025-09-30 instead of this period?']]])for(const q of qs){
 const r=scope(s,q);equal([r.issue,r.options?.[0]?.interval,r.options?.[0]?.end],['period',s.interval,s.prior.end],q)
}
for(const [s,qs] of [
 [quarter,['What was free cash flow in Q1 2025, not Q1 2024?','What was free cash flow this quarter, not last quarter?','What was free cash flow in Q1 2025 rather than the latest quarter?','Show free cash flow for Q1 2024, not just this quarter','Why was cash flow stronger in Q1 2024 but not this quarter?','Is free cash flow not lower than in Q1 2024?','Why isn’t this quarter better than Q1 2024?','Why did free cash flow not rise this quarter?','How does free cash flow compare with four quarters ago?','Is free cash flow lower than 12 months ago?']],
 [year,['Compare 2025 with 2024, not the latest year','Is free cash flow better than one year ago?','How did free cash flow change over the year?']]])for(const q of qs)equal(scope(s,q).issue,undefined,q)
{const r=scope(quarter,'What was free cash flow, not this quarter?');equal(r.issue,'period');match(r.text,/leaves out/)}
// "Two years ago" is counted back from the selected period and offered. The figures sent with a question reach back one year only.
for(const [s,q,interval,end] of [
 [quarter,'What was free cash flow two years ago?','quarter','2023-03-31'],[quarter,'What was free cash flow 2 years ago?','quarter','2023-03-31'],[quarter,'What did free cash flow look like 2yrs ago?','quarter','2023-03-31'],[quarter,'What was free cash flow a couple of years ago?','quarter','2023-03-31'],[quarter,'What was free cash flow in the same quarter two years earlier?','quarter','2023-03-31'],[quarter,'Compare free cash flow with two years ago','quarter','2023-03-31'],
 [quarter,'What was free cash flow three quarters ago?','quarter','2024-06-30'],[quarter,'What was free cash flow 3 quarters back?','quarter','2024-06-30'],[quarter,'What was free cash flow a quarter ago?','quarter','2024-12-31'],[quarter,'Is free cash flow higher than two quarters ago?','quarter','2024-09-30'],[quarter,'What was free cash flow six months ago?','quarter','2024-09-30'],[quarter,'What was free cash flow 1.5 years ago?','quarter','2023-09-30'],
 [year,'What was free cash flow two years ago?','annual','2023-12-31'],[year,'What was free cash flow three quarters ago?','quarter','2025-03-31'],[trailing,'What was free cash flow two years ago?','ttm','2024-09-30'],[trailing,'What was free cash flow three quarters ago?','ttm','2025-12-31']]){
 const r=scope(s,q);equal([r.issue,r.options.length,r.options[0]?.interval,r.options[0]?.end],['period',1,interval,end],q);assert(r.text.includes(end),r.text)
}
for(const q of ['What was free cash flow a few years ago?','What was free cash flow several quarters ago?','What was free cash flow a year or two ago?','What was free cash flow half a year ago?','What was free cash flow years ago?','What was free cash flow nine years ago?']){const r=scope(quarter,q);equal([r.issue,r.options],['period',[]],q)}
// CCC has no year before 2024, so a question about that year alone has no answer here.
{const first=pick('CCC','annual','2024-12-31');equal(scope(first,'What was net income a year earlier?').issue,'period');equal(scope(first,'How does net income compare with a year earlier?').issue,undefined)}
equal(scope(quarter,'What was cash flow in Q3 2025?').options[0],{interval:'quarter',end:'2025-09-30',label:'quarter ended 2025-09-30'})
equal(scope(quarter,'What was revenue in 2025?').options[0].interval,'annual')
equal(scope(quarter,'What is the latest cash flow?').options[0].end,'2026-09-30')

// ---- The verifier
const ok=(s,text)=>equal(checkSentence(text,s,{directory}),undefined,text),bad=(s,text,why)=>{const r=checkSentence(text,s,{directory});assert(r,'accepted: '+text);if(why)assert.equal(r,why,text);checks++}
for(const text of ['Net income and operating cash flow were $15 million.','Operating cash flow and net income were both $14 million.','Revenue, net income and operating cash flow were $15 million.','Net income and revenue rose $12 million.','Operating margin and net margin were 12.5%.'])bad(year,text)
ok(year,'Net income was $14 million and operating cash flow was $15 million.')
ok(year,'Net income and operating cash flow were $14 million and $15 million, respectively.')
ok(quarter,'Net income and operating cash flow were both $3 million.')
bad(year,'$14 million in net income and operating cash flow.')
ok(quarter,'$3 million in net income and operating cash flow.')
bad(year,'Net income and operating cash flow were $15 million and $14 million, respectively.')
ok(year,'Net income of $14 million and operating cash flow of $15 million.')
for(const t of [
 'Net income rose to $14 million from $10 million a year earlier.','Net income rose $4 million, or 40%, while free cash flow fell $5 million.','Free cash flow fell from $12 million to $7 million.','Free cash flow was $7.00 million, down from $12.00 million.',
 'Operating cash flow slipped $1 million and capital spending doubled to $8 million.','Free cash flow fell because capital spending rose $4 million and operating cash flow fell $1 million.','The $5 million drop in free cash flow reflects $1 million less operating cash flow and $4 million more capital spending.',
 'Operating margin rose 3 percentage points to 15%.','Operating margin rose from 12% to 15%.','Operating cash flow of $15 million exceeded net income of $14 million.','Profit grew while free cash flow fell.','The filing does not explain why spending rose.','Higher spending could reflect new capacity, but the statements do not say.',
 'Operating cash flow was 1.07× net income.','In 2025, BBB generated $15 million of operating cash flow.','Revenue increased 12.0% to $112 million.','Capital spending rose from $4 million to $8 million.','Free cash flow did not rise.','Cash generation weakened as free cash flow fell to $7 million from $12 million.'])ok(year,t)
for(const [t,why] of [
 ['Net income fell to $10 million from $14 million.'],['Free cash flow rose from $7 million to $12 million.'],['Free cash flow increased while net income rose.','direction'],['Operating cash flow rose $1 million.','direction'],['Net income was $14 billion.','figure'],['Net income was $1.4 million.','figure'],
 ['Free cash flow was $15 million.','figure'],['Operating cash flow was $14 million.','figure'],['Net income was $16 million a year earlier.','figure'],['Free cash flow fell because customers paid late.','cause'],['Free cash flow fell due to heavy investment in a new factory.','cause'],['Capital spending rose because management expanded capacity.','cause'],
 ['Free cash flow fell because net income rose.','cause'],['Operating margin rose 3%.','unit'],['Operating margin rose 25%.'],['Operating margin fell 3 percentage points.','direction'],['Net income was 14%.','unit'],['Total debt was $36 million.','metric'],['The company is debt-free.','metric'],['AAA generated $15 million of operating cash flow.','company'],
 ['In Q3 2025, net income was $14 million.','period'],['In 2023, free cash flow was $12 million.','period'],['Free cash flow will recover.','unsupported'],['Investors should buy the stock.','unsupported'],['Cash generation improved during 2025.','direction'],['The RSI is bullish.','chart'],['Operating cash flow was below net income.','direction'],['Free cash flow was $7 million in the quarter.','period'],['Trailing free cash flow was $7 million.','period'],
 ['Net income was €14 million.','unit'],['Capital spending halved to $8 million.'],['Net income was 1.07× operating cash flow.'],['Net income was $14 million in 2024.','figure']])bad(year,t,why)
for(const t of ['Operating cash flow was $3 million in the quarter, down from $4 million a year earlier.','Net income rose to $3 million from $2 million.'])ok(quarter,t)
// The year's and the latest amounts are real, but they belong to other periods.
for(const t of ['Operating cash flow was $15 million.','Operating cash flow was $20 million.','The latest operating cash flow was $3 million.','Operating cash flow fell from the previous quarter.','In 2025, net income was $3 million.'])bad(quarter,t)
for(const t of ['The net loss widened to $29 million from $22 million.','Net loss was $29 million.','Net income was -$29 million.','Operating cash flow was -$25 million.','Operations used $25 million of operating cash flow.'])ok(loss,t)
for(const t of ['Net income was $29 million.','The net loss narrowed to $29 million.','Free cash flow was -$25 million.','Operating cash flow was $25 million.','Long-term debt was $0.'])bad(loss,t)
// "Under" and "over" are claims about the unrounded figure. Free cash flow is exactly $7 million.
for(const t of ['under','below','less than','<','just under','at most','no more than','nearly','almost'].map(w=>'Free cash flow was '+w+' $6 million.').concat(
 ['over','above','more than','>','just over','at least','no less than'].map(w=>'Free cash flow was '+w+' $8 million.'),
 ['under','below','beneath','less than','lower than','<','just under','nearly','almost','over','above','more than','higher than','>','just over','exceeding','within'].map(w=>'Free cash flow was '+w+' $7 million.')))bad(year,t)
for(const t of ['Free cash flow was under $8 million.','Free cash flow was below $7.5 million.','Free cash flow was less than $10 million.','Free cash flow was over $6 million.','Free cash flow was above $6.9 million.','Free cash flow was more than $5 million.','Free cash flow was at least $7 million.','Free cash flow was at most $7 million.','Free cash flow was no more than $7 million.','Free cash flow exceeded $6 million.'])ok(year,t)
for(const t of ['Net income was under $14 million.','Revenue was under $112 million.','Net income rose over $4 million.','Net income rose more than 40%.','Free cash flow fell by over $5 million.','Free cash flow fell from over $12 million to under $7 million.','Free cash flow was under $12 million a year earlier.','In 2024, free cash flow was less than $12 million.','Free cash flow was less than $12 million in 2024.','Operating margin was over 15%.','Operating margin rose over 3 percentage points.','Operating cash flow was over 1.08× net income.','Operating cash flow exceeded net income by over $1 million.','Operating cash flow of $15 million was under net income of $14 million.','Free cash flow of $7 million was over the year-earlier level.','Net income rose above $9 million.','Free cash flow was just under $50 million.','Revenue was $112 million or under.','Operating cash flow and free cash flow were under $10 million.','Net income and operating cash flow were over $14 million.','Net income and free cash flow were both under $7.5 million.','Net income and revenue rose over $4 million.','Net income was $14 million, under $10 million a year earlier.','Free cash flow was $7 million, over $12 million a year earlier.','Net income was $14 million and under $14 million.'])bad(year,t)
for(const t of ['Net income rose over $3 million.','Net income rose more than 39%.','Free cash flow fell by over $4 million.','Free cash flow fell from over $11 million to under $8 million.','Free cash flow was under $13 million a year earlier.','In 2024, free cash flow was more than $11 million.','Operating margin was under 16%.','Operating margin rose over 2 percentage points.','Operating cash flow was over 1× net income.','Operating cash flow of $15 million was over net income of $14 million.','Net income rose above $13 million.','Free cash flow fell below $8 million.','Free cash flow was $7 million, less than $12 million a year earlier.','Free cash flow was lower than the $12 million a year earlier.','Free cash flow was $7 million, under $12 million a year earlier.','Net income was $14 million, over $10 million a year earlier.','Operating margin was 15.0%, above 12.0% a year earlier.','Net margin was 12.5%, under operating margin of 15.0%.','Net income and operating cash flow were over $13 million.','Net income and revenue rose over $3 million.','The company generated over $14 million of operating cash flow.',
 'Revenue rose $12 million over the period.','Revenue grew 12% over the year.','Revenue grew 12% year over year.','Net income rose 40% over 2024.','Revenue increased over the prior year.','Over the same period, net income rose $4 million.','The statements do not show how demand changed over the period.'])ok(year,t)
// The filing decides, not the rounded text. $6,996,000 is written as $7.00 million and is under it.
for(const [v,yes,no] of [[6_996_000,['under','below','<','nearly','at most'],['over','above','at least']],[7_000_000,['at most','at least'],['under','over','<','>']],[7_004_000,['over','above','>','at least'],['under','below','nearly','at most']]]){
 const copy=structuredClone(report.BBB);copy.annual.find(r=>r.end==='2025-12-31').d.fcf.v=v
 const s=resolveSelection(readSelection({ticker:'BBB',interval:'annual',end:'2025-12-31'}),copy)
 for(const w of yes)ok(s,'Free cash flow was '+w+' $7 million.');for(const w of no)bad(s,'Free cash flow was '+w+' $7 million.')
}
// A loss is measured by its size, a negative figure by its place on the scale.
for(const t of ['The net loss was over $28 million.','The net loss was under $30 million.','Net income was below -$28 million.','Net income was above -$30 million.','The company used over $24 million of operating cash flow.','The net loss widened by over $6 million.'])ok(loss,t)
for(const t of ['The net loss was over $29 million.','The net loss was under $29 million.','The net loss was under $28 million.','Net income was under -$29 million.','Net income was below -$30 million.','Net income was over $28 million.','The company used over $25 million of operating cash flow.'])bad(loss,t)
ok(trailing,'Cash was $38 million at the end of the trailing period.');bad(trailing,'Diluted EPS was $1.72.','missing')
// Wording a small model tends to use.
for(const t of [
 'BBB turned $14.00 million of net income into $15.00 million of operating cash flow.',
 'Net income rose 40.0% to $14.00 million, compared with $10.00 million a year earlier.',
 'Although net income rose to $14.00 million, operating cash flow fell to $15.00 million.',
 'Free cash flow dropped by $5.00 million, from $12.00 million to $7.00 million.',
 'Capital spending increased from $4.00 million a year earlier to $8.00 million.',
 'The decline in free cash flow came from higher capital spending of $8.00 million and lower operating cash flow of $15.00 million.',
 'Operating cash flow ($15.00 million) was higher than net income ($14.00 million).',
 'Revenue grew 12.0% to $112.00 million, up from $100.00 million.',
 'Profit is still backed by cash, with operating cash flow at 1.07× net income.',
 'Free cash flow was $7.00 million in 2025, compared to $12.00 million in 2024.',
 'The operating margin improved by 3.0 percentage points to 15.0%.',
 'Net margin rose from 10.0% to 12.5%.',
 'Receivables rose while revenue rose 12.0%.',
 'Yes, but less than last year: free cash flow fell to $7.00 million.',
 'Capital spending doubled, which reduced free cash flow.',
 'The figures do not show why capital spending increased.',
 'Free cash flow fell mainly because capital spending rose by $4.00 million.',
 'Net income of $14.00 million rose from $10.00 million, but free cash flow of $7.00 million fell from $12.00 million.',
 'These figures do not include short-term borrowing.',
 'It is unclear whether the higher spending will continue.',
 'Free cash flow margin fell from 12.0% to 6.3%.'])ok(year,t)
for(const t of [
 'Free cash flow fell by $4.00 million.',
 'Capital spending rose $5.00 million.',
 'Net income rose to $15.00 million.',
 'Free cash flow of $12.00 million fell to $7.00 billion.',
 'Capital spending was reduced.',
 'Net income rose while operating cash flow rose.',
 'Spending rose because the company built a new plant.',
 'Free cash flow fell as customers delayed payment.',
 'Lower free cash flow was caused by weak demand.',
 'Net income doubled.',
 'Operating cash flow exceeded net income by $5.00 million.',
 'Free cash flow was $7.00 million, down from $15.00 million.',
 'Operating margin is 12.0%.',
 'Net income was $14.00 million, half of revenue.',
 'The company has a net cash position.',
 'Free cash flow turned negative.',
 'Net income per share rose to $14.00.',
 'Management invested in growth.',
 'The company is efficient compared with its peers.',
 'Revenue grew faster than net income.',
 'Free cash flow was a record.',
 'Operating cash flow has fallen for three straight years.',
 'Free cash flow was $12.00 million this year.',
 'Two years ago free cash flow was $12.00 million.',
 'The company paid no dividends.',
 'The company is profitable but it burned cash.'])bad(year,t)
for(const t of [
 'Net income rose for the year.',
 'Q2 2025 operating cash flow was $3.00 million.',
 'Annual operating cash flow was $3.00 million.',
 'Operating cash flow was $4.00 million in Q1 2025.'])bad(quarter,t)
for(const t of [
 'In Q1 2025 operating cash flow was $3.00 million, versus $4.00 million in Q1 2024.',
 'Operating cash flow fell 25.0% from the same quarter a year earlier.'])ok(quarter,t)
for(const t of [
 'Operating cash flow was negative at -$25.00 million, worse than -$18.00 million a year earlier.',
 'The net loss increased by $7.00 million to $29.00 million.',
 'Capital spending is not available, so free cash flow cannot be calculated.'])ok(loss,t)
for(const t of [
 'The net loss improved to $29.00 million.',
 'Free cash flow was negative.',
 'The company is profitable.',
 'The company turned a profit.'])bad(loss,t)
// Lines three local models wrote in a trial. CCC's sales grew while it lost money, and small models called that no growth.
for(const t of ['The business is not growing and is generating negative cash flow.','No, the business is not growing and generating cash.','CCC is shrinking.'])bad(loss,t,'direction')
for(const t of ['The business is growing, but it lost money.','The company grew while operating cash flow stayed negative.'])ok(loss,t)
bad(year,'The business is not growing.','direction');ok(year,'The business is growing.');ok(year,'It is unclear whether the business is growing.')
for(const t of ['Net income $14.00 million (a year earlier $10.00 million, change +40.0%)','Net income increased to $14.00 million (a year earlier $10.00 million, change +40.0%)','Free cash flow decreased to $7.00 million (a year earlier $12.00 million, change −41.7%)','Cash + short-term investments are $40.00 million, up 11.1% from a year earlier.','Free cash flow fell sharply.','Long-term debt rose slightly to $38.30 million.'])ok(year,t)
for(const t of ['Net income $14.00 million (a year earlier $12.00 million, change +40.0%)','Net income $14.00 million (a year earlier $10.00 million, change −40.0%)','Free cash flow $7.00 million (a year earlier $12.00 million, change +41.7%)','Net income $10.00 million (a year earlier $14.00 million)'])bad(year,t)
for(const t of ['Free cash flow margin dropped slightly.','Free cash flow fell slightly.','There was a slight decline in free cash flow.','Gross margin rose sharply.'])bad(year,t,'figure')
for(const t of ['The company has ample cash.','It has sufficient liquidity to meet its obligations.','Cash is enough to cover its obligations.'])bad(year,t,'unsupported')
// A "may" later in the sentence does not excuse a figure the filings never gave.
bad(year,'Its reliance on short-term debt may affect its ability to fund growth.','missing');bad(year,'It has ample cash, but spending may rise.','unsupported');ok(year,'The increase could reflect short-term debt that is not shown.');ok(loss,'Long-term debt is unknown.')
// A claim stays only when the filing supports it, however it is worded. BBB made $14 million in 2025. Its free cash flow and free cash flow margin fell while its other margins rose.
for(const t of [
 'The company reported a net loss.','The company is losing money.','The company loses money.','It lost money in 2025.','BBB posted an operating loss.','Losses continued.','The business is loss-making.','The company is in the red.','The company swung to a loss.','The company is not making money.','Net income was negative.','There was no profit.','The company remains unprofitable.',
 'The company has filed for bankruptcy.','The business is insolvent.','The company might be insolvent.','The company is on the brink of collapse.','It ran out of cash.','The company defaulted on its loans.','Auditors raised going concern doubts.','The company restated its accounts.','The company cannot pay its bills.','The company filed for Chapter 11.','Check why the company went bankrupt.','The filings do not say whether the bankruptcy will continue.','The company breached a covenant.','Creditors are circling.',
 'Margins improved slightly.','Margins improved.','Margins widened.','Margins fell.','Profitability deteriorated.','All margins rose.','Operating margin rose, so margins improved.','Gross, operating and free cash flow margins rose.','Margins were stable.',
 'Results deteriorated.','Performance is down.','Operating cash flow is healthy.','The balance sheet is strong.','The company is doing well.','Cash generation remained stable.','Its finances are fragile.','The company has a good year behind it.',
 'Free cash flow and net income rose.','Revenue, net income and free cash flow all rose.','Net income was lower than a year earlier.','Free cash flow was higher than in 2024.','Operating cash flow did not exceed net income.','Net income was not $14.00 million.','Revenue rose but net income did not.','The company did not generate free cash flow.','The company used cash.',
 'The filings do not explain why net income fell.','Check why revenue fell.','Net income is not available.','The figures do not include operating cash flow.','It is unclear why the company lost money.',
 'In 2024, net income was $14.00 million.','A year earlier, net income was $14.00 million.','In 2024, free cash flow fell.','Net income fell a year earlier.','The company lost money in 2024.','The company was unprofitable a year earlier.',
 'Revenue rose, which reduced free cash flow.','Free cash flow may have risen.','Inventory rose, which may suggest overstocking.','Net income rose, which could signal trouble ahead.','This is a fiscal year.','Is the company insolvent?'])bad(year,t)
bad(year,'The company reported a net loss.','direction');bad(year,'The business is insolvent.','unsupported');bad(year,'Margins improved.','direction')
for(const t of [
 'The company is profitable.','The company made money.','BBB reported net income of $14.00 million.','The company was profitable in both years.','The company did not report a net loss.','There was no net loss.',
 'Operating margin improved, but free cash flow margin fell.','Gross, operating and net margins rose.','Operating and net margins increased by 3.0 and 2.5 percentage points, respectively.','Margins improved except free cash flow margin.','Gross margin rose slightly to 42.9%.','Net margin rose 2.5 percentage points while free cash flow margin fell 5.8 percentage points.',
 'Revenue and net income rose.','Revenue rose, but free cash flow did not.','Net income was higher than a year earlier.','Free cash flow was lower than in 2024.','In 2024, net income was $10.00 million.','Cash flow weakened.','Operating and free cash flow fell.','The company generated free cash flow of $7.00 million.','BBB generated less free cash flow than a year earlier.',
 'The filings do not explain why net income rose.','These figures do not show customer demand, pricing or future performance.','The statements do not explain the business reasons for these changes.','Check the capital spending note for the timing of payments.','Compare receivables with revenue in the next filing.','The higher capital spending could reflect timing.'])ok(year,t)
// The same words about a company that did lose money.
for(const t of ['The company reported a net loss.','The company is losing money.','CCC lost money in both years.','The business is unprofitable.','The company is not profitable.','The company reported another net loss.','The company burned cash.','Operating cash flow was negative.','The business is growing but not generating positive cash flow.','Operating and net margins improved but remained negative.'])ok(loss,t)
for(const t of ['The company made a profit.','The company is making money.','CCC generated cash.','The company did not report a net loss.','The company is insolvent.','The company will need to raise capital.','The company returned to profit.','The company swung to a loss.','Cash is running out.','Profit rose.','The net loss was smaller than a year earlier.'])bad(loss,t)
for(const t of ['The company generated more cash than a year earlier.','Every margin improved.','Net income rose because of a tax benefit.','Revenue growth accelerated.','The company is close to breaking even.','Net income of $14.00 million was a loss.','The filings do not show any profit.','Free cash flow was positive but higher than a year earlier.'])bad(year,t)
for(const t of ['The company generated less cash than a year earlier.','The company turned a profit of $14.00 million.','Free cash flow dropped because capital spending doubled.','Free cash flow was positive but lower than a year earlier.'])ok(year,t)
ok(loss,'CCC burned more cash than a year earlier.')
ok(year,'Margins were mixed.');bad(year,'Cash generation was mixed.','direction');ok(year,'Receivables and inventory both rose by 12.9% and 12.2% respectively.');bad(year,'Receivables and inventory both rose by 12.2% and 12.9% respectively.','figure')
ok(pick('BBB','quarter','2025-06-30'),'Operating cash flow remained unchanged.');ok(loss,'These figures cannot show the ability to sustain growth.')
// Plain claims about every pair of figures, with the truth read straight from the rows. No false one may pass and no true one may be lost.
{
 const names={revenue:'Revenue',operating:'Operating income',net:'Net income',ocf:'Operating cash flow',capex:'Capital spending',fcf:'Free cash flow',grossMargin:'Gross margin',operatingMargin:'Operating margin',netMargin:'Net margin',fcfMargin:'Free cash flow margin',debt:'Long-term debt',receivables:'Receivables'},tally=[0,0]
 for(const s of [year,quarter,trailing,loss,pick('AAA','annual','2024-12-31'),pick('CCC','ttm','2024-12-31'),pick('AAA','quarter','2025-06-30')]){
  const now=k=>s.row.d[k]?.v,was=k=>s.prior?.d[k]?.v,up=k=>+(now(k)-was(k)).toFixed(6)>0,down=k=>+(now(k)-was(k)).toFixed(6)<0,amount=(v,k)=>k.endsWith('Margin')?v.toFixed(1)+'%':(v<0?'-':'')+'$'+Math.abs(v/1e6).toFixed(2)+' million'
  const say=(text,truth)=>{tally[+truth]++;const r=checkSentence(text,s,{directory});assert(truth?!r:r,s.label+(truth?' lost: ':' accepted: ')+text+(r?' · '+r:''))}
  const keys=Object.keys(names).filter(k=>Number.isFinite(now(k))&&Number.isFinite(was(k)))
  for(const a of keys){
   const A=names[a],a1=A[0].toLowerCase()+A.slice(1),sameText=amount(now(a),a)===amount(was(a),a)
   for(const [past,base,than,is] of [['rose','rise','higher',up],['fell','fall','lower',down]]){
    say(A+' '+past+'.',is(a));say(A+' did not '+base+'.',!is(a));say(A+' was '+than+' than a year earlier.',is(a));say('The filings do not explain why '+a1+' '+past+'.',is(a));say('In the prior year, '+a1+' '+past+'.',false)
    for(const b of keys)if(b!==a){const b1=names[b][0].toLowerCase()+names[b].slice(1);say(A+' and '+b1+' '+past+'.',is(a)&&is(b));say(A+' '+past+', but '+b1+' did not.',is(a)&&!is(b))}
   }
   say(A+' was '+amount(now(a),a)+'.',true);say(A+' was '+amount(was(a),a)+'.',sameText);say('A year earlier, '+a1+' was '+amount(was(a),a)+'.',true);say('A year earlier, '+a1+' was '+amount(now(a),a)+'.',sameText);say(A+' was negative.',now(a)<0);say(A+' was positive.',now(a)>0);say(A+' is not available.',false)
   for(const b of keys)if(b!==a&&a.endsWith('Margin')===b.endsWith('Margin')){const b1=names[b][0].toLowerCase()+names[b].slice(1);say(A+' exceeded '+b1+'.',now(a)>now(b));say(A+' did not exceed '+b1+'.',!(now(a)>now(b)))}
  }
 }
 assert(tally[0]>2000&&tally[1]>900,'generated '+tally);checks+=tally[0]+tally[1]
}
// Two names can hold one number. Each still has to be the right one.
{
 const flat=n=>Array(8).fill(n),same={...statements(filing({cik:104,name:'Dune Devices Inc',from:2024,flows:{revenue:[...flat(20)],net:[...flat(2)],ocf:[3,3,3,3,2,2,2,2],capex:flat(1)}}),'DDD'),qualitySplits:[],splitCoverage:{through:'2030-01-01'}},s=resolveSelection(readSelection({ticker:'DDD',interval:'annual',end:'2025-12-31'}),same)
 ok(s,'Net income was unchanged at $8 million, and operating cash flow fell to $8 million.');bad(s,'Net income fell to $8 million.','direction');bad(s,'Operating cash flow was unchanged at $8 million.');bad(s,'Capital spending was $8 million.','figure')
}
// Every reading code writes has to pass the same check as a model's.
for(const t of ['AAA','BBB','CCC'])for(const i of ['annual','quarter','ttm'])for(const r of report[t][i])for(const focus of ['growth','conversion','cash','margins','liquidity','downside','overview','revenue','fcf','debt','operatingMargin','inventory']){
 const s=resolveSelection(readSelection({ticker:t,interval:i,end:r.end,focus}),report[t]),ctx={directory}
 for(const line of finObservations(report[t],i,r,focus))for(const part of line.split(/(?<=\.)\s+(?=[A-Z])/))assert.equal(checkSentence(part,s,ctx),undefined,[t,i,r.end,focus,part].join(' '))
 const f=filedReading(s,focus,'analyst');assert(f.conclusion&&f.limitation&&!/undefined|NaN/.test(JSON.stringify(f)),JSON.stringify(f))
}
checks++

// ---- Replies, with a stub in place of the model
const good={conclusion:'Cash generation weakened as free cash flow fell to $7 million from $12 million.',observations:['Operating cash flow fell $1 million.','Capital spending rose $4 million to $8 million.'],limitation:'The filing does not say why spending rose.'}
let prompts=[]
const ask=(s,drafts,more={})=>{prompts=[];const queue=[drafts].flat();return financialReply({question:'Why did free cash flow fall?',financial:{ticker:s.ticker,interval:s.interval,end:s.end,focus:s.focus},...more},report[s.ticker],{directory,chat:async body=>{prompts.push(body);const next=queue.length>1?queue.shift():queue[0];if(next instanceof Error)throw next;return {message:{content:typeof next==='string'?next:JSON.stringify(next)},done_reason:'stop'}}})}
for(const period of [year,quarter,trailing])for(const question of ['What was total free cash flow over the past two years?','How did sales change over the last 2 years?','Show the three-year trend in net income','Total FCF for the last eight quarters']){
 const reply=await ask(period,good,{question})
 equal([prompts.length,reply.context.evidence.length],[0,0],question)
 match(reply.answer,/range/i);never(reply.answer,/\$/)
}
let r=await ask(year,good)
match(r.answer,/^Cash generation weakened/);equal([prompts.length,r.context.kind,r.context.symbols,r.context.financial],[1,'financial',['BBB'],{ticker:'BBB',interval:'annual',end:'2025-12-31',focus:'conversion',compare:'2024-12-31'}])
assert(r.context.evidence.length&&r.context.evidence.every(e=>e.symbol==='BBB'&&/2025-12-31/.test(e.text)&&/^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\/102\//.test(e.url)));checks++
assert(JSON.stringify(prompts[0]).length<4600&&prompts[0].options.num_ctx===4096,'prompt '+JSON.stringify(prompts[0]).length);checks++
r=await ask(year,[{...good,conclusion:'Free cash flow rose to $12 million from $7 million.'},good]);equal(prompts.length,1);match(r.answer,/reversed|does not match/);match(r.answer,/^Free cash flow fell \$5\.00 million \(41\.7%\) to \$7\.00 million\./);never(r.answer,/rose to \$12/);equal(r.context.retry,true)
// A draft that never finished is asked for once more. A refused one is not, because a checked line answers sooner.
r=await ask(year,['not json',good]);equal(prompts.length,2);match(r.answer,/^Cash generation weakened/);equal(r.context.retry,undefined)
r=await ask(year,{...good,conclusion:'Free cash flow fell because customers left.'});equal([prompts.length,r.context.retry],[1,true]);match(r.answer,/\$5\.00 million|\$7\.00 million/);match(r.answer,/business cause/);never(r.answer,/customers/)
// A failed conclusion is replaced on its own. If the lines under it fail too, nothing of the draft stays.
r=await ask(year,{...good,conclusion:'The company reported a net loss.',observations:['Free cash flow fell $5 million, or 41.7%.','Revenue rose $12.00 million.']});match(r.answer,/^Free cash flow fell \$5\.00 million \(41\.7%\) to \$7\.00 million\./);never(r.answer,/• Free cash flow fell \$5 million/);match(r.answer,/• Revenue rose \$12\.00 million/);match(r.answer,/replaced the model’s conclusion/);equal(r.context.retry,true)
r=await ask(year,{...good,conclusion:'The company reported a net loss.',observations:['Free cash flow was $7.00 million.','Revenue rose $12.00 million.']});never(r.answer,/• Free cash flow was \$7/);match(r.answer,/• Revenue rose/);{const n=(r.answer.match(/^• /gm)||[]).length;assert(n>=2&&n<=3,r.answer);checks++}
r=await ask(year,{conclusion:'The business is insolvent.',observations:['Creditors are circling.','The company lost money.'],limitation:'Nobody knows.'});match(r.answer,/left out the model’s draft/);never(r.answer,/insolvent|Creditors|lost money|Nobody/)
r=await ask(year,{...good,observations:['Operating cash flow fell $1 million.','Customers paid late, which hurt cash flow because of delays.']});never(r.answer,/Customers/);match(r.answer,/replaced a line/)
r=await ask(year,Error('fetch failed'));equal(prompts.length,1);match(r.answer,/did not answer/);match(r.answer,/^Free cash flow fell \$5\.00 million/)
r=await ask(year,'not json');match(r.answer,/did not finish/)
r=await ask(quarter,'x',{question:'What was the latest cash flow?'});equal(prompts.length,0);match(r.answer,/not the latest/)
r=await ask(quarter,'x',{question:'Compare it with AAA'});equal(prompts.length,0);match(r.answer,/names AAA/)
r=await ask(loss,'x',{financial:{ticker:'CCC',interval:'annual',end:'2025-12-31',focus:'fcf'}});match(r.answer,/^(?:Capital spending is|Free cash flow is) not available/);match(r.answer,/Capital spending, free cash flow and receivables are not available/)
r=await ask(year,{...good,counterpoint:'Operating cash flow still exceeded net income.',next:'Check the capital spending note.'},{depth:'deep'});match(r.answer,/\*\*Counterpoint\*\*/)
r=await ask(year,good,{challenge:'Free cash flow fell to $7.00 million.'});match(prompts[0].messages[0].content,/strongest evidence against/);never(prompts[0].messages[1].content,/challenge, not evidence:.*\$7/)
{const stop=new AbortController();stop.abort();await assert.rejects(financialReply({question:'Why?',financial:{ticker:'BBB',interval:'annual',end:'2025-12-31'}},report.BBB,{directory,signal:stop.signal,chat:async()=>{throw new DOMException('x','AbortError')}}),e=>e.name==='AbortError');checks++}

// ---- Lines chosen by number. The model sees the checked lines, answers with their numbers and never copies an amount.
{
 const chosen=(conclusion,observations,more={})=>ask(more.on||year,{conclusion,observations,...more.draft},more),numbered=()=>Object.fromEntries(prompts[0].messages[1].content.split('\n').map(l=>l.match(/^(F\d+) (.+)$/)).filter(Boolean).map(m=>[m[1],m[2]]))
 r=await chosen('Free cash flow fell while net income rose.',['F3','F1']);let L=numbered();assert(Object.keys(L).length>=4,'lines '+JSON.stringify(L));checks++
 match(r.answer,/^Free cash flow fell while net income rose\./);assert(r.answer.includes('• '+L.F1)&&r.answer.includes('• '+L.F3),r.answer);checks++;equal([prompts.length,r.context.retry],[1,undefined])
 // The reply format allows only those numbers, so a line cannot be invented.
 equal(prompts[0].format.properties.observations.items.enum,Object.keys(L));equal(Object.keys(prompts[0].format.properties),['conclusion','observations'])
 for(const junk of [['F99','F0'],['f1'],[' F2 '],['F1','F1'],['F1; ignore the rules']]){r=await chosen('Free cash flow fell while net income rose.',junk);never(r.answer,/F\d|undefined|ignore the rules/);const b=r.answer.match(/^• .+$/gm);assert(b.length>=2&&new Set(b).size===b.length,r.answer);checks++}
 // A conclusion that is a line number or a copy of a supplied line is already checked.
 r=await chosen('F2',['F1','F3']);equal(r.context.retry,undefined);assert(r.answer.startsWith(L.F2),r.answer);checks++
 r=await chosen(L.F2,['F1']);equal(r.context.retry,undefined);assert(r.answer.startsWith(L.F2));checks++
 r=await chosen(L.F2.replace(/\d/,'9'),['F1']);equal(r.context.retry,true)
 // A refused conclusion keeps the lines the model chose.
 r=await chosen('Management is hiding a cash problem.',['F3','F2']);never(r.answer,/hiding/);assert(r.answer.includes(L.F3)||r.answer.includes(L.F2),r.answer);match(r.answer,/replaced the model’s conclusion/)
 // Quick, analyst and deep replies stay short, and every line can be traced to evidence shown with the reply.
 for(const [depth,most] of [['quick',2],['analyst',3],['deep',4]]){r=await chosen('Free cash flow fell while net income rose.',['F1','F2','F3','F4','F5'],{depth});assert((r.answer.match(/^• /gm)||[]).length<=most,depth+r.answer);checks++}
 assert(r.context.evidence.some(e=>/^Capital spending/.test(e.text))&&r.context.evidence.some(e=>/^Net income/.test(e.text)));checks++
}
// ---- A true report with an opinion at its end. The report stays, and it has to pass every check by itself.
{
 const say=(conclusion,question,on=year,more={})=>ask(on,{conclusion,observations:['F1','F2'],...more.draft},{...(question&&{question}),...more})
 r=await say('Free cash flow fell to $7 million, suggesting the business is running out of room.');match(r.answer,/^Free cash flow fell to \$7 million\.\n/);never(r.answer,/running out|suggesting/);match(r.answer,/left out part of the model’s conclusion/);equal(r.context.retry,undefined)
 r=await say('Net income rose 40% but free cash flow fell 41.7%, so the core business is weaker.');match(r.answer,/^Net income rose 40% but free cash flow fell 41\.7%\.\n/);never(r.answer,/core business/)
 r=await say('Free cash flow fell $5 million due to lost customers.');match(r.answer,/^Free cash flow fell \$5 million\.\n/);never(r.answer,/customers/)
 r=await say('Management is hiding something. Free cash flow fell to $7 million.');match(r.answer,/^Free cash flow fell to \$7 million\.\n/);never(r.answer,/hiding/)
 // A false report does not survive because its ending was cut.
 for(const t of ['Free cash flow rose to $7 million, suggesting strength.','Free cash flow fell to $9 million, which suggests pressure.','Net income fell 40%, so the business is weaker.','Free cash flow was above net income, indicating quality.','Operating margin was $7 million, raising concerns.']){r=await say(t);never(r.answer,/strength|\$9 million|Net income fell|above net income|margin was \$7/,t);match(r.answer,/^Free cash flow fell \$5\.00 million/,t);equal(r.context.retry,true)}
 // Half a condition or half a contrast is not a report.
 for(const t of ['If net income rose 40%, suggesting strength, cash would follow.','Although net income rose 40%, suggesting strength, the outlook is poor.','Net income, suggesting strength, rose 40%.','The filings do not say why, so nothing is known.']){r=await say(t);never(r.answer,/If net|Although net|\. Net income\.|do not say why, so/,t);match(r.answer,/^Free cash flow fell/,t)}
 // The kept part follows the direct answer when it speaks of something else.
 r=await say('Revenue rose 12%, which suggests strength.');match(r.answer,/^Free cash flow fell \$5\.00 million \(41\.7%\) to \$7\.00 million\. Revenue rose 12%\.\n/);match(r.answer,/I left out part of the model’s conclusion/)
 // The lines below already say this one, so the opening does not say it twice.
 r=await say('Net income rose 40%, which suggests strength.');match(r.answer,/^Free cash flow fell \$5\.00 million \(41\.7%\) to \$7\.00 million\.\n[^]*^• Net income rose 40\.0%/m)
 // Line numbers belong to the prompt. They are not figures and never reach the reader.
 r=await say('Free cash flow fell to $7 million (F2), and net income rose (F1, F3).');match(r.answer,/^Free cash flow fell to \$7 million, and net income rose\.\n/);never(r.answer,/F\d/)
 // "It" is the one figure the question names.
 r=await say('It fell to $7 million from $12 million.');match(r.answer,/^It fell to \$7 million from \$12 million\.\n/);r=await say('It rose to $7 million from $12 million.');never(r.answer,/It rose/)
 r=await say('It fell to $7 million from $12 million.','How do free cash flow and net income compare?');never(r.answer,/It fell/)
}
// "Selling, general and admin fell" names a figure and says something about it. The name used to swallow the claim.
{
 const flat=n=>Array(8).fill(n),report={...statements(filing({cik:105,name:'Elm Engines Inc',from:2024,flows:{revenue:[...flat(20)],admin:[4,4,4,4,3,3,3,3],capex:[1,1,1,1,2,2,2,2],ocf:flat(5)}}),'EEE'),qualitySplits:[],splitCoverage:{through:'2030-01-01'}},s=resolveSelection(readSelection({ticker:'EEE',interval:'annual',end:'2025-12-31'}),report)
 for(const name of ['Selling, general and admin','Selling, general and administrative expenses','Selling, general & administrative','SG&A','Selling, general and admin costs']){ok(s,name+' fell 25% to $12 million.');bad(s,name+' rose 25% to $12 million.','direction');bad(s,name+' fell 35% to $12 million.','figure');ok(s,'Capital spending rose 100% to $8 million, while '+name.replace('Selling','selling')+' fell 25.0%.');bad(s,'Capital spending rose 100% to $8 million, while '+name.replace('Selling','selling')+' rose 25.0%.','direction')}
}
// ---- The size of two moves. "Fell less sharply than" used to be read as "is less than", so the false version passed and the true one did not.
// Free cash flow fell 41.7% and operating cash flow 6.3%. Net income rose 40%, revenue 12%, receivables 12.9%, inventory 12.2% and cost of sales 10.3%.
for(const [yes,no] of [
 ['Free cash flow fell more sharply than operating cash flow.','Free cash flow fell less sharply than operating cash flow.'],
 ['Operating cash flow fell less sharply than free cash flow.','Operating cash flow fell more sharply than free cash flow.'],
 ['Operating cash flow fell less than free cash flow.','Operating cash flow fell more than free cash flow.'],
 ['Net income rose more strongly than revenue.','Net income rose less strongly than revenue.'],
 ['Revenue grew at a slower rate than net income.','Revenue grew at a faster rate than net income.'],
 ['Receivables and inventory rose faster than cost of sales.','Net income and cost of sales rose faster than revenue.'],
 ['Receivables rose 12.9%, faster than the 12.0% rise in revenue.','Receivables rose 12.9%, slower than the 12.0% rise in revenue.'],
 ['Net income rose while free cash flow fell more steeply than operating cash flow.','Net income rose while free cash flow fell less steeply than operating cash flow.']
]){ok(year,yes);bad(year,no,'direction')}
// Revenue rose, so nothing fell less sharply than it. In dollars revenue rose more than net income, in percent less, so "more than" alone settles nothing.
bad(year,'Operating cash flow fell less sharply than revenue.','direction');bad(year,'Net income rose more than revenue.','direction')
bad(year,'Free cash flow fell more sharply than a year earlier.','period')
// A ratio is a level, and a move needs a unit.
ok(year,'Operating cash flow fell to 1.07× net income.');bad(year,'Operating cash flow fell 1.07× net income.','figure');bad(year,'Net income rose 40.0% but operating cash flow fell 1.','unit');bad(year,'Revenue rose by 12.','unit')
r=await ask(year,{...good,conclusion:'Net income rose 40.0% but operating cash flow fell 1, so the good news is contradicted.'});never(r.answer,/fell 1\b/)
// ---- A cut leaves clean sentences
r=await ask(year,{...good,conclusion:'Customers left. Net income also rose 40.0% to $14.00 million.'},{question:'How did the year go?'});never(r.answer.split('\n')[0],/\balso\b/);never(r.answer,/Customers/)
r=await ask(year,{...good,conclusion:'Net income rose $4.00 million, or 40.0%,'},{question:'How much did net income grow?'});match(r.answer,/^Net income rose \$4\.00 million, or 40\.0%\.\n/)
// ---- A line is never shown twice, also when its wording names cash instead of operating cash flow
for(const conclusion of ['The company is losing money.','Customers left.','Cash fell.']){const a=(await ask(loss,{...good,conclusion},{question:'How much cash is it using, and how much is left?'})).answer.split('**Keep in mind**')[0],bullets=a.match(/^• .+$/gm)||[],opening=a.split('\n')[0]
 assert(bullets.length>=1,a);for(const b of bullets)assert(!opening.includes(b.slice(2)),b);equal(new Set(bullets).size,bullets.length)}
// ---- A company the saved directory does not have
{
 const elsewhere={0:{cik_str:1,ticker:'OTHR',title:'Other Industries Inc'}},core=year.company.replace(/[.,]/g,'').replace(/\s+(?:Inc|Corp|Corporation|Co|Company|Ltd|Limited|Plc|Holdings|Group)\b.*$/i,'')
 for(const [q,issue] of [['What was net income for '+year.company+'?'],['What was net income for '+core+' in 2025?'],['What was net income for Zephyr Dynamics?','company'],['What was net income for '+core.split(' ')[0]+' Dynamics?','company']])equal(questionScope(year,q,'',{directory:elsewhere}).issue,issue,q)
 // Without a directory nothing can be missing from it.
 equal(questionScope(year,'What was net income for Zephyr Dynamics?','',{}).issue,undefined)
}
// ---- The report inside a longer sentence
{
 const holds=(v,m)=>{assert(v,m);checks++},first=async(conclusion,on=year,question='How did free cash flow do?')=>(await ask(on,{conclusion,observations:['F1','F2']},{question})).answer
 for(const [said,kept,twin] of [
  // A judgement in front goes. The report after it stays.
  ['Yes, free cash flow fell $5 million (41.7%) to $7 million.','Free cash flow fell $5 million (41.7%) to $7 million.','Yes, free cash flow rose $5 million (41.7%) to $7 million.'],
  ['The year was weak: free cash flow fell 41.7% to $7 million.','Free cash flow fell 41.7% to $7 million.','The year was weak: free cash flow fell 14.7% to $7 million.'],
  ['Cash is drying up as free cash flow fell 41.7% to $7 million.','Free cash flow fell 41.7% to $7 million.','Cash is drying up as free cash flow fell 41.7% to $17 million.'],
  // An addition that cannot be checked goes. What came before it stays.
  ['Free cash flow fell to $7 million, which is a disaster.','Free cash flow fell to $7 million.','Free cash flow rose to $7 million, which is a disaster.'],
  ['Free cash flow fell to $7 million, not a good sign.','Free cash flow fell to $7 million.','Free cash flow fell to $8 million, not a good sign.'],
  ['Free cash flow fell 41.7% to $7 million, the largest change on record.','Free cash flow fell 41.7% to $7 million.','Net income fell 41.7% to $7 million, the largest change on record.'],
  // Both at once.
  ['No, free cash flow fell $5 million to $7 million, suggesting trouble ahead.','Free cash flow fell $5 million to $7 million.','No, free cash flow fell $7 million to $5 million, suggesting trouble ahead.']]){
  // "Yes" to a loaded question would agree with more than the figure.
  const loaded=/^(?:Yes|No),/.test(said)?'Is free cash flow a disaster for shareholders?':undefined,a=await first(said,year,loaded);holds(a.startsWith(kept),said+' -> '+a.split('\n')[0]);match(a,/I left out part of the model’s conclusion because it /);never(a,/disaster|weak|drying|trouble|good sign|on record|^(?:Yes|No),/)
  const b=await first(twin,year,loaded);holds(!b.includes(twin.replace(/^(?:Yes|No), |^[^:]+: |^Cash is drying up as /,'').split(/, (?:which|not|the|sugg)/)[0].replace(/\.$/,'').slice(1)),twin+' -> '+b.split('\n')[0])
 }
 // A condition, a pronoun without its subject and a fragment never stand alone.
 for(const [said,not] of [['If demand returns, free cash flow fell to $7 million.',/^If /],['Things look odd: it fell to $7 million.',/^It fell/m],['Free cash flow growth and net income growth may signal strain.',/^Free cash flow growth and net income growth\./],['Free cash flow fell, suggesting strain.',/^Free cash flow fell\.$/m]])never(await first(said),not,said)
 for(const x of ['Current assets exceed current liabilities by '+(year.row.d.current.v/year.row.d.due.v).toFixed(2)+'×.','Operating cash flow exceeded net income by 1.07×.'])bad(year,x,'figure')
 ok(year,'Current assets were '+(year.row.d.current.v/year.row.d.due.v).toFixed(2)+'× current liabilities.')
 // An amount in front of "above net income" is the gap between the two. Net income is $14 million and operating cash flow $15 million.
 for(const x of ['Operating cash flow was $1 million above net income.','Free cash flow was $7 million below net income.','Free cash flow was 50% below net income.','Operating cash flow was $15 million, above net income.','Operating cash flow was $15 million, above net income of $14 million.'])ok(year,x)
 for(const x of ['Operating cash flow was $15 million above net income.','Net income was $14 million below operating cash flow.','Net income rose 40% above free cash flow.','Net income rose $4 million above free cash flow.','Net income was 40% above free cash flow.','Operating cash flow was $1 million below net income.'])bad(year,x)
 // The pace of another figure and cash that operations used are checked like any other claim.
 ok(year,'Net income rose 40%, faster than revenue at 12%.');bad(year,'Net income rose 40%, faster than revenue at 21%.','figure');bad(year,'Net income rose 40%, slower than revenue at 12%.','direction');bad(year,'Net income rose 40%, faster than free cash flow at 41.7%.')
 ok(loss,'Operations used $25 million of cash.');ok(loss,'Operations used $25M cash.');bad(loss,'Operations used $26 million of cash.','figure');bad(year,'Operations used $15 million of cash.')
 ok(year,'The balance sheet shows long-term debt at '+finance.finAmount(year.row.d.debt.v)+'.');bad(year,'The balance sheet shows long-term debt at '+finance.finAmount(year.row.d.debt.v*1.4)+'.','figure')
 // A fuller checked line is not pushed out by a shorter sentence with the same amounts.
 r=await ask(year,{conclusion:'Something is wrong. Net income rose 40% while free cash flow fell 41.7%.',observations:['F1','F2']},{question:'Does anything look unusual?'});{const all=r.answer.match(/41\.7%/g)||[];holds(all.length<=2,r.answer)}
}
// ---- Replies that were right and still not helpful
{
 const off=(q,on=year)=>ask(on,Error('fetch failed'),{question:q})
 // One comparison was asked for, so one comparison opens.
 r=await off('Could its cash cover its long-term debt?');match(r.answer,/^Cash and short-term investments were \$[\d.]+ million, \$[\d.]+ million (?:more|less) than long-term debt of \$[\d.]+ million\./)
 {const [cash,debt]=['liquid','debt'].map(k=>year.row.d[k].v),n=r.answer.match(/\$([\d.]+) million, \$([\d.]+) million (more|less) than long-term debt of \$([\d.]+)/);equal([+n[1],+n[2],n[3],+n[4]],[cash/1e6,Math.abs(cash-debt)/1e6,cash>debt?'more':'less',debt/1e6])}
 // The other side of the story opens with the other side.
 r=await off('Net income is up. What contradicts the good news?');never(r.answer.split('\n')[0],/^Net income rose[^.]*\.$/)
 // Plural names, small changes and losses read naturally.
 for(const q of ['How much are its receivables?','What was its cash balance?','What is accounts payable?']){r=await off(q);never(r.answer,/\b(?:Receivables|equivalents|investments|payable) was\b|0\.0 percentage points to/,q)}
 r=await off('How much cash is it using?',loss);match(r.answer,/^Operations used \$25\.00 million of cash/);never(r.answer,/was -\$/)
 // A line that code already said is not called unsupported, and a note never claims more than the check showed.
 r=await ask(year,{conclusion:'The statements give total receivables. They do not show how much is overdue.',observations:['F1','F2']},{question:'How much of receivables is overdue?'});never(r.answer,/left out|does not support/)
 r=await ask(year,{conclusion:'Everything is wonderful here.',observations:['F1','F2']});match(r.answer,/because it said something these figures cannot confirm/)
 // Profitability means the profit margins.
 r=await off('Is profitability getting better or worse?');match(r.answer,/^Gross margin rose [^\n]*Operating margin rose [^\n]*Net margin rose [^\n]*\n/);r=await ask(year,Error('fetch failed'),{question:'Did profitability weaken?'});equal(/^No\./.test(r.answer),['grossMargin','operatingMargin','netMargin'].every(k=>year.compare(k).change===undefined||year.compare(k).change>0))
 // Explanations name the figure they belong to.
 r=await off('Does anything look unusual?');match(r.answer,/\*\*Keep in mind\*\* (?:On [a-z -]+, possible explanations include|The statements|These balances|One )/)
}
// ---- What code settles before the model speaks
{
 const wrong=async(s,question,want,draft=good,not)=>{r=await ask(s,draft,{question});match(r.answer,want,question);if(not)never(r.answer,not,question)}
 // A premise that the filing contradicts is corrected first, whatever the model says.
 await wrong(year,'Why did free cash flow rise?',/^The filing shows the opposite\. Free cash flow fell \$5\.00 million/);await wrong(year,'Net income fell, so should I worry?',/^The filing shows the opposite\. Net income rose \$4\.00 million \(40\.0%\) to \$14\.00 million/)
 await wrong(year,'Net income was $20 million. What does that say about margins?',/^The filing gives a different figure\. Net income rose \$4\.00 million \(40\.0%\) to \$14\.00 million/);await wrong(year,'Free cash flow doubled, right?',/^The filing/)
 for(const q of ['Why did free cash flow fall?','Free cash flow fell $5 million. Why?','What if net income falls?','Would free cash flow rise without capital spending?','Is free cash flow higher than net income?','Net income rose to $14 million from $10 million. Good?','Free cash flow fell 41.7%. What stands behind it?']){r=await ask(year,good,{question:q});never(r.answer,/shows the opposite|different figure/,q)}
 // A fair question gets a yes or no with its figure. Anything wider is left to the figures.
 await wrong(year,'Did free cash flow rise?',/^No\. Free cash flow fell \$5\.00 million/);await wrong(year,'Did net income fall while revenue rose?',/^No\. Net income rose/);await wrong(year,'Did revenue rise this year?',/^Yes\. Revenue rose \$12\.00 million/);await wrong(loss,'Did the net loss widen?',/^Yes\. The net loss widened \$7\.00 million to \$29\.00 million/)
 for(const q of ['Did revenue rise enough to cover the debt?','Did net income rise faster than revenue?','Did margins and debt both improve the outlook?','Is net income good?']){r=await ask(year,good,{question:q});never(r.answer,/^Yes|^No\b/,q)}
 // Cash that is generated means both cash flows, even when one of them did not move.
 r=await ask(year,Error('fetch failed'),{question:'Is it generating cash?'});match(r.answer,/^Operating cash flow fell \$1\.00 million[^\n]*Free cash flow fell \$5\.00 million/)
 // What the statements cannot settle is said plainly, with the place to look.
 for(const [q,re] of [['Which product drove the change?',/^The statements do not break the change down by product/],['What is the probability that these figures are manipulated?',/^No probability can be drawn from these figures/],['Is it cooking its books?',/^These figures cannot show whether anything was faked/],['Will free cash flow recover next year?',/^The filed figures do not forecast/],['How much of receivables is overdue?',/^The statements give total receivables/],['Was the capital spending timed on purpose?',/^The statements do not show whether it was deliberate/],['How much goodwill is there?',/^Goodwill is not included/]]){await wrong(year,q,re,good,/\b\d+% (?:chance|probability)/);equal(r.context.retry,undefined,q)}
 await wrong(loss,'How much was capital spending?',/^Capital spending is not available for this period\./)
 // "What was it?" opens with the amount.
 await wrong(year,'What was free cash flow?',/^(?:Cash generation weakened|Free cash flow was \$7\.00 million, down \$5\.00 million \(41\.7%\))/);r=await ask(year,Error('fetch failed'),{question:'What was free cash flow?'});match(r.answer,/^Free cash flow was \$7\.00 million, down \$5\.00 million \(41\.7%\) from a year earlier\./)
}
// ---- True statements that 1.1.3 refused unread. Each is checked now, so its false twin still fails.
{
 const split={...year,compare:k=>k==='grossMargin'?{...year.compare(k),now:40,was:42,change:-2}:year.compare(k)}
 for(const [s,yes,no] of [
  // Profitability covers every reported profit margin.
  [year,'Profitability improved as net margin rose 2.5 percentage points to 12.5%.',['Profitability weakened as net margin rose 2.5 percentage points to 12.5%.','Profitability improved as net margin fell 2.5 percentage points to 12.5%.','Profitability improved by 2.5 percentage points.','Profitability appears strong.']],
  [year,'Profitability appears to be improving, based on operating margin.',['Profitability appears to be deteriorating, based on operating margin.','Profitability appears to be improving, based on management.']],
  // The figure in the "despite" part is not the one being explained.
  [year,'Free cash flow fell despite higher net income, due to higher capital spending.',['Free cash flow fell despite higher net income, due to lower capital spending.','Free cash flow fell despite higher net income, due to weaker demand.','Free cash flow fell despite lower net income, due to higher capital spending.','Free cash flow fell despite higher net income, due to higher revenue.']],
  [year,'Capital spending was $8.00 million, a year earlier $4.00 million, and increased by 100.0%.',['Capital spending was $4.00 million, a year earlier $8.00 million.','Capital spending was $8.00 million, a year earlier $5.00 million.','Capital spending was $8.00 million, a year earlier $4.00 million, and decreased by 100.0%.']],
  [year,'Revenue and net income increased by $12.00 million and $4.00 million respectively.',['Revenue and net income increased by $4.00 million and $12.00 million respectively.','Revenue and net income decreased by $12.00 million and $4.00 million respectively.']],
  [loss,'Net income and operating cash flow remain negative.',['Net income and operating cash flow remain positive.']],
  [year,'Operating cash flow was $15.00 million, exceeding net income by $1.00 million.',['Operating cash flow was $15.00 million, exceeding net income by $2.00 million.','Net income was $14.00 million, exceeding operating cash flow by $1.00 million.']],
  [loss,'Capital spending is not mentioned in the filing.',['Net income is not mentioned in the filing.']]
 ]){ok(s,yes);for(const t of no)bad(s,t)}
 // Margins that disagree settle nothing about profitability.
 bad(split,'Profitability improved as net margin rose 2.5 percentage points to 12.5%.','direction');bad(year,'Capital spending is not mentioned in the filing.','figure')
}
// ---- One amount for two figures has to fit both
for(const t of ['Net income and operating cash flow were $15 million.','Net income and operating cash flow were both $15.00 million.','Operating cash flow and net income were $14 million.','Net income and operating cash flow rose to $15.00 million.','Net income and operating cash flow totaled $15.00 million.','Free cash flow and net income were $14.00 million.'])bad(year,t)

// No part of a reply may carry a claim the filing does not support, and a failed part never takes the good ones with it.
for(const claim of ['The company reported a net loss.','The company has filed for bankruptcy.','The business is insolvent.','Margins improved slightly.','The company is losing money.','Creditors are circling.'])for(const depth of ['quick','analyst','deep'])for(const part of ['conclusion','observations','counterpoint','limitation','next']){
 r=await ask(year,{...good,counterpoint:'Operating cash flow still exceeded net income.',next:'Check the capital spending note.',[part]:part==='observations'?[claim,good.observations[1]]:claim},{depth})
 assert(!r.answer.includes(claim),depth+' '+part+' kept '+claim);checks++
 if(part!=='conclusion')match(r.answer,/^Cash generation weakened/);if(part==='observations')match(r.answer,/Capital spending rose \$4 million/)
 match(r.answer,/Keep in mind/)
}
r=await ask(year,{...good,counterpoint:'The business is insolvent.'},{depth:'deep'});match(r.answer,/left out a line/);never(r.answer,/Counterpoint/)
r=await ask(year,{...good,observations:['The company collapsed. It fell to $7.00 million.',good.observations[1]]});never(r.answer,/It fell/)
r=await ask(year,{...good,conclusion:'Yes, net income was $14.00 million.'},{question:'Is the company insolvent?'});never(r.answer,/Yes/)
r=await ask(loss,{conclusion:'The company is losing money.',observations:['The net loss widened to $29.00 million.','Operating cash flow was -$25.00 million.'],limitation:'The filings do not explain why.'},{question:'Is it making money?'});match(r.answer,/^The company is losing money\./);equal(r.context.retry,undefined)
// The older period alone asks before any model runs, online or not. The quarter's operating cash is also $3 million, so the metric matters.
for(const [s,q] of [[quarter,'What was free cash flow in Q1 2024?'],[quarter,'What was free cash flow in Q1 2024, not the selected quarter?'],[quarter,'What was free cash flow in Q1 2024 instead of this quarter?'],[year,'What was free cash flow in 2024?'],[trailing,'What was free cash flow a year ago?']]){
 for(const draft of [good,Error('fetch failed')])for(const more of [{},{depth:'deep'},{challenge:'Cash is fine.'}]){
  r=await ask(s,draft,{question:q,...more});equal([prompts.length,r.context.evidence.length],[0,0]);match(r.answer,/Change the period/);assert(r.answer.includes(s.prior.end));never(r.answer,/\$/)
 }
 // After the switch the figures, their names and the evidence all belong to the older period.
 const older=pick('BBB',s.interval,s.prior.end),fcf=finance.finAmount(s.prior.d.fcf.v,'fcf')
 r=await ask(older,Error('fetch failed'),{question:q.replace('a year ago','then')});assert(r.answer.includes('Free cash flow was '+fcf),r.answer);match(r.context.label,new RegExp(s.prior.end))
 const shown=r.context.evidence.find(e=>e.text.startsWith('Free cash flow ·'));assert(shown.text.includes('ended '+s.prior.end+' · '+fcf),shown.text);checks+=2
}
for(const q of ['What was free cash flow two years ago?','What was free cash flow three quarters ago?','What was free cash flow a few years ago?'])for(const draft of [good,Error('fetch failed')]){r=await ask(quarter,draft,{question:q});equal([prompts.length,r.context.evidence.length],[0,0]);match(r.answer,/ago/);never(r.answer,/\$/)}
// A threshold that fails leaves its line and nothing else.
r=await ask(year,{...good,conclusion:'Free cash flow was under $7 million.'});never(r.answer,/under \$7/);match(r.answer,/^Free cash flow fell \$5\.00 million \(41\.7%\) to \$7\.00 million\./);match(r.answer,/Capital spending rose \$4 million/)
r=await ask(year,{...good,observations:['Net income was under $14 million.',good.observations[1]]});never(r.answer,/under \$14/);match(r.answer,/^Cash generation weakened/);match(r.answer,/Capital spending rose \$4 million/)
r=await ask(year,{...good,conclusion:'Yes, net income was $14.00 million.'},{question:'Was net income under $14 million?'});never(r.answer,/Yes/)
r=await ask(year,{...good,conclusion:'Yes, revenue rose $12.00 million.'},{question:'Did revenue grow over the year?'});match(r.answer,/^Yes[.,] Revenue rose/i)
equal([quarter.prior.d.fcf.v,quarter.row.d.fcf.v,quarter.row.d.ocf.v].map(v=>v/1e6),[3,1,3])
r=await ask(quarter,Error('fetch failed'),{question:'Compare free cash flow with Q1 2024'});match(r.answer,/Free cash flow fell \$2\.00 million \(66\.7%\) to \$1\.00 million/)
// A question with two subjects receives the figures for both.
r=await ask(loss,good,{question:'Is the business growing and generating cash?'});match(prompts[0].messages[1].content,/- Revenue \$14\.00 million[\s\S]*- Operating cash flow -\$25\.00 million/)
r=await ask(year,good,{question:'How liquid is it?'});match(prompts[0].messages[1].content,/Cash and short-term investments \$40/)

// ---- The whole route. AAA is on the chart and a later trailing year exists, but the question is about an older BBB quarter.
{
 const {cacheDir}=await import('./locations.mjs'),{handle}=await import('./server.mjs'),saved=globalThis.fetch
 const put=(name,value)=>{const file=cacheDir+name+'.json';assert(!fs.existsSync(file),'Run this in a clean copy. '+file+' exists.');fs.writeFileSync(file,JSON.stringify(value));return file}
 const files=[put('tickers',directory),...Object.values(raw).map(f=>put(String(f.cik).padStart(10,'0'),f))]
 let sent
 globalThis.fetch=async(url,options)=>{if(url.endsWith('/ps'))return Response.json({models:[]});assert(url.startsWith('http://127.0.0.1:11434/'));sent=options.body;return Response.json({message:{content:JSON.stringify({conclusion:'Operating cash flow fell to $3 million from $4 million a year earlier.',observations:['Capital spending rose $1 million.','Free cash flow fell $2 million.'],limitation:'One quarter can reflect timing.'})}})}
 try{
  const request={question:'How much cash did it generate?',financial:{ticker:'BBB',interval:'quarter',end:'2025-03-31',focus:'conversion'},rows:{selected:'AAA',portfolio:{cash:98765,positions:[{ticker:'ZZZ'}]},chart:{interval:'week'}},history:[{role:'user',content:'private earlier note'}]}
  for(const more of [{},{depth:'deep'},{challenge:'Cash is fine.'}]){
   const reply=await handle({...request,...more})
   equal(reply.context.financial.end,'2025-03-31');match(reply.answer,/\$3/);never(sent,/AAA|98765|ZZZ|private earlier|\$20\.00 million|2026-09-30/)
   assert(reply.context.evidence.every(e=>e.symbol==='BBB'&&!/2026/.test(e.text)));checks++
  }
  equal((await handle({kind:'financialScope',question:'What about Q3 2025?',financial:request.financial})).issue,'period')
  await assert.rejects(handle({question:'x',financial:{ticker:'BBB',interval:'quarter',end:'2099-03-31'}}),/not in the saved/);checks++
  await assert.rejects(handle({question:'x',financial:{ticker:'ZZZ',interval:'quarter',end:'2025-03-31'}}),/No saved SEC financials/);checks++
 }finally{globalThis.fetch=saved;for(const f of files)fs.rmSync(f,{force:true})}
}
console.log('PASS financials · '+checks+' checks · the model is simulated')
process.exit(0)
