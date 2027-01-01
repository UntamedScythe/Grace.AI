# Grace roadmap

Grace supports a Windows desktop preview and a browser launcher. Each release should keep user data portable, preserve the distinction between real and hypothetical investments, and stop Grace’s work when her last tab closes.

## Current plan · v1.1.3.2

### v1.1.3.2 · Ask Grace conversations and valuation education (released)

See the [implementation brief](claude-v1.1.3.2.md) and [release notes](CHANGELOG.md). Future evaluations need new conversations because the original sets informed the fixes.

- **Answer the latest question.** Recognize follow-ups and topic changes. Bring the relevant saved statements into ordinary chat without requiring a visit to Financials. Preserve explicit company, period and chart selections. Distinguish a missing comparison from a missing figure.
- **Useful checked replies.** Keep supported explanations when part of a draft fails. Answer the question directly, identify missing evidence and distinguish facts from scenarios. Keep filing report validation as a separate reliability task below.
- **Chart questions.** Calculate Golden Pocket bounds from the selected drawing or unambiguous active swing. Retrieve the requested timeframes when available and explain conflicts. Tracking, alerts and new drawing tools remain separate.
- **Finance Academy.** Use Aswath Damodaran’s *The Little Book of Valuation* as a development reference for original lessons on valuation, reinvestment, dilution, peer comparisons and uncertainty. Ship through the ordinary updater. Advanced valuation tooling stays in v1.1.7.
- **Evaluation.** Compare knowledge, application and multi-turn conversation separately. Use fictional versions of reported failures plus new unseen questions. Measure unsupported claims, useful answers, continuity, fallback rate and latency across local model sizes.

### v1.1.3.1 · Intelligence evaluation, education framework, forensic accounting pilot and response quality (released)

- **Exam.** Fictional companies with worked answers measure what a local model wrote and what the reader finally saw. All v1.1.3.1 sets are now regression cases. Use new questions for independent evaluation. See AGENTS.md for the optional command.
- **Grace Finance Academy.** Versioned lessons ship with ordinary app updates and are the same on every PC. The first module covers accounting and earnings quality.
- **Forensic observations.** Code compares receivables, inventory, payables, profit, cash flow and spending with the company's own earlier periods. It lists ordinary explanations and missing evidence, and it never scores fraud.
- **Replies.** The model picks checked lines by number instead of copying amounts. Code settles wrong premises and missing figures first.
- **Corrections.** A flagged reply can be worked into a reviewed personal note. Shared corrections are kept by developers and tied to exam cases.

### v1.1.3 · Financials workspace and evidence-based answers (released)

Financials has its own company and period selection, independent of the chart. See the [implementation brief](claude-v1.1.3.md).

### v1.1.2.7 · Chart questions (released)

Keep the originating chart and timeframe with generated questions and preserve Fibonacci evidence when a model draft fails verification.

### v1.1.2.6 · Ask Grace accuracy (released)

Check technical terms, price comparisons, dated evidence and headline answers before the financials redesign.

### v1.1.2.5 · Chart labels and drawing tools (released)

Follow the [implementation brief](claude-v1.1.2.5.md). Use Webull as a reference for a compact chart and preserve the v1.1.2 chat safeguards.

- **Moving averages and indicators.** Match each enabled line's color to its name, period and latest value on the right price axis. Prevent collisions with price and Fibonacci labels. Add a compact legend that follows the crosshair and returns to the latest candle on exit. Allow independent visibility controls for lines, labels and legend. Show distance from price and short explanations on hover or focus. Use the active candle interval and indicate insufficient history.
- **Settings.** Group indicator periods, colors, thickness and opacity behind a settings icon. Consolidate Fibonacci controls with separate automatic and manual styles, adjustable levels, line styles, 1–5 px thickness, 10–100% opacity and label placement. Save preferences locally across restarts.
- **Drawing tools.** Drag between two prices to preview a retracement, release to place it and drag endpoints to adjust. Support optional candle high/low snapping, extending levels, locking, hiding, editing, deleting and undo/redo with shortcuts. Preserve existing drawings and ordinary chart navigation.
- **Grace and confluence.** Let users ask about a selected indicator or drawing. Offer optional support and resistance zones with the contributing levels, distance, timeframe and conflicting signals. Explain that overlapping price-derived indicators can be correlated. Do not count them as independent confirmations.

### Next releases

| Release | Planned work |
| --- | --- |
| v1.1.3.3 | Growth investing and business quality education with Peter Lynch and Philip Fisher. |
| v1.1.3.4 | Value investing, psychology and risk with Benjamin Graham and Howard Marks. |
| v1.1.3.5 | Technical analysis education and validation with John Murphy. |
| v1.1.3.6 | Integrated investment examinations covering financial statements, valuation, charts and conflicting evidence. |
| v1.1.4 | Expanded cash flow and shareholders’ equity. |
| v1.1.5 | Corporate investments and asset breakdowns. |
| v1.1.6 | Advanced ratios and educational explanations. |
| v1.1.7 | Advanced valuation methodologies. |
| v1.1.8 | Options education and risk assessment. |
| v1.2.0 | Integrated specialist perspectives and intelligence examinations. |
| v1.3.0 | Grace Intelligence architecture. |

Schedule dashboard and chart usability work between education releases. Continue expanding accounting education and financial manipulation warning signs as a separate follow-up.

### Planned improvements · Company view, charts and paper trading

These items are planned separately from v1.1.3.1. Release numbers are open.

#### Company view and navigation

- Show a compact Financials section directly below the selected company’s chart. Switching tickers updates it automatically, with a clear company name, reporting period and link to the full statements. Clear the previous company’s figures immediately, even if the next request is slow or fails.
- Put frequent chart actions within one click. Replace repeated dropdowns with visible controls and a small favorites toolbar for drawing tools. Keep advanced styling in one settings panel. Check that controls leave room for the chart on smaller screens.
- Give Updates and rollback a visible entry in the main navigation. Show the installed version, available update and last restorable version together. Preview changes and confirm before installing or rolling back.

#### Fibonacci extensions and drawing tools

- Add optional extension levels to automatic and hand-drawn retracements. Offer editable presets including 1.272, 1.618, 2.618, 3.618 and 4.236. Label each line with its ratio and price. Allow faint color bands, individual visibility, thickness and opacity. Preserve existing retracements and avoid compressing the candles to fit distant levels by default.
- Add a drawable **Trend-based Fib extension**. Mark the start and end of a move, then the pullback. Project each level from the third point using the signed first move. Preview while drawing, support moves in both directions, and allow dragging or snapping all three anchors. Reuse lock, hide, undo, saved layouts and Ask Grace.
- Group the other requested drawing tools with retracements and extensions. Follow up with Fib channels, time zones, trend-based Fib time, speed resistance fans and arcs, circles, spirals, wedges and pitchfans. Let users pin favorites without opening a menu each time.

#### Chart events in plain language

- Selecting a marker such as a golden cross or bearish harami should open a short explanation of what happened, what it could mean here, conflicting evidence and what would confirm or weaken that reading. Explain the difference between a forming candle and a completed signal.
- Keep exact readings and dates available under Details. Anchor the explanation to the original ticker, interval and event candle. Label later price action separately so historical explanations never assume the outcome was known. Offer deeper analysis through Ask Grace.

#### Paper trading together

- Let users propose a simulated trade in chat or from the chart, such as “Buy GME at $20 or less” or “Sell GME at $25 or more.” Preview the ticker, side, quantity, price condition and expiry. Ask for missing terms and confirm before placing a paper order. Support editing, cancellation and clear pending, filled and expired states.
- Keep Grace’s independent paper strategy running alongside user-directed orders. Aim for about **2–4 independent trades per market day** when qualifying setups exist. Allow fewer or none when evidence is weak, data is stale or risk limits intervene. Track user orders separately, check shared cash and holdings, and prevent duplicate or conflicting fills. Keep all execution simulated.
- For each decision, save who initiated it, the evidence available then and a short explanation in sentences. Explain why Grace acted or waited, the main risk and what would change her view. For a user idea, record whether Grace would have taken it herself and why.
- Review both sets of decisions side by side using the same time horizons and realistic fill assumptions. Compare outcomes with the original reasoning and a benchmark, distinguish good reasoning from a lucky result, and suggest lessons for user review. Keep personal trading history local. Strategy changes require explicit approval.

### Planned improvements · Filing reports, Journal and Golden Pocket alerts

#### Analyze filings reliability

- Reproduce the SentinelOne (S) first attempt and retry with fictional fixtures. Reject planning text, repeated instructions, punctuation-only sections and ticker-only conclusions before showing or saving a report. Preserve the last valid report. Retry once, then show a clear explanation and only verified evidence if the retry fails.
- Require a conclusion that answers the question. Keep cash flow distinct from revenue, ARR, margin and cash on hand. Label each figure with its period and source. When evidence is missing, name the gap. Test both attempts, including incomplete reports that still parse as JSON.

#### Journal and stock Notes

- Add a top-level **Journal** tab for writing dated opinions about any stock and browsing entries by ticker, date and type. Keep existing company theses and saved notes accessible. Keep entries local and separate from transactions and shared Academy lessons.
- Add **Notes** beside Ask Grace and Research. Show the selected stock’s notes immediately when it opens. Saving a note adds it to Journal automatically. Use one entry across both views so edits and deletions stay in sync and switching tickers never misfiles a draft.
- Automatically mark the user’s own claims in stock chat as **My claim** in Journal. Keep the original wording, ticker, timestamp, link to the message and any stated target, timeframe or condition. Exclude Grace’s words, quoted text, generated chart prompts, questions and hypotheticals. Ask for clarification if the ticker is ambiguous. Allow correction, dismissal and undo.
- Let users revisit claims alongside later evidence and record what they learned. Link testable predictions to the existing decision review. Leave opinions and claims without measurable criteria unscored.

#### Golden Pocket tracking and alerts

- Turn the existing shaded 61.8%–65% Fibonacci retracement into a per-stock watch zone for automatic and manually drawn swings. Offer **Track Golden Pocket** from the chart and Alerts. Show the price range, distance, timeframe, direction and swing anchors.
- Offer alerts on entry, candle close inside, exit and re-entry. Track each selected swing independently. Avoid duplicate notifications while price stays inside. Distinguish delayed or stale data and anchor recalculation from an actual price crossing.
- Let Grace explain why the zone might merit an entry review, what evidence supports or contradicts it and what would invalidate the setup. Offer a Journal entry to track the outcome. A touch alone never triggers a trade or counts as a confirmed buy signal.

### Shared knowledge

Lessons are written by developers, reviewed, tested and shipped with app updates. This replaces the earlier plan for a library where each user imports textbooks. No book, excerpt, summary that replaces a book, image or embedding belongs in the repository or the package. Module text is original, names its public sources and carries a review date.

Shared knowledge is the lessons, formulas, procedures, tested corrections and fictional exam cases. Personal data is everything a user adds: preferences, conversations, holdings, trades, flags and personal corrections. Personal data stays on that PC and is never sent to a developer automatically.

Test clean installs and updates with separate fictional profiles. Keep the default experience local and free. Consider embeddings or fine-tuning only if the exam shows a need that better lessons and routing cannot meet.

### Separate backlog · Market open and optional streaming

- **Standard is the default.** Keep the app usable without a new account, key or subscription. Refresh the active watchlist at the US market open using the existing providers. Respect exchange holidays, early closes, daylight saving time, provider limits and cache expiry. Show source, trade time, local retrieval time and stale or delayed status. Polling alone never earns a live label.
- **Enhanced is opt-in per PC.** Explore Alpaca paper-only credentials for market data. Check current entitlements and streaming limits before implementation. Clearly label IEX-only prices and volume. Never share keys between installations, include them in exports or request trading access. Grace must work when no credentials are configured.
- Update charts and watchlists as data arrives. Handle disconnects, stale feeds and symbol limits explicitly. Fall back to Standard with a visible status change. Keep quote timestamps separate from chart intervals. Test the opening transition, extended hours, reconnect and fallback with simulated feeds.
- Respect gaming pause and stop all streams and timers on last-window exit. No changes to real orders or paper execution rules.

## Release history

### v1.1.2 · Ask Grace and financial context (released)

Added chart and conversation alignment, response depth controls, contextual follow-ups, evidence views and dated account and financial statement checks. See the [implementation brief](claude-v1.1.2.md).

### v1.1.1 · Financial accuracy and reliability (released)

Improved split checks, company selection, revenue and capital spending coverage, numeric verification, decision scoring, strategy suggestions and incomplete reply handling. See [changelog](CHANGELOG.md).

## 0.7.5 · Local continuity

SQLite storage, named and searchable chat sessions, migration, backups, restore and portable exports. See CHANGELOG.md for testing and recovery notes.

## 0.8 · Research and alerts (implemented)

Configurable price, indicator, filing, earnings and portfolio alerts, a daily briefing and optional Windows notifications. The inbox records timestamps. Quiet hours govern browser banners. Monitoring ends when Grace closes.

## 0.8.2 · Public investment disclosures (implemented)

Grace includes a dedicated Disclosures tab with separate views for congressional filings, institutional managers and public ownership filings linked to named investors. Prioritize newly disclosed large purchases, with filters for filing date, transaction date, person, asset, purchase or sale and reported amount. Link every claim to its source. Show ranges as ranges and unknown amounts as unknown.

Congressional data comes via Capitol Stock Watch with official report links. SEC coverage includes a recent Form 4 sample and two managers. Distinguish spouse or dependent transactions, fund holdings and personal investments. Label changes between reporting periods as inferred changes. Preserve amendments, publication delays and missing coverage. Do not turn a filing into a real-time trading signal or assume privileged knowledge or outperformance.

## 0.8.5 · Watchlists, personalization and review (implemented)

Grace saves recent chart visits locally and lets you assign a symbol to multiple watchlists from its star. Retrieve relevant past decisions, compare dated predictions to outcomes and ask before revising durable preferences. Present counterarguments, uncertainty and evidence that could change an assessment.

## 0.9 · Grace’s paper account, options and backtesting (implemented)

Grace starts with $15,000 of simulated cash in a separate ledger. Trend 1.0 automates whole-share decisions. Options replay uses manually supplied contract quotes only. Grace chooses hypothetical positions while running. She has no brokerage execution path. Keep this account separate from the manual portfolio in the interface, storage, chat and export.

Record decision timestamps, source availability, entry rationale, expected horizon, confidence, exposure and exit conditions before simulating a fill. Use the next eligible observed price, disclose delayed data, include fees and slippage and never backfill decisions from periods when Grace was closed. Reject trades when there is insufficient price or liquidity data. Start with cash-funded shares. Add options simulation only with contract-level data and explicit risk limits.

Show open positions, realized and unrealized results, winners and losers, drawdowns and benchmarks with matching cash flows. Review closed positions against the original thesis. Save lessons and test proposed strategy changes against later data before adopting them. Retain a versioned record of decisions and rule changes.

## 0.9.3 · Local voice interaction (implemented)

Whisper base.en and Kokoro run locally in a dedicated process. The Voice panel supports hold-to-talk, tap-to-toggle, four voice previews, short or extended replies, and transcript review. Opt-in wake listening followed in 0.9.4. Keep voice optional, free and local after setup. Start with push-to-talk, a visible microphone indicator, an editable transcript and an immediate stop or mute control. Release the microphone when listening ends and stop voice workers when Grace closes. Keep raw audio out of storage by default.

Aim for an original, calm, warm and quietly confident voice inspired by E.V. from Spider-Man. Audition local voices with the user. Use occasional short acknowledgments such as “Yup,” “You got it” and “I’ll pull it up for you.” Keep detailed research on screen and offer a short spoken summary. Distinguish starting a task from completing it. Allow interruptions and a silent mode.

Start with chart navigation, watchlists and research questions in the current chart context. Clarify ambiguous company names, tickers and numbers before acting. Confirm changes to saved data and keep voice separate from brokerage execution. Consider an opt-in “Hey Grace” wake phrase only while Grace is open.

## 0.9.4 · Hands-free voice (implemented)

Enable “Hey Grace” for the current visible tab. Accept a complete request or a separate follow-up after the listening indicator appears. Auto-send transcribed questions by default. Read a two-to-four-sentence overview and retain the full analysis in chat.

## 0.9.4.5 · Charting and technical alerts (implemented)

Saved layouts, daily to monthly candles, technical overlays, watchlist comparisons, session estimates, event markers and daily alert rules. See CHANGELOG.md for coverage and limits.

## 0.9.4.6 · Patterns and Fibonacci (implemented)

Inspect daily and weekly candles, RSI divergences, moving-average transitions and swing levels. Highlight stronger combinations in Alerts. See CHANGELOG.md for assumptions and data limits.

## 0.9.4.7 · Chart controls, disclosure tickers and historical testing (implemented)

Isolate individual patterns, hide overlays and inspect RSI lines. Link disclosure symbols by security ID or unambiguous issuer match. Compare supporting and conflicting technical evidence and replay confirmed patterns against forward prices and SPY. See CHANGELOG.md for limits.

## 0.9.4.8 · Daily briefing (implemented)

Alerts includes a full-width daily report with clickable symbols, portfolio headlines, watchlist moves, volume, earnings, technical setups and dated sources. Open a chart or draft a question for Grace from the report.

## 0.9.4.9 · Thesis and catch-up reviews (implemented)

Review saved headlines, filings, chart alerts and price moves alongside current notes and decision criteria. Read or hear a catch-up for today, seven days or thirty days. Opt in per symbol to monitor phrases.

## 0.9.5 · Video discovery and local transcription (implemented)

Search indexed YouTube titles across businesses, competitors, suppliers, industries and deals. Opt into rotating discovery. Study permitted transcripts and audio locally, inspect cited passages and save reports for catch-ups.

## 0.9.5.5 - Podcasts and interviews (implemented)

Research intelligence combines podcast and interview discovery, opt-in RSS refresh, publisher-linked transcript import, YouTube and local analysis. Saved findings appear in catch-ups.

## 0.9.5.6 - Financial dashboard (implemented)

Interactive annual, quarterly and trailing financials with source-linked statement figures and cash flow comparisons.

## 0.9.5.6.5 - Financial chart redesign (implemented)

Full-width interactive charts, synchronized period inspection, statement tables, series controls and PNG/CSV exports.

## 0.9.5.7 - Financial ratios, segments and Discover ranking (implemented)

Rank Discover by bullish daily signal count with expandable evidence and separate unranked results. Explore disclosed segment revenue, geographic breakdowns and valuation ratios including trailing P/E. Flag negative or zero earnings as not meaningful.

## 0.9.5.7.1 - Historical coverage and recovery (implemented)

Ten-year daily requests, price repair, SEC period checks, source links and preservation of compatible saved history. Longer feeds and independent price providers remain possible extensions.

## 0.9.5.7.2 - Chart readability and scoring (implemented)

Improve automatic Fibonacci labels and contrast, add four-hour bars where supported and add confirmed Bollinger signals to Discover.

## 0.9.5.7.3 - Multi-timeframe analysis (implemented)

Compare 4H, daily and weekly checks, identify Fibonacci overlap and track ten bars of score changes. Auto Fib uses a configurable window with a 60-day default and right-side pricing.

## 0.9.5.7.5 - Competitor intelligence (implemented)

Compare growth, margins and historical valuations across selected peers, including a matching SEC industry code subset where supported.

## 0.9.5.8 - Earnings quality (implemented)

Review six categories of financial quality, cash conversion, working capital and leverage warnings with SEC sources, coverage limits and saved Form 4 context.

## 0.9.5.9 - Valuation (implemented)

Compare bear, base and bull cash-flow scenarios, implied growth, safety margins and sensitivity. Save assumptions per ticker and challenge them in Grace chat.

## 0.9.5.9.5 - Options lab (implemented)

Explore standard long calls and puts with a practice chain, manual entry, CSV or TSV imports, local snapshot storage, Greeks and expiration and modeled P/L. Webull app subscriptions do not include OpenAPI quotes. Automated live chains remain dependent on an authorized feed.

**Options work deferred (0.9.5.9.6 through 0.9.5.9.9).** Keep the Options lab on demand with user-entered or pasted Webull quotes and local file imports. Skip proactive screening, contract recommendations, paid feeds, screenshot automation, multi-leg strategies and automated options simulation or review until requested. 

## 0.9.6 · Authorized video research and source credibility (implemented)

Local video speech, editable slide OCR, timestamped excerpts, source cautions and limited comparisons against cached SEC annual numbers. Release media without writing a video copy.

## 0.9.6.5 - Company relationships (implemented)

Investigate suppliers, competitors, customers and indirect effects with dated sources and explicit uncertainty.

## 0.9.7 · Paper strategy comparisons (implemented)

Trial alternatives independently. Allow evidence-based automatic changes to the simulation only, with version history and risk limits.

## 0.9.7.5 - Predictions and investment lessons (implemented)

Review dated predictions, compare outcomes with expectations and retain approved lessons.

## 0.9.8 · Performance and resource management (implemented)

Measure local model, chart and scan load.

## 0.9.9 · Release testing (implemented)

Exercise backup recovery, account isolation, data accuracy, stock splits, stale prices, offline use, shutdown, model memory usage, accessibility and multiple window sizes.

Browser checks use a synthetic microphone and simulated permission denial. Repeat voice and accessibility checks on physical devices in the packaged application.

## 0.9.9.1 · Separate application, data and model storage (implemented)

Finance data and cache live in distinct Windows profile directories. Speech resources have a dedicated directory. Ollama continues to manage its own model storage. Existing local files remain available for recovery.

## 0.9.9.2 · Updates and rollback (implemented)

Check GitHub version tags on request, show tagged release notes and stage verified files after approval. Keep a matching code and database snapshot for rollback. Development uses a separate profile and port.

## 0.9.9.3 · Windows application and installer

Implemented an Edge app window, a per-user ZIP installer, Desktop and Start menu shortcuts, and shared last-window shutdown.

## 0.9.9.4 · Migration and stability

Added installer repair, checked rollback to 0.9.9.3, isolated Grace and Edge profile tests, CPU diagnostics and an opt-in physical microphone signal check. Include a separate Windows account and spoken command checks in final acceptance.

## 1.0.0 · Windows application

Windows ZIP distribution, first-run preferences, model selection, optional voice setup and local diagnostics. Tested with separate Grace and Edge profiles. Verify first-time prerequisite downloads on another PC during friend testing.

## After 1.0 · Optional assistants

Explore Grace Desktop for approved computer actions, Grace Personal for planning and Grace Voice for conversation. Give each its own data scope, permissions and optional model selection. Compare small specialist models with a shared model before enabling concurrent use. Queue GPU work and respect gaming pause. Share selected memories only with approval. Keep Finance independent of optional assistants.
