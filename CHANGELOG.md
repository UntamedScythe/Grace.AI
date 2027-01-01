# Grace changelog

## 1.1.3.2

- **Ask in your own words.** A question about one company in ordinary Ask Grace now reads the same checked statements as Financials. There is no need to open that tab first. “What changed in the balance sheet over two years?”, “Is it profitable with no debt?”, “Give me the case for and against”, “Can it pay its bills?” and “What three things should I watch?” are answered by code, name the exact dates and open with the answer. “What do you think of this company?” and “Would you buy it?” get filed facts for both sides, never a verdict. Your chart and your Financials selection stay as they are.
- **Follow-ups.** “Is that happening here?”, “Why?” and “What about” another company keep the subject of the question before them. A new question starts clean, so an old answer no longer leaks into it. “Which one has more debt?” covers both companies you compared. A question about your own cash never turns into one about the company’s. “Short version please” gives the last answer again in brief, and “And on this one?” asks your last question about the company that is open now. “Same question for” another company asks your last question again with that company’s own filings and the same period. “Was that an improvement?” keeps the figure and the year you asked about. If two earlier companies could be meant, Grace asks which.
- **The company stays the same.** After “Over to” another company, “Better or worse a year later?” and “How did margins look?” stay with it. They no longer jump back to the company on screen. The fiscal year stays too: after a question about 2023, “a year later” is 2024, and “Net income?” is read for the same year. If that year is not on file, Grace says so. “And mine?” or “the one on my screen” is the chart or company that is open. If two companies could be meant, or “mine” could be your own money, Grace asks and gives no figures until you answer.
- **Two years means two years.** A change over several years uses the balance from that many years earlier and shows the year between. If that year is not on file, Grace says so and gives the comparison that is.
- **Chart questions.** Ask for the golden pocket, its lower or upper edge and whether reaching it means a reversal. Grace names the drawing or swing, its anchors and both prices. With several drawings and none selected, she asks which one. A four-hour divergence, a daily trend and a monthly Bollinger midline are each read on their own candles. A timeframe without enough candles is named and never guessed. Ask about a company whose chart is not open and Grace says which chart is open and what to select, and uses neither its prices nor a filing summary. All of this works without Ollama.
- **Plans and events.** Dated announcements, guidance and speculation from saved headlines and filing excerpts are listed apart, with what was checked. A headline that names a day without a year is shown as “year not stated” and never counted as a confirmed date. No news is not read as no plans.
- **Valuation lessons.** The second Finance Academy module has fifteen original lessons on price and value, enterprise and equity value, discounted cash flow, growth and reinvestment, companies without profit, stock pay, peers, multiples and downside cases. Give your own numbers and Grace works the sum, shows the steps and says when a formula does not apply. Net debt already has the cash taken off, so cash is not subtracted a second time. Preferred equity, minority interests, leases and pension shortfalls are counted or shown apart. If two figures disagree or an amount has no clear name, Grace asks and gives no result. Ask what a company is worth and she shows filed cash flow, then waits for your growth and return. She sets no fair value of her own.
- **General questions stay general.** “Does a high cash balance make a company safe?” is no longer answered with the open company’s figures. Grace looks for a lesson by the words of the question. If no lesson fits, the local model explains the idea without seeing your screen, and the reply says that no saved source backs it. An explanation that brings in amounts or a company is withheld. A sum on made-up numbers also covers EPS after new shares, margins, market value and free cash flow. If no checked formula fits, Grace says so.
- **Sales, costs and profit add up.** If sales and costs both double, profit doubles too. Grace works this out in code, with a small made-up example, and refuses a draft that says profit stays the same.
- **When a draft fails.** The reply is now a checked reading of the filings for that question, not a list of unrelated figures. A slow or stopped Ollama gives the same reading and says so. Claims about what is normal for an industry are refused without peer figures.
- **Fixed.** “Since 2023” compared 2022 with 2023. “How do they make money?” was answered with whether they were profitable. A question about cash for two companies left the cash out. “Is that good?” after a question about another company answered about the one on screen. The cutoffs behind “little debt” are now labelled as Grace’s rule of thumb, with the debt and total assets beside them.
- **Everyday wording.** “Where does most of the money go?”, “Has it ever made a profit?”, “Is the gap between profit and cash getting wider?” and “And the year before?” are worked out from the filings. The bottom line, stock levels and similar phrases are no longer mistaken for chart talk.
- **Stated comparisons are checked.** “56.75 is below 55.65”, “$48 million, up from $54 million” or “declining revenue” beside a filed rise is refused, even when each figure is real.
- **Measured.** New fictional questions went to this version during development and to 1.1.3.1, on Qwen3 1.7B, 4B, 8B and 14B. In the last graded set of 29 questions, asked twice on each model, complete answers rose from 42 to 114 of 232 and replies the grader marked false fell from 32 to 20. Read by hand, 4 of those 20 were false, against about 11 of the 32 before. In a later round of 24 everyday questions on 1.7B and 4B, 23 of 48 replies answered well, against about 10, and none was plainly false, against about 21. After a review found wrong enterprise values and lost follow-ups, two more sets with 56 new questions went to 1.7B and 4B. Complete answers were 55 of 112, against 16 in 1.1.3.1. Two last rounds of 33 questions, read by hand, gave 30 good replies of 66 and 10 about the wrong company, chart or subject. The causes of most of those ten are fixed. So about half of new wordings still get a partial, missing or off-target answer. Each round led to fixes, and the finished version has no result on questions it had not met. Three later rounds tested only follow-ups and the sum of sales, costs and profit. At first sight 18 of 30 short conversations went right in every turn. None gave another company’s figures without saying so, but seven lost the year or the figure. Those causes are fixed.
- **For developers.** `bench-chat.mjs` holds whole conversations through ordinary Ask Grace and grades every turn. See AGENTS.md. It never runs in the app.
- **Limits.** Most questions about one company now start from its filings, even when the wording is new. If the filings do not answer it, Grace says that first and shows what they do hold. General explanations without a lesson come from the local model and can be wrong. Questions about price moves and about what is on the screen still use the ordinary route, where small models lose more of their drafts. A question about two companies gets figures side by side and not a full reading. Plans come from titles and excerpts, not whole articles. Grace holds no peer averages, order backlog, segment data or debt schedule. The valuation arithmetic uses your assumptions, and small changes in them move the result a lot.

## 1.1.3.1

- **Lessons built in.** Ask a general question about revenue, receivables, inventory, one-time items, capitalized costs, cash flow, acquisitions or adjusted earnings. Grace answers from a short original lesson, says it is general education and names public sources. Twenty lessons ship in the first module. They work without Ollama, need no setup and arrive with app updates. A lesson past its review date says so.
- **Figures that deserve a closer look.** In Financials, ask whether anything looks unusual. Code compares receivables, inventory, supplier bills, profit, cash flow, spending, debt and acquisitions with each other and with the company's own earlier periods. The reply names the signs first, then the figures behind them, ordinary explanations and what to read next. There is no fraud score, no confidence percentage and no fixed cutoff. When nothing stands out, Grace says so. A negative margin keeps its minus sign, and a balance that did not move is never said to have grown. Without sales or cost of sales to divide by, Grace shows the balance and says why days cannot be calculated. Balances that could not be compared are not reported as good news.
- **Direct answers.** If a question assumes something the filing contradicts, the reply opens with the filed figure. “Did revenue rise?” gets a yes or no with the amount. Questions about cause, intent, probability, the next year, overdue balances or product sales are told what the statements cannot show and where to look. A missing debt figure is never read as no debt.
- **Replies that keep what is right.** The model now writes one conclusion and picks checked lines by number, so it no longer copies most amounts. When it adds an opinion to a true report, the report stays and the opinion goes. A refused conclusion gives way to the figure you asked about, without a second model call. Every sentence of its own still has to pass the full check. Several true statements that used to be refused unread are now checked instead, such as “profitability improved” and any sentence about selling, general and admin costs.
- **Corrections.** A flagged answer can be reviewed under Memory. Record the kind of mistake, the correction, its evidence and three tests, then approve or reject it. News, earlier answers and price moves do not count as evidence. An approved correction appears as your own note beside similar questions about the same company. A note about a filed period appears only with replies about that exact period, so a note on fiscal 2024 stays out of a reply about 2025 or about the quarter that ended the same day. Each note names its period, or the day it was saved if it has none. You can edit it, turn it off or remove it. It never changes the lessons, the rules or the model, and it never leaves your PC. Existing flags keep working, also after a rollback to 1.1.3.
- **Fixed.** “What was my cash balance on December 31, 2024?” ignored the year when the date had a comma. On 31 December it was answered with today's balance.
- **Fixed.** “What were the latest earnings of” a company that is not in the SEC directory could be answered with the open company's figures under the other name. Grace now says that she could not match it.
- **Fixed.** “Cash rose 36% above net income” was accepted when 36% was the yearly change. An amount in front of “above” or “below” another figure now has to equal the gap between the two.
- **Fixed.** “Operating income fell less sharply than revenue” was read as a comparison of size, so the false version passed and the true one was refused. Grace now compares the two moves. “Fell 1.27× net income” and a move without a unit are refused.
- **Fixed.** The downside notes could say that receivables or inventory “rose 0.0%” or “rose -5.0%” while revenue fell. They now say that the balance did not change or fell.
- **Measured.** Four local models from 1.7B to 14B answered 26 fictional questions that had been kept out of development, twice each. Correct final replies went from 137 of 208 in 1.1.3 to 185 of 208. A read by hand found four false replies among the new ones, whose cause is fixed above, and at least six in 1.1.3. Most of the gain comes from code, not from better model wording. A later independent review found wrong signs, flat balances described as growing and failed day counts, all fixed before release. On 20 new questions written around those faults, asked of the same four models twice each, correct replies went from 96 of 160 in 1.1.3 to 152 of 160, and none of the 160 contained a false statement. The questions and the code have the same author, so this is a first indication, not proof.
- **For developers.** An optional exam grades raw drafts and final replies on fictional companies, with a separate held-out set. See AGENTS.md. It never runs in the app.
- **Limits.** Lessons and forensic comparisons use standard accounting ideas and the figures Grace reads from filings. Reserves, contract terms, segment data, goodwill, depreciation, deferred revenue and accounting policy changes are not among them, so those lessons give guidance and name what is missing. A comparison covers one period against a year earlier plus the earlier periods on file. Working capital changes are read from balances, so currency moves and bought or sold businesses can be mixed in. Correct sentences with unusual wording can still be refused. Only the first module is included.

## 1.1.3

- **One financial workspace.** Financials keeps its own company and period. Opening another company, reading it or asking about it no longer changes the chart, its drawings or the conversation. Use chart brings in the chart's company when you want it.
- **Overview.** Three short answers cover growth, cash behind profit and financial flexibility. Four compact trends sit beside results and balances, each compared with a year earlier. Losses and missing figures are named. The old card layout switch is gone because every trend now expands on its own.
- **The chosen period.** Pick it from the Period list or a column heading. Hovering only previews. Annual now opens on the last fiscal year. It previously described the trailing year without saying so. Quarters compare with the same quarter a year earlier.
- **Statements, Ratios, Valuation and Grace Analysis.** Select a row for its trend and filing. Each ratio shows its meaning, formula, direction and one caution on hover, focus or tap, without a universal good level. Valuation states its own price date and trailing year. Analysis is written by code and works without Ollama. Earnings quality says when a selected quarter cannot be scored.
- **Questions about a period.** Ask Grace attaches the company and period to your draft. The server finds the figures again in the saved filings and sends only those to the local model, with no chart, portfolio, paper account or earlier messages. If your wording names another company or period, or asks only about the year-earlier period, Grace asks before sending and offers the switch. That includes “Q1 2024, not this quarter”. “Two years ago” or “three quarters ago” is counted back from the selected period and offered. Comparisons with a year earlier still go straight through. For multi-year totals and trends, Grace asks you to narrow the question or review the range in Statements. It does not compute a multi-year total in chat. Try again, Deeper analysis and Challenge this keep the original period.
- **Checked replies.** Grace checks figures, directions, periods and wording against the selected filing data. A shared amount must match each named metric. Language checks can still miss ambiguous wording or reject valid prose. “Margins improved” needs every margin to have improved. “Under”, “over”, “at least” and similar limits are tested against the unrounded figure. A failed conclusion gives way to the filed reading while the checked lines under it stay. When nothing passes or Ollama is off, Grace gives a plain reading of the filed figures.
- **Changes in value.** Margins move in percentage points. A percentage is left out when the earlier figure was zero or negative, or the later one is negative. Per-share and share-count changes across two filings need a verified split history.
- **Corrections.** Basic EPS exports as USD per share. Valuation, DCF and peer questions no longer change the open chart.
- **Limits.** Replies compare one period with a year earlier, not a longer trend. Statements do not explain why a business changed. Debt means long-term debt. Short-term borrowing and leases are separate. Fourth-quarter figures can be derived from the annual filing and are marked as derived. The checks favor caution. Correct sentences with unusual wording are often replaced, and smaller models lose more of their drafts. A guarded remark about a possible reason can still appear when it is worded as a possibility. Valuation, DCF and peer questions still use the general chat route.

## 1.1.2.7

- Keep unedited Ask Grace questions tied to the originating chart and timeframe for indicators, drawings, zones and patterns.

- Use the setup ticker for chart-generated pattern questions. Treat “Above price” as a chart label. Keep explicit company comparisons.
- Preserve the selected signal, its invalidation level and its dated Fibonacci reading in the evidence fallback even without a touch. An unsupported model draft can still trigger the fallback.

## 1.1.2.6

- Keep technical terms such as Bullish Engulfing from opening unrelated company charts.
- Check direct price comparisons and retry unsupported claims about simulated sources. Give Grace the current UTC date and issuer name for company introductions when available.
- Show dated headline titles and publishers on headline requests. Open Show evidence for links.

## 1.1.2.5

- **Missing values.** When a moving average has too few candles, Ask Grace treats it as unavailable and rejects invented values, including $0.00.

- **Prices on the chart.** Each enabled moving average, VWAP and Bollinger line shows its name, period and price beside the axis, in its own color. The numbers come from the same series as the line, at the last visible candle. Labels keep a connector to the true price and never overlap. When space runs out, the least important move to a list below the chart. The axis marks an earlier date when you scroll back. RSI and MACD keep their own panes.
- **Legend.** Values above the chart follow the pointer or the arrow keys and return to the last visible candle afterwards. Each entry explains the line and its signed distance from the close. The candle reads as latest, selected, completed or still forming. A line without enough history says how many candles it needs. Lines, price labels and legend can be shown separately.
- **Indicator settings.** Change the period of each SMA and EMA, and the color, width and opacity of every line. Names change with the period on the chart, in chat and in evidence. Crossover signals, alerts and the screener still use SMA 50 and 200. Grace now remembers which indicators are on.
- **Fibonacci.** Your drawings and the automatic swing have separate styles in one panel. Set levels, colors, width from 1 to 5 px, opacity from 10 to 100%, dash, length, label side and text size. Existing drawings keep their look and anchors.
- **Drawing.** Press, drag and release to draw in either direction. Drag a handle to edit. Endpoints snap to nearby candle highs and lows, and Alt draws freely. Drawings can be selected, locked, hidden, deleted and listed. Each finished change is one undo step. Escape cancels a drag without saving. Undo shortcuts work only around the chart, never in chat or a text field.
- **Price zones.** Optional. A zone starts at its lowest price and takes every enabled level within the tolerance you choose, 0.5% by default. SMA 20 and the Bollinger midpoint count once. Zones list their levels, distance, falling or rising averages and shared inputs. There is no score, because averages of the same closes are not independent evidence. An older view uses only candles and drawings up to its date.
- **Ask Grace.** Ask about a selected line, drawing or zone. Grace prepares an editable question below anything you typed and waits for Send. The question follows later chart edits until you change its wording. The selected drawing is included even when it is not among the latest 20. Hidden and deleted drawings are left out of chart context and pattern checks.
- **Figure checks.** SMA and EMA of the same length are now checked as different lines. Values from custom periods, Bollinger bands, VWAP, zones and the selected drawing are recognized under their own names, and never as the share price. Each number must belong to the item the sentence gives it to: that Fibonacci ratio on that drawing, that side of the band, both ends of that zone, that average, and the date it applies to. A matching price elsewhere on the chart no longer counts. The same rule applies to questions Grace prepares.
- **Scrolled-back charts.** A question about an earlier view uses the last visible candle as its date. Drawings with any point after it, later signals, later entry prices and the latest quote are left out of what the model and Show evidence receive. Pattern checks are recalculated from candles up to that date. The reply says which date it describes. A prepared question keeps the date of its own candle. Ask with "now" or "latest" to add today's readings, which stay labelled with their own date. Saved drawings are never changed.
- **Limits.** Chart wording is read by rules. A correct sentence with unusual phrasing can be removed, and a wrong one can pass if it does not name its item. A question that combines the chart with company figures still receives current company data. A daily drawing on a four-hour chart counts from the last candle of its date. Periods of VWAP, Bollinger and RSI are fixed. MACD and the other panes have no style settings. Turning off a level also removes it from that drawing's pattern checks. Alerts you created keep their price. Hidden drawings stay in backups. A zone shows where levels are close together, not how price will react. Comparison tiles show candles only. Returning to 1.1.2 keeps your drawings, but hidden ones reappear and custom styles are not shown. Saving a chart layout there removes the new chart settings.

## 1.1.2

- **Paper cash timestamps.** Cash lookups and evidence show the simulation’s last check date or flag a missing date. Grace rejects drafts that describe an older cash snapshot as today’s balance.

- **Chart and conversation.** When the open chart and the conversation are about different companies, Ask Grace names both and offers Switch conversation, Continue or Compare both. Drafts and history stay. Nothing is sent until you choose, and the choice is asked again when the chart, conversation or drafted setup changes. A request copies the screen when you send it. If a question needs a chart that is not open, Grace names the ticker and interval and offers to open it.
- **Relevant evidence.** Each question receives only the data it needs. A cash flow question no longer carries drawings, news, holdings or the paper account. Questions about both sources get both. Inventory, liabilities, equity and other saved balances are answered from SEC filings with their dates, without the model. A change in equity lists the reported flows that cover the same dates and the amount they leave unexplained.
- **Whose cash.** Your manual ledger and Grace's paper account are now separate throughout. "My paper account" reads only the paper account. A plain cash question is answered from the account it names, without the model. A comparison shows both amounts with their labels. A reply that gives one account's amount to the other, or to a company, is rejected.
- **Past cash.** Grace saves only the current balance of each account. A question about cash on another date now says that balance cannot be verified and shows the current amount apart, labelled current. A reply that gives the current amount to a past date, or leaves out the date you asked about, is rejected. The paper account can answer for the day of its last check.
- **Balances by date.** A question about a year needs the balance on the day that fiscal year closed. If it is not saved, Grace says so and offers the latest balance with its own date. "Last fiscal year" uses the latest completed year in the saved filings and names its closing date. Each requested year or quarter is listed or reported missing, and a change compares the dates you asked about. A year that ends in January can carry two labels, so both closes are shown. Older balances are supplied and checked with their dates.
- **Context supplied.** Replies made in this session show which data was supplied. Show evidence lists the figures, periods and saved links locally. These lists are not stored, so reopened conversations do not show them.
- **News, policy and volume.** Grace asks which bill, law or contract you mean when saved sources do not identify it. Headlines, filing excerpts and guesses are described as such. A sentence that states a cause for a price or volume move is removed, unless it reports what a supplied source says. Volume is compared with the prior 20-session average before Grace explains a spike. Replies list what was and was not checked.
- **Depth.** Choose Quick, Analyst or Deep research beside the message box. Analyst stays the default. The setting is separate from the persona. Deeper analysis and Challenge this work on the original question and evidence, once, and do not change your settings. Compare peers prepares a question for you to send.
- **Clearer failures.** A chart answer that fails its checks now falls back to the saved chart signals, not a list of company figures. Fibonacci, drawing and pivot prices, moving averages named after a price and "highest price" are recognized, so fewer correct chart answers are withheld. Try again after a cancelled or failed reply does not repeat your question in the history.
- **Limits.** Causal wording is found by rules, so an unusual phrasing can pass and a careful one can be removed. Grace cannot judge whether a model reads a signal correctly, or a wrong statement without figures. Deep research uses only saved data and the same single model call, with one retry. Past account balances are not rebuilt from ledger entries. Past share counts and position values are not checked by date. A model reply about a balance can be withheld if it leaves out the date or account. Headlines are titles only. Filing excerpts exist only for companies you analyzed. Saved filings do not itemize share issuance or other comprehensive income. Rolling back to 1.1.1 with Rollback Grace.cmd resets the depth setting. A JSON backup made after changing the depth cannot be restored in 1.1.1.

## 1.1.1

- **Chat verification.** Grace rejects unsupported currency changes and checks undated valuation answers against the requested historical period.

- **Revenue and cash flow.** Statements and screening now choose the broadest reported revenue and capital spending definition, using the same rules. Some saved percentages will change after a refresh, mainly for companies that report lease, insurance or membership income separately. Growth, margins and derived quarters stay blank when definitions differ. Free cash flow based on productive assets is labelled.
- **Splits.** SEC per-share figures, price × shares and DCF inputs need split history checked through the price date. Refresh SEC with online data enabled to fetch it. Provider market caps and EPS still work. Provider quotes older than seven days are no longer treated as current.
- **Decision scoring.** A recorded price outside that day's adjusted range is left unscored. Saved results with this problem are marked disputed, kept in the record and withheld from Grace.
- **Chat.** Grace finds the company named in the question before adding context, including lower-case, one-letter and dictated symbols and names such as "is nvda undervalued", "compare F and GME" or "is ford or apple cheaper". It asks when a name is ambiguous and says when a symbol is unknown, however long the question is. Figures in replies are checked against saved data for company, metric, period, unit, scale and direction. Unsupported points are removed. If the conclusion fails, Grace retries once and then shows the saved figures. A price, market cap or multiple given with a date needs saved evidence for that date. Revenue, earnings, cash flow, margins, EPS, growth and balances given for a quarter need evidence from that fiscal quarter and year. If the reply leaves the period out, the one you asked about applies. Quarters follow the company's own fiscal year unless you say calendar.
- **Your figures.** Numbers you type are treated as your assumptions at any length, with or without a company name. Hypotheticals and calculations you set up still work. Grace may repeat one only when it credits you for that number, and names an amount it could not verify. Only text the dashboard drafted counts as supplied data.
- **Strategy trials.** A leading strategy is reported and never applied automatically. Accounts that an earlier version switched keep their strategy and history. Use Restore Trend to go back to the starting rules.
- **Written results.** Unfinished briefs, lessons, reports, article analyses, forecasts and video findings are rejected. Reports have fixed sections. Basic and diluted EPS can be shown together, and free cash flow questions no longer add the portfolio.
- **Limits.** The figure check cannot judge opinions, reasoning, claims without numbers or the source behind text you paste. Pasted figures count as your assumptions. Lower-case words that are also symbols, such as now or gold, may need capitals or a $ sign. Brand names that differ from the registered company name may not be found. A quarter label can match either of two fiscal years when the year ends in January. Relative periods such as last quarter are not matched to a date. It rejects some correct arithmetic, such as "10× higher" or a what-if calculation. Articles and reports get the completion check only. A successor company's earlier filings are explained but not merged. Rolling back to 1.1.0 restores automatic strategy changes.

## 1.1.0

- Separate EPS growth from reported basic and diluted amounts. Look up selected-company EPS and P/E locally.
- Show valuation coverage, source details, forward P/E and PEG where supplied. Add a Nasdaq capitalization fallback for estimated multiples on online SEC refresh.
- Route finance questions to targeted local guidance. Add manual correction flags in Memory, a shared contributor guide and 60 finance checks.

## 1.0.5

- Show a single timed status line until Grace replaces it with the finished reply. Keep draft fragments out of chat, speech and history.
- Default to a short finance conclusion and up to three supporting points. Ask for a deep dive for longer analysis. Flag unfinished answers for retry.

## 1.0.4

- Stream chat replies with elapsed time and cancel before or during generation. Only completed replies are saved.
- Reduce unrelated context for targeted stock questions and standalone definitions. Performance now compares a direct model call with a synthetic Grace finance prompt and exports timings.

## 1.0.3

- Simple greetings and thanks reply immediately without loading Ollama. Short social questions use a smaller prompt. Stock questions still receive full financial context.
- Show Ollama error details and highlight key financial figures even in plain text replies.

## 1.0.2

- MACD now includes a signed histogram and a value for the selected candle. The SEC refresh button sits beside company search and shows its target ticker.

## 1.0.1

- Chat now wraps and grows with your draft. Expand opens a wider editor. Enter sends, Shift+Enter adds a line and Escape returns to the chart without discarding text.

## 1.0.0

- Set up a private research profile with a local model, horizon, focus and optional automatic research. Fresh installations start with automatic research off.
- Configure Grace offers Qwen3 1.7B, 4B, 8B and 14B plus optional local voice downloads. About Grace shows installed models, release notes, update controls and a diagnostics preview.
- The desktop ZIP checks prerequisites and includes repair and rollback to installed 0.9.9.4. Existing saved profiles remain unchanged.

## 0.9.9.4

- Added desktop repair with preserved files and a checked rollback to 0.9.9.3. Added isolated migration and relaunch checks.
- Performance now measures server and whole-PC CPU use. Voice includes a three-second microphone meter. Wake recognition retries repetitive transcripts once with a longer audio tail.

## 0.9.9.3

- Launch Grace from the Windows Desktop or Start menu in an Edge app window. The local ZIP installer keeps application files separate from your stable data. Browser mode remains available. Close all Grace windows and tabs to stop the local dashboard.

## 0.9.9.2

- Develop directly in Grace.AI. Start Development.cmd uses port 4796 and an independent Windows profile. Start MyAgent.cmd uses the stable profile on 4791.
- Memory → Updates & rollback checks GitHub version tags on request using the existing Git sign-in. It displays the commit and notes before staging an approved version. Plain pushes to main do not trigger installs.
- Changes apply on the next full launch. Grace verifies staged content and snapshots the previous code and database. Rollback restores the matching pair, preserving the newer database as a separate snapshot. Pending requests can be cancelled.

## 0.9.9.1

- The normal launcher stores Finance data, backups, research cache and speech files outside the installation. The first run copies and verifies the legacy profile, retaining the originals for recovery. Future launches reuse the active profile without merging old files.
- Open Memory → Local data & backups → Where Grace stores files to view the active paths. Ollama manages its own models.
- Added tests for missing and corrupt databases, old backups, repeated startup and replacement application files. Desktop packaging and updates are separate roadmap steps.

## 0.9.9

- Portfolio flags older prices and known splits after purchases. Review share counts and cost basis manually. Coverage depends on available split events. Daily history rejects invalid prices, duplicate dates and older same-day snapshots.
- Memory → Local data & backups → SEC contact lets a fresh installation configure the request header. Contact details stay out of Grace backups.
- Added visible keyboard focus, reduced motion support, chart keyboard checks and layout tests at three desktop sizes. Voice understands “Open ticker M P” and phonetic letters. Pause between words or use a company name for ambiguous symbols.
- Added regression checks for upgrade snapshots, price history, split warnings, SEC contact isolation and concurrent local speech and model use. Voice tests use synthetic audio. Windows packaging remains planned for 1.0.

## 0.9.8

- Overview → Performance or the AI status button opens an on-demand snapshot. Server RAM excludes the browser, voice and Ollama processes. NVIDIA counters show all applications. Ollama reports resident models and their VRAM. The last successful Grace model request shows elapsed time, load time and generation rate.
- Chart timing covers main chart draw calls in this tab, up to 120 samples. Pointer updates share a redraw per animation frame. Research shows the latest scan duration and coverage. Overlapping scan attempts are skipped in browsers with Web Locks.
- Pause for gaming suspends automatic research, paper scans, quote refreshes, voice and local AI across connected tabs. Pending data reads may finish. Resume restores normal scheduling without restarting the microphone. Pause clears at server exit. Existing user-loaded Ollama models remain under the user's control. Grace requests immediate release for newly loaded models and cancels its active generation on final disconnect.

## 0.9.7.5

- Memory → Predictions & decision review. Select a chart, choose 7, 30, 90 or 365 calendar days and generate a local forecast. Each ticker and horizon gets one saved model call per UTC day. The model sees the last completed daily close, moving averages, RSI and 20-session change. The ±2% band counts as sideways.
- New main paper buys with a recent prior close automatically record a separate test for any positive price change over 30 days from the raw fill quote. It remains independent of the trade exit, costs and three comparison trials.
- Check due reviews manually or let Auto research check while open. Scores use the first available close within seven days of the due date. Missing or revised reference data and unconfirmed closes can hold a review open. Price-only outcomes exclude dividends and fees. Matched direction does not prove the thesis.
- Compare model, paper and personal calls separately. Review the dated reasoning and counter-signal, ask Grace for a critique and edit or discard suggested lessons. Only approved lessons join preferences. Forecast records travel with local and portable backups.

## 0.9.7

- Paper → Strategy comparison tracks Trend (RSI 45–70), Pullback (45–60) and Momentum (55–70) in three independent $15,000 simulations. They share fresh stock and benchmark observations, simulated costs, exposure limits and exits. The existing paper ledger stays intact.
- Automatic switching starts enabled for future paper entries only. A change requires 30 shared sessions since launch or the last switch, 10 closed trades each in the active and winning trials, at least 2 percentage points of cumulative outperformance and no worse observed drawdown, capped at 10% for the challenger. The cutoffs are experimental. The trials measure observed prices while Grace runs, not all intraday moves.
- Lock strategy keeps trials going. Restore Trend & lock returns to the baseline. Version history records the results behind each change. Existing orders retain their entry rules. Pause stops all paper trials. Backups include the comparisons.

## 0.9.6.5

- Open Research → Company relationships. Enter a ticker and press Enter to scan the local relationship cache, saved headlines and up to 40 saved research excerpts. Refresh 10-K requests the latest annual filing via the existing SEC contact when online research is enabled. Cached filing excerpts stay available offline.
- Filter possible suppliers, customers, competitors, partners, agreements and uncertain matches. Check each excerpt and filing date. Company name matching is partial, and nearby words can describe a different party. Private companies, subsidiaries, unnamed counterparties and changes since filing can be missed.
- Follow a ticker into its chart or explore its relationships. Indirect paths use two filing excerpts which can come from the same document. These are leads for checking exposures, with no assumed benefit or harm. Ask Grace prepares an editable chat draft.

## 0.9.6

- Under Research → Study a source, open Local video & slide reader. Choose a permitted MP4, WebM, M4V or slide image. Transcribe supported English speech, capture one frame or sample 3, 6 or 10 frames. Review and edit Windows OCR text before analysis. Up to 12 distinct slides, 4,000 characters each, with 15 total sections including transcript batches.
- Check sources works without Ollama. It flags missing metadata, source age, possible incentives, promotional language, projections and hearsay. Analyze locally adds Ollama findings. Both use the selected ticker for up to eight comparisons with saved SEC annual figures. Use explicit wording such as “FY 2025 revenue was $416 billion”. Supported metrics include revenue, operating income, net income, operating cash flow and free cash flow. Check the fiscal year, entity, units, rounding and any revisions yourself.
- Jump to a frame while the video is loaded. Release video frees the player and keeps working text. Clear source drops working material. Only Save report retains excerpts, slide labels, source details, timestamps and comparisons. No video download or persistent media copy. Manual Options lab unchanged.

## 0.9.5.9.5

- Options lab supports standard long stock calls and puts. The practice chain is fictional. Enter bid and ask quotes or paste or import CSV and tab-separated rows with a shared underlying price and Eastern quote timestamp. Save one snapshot locally or export CSV.
- Filter expirations from 0DTE through 90 days or view all. Select an ask to see premium at risk, percentage of the editable $15,000 reference balance, breakeven, spread, intrinsic and time value and five modeled Greeks.
- Explore expiration P/L and estimated earlier exit values with price, time, volatility, premium and quantity controls. European Black-Scholes estimates omit early exercise, fees and slippage. DTE uses the snapshot, assumes 16:00 Eastern expiry and does not account for holiday changes.
- No automated option feed, trade recommendations, order placement or changes to paper balances. The original Paper replay remains separate.

## 0.9.5.9

- Financials adds editable five- and ten-year DCF scenarios with an implied growth solver, margin of safety, sensitivity table and year-by-year cash flows. Rates and forecast period can be saved per ticker. Price and cash overrides remain temporary.
- This simplified equity model uses operating cash less capital spending per period-end share, zero net borrowing and a constant share count. Defaults illustrate the calculation. Missing or nonpositive cash flow, stale inputs and known subsequent splits limit automatic estimates. A hypothetical positive starting cash flow can be tested explicitly.
- Select inputs for SEC evidence or prepare an Ask Grace draft with the assumptions, supporting figures and caveats.

## 0.9.5.8

- Financials adds an earnings quality screen with twelve checks across revenue growth, profitability, cash generation, stability, share dilution and earnings consistency. Compare up to five fiscal years and a newer trailing year where available.
- Expand each category to inspect its rules and trace inputs to SEC filings. The 100-point screen uses only available checks, with a minimum of eight checks in five categories. Thresholds are general heuristics and have not been tested as return predictors.
- Separate flags cover inventory, receivables, debt, accruals and divergence between earnings and cash flow. Known splits and extreme share changes are excluded from the share-count check. The limited saved Form 4 sample adds context without changing the score. Ask Grace prepares a dated draft with coverage and contrary evidence.

## 0.9.5.7.5

- Financials now compares up to six editable peers per company. Compare saved reads local files. Refresh group sends the saved SEC contact to retrieve facts and industry codes, then checks Yahoo closing prices and stock splits. Each list is saved locally.
- The historical chart compares growth, margins, P/E, P/S, P/B and P/FCF over up to ten original annual filings. Inspect filing dates and sources, hide chart series, export CSV or send the comparison to Grace. Prices are historical snapshots from the first available close within seven days after filing. Estimates using period-end shares can differ from actual market capitalization.
- Peer medians exclude the target, repeated issuers and fiscal dates over 185 days apart. Same SIC is limited to the selected peers matching the target's SEC code. At least two observations per metric are required. Suggestions are manually grouped and coverage varies.
- Corrected settings validation for Fibonacci styles, lookback periods and four-hour layouts.

## 0.9.5.7.3

- Auto Fib defaults to the widest move between opposite confirmed pivots over 60 calendar days, independently of zoom. Select a preset, 3–3650 custom days or Latest swing. Fit Fibonacci frames the anchors. Optional recent levels use dashed lines. Right-side labels have their own space.
- Timeframes compares 4H, daily and weekly completed bars. The panel lists up to five closest pairs of retracements within 0.5% across non-stale intervals. Shared anchors can produce identical levels. Chart locks affect the drawing only.
- Discover uses the same nine checks on completed daily bars, with a fixed 60-day Fibonacci window. Score changes compare the last two completed bars. History and age are reconstructed from up to ten bars. The previous brief swing check remains in pattern alerts.

## 0.9.5.7.2

- Under Patterns, Auto Fib lines now use color-coded strokes, dark labels, dashed extensions, pivot markers and optional shading from 61.8% to 65%. Adjust each level and lock the displayed swing per ticker and interval for this tab. Analysis continues using new confirmed pivots.
- Choose 4 hours for up to one year of Yahoo hourly data. US bars start at 09:30 and 13:30 Eastern, exclude extended hours and stop at the session boundary. Crypto uses UTC. Incomplete groups can be omitted. A matching daily candle can cover a verified short session. Saved hourly data remains separate from daily data.
- Discover now counts nine factors on completed daily candles. Bollinger Bands add one directional vote for confirmed rejections, middle band crosses with matching slope or high-volume breaks. A squeeze alone stays neutral.

## 0.9.5.7.1

- Calendar-based 2Y, 5Y and 10Y ranges use up to ten years of daily Yahoo prices. Weekly and monthly candles use the same history.
- Expand price coverage for first trade, stale prices, long breaks and unmatched sessions where saved SPY dates exist. Repair price history uses Auto research and retries incomplete downloads through a second Yahoo endpoint. Compatible updates keep previous bars and recompute indicators.
- Preserve omitted SEC periods and supplemental screen data. Use reported net income to show periods without sales. Expand SEC coverage for discontinuities and missing figures across up to ten annual periods and twenty quarters.
- Online scans check recent charts. With SEC filing alerts enabled and the directory saved, refresh up to one company's facts per scan.

## 0.9.5.7

- Discover defaults to the most bullish signals across eight checks on completed daily candles. Ties favor fewer bearish checks, then fewer missing checks, then ticker. Expand the score to review evidence or ask Grace. Older or insufficient histories remain unranked.
- Financials adds trailing P/E, sales, book and free cash flow multiples, plus liquidity, leverage, return and efficiency ratios. Estimates are marked and nonpositive earnings show N/M.
- Refresh SEC to check the latest supported annual filing for business, product and geographic revenue. Each breakdown must reconcile to reported revenue within 0.2%. Inspect the annual chart, table and filing link.

## 0.9.5.6.5

- Financials opens full width. Switch to two columns or expand individual charts. Compare revenue and profits, margins, cash and debt, cash flows, diluted EPS and shares outstanding. Select a statement row to add its own plot.
- Hover or use arrow keys to align periods. Select a figure in the table below a chart to view its SEC inputs and ask Grace. Growth compares matching periods a year apart. Changes from losses or zero use amounts, margin changes use percentage points.
- Annual mode optionally appends a later trailing year. Max uses all comparable periods in the saved SEC file. Cash and debt uses period-end balances. Split displays long-term debt below zero for comparison. The difference excludes separate short-term borrowing and other liabilities. Mix compares cash with short-term investments only.
- Export charts as PNG or download visible series and individual statements as CSV. CSV uses unscaled numeric values and leaves missing fields empty. No new paid service or automatic SEC download.

## 0.9.5.6

- Financials shows SEC revenue, profits, margins, cash generation, investments and long-term debt above the existing annual watchlist screen. Use the chart ticker or type a symbol. Refresh SEC requests that company using your saved SEC contact. Reading the saved dashboard needs no network.
- Toggle series, hover for values and select a bar or statement number for filing links, dates, units, tags and calculations. Select row labels for individual charts. Ask Grace drafts a comparison using the active statement and key cash flow measures.
- Selected US GAAP 10-K and 10-Q line items only. Uses latest available comparative facts, which can include restatements. Periods are anchored to reported revenue. Missing quarters may be derived from cumulative amounts for the same tag. TTM requires four consecutive fiscal quarters. EPS is never added or subtracted. Balance sheet figures are period-end snapshots. Missing custom tags and unsupported periods remain blank.
- The watchlist screen retains its supplemental sources. Dashboard free cash flow uses operating cash flow minus purchases of property and equipment without substituting broader purchases. Long-term debt excludes separate short-term borrowings and is not total obligations.

## 0.9.5.5

- Research replaces the Videos navigation label. The existing #videos address and saved YouTube reports still work. Search US Apple Podcasts for episodes, interviews and shows or enter a public HTTPS RSS address. Blank searches use the company for the research ticker.
- Check RSS looks for publisher-linked transcripts. Open the matching episode first when available. Follow up to 25 shows, keeping 25 recent listings per show locally. Optional refresh checks one due show per scan, at most once per six hours per show while Grace is open. New indicates a change to the leading title. Refresh does not download audio or analyze transcripts.
- Load transcript reads publisher-linked captions, plain text, supported JSON segments or static HTML. Review speaker labels, names, dates and numbers before running local analysis. Unsupported or private sources require permitted text or file import. Feed and transcript fetches support public HTTPS on IPv4, subject to 9 MB and 2.5 MB limits. Only use public feeds without tokens.
- Saved research includes the source, transcript link if imported, cited excerpts and findings. Catch-ups label podcast reports by save date. Followed listings and reports travel with private backups.

## 0.9.5

- Videos searches the Google News index for recent YouTube titles and offers a direct YouTube search. Results are ranked by title relevance and date. Use YouTube itself for view-count sorting. No paid API or sign-in is needed by Grace. Indexed dates can differ from video publication dates.
- Automatic discovery is opt-in. One tracked ticker is checked per scan while online. Successful searches rotate topics with a six-hour interval per ticker. Discovery sends the company and topic to Google News. Manual search also sends optional search terms. Grace retains up to 100 latest feed entries locally.
- Import permitted TXT, SRT, VTT or pasted text. Browser-supported English audio uses local Whisper on chunks of up to 26 seconds. Limits are 60 minutes, 75 MB and 120,000 transcript characters over up to 15 sections. Audio is decoded in memory. Stop takes effect between sections. Long sources can take time. Grace does not download YouTube media or retrieve restricted captions.
- Local Ollama extracts unverified claims, implications and verification suggestions with passage references. Check original statements, names and numbers before relying on them. Timestamps jump to the beginning of a passage when a direct YouTube URL is supplied.
- Save report keeps findings and cited excerpts in SQLite and private backups, up to 100 reports. Working audio and full source files are not copied into the library. Submitted chat questions can contain excerpts. Catch-ups include a saved report's first finding by save date for selected symbols. Video claims never place trades or change a thesis.

## 0.9.4.9

- Open Alerts and expand What did I miss? for a written report across tracked symbols, manual holdings, saved theses or an individual ticker. Today, seven days and thirty days use local calendar dates. Daily price changes use the last available bar before the period and the latest available bar in it. The latest session may be incomplete.
- In Memory, enter a thesis and optional comma-separated support and challenge terms. Enable monitoring to include a ticker outside the active list. Newly observed headlines from the past 72 hours can trigger a review. Matching uses consecutive words, ignoring case and punctuation. Negation and context require human review. Clearing the checkbox stops extra scans and phrase alerts. Active-list, holdings and rule scans continue independently.
- Up to 1,800 dated observations over 30 days are stored in the local database plus recent daily prices. Availability depends on completed scans, current feed coverage and earlier inbox entries. Repeated observations are deduplicated. Notes and decisions are current context, not historical snapshots.
- Read summary uses the existing offline voice and respects mute. Ask Grace prepares a draft for local analysis. Typed or spoken catch-up questions use the same saved evidence. Model context includes at most eight prioritized symbols with three observations each, or twelve observations for an individual review. The report shows the longer record.
- No automatic edits to investment notes or trading strategies. The archive and monitoring settings are included in private backups.

## 0.9.4.8

- Alerts now opens with a collapsible daily briefing. Select a symbol to open its chart, Inspect to see a technical setup or Ask Grace to draft a question using the dated report.
- Coverage includes the active watchlist, enabled rules and open manual positions. Paper positions remain separate. Prices compare the latest daily bar with the previous close. Stocks and crypto can have different session dates. Sessions can be incomplete.
- Holdings and tracked headlines use up to three recent titles per symbol over 72 hours, plus enabled SEC filings. News is context only. Coverage depends on each feed. All tracked symbols & data gaps lists missing feeds and prices.
- The first scheduled scan at or after the configured local time creates the briefing. Refresh briefing can start it earlier. Subsequent scans update it without another scheduled notice that day. The latest saved report remains readable when paused. Previous text summaries remain readable until the next eligible scan.
- No additional downloads, model calls or background services are required by the briefing.

## 0.9.4.7

- Choose individual patterns under Patterns. Only isolates one of 35 types. Clean chart temporarily hides markers, divergence lines and automatic Fib levels. Restore patterns returns to your selection. Alerts, drawings and standard studies remain independent.
- In Pan mode, hover a divergence line in the RSI pane or a circle for its name. Click to inspect and use Ask Grace.
- Supporting signals & historical outcomes groups directional technical evidence and tests matching patterns over 5, 20 and 30 bars. Optional automatic Fibonacci reactions use pivots confirmed before the observation. Personal drawings are excluded. Returns start at the next open after confirmation, skip overlapping and unfinished periods and subtract 0.20 percentage points for assumed round-trip costs. SPY uses matching dates. The final 30% is a descriptive time slice. Small samples and historical prices cannot establish future profitability.
- Fund holdings use a local 13F security ID map with separate share classes. Other qualifying stock rows can use a unique normalized SEC issuer name. Review inferred symbols against the filing. Unresolved assets offer Find symbol. New securities may need map updates. Fund views support ticker search and watchlist filtering.

## 0.9.4.6

- Patterns shows candlestick shapes, regular and hidden RSI divergence, SMA 50/200 transitions and Fibonacci checks. Select a marker or history row for its reasoning. Filters affect chart visibility. Alerts have separate settings.
- Candle rules are Grace’s own heuristics, using the preceding four-bar price direction for reversal shapes. RSI 14 is sampled at price extrema separated by 3–60 candles. RSI must differ by at least two points. A pivot requires two candles on each side. Dashed lines mark hidden divergence. Hollow markers are provisional. Confirmation dates describe when the pattern formed. Alerts record when Grace saw it.
- SMA crosses require more than 200 bars. Approaches require a shrinking gap within 2%. A reversal within ten bars flags a failed crossover. Two years of history supports daily crosses but lacks 200 weekly bars.
- Automatic Fibonacci checks use opposite pivots confirmed before the evaluation bar. Drawn levels are checked separately against the latest bar. Retracements run back from the end and extensions project from the start. Tolerance is the larger of 0.25% of the price level and 0.2 prior ATR. A level alone cannot predict a reversal.
- Daily and weekly alerts screen tracked symbols during Auto research. Completed golden and death crosses qualify alone. Other signals require matching evidence across categories including a directional Fibonacci test or 2× volume in the same direction. Optional minute checks use the selected tracked US symbol at scan time. There is no continuous minute feed. Paper trading rules are unchanged.

## 0.9.4.5

- Use Bollinger 20 for a 20-candle average with bands two population standard deviations away. Indicators opens EMA, ATR, ADX, OBV, stochastic RSI, relative performance against SPY, 20-bar rolling VWAP, Ichimoku, adjustable swing zones and the 52-week range. Hover for an explanation. Use Risk / reward to drag from entry to stop and enter the target.
- Weekly and monthly candles aggregate the available daily history. Partial periods and insufficient history can leave gaps, especially for 200-period studies. Log changes the price scale while drawings remain in price units. Save layout remembers studies, timeframe, range, scale, zone width and companion charts. Drawings remain specific to each symbol.
- Events combines available Yahoo news, dividends and splits, estimated Nasdaq earnings, locally downloaded congressional trades and filing dates, and Grace’s paper fills. The list can contain dates outside the current chart. Session VWAP and volume profile are estimates using minute-bar typical prices. No order book or trade-level data is assumed.
- Daily alert rules include band position, width, tightness, trend and momentum readings. Enable squeeze and breakout separately in Alerts. A squeeze uses the lowest tenth of 126 daily widths. A breakout requires a move from within a squeezed band to beyond a widening band on at least the configured volume multiple. Live bars can change. These alerts do not change trading rules.

## 0.9.4

- Voice → Listen for “Hey Grace” enables local speech detection and Whisper transcription for this visible tab. Say the request with the phrase or wait for Listening and start one question within nine seconds. The panel can be collapsed while listening. Esc, Stop, disabling wake mode or hiding the tab releases the microphone. Mute controls spoken output only.
- Send speech automatically is on by default. Switch it off to edit transcripts first. A pending draft or ambiguous match can still require review. Watchlist edits always require saving. Ambient voice segments are processed locally and discarded. Only submitted chat questions and answers enter chat history.
- The default voice answer is a two-to-four-sentence overview at the start of a fuller written response. Navigation acknowledgments stay brief. Wake listening pauses during playback and chat generation.

## 0.9.3

- Open Voice, expand Voice & replies and preview four English voices. Use Start mic and Finish or hold the talk button. Check the transcript before pressing Enter. Esc stops speech. Muting still allows dictation. Voice questions use the active chart and chat. Short mode reads a first sentence or gives a short acknowledgment. Extended playback is limited to 24 chunks.
- Microphone access is optional and times out after 30 seconds. Hiding the tab stops capture and playback. Audio stays in memory. Voice preferences are stored in Grace.sqlite. Submitted chat content follows the usual saved history. No wake-word listener.
- Voice uses the local CPU. After setup, speech works offline. Market requests still follow the dashboard settings. The speech process exits after 90 idle seconds or when the last dashboard disconnects. If moving to another Windows x64 PC, run node setup-voice.mjs from MyAgent with Node, npm, curl and tar available. The installer downloads pinned sherpa-onnx packages, Whisper base.en and Kokoro under cache/voice. The portable backup excludes these models.

## 0.9

- Paper starts with $15,000 of simulated cash. The account has its own ledger and history in Grace.sqlite and the portable export. Restoring a backup made before 0.9 restarts Paper with $15,000. Manual holdings stay separate.
- Automatic research checks the active watchlist and up to five discovery candidates while Grace is open. Trend 1.0 ranks the spread between the 50-day and 200-day moving averages and checks price, RSI and volume. Rules are visible on Paper. Decisions are mechanical. The local model can critique them in chat. Pausing the simulation holds pending orders until resumed, subject to five-day expiration.
- A decision cannot fill on its own quote. Simulated executions need a newer regular-session observation, sufficient liquidity and a budget check. Each fill includes a $1 fee and 0.10% adverse slippage. Delayed observations, missing scans and splits can distort results. This version does not credit dividends or adjust held quantities for splits.
- Compare observed equity with SPY and QQQ price performance. Reviews show returns over the holding interval, exit slippage relative to the decision, and lessons to test. The historical replay uses saved chart data, separate early and late windows and next-open prices. The options calculator accepts user-provided quotes for one standard long call or put with a $300 debit limit. Neither replay changes the ledger.

## 0.8.5

- Click the star in search, Recent, watchlists, charts, alerts, Discover or ticker-linked disclosures. Select several lists, create one or uncheck an existing membership. The active list stays selected. Only the active watchlist participates in the regular watchlist scan.
- Recent stores 40 distinct manual chart visits on this PC. Older chat topics appear separately. Clear removes chart visits from the current database. Portable exports and local backups include history.
- Record a decision on the chart and inspect it in Memory. A forecast compares the recorded price with the first available daily close on or after its UTC due date, after that day ends. The chart may have a delayed, incomplete or saved reference price. Missing coverage or a gap beyond seven days leaves the review unresolved. Open a chart to check an unmonitored symbol. Historical free-text notes remain unscored.
- Grace can recall up to five relevant decisions for chat or filing analysis. Ask for a local lesson, edit it and explicitly add it to preferences or discard it. This uses local context and leaves model weights unchanged.

## 0.8.2

- Disclosures opens from saved data. Refresh each view manually, including when automatic research is paused. SEC refreshes send the configured contact only to SEC hosts. Congress data adapted from [Capitol Stock Watch](https://www.capitolstockwatch.com/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Labels, dates and ranges are normalized for filtering. Personal research only.
- Large recent buys prioritizes purchases with a lower bound of at least $100,000 within 30 days of the latest loaded filing. Multiple filers counts distinct names under the active filters. Click a symbol badge for an exact match. Missing directions stay out of buy and sell results.
- SEC insider trades sample the latest 40 feed entries, deduplicated by accession. Only non-derivative P and S transactions appear. Original 13F holdings for Berkshire and Pershing Square show inferred unit changes for matched positions. Amendments disable comparisons. Coverage and periods vary.
- Expand volume and discovery alerts for the percentage above average, nearby ticker-related headlines and optional SEC evidence. Ask Grace prepares an editable question. No orders are placed.

## 0.8

- Alerts includes a persistent inbox, a daily briefing after 08:00 local time by default, editable scan intervals, and configurable quiet hours. The briefing uses computed values and source events without invoking a model.
- Use + Alert on a chart to create a price, RSI, MACD histogram, relative volume, daily move, moving-average distance or saved Fibonacci price rule. Each fires on its first match and re-arms after a clear scan. A Fibonacci rule keeps its saved level.
- Monitoring covers the current watchlist, open holdings and additional symbols with enabled rules. Price data can be delayed and uses available daily bars. Alerts are best effort while Grace is open. Browser throttling, sleep and missing data can delay alerts or miss crossings. Stale and cached price results are skipped.
- Desktop banners require explicit permission. Quiet hours default to 22:00–07:00 local. SEC monitoring is off by default and uses the existing SEC contact when enabled. Select headline coverage separately from potential deal monitoring. News is unverified.
- Alerts, settings, the latest briefing and up to 300 inbox items are included in local SQLite backups. Run node test-alerts.mjs to check the engine. The next milestone is public investment disclosures.

## 0.7.5

- Grace uses the built-in Node SQLite module. Launch with Start MyAgent.cmd. Use a recent Node LTS with node:sqlite support.
- The first launch reads the existing private/ledger.json if present. The first browser boot imports Grace preferences, watchlists, notes, drawings, decisions and saved research from that browser profile. Existing browser keys and the original ledger remain unchanged. Later changes use private/Grace.sqlite. Avoid editing old versions after migration.
- Ask Grace → History searches titles, tickers and messages. Pin, rename, export, delete or resume a thread. New chat leaves older threads intact. Reload opens the last updated conversation. The model sees recent context, not the entire archive. V0.7 chats existed only inside their tabs. Use Import an older conversation to paste any remaining text.
- Memory → Local data & backups creates, downloads and restores portable JSON. Grace takes daily and weekly snapshots while in use and writes a safety snapshot before restore. Data is plaintext. Deleted chats can remain in earlier copies. Store exports privately on another drive for protection against disk failure.
- The private folder holds the database, private/backups and the previous application source snapshot in private/releases. Before running a release that changes the database version, keep a copy of private with Grace closed. The upgrade guard creates a raw SQLite snapshot before changing an older database. Raw SQLite snapshots are for manual recovery with Grace stopped. The restore menu accepts versioned JSON snapshots only.
- To move to another PC, install the application and local models, then use Memory → Import backup. The backup includes the manual portfolio and conversations. It excludes downloaded feeds, model weights and cache/sec-contact.txt. Preserve that contact file separately for SEC requests. The existing private/ledger.json is no longer current after migration.
- Run node test.mjs, node test-portfolio.mjs, node test-storage.mjs and node lifecycle.mjs for local regression checks. Test databases are isolated under cache.

## 0.7 and earlier

0.7 added portfolio tracking, Bitcoin and Ethereum. 0.6 introduced the research and chat panels, filing analysis and source fallbacks. 0.5 added chart drawings and local preferences. Versions 0.1–0.4 established the local stock screener, quotes and interactive charts.
