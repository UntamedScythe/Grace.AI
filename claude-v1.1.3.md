# Grace Finance v1.1.3 implementation brief

Implement the next local patch in Grace.AI. Start from v1.1.2.7 at 3a68545. Check the branch, HEAD and working tree first. Preserve local edits, including these planning documents. Read AGENTS.md, CLAUDE.md and the current plan in ROADMAP.md. If the baseline has moved, explain any material conflict before overwriting work.

The user should be able to answer three questions in one screen. Is the business growing? Is profit turning into cash? How much financial flexibility does it have? A fourth question, what could undermine that reading, belongs in optional analysis.

## Work in this order

1. Trace one reported value and one derived value from stored statements to the chart, table, source detail, question and checked reply. Record the baseline checks and a short plan, then continue through implementation and verification. Use an available financial statement analysis skill for interpretation and a frontend or accessibility skill for layout only if relevant. Check what is actually installed. The stocks quote skill is optional and cannot validate filing values. No skill installation, quote downloads, cloud models or new dependencies are needed.
2. Add failing regression cases for mismatched companies, mismatched periods and unsupported financial claims. Implement one end-to-end case before extending it to all views.
3. Build the five views, wire analysis to the same financial selection and run the checks below. Keep changes focused. No unrelated refactors, model training or new background work.

## Reader experience

Keep the existing Financials entry and #fund route. Use one header with company search, Use chart, period controls, refresh status and source coverage. Opening a different financial company must leave the chart, drawings and existing conversation intact. Show period end and units at a glance. Retain annual, quarterly, trailing twelve months and the optional TTM column. A hover preview must never silently change the period used for analysis.

| View | What belongs here |
| --- | --- |
| Overview | A short comparison with the prior comparable period and a compact two-by-two grid. Show revenue and net income, margins, operating and free cash flow, and cash versus the debt measure actually available. Put a small balance-sheet summary beside operating results. Show negative values and gaps honestly. |
| Statements | One workspace with Income, Balance sheet and Cash flow selectors. Keep full rows, period comparisons, units, CSV and filing drill-down. Selecting a row opens its trend and source without duplicating the whole table. |
| Ratios | Group existing supported metrics by purpose. Show a short definition, formula, direction and one limitation on hover, keyboard focus or tap. Avoid universal good/bad thresholds. Defer a new ratio library and Learn mode. |
| Valuation | Preserve existing multiples, price dates, split checks, DCF assumptions, scenarios and peer controls. Distinguish reported inputs from estimates. Label independently dated or annual-only tools explicitly. Never relabel them to match another selected period. |
| Grace Analysis | Optional, user-triggered analysis of the selection. Include earnings quality and shortcuts for profit versus cash, changes in margins, liquidity and downside. Keep the numbers usable with Ollama offline. |

Use Grace's dark theme, restrained separators and consistent colors. At 1440 × 900 aim to show all four overview trends without scrolling past expanded tools. Check 1280 × 720 and a narrow window. Wrap controls, allow table-only horizontal scrolling, support keyboard navigation, visible focus and Escape, and restore focus on closing an expanded chart. Preserve chart expansion, hover synchronization, custom plots, comparisons, source links, exports and existing entry points. No duplicate IDs, invisible canvases after a tab switch or repeated listeners.

## Financial intelligence

- Reuse the existing statement pipeline and server checks. Inspect financials.js, finance-plot.js, fundamentals.js, statements.mjs, quality.js, dcf.js, peers.js, index.html and the existing styles. Trace researchDraft in disclosures.js through chat-context.js, server.mjs, companies.mjs, evidence-route.mjs, claims.mjs, inference.mjs and finance-skills.mjs. These are starting points, not a list of files to rewrite.
- Financials currently drafts text for chat. Give financial actions a distinct, validated selection containing the issuer, interval, period end, metric or view and optional comparison period. Re-resolve values from the matching saved report on the server. Treat pasted numbers, client text and prior replies as unverified. Avoid reusing the chart-only route. Inspect researchDraft's automatic chart switching before using it. Preserve normal typed questions and the v1.1.2.7 chart behavior.
- Keep the selection visible beside the question and answer. Preserve it through retry, deeper analysis and challenge. If the user edits the subject or asks for another period, resolve that explicitly or ask for clarification. A later response for another ticker must never replace the current view. Drop stale requests. Do not silently substitute the newest row, today's price, a different ticker or a chart signal. Do not transmit a portfolio, paper ledger or unrelated conversation with a financial question.
- Let code select, calculate, format and check the figures. Let the local model explain them. Offer specific actions such as “Why did profit rise while cash flow fell?” only when the premise is true. A profitable year with falling FCF warrants a check of operating cash and capital spending. Identify which changed using available rows. Leave the business cause open unless supported by filing evidence.
- Use a short conclusion, two supporting observations and one limitation or counterpoint by default. Provide Show evidence, Deeper analysis and Challenge this. Link each material figure to the right issuer, metric, unit, date, filing and derivation where available. Show which inputs are missing. If the model fails, retain useful verified facts for the selected question. Avoid long generic disclaimers or a raw dump of unrelated metrics.
- Respect period semantics. Compare quarters with the same fiscal quarter a year earlier for YoY. Never add balance-sheet snapshots, sum quarterly EPS or confuse EPS growth with dollars per share. Distinguish percentage points from percent changes. Preserve existing split and nonpositive earnings safeguards. Do not label long-term debt as total debt. If an input is absent, show unavailable and why. Never infer individual investments from aggregate balances.
- No automatic analysis on navigation or hover. Keep prompts small for 1.7B and 4B models. Retain cancellation, gaming pause and last-window shutdown. No change to user memory, portfolios, paid services, brokerage actions or network policy.

## Acceptance cases

Use fictional issuers and isolated fixtures. Make these reproducible in tests.

1. With AAA on the weekly chart, open BBB Financials, choose an older quarter and ask about cash generation. The answer and evidence cover BBB and that quarter. AAA remains on the chart. Repeat with a later TTM row available, then retry and request deeper analysis.
2. In two comparable fiscal years, net income goes from $10M to $14M, operating cash from $16M to $15M and capital spending from $4M to $8M. With positive spending magnitudes, FCF goes from $12M to $7M. The $5M decline reflects $1M less operating cash and $4M more spending. Reject a reversed comparison, a scale error and an invented cause. Remove one input and verify the missing-data response.
3. Give two metrics the same number, change the unit or period and test the verifier. Include losses, missing split history, sparse quarters, an unavailable prior period and a point-in-time balance alongside TTM flows. Test a margin move from 12% to 15% as 3 percentage points.
4. Switch tickers while a request is pending. Test cancellation, offline use, a failed model draft, refresh, chart expansion, focus return and CSV. Confirm existing DCF, quality and peer tools still work.
5. Retest GME “Above price” and IONQ “Bullish Engulfing” with synthetic readings. Chart prompts stay on their originating chart. Explicit comparisons still work.

## Verification and handoff

Follow AGENTS.md. Start with test-academy.mjs, test-chat.mjs, test-stream.mjs and test-statements.mjs using Node. Run every test*.mjs sequentially and lifecycle.mjs in an isolated copy. Update verify-financials.mjs to work with deterministic synthetic data on a clean profile. Run it and applicable browser checks for chat, charts, quality, peers, DCF and updates. Include before and after screenshots at desktop and narrow widths. Label simulated model checks separately from any optional local Ollama trial. Report failures and skipped checks honestly.

Prepare local version references, changelog and rollback target v1.1.2.7 together. Keep historical notes intact. Use a disposable install profile for installer checks if the previous ZIP is available. Leave the actual installation alone. Do not read personal data, commit, tag, push or publish. Return changed files, test results, screenshots, remaining risks and a short manual walkthrough for Codex review.

Leave expanded cash flow and equity statements, corporate holdings, new ratio families, advanced valuation, book ingestion, specialist agents and live feeds for their roadmap releases.
