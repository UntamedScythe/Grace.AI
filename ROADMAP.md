# Grace roadmap

Grace supports a Windows desktop preview and a browser launcher. Each release should keep user data portable, preserve the distinction between real and hypothetical investments, and stop Grace’s work when her last tab closes.

## Current plan after v1.1.3

### v1.1.3 · Financials workspace and evidence-based answers (released)

Financials has its own company and period selection, independent of the chart. See the [implementation brief](claude-v1.1.3.md). The next release is v1.1.4, covering cash flow and equity.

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

### Financial workspace and analysis

| Release | Planned work |
| --- | --- |
| v1.1.3 | Five compact views with synchronized periods, expandable charts and optional analysis of the selected financial evidence. Reuse current metrics and valuation tools. |
| v1.1.4 | Expand operating, investing and financing cash flows. Add a statement of changes in shareholders’ equity with issuance, repurchases, dividends and dilution where disclosed. |
| v1.1.5 | Visualize corporate assets and disclosed investments. Separate aggregate balances from individual holdings and show incomplete coverage. |
| v1.1.6 | Financial ratios and optional Learn mode with accessible explanations, formulas and industry context. |
| v1.1.7 | Enterprise value, debt, dilution, DCF scenarios and peer comparisons with interactive tables, charts and checked citations. |
| v1.2.0 | Integrated research reports and repeatable model exams covering correctness, missing data, latency and resource use across model sizes. |

### Local knowledge and shared skills

| Release | Planned work |
| --- | --- |
| v1.2.1 | Private local library with source metadata, removal and indexing controls. |
| v1.2.2 | Import authorized PDF, EPUB and research documents with page or section references. |
| v1.2.3 | Retrieve relevant passages locally, including filing search. Verify citations and separate educational material from dated company facts. |
| v1.2.4 | Share original, tested investment frameworks, formulas, lessons and synthetic examples through Grace updates. |
| v1.2.5 | Compare investment perspectives and identify conflicting evidence and limits. |
| v1.2.6 | Review decisions and paper outcomes against benchmarks. Keep personal lessons local and require review before changing strategies or durable memory. |
| v1.3.0 | Grace Intelligence foundation. Evaluate optional specialist roles and independent knowledge versioning against measured results. |

GitHub distributes reusable code and original material cleared for sharing. Each PC keeps its own books, excerpts, embeddings, indexes, preferences, credentials, conversations, holdings and trade history. Test clean installs and updates with separate fictional profiles. Keep the default experience local and free. Consider fine-tuning only if evaluation establishes a need.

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
