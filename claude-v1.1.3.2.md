# Claude implementation brief · Grace Finance v1.1.3.2

Implement and test this patch locally. Start from the released v1.1.3.1 (bb79283). Read AGENTS.md, ROADMAP.md, CHANGELOG.md and the relevant code. Check Git state and preserve all existing edits, including this brief and the roadmap. Give a short plan, then proceed through testing and handoff. Leave changes unstaged. Codex handles release review, commit, tag and push.

## Goal

A person should get a useful, supported answer from ordinary Ask Grace without having to guess which tab to open. Improve that path first. Add valuation education through the existing Academy. Keep replies concise on 1.7B and 4B as well as larger models.

Use installed skills selectively. Start with evaluation, diagnosing-bugs and tdd. Use context-optimization for evidence selection, financial-analysis and comps-analysis for valuation, and code-review at the end. Use equity-research or technical-analyst only where their actual instructions fit. Skip unavailable skills and paid connectors. No new runtime services, model downloads, training, automatic learning, multi-agent infrastructure or persistent memory redesign.

## 1. Before editing application code

- Trace the ordinary chat request from the browser through chat-context.js, server.mjs, finance-skills.mjs, the statement, lesson and chart paths, and the final evidence checks. Compare it with an explicitly attached Financials selection. Verify which path actually handles each reproduction before deciding what to change.
- Treat the supplied book and two conversations as private reference material. Read only the supplied files. Keep raw text, extracted pages, prompts, user data and model logs outside Git and the package. Use only original fictional examples in tests and docs. If an attachment is missing, identify it and continue independent work. Never claim to have read material you could not access.
- Convert the reported failures into reproducible tests first. The two transcripts had 8 draft rejections in 18 turns. This is a diagnostic sample, not a general failure rate. A confident answer to the wrong question also fails.
- Freeze a clean baseline from the release in an isolated directory. Define the scoring rules and new unseen cases before implementation. Run the baseline through the same harness as the candidate. Keep unseen outputs sealed until the candidate is frozen. All previous exam sets are regression tests.

## 2. Ordinary Ask Grace

- Give the latest user request priority. Carry forward the referenced company and period when appropriate. Drop stale topics on a subject change. Ask one short clarification when competing companies, periods or drawings would materially change the answer. Preserve explicit selections, existing switch prompts and chart-origin protections. Never silently change the visible chart or Financials selection.
- Reuse the checked statement computations and Academy lessons in ordinary chat. Select only the evidence required. Keep company, period, units, source and as-of date visible in Show evidence. Never treat a user claim, old model reply, personal correction or headline as verified filing data. Keep personal paper-account context out of unrelated questions.
- Answer the requested comparison using aligned periods. State the actual dates. Distinguish a two-year change from a comparison of two adjacent fiscal years. If only one observation exists, give it and name the missing comparison. Do not mix annual, quarterly and trailing values.
- Start with a direct answer, then at most three useful supporting points by default. Respect Deeper analysis. If a draft fails, retain only independently verified statements with their qualifiers intact. Otherwise give a question-specific checked answer or explain exactly what is missing. Do not relax numeric, source, causal or company checks to reduce refusals.
- Keep educational questions independent of the open ticker. Give worked, explicitly fictional numbers when asked. Distinguish unavailable evidence from evidence that something does not exist. For event questions list only dated, supported announcements, separate speculation and say what was actually checked.

## 3. Required behavioral tests

Use fictional issuers and synthetic data. Run the multi-turn cases through the real ordinary chat path without injecting a Financials attachment. Also test the attached path as a control.

| Scenario | Passing behavior |
| --- | --- |
| Balance sheet changes over two years | Identify the largest supported changes, explain the comparison basis and flag missing history. Avoid a generic revenue or EPS dump. |
| Receivables versus sales, then capitalized expenses and non-GAAP adjustments | Compare matched growth rates or name the missing prior balance. Switch to the new topic and identify the reconciliation or notes needed. |
| Stock compensation, profitability and a claim of negligible debt | Check each premise independently. Distinguish reported losses, adjusted profitability, cash flow and dilution. Avoid claims about peer norms without peer data. |
| Revenue rises 20%. Must EPS rise 20%? | Explain why the answer is no using a small worked example, even with a stock open. |
| Cash reserves, downside case, then three developments to monitor | Discuss obligations and cash use when available. Separate evidence and assumptions. Give three distinct measurable checks without inventing targets. |
| Aggressive revenue recognition lesson | Give a numerical example, an ordinary alternative explanation and the evidence needed to tell them apart. |
| Golden Pocket lower bound and reversal question | Use the originating ticker, timeframe and selected Fibonacci anchors. Give both prices and address uncertainty. No substitution of an unrelated pattern. |
| Four-hour divergence, daily trend and monthly Bollinger midline | Verify each requested signal against its own timeframe. Say which cannot be checked. Distinguish a trade setup from a long-term thesis. |
| Future plans and press events | Separate announced dates, management guidance and speculation. Never invent regulatory requirements or infer that no plans exist from sparse headlines. |

For Golden Pocket calculations reuse the chart's actual 61.8% and 65% interpolation, then sort the two prices. Test rising and falling swings, reversed manual anchors, multiple drawings, missing anchors and switching tickers. A selected drawing takes precedence. Without one, use an unambiguous active swing and identify it. With no valid choice, ask the user to select one. Do not infer a monthly reading from a daily snapshot. Keep price arithmetic in code and make direct level lookups work offline.

## 4. Academy module two · Valuation fundamentals

Use the supplied copy of Aswath Damodaran’s *The Little Book of Valuation*. Read the relevant sections and report actual coverage privately. Create an original root-level module using the academy.mjs contract and existing lesson routing. Include public references, assumptions, limits, counterexamples and tests. Ship lessons through normal updates without the book, book excerpts, embeddings or new accounts.

Cover price versus intrinsic value, enterprise versus equity value, discounted cash flow, growth and reinvestment, unprofitable companies, stock compensation and dilution, peer selection, multiples, sensitivity and downside scenarios. Reuse existing valuation code. Keep actual company figures separate from hypothetical inputs. Test consistent cash flows and discount rates, units, share counts, missing debt, negative earnings, zero denominators and invalid terminal assumptions. Avoid double counting dilution or manufacturing fair values from missing inputs. Keep new valuation interfaces and advanced tools for later.

## 5. Evaluation and delivery

- Score three tracks separately. Knowledge tests concepts, application tests unseen fictional companies and calculations, and conversation tests ordinary multi-turn chat with topic changes, follow-ups and chart questions. Include positive controls, misleading premises, missing data, near-identical false statements and ambiguous requests. Use fresh cases in each track.
- Compare the same inputs, seeds, model settings and data on both versions. Run installed Qwen 1.7B, 4B, 8B and 14B sequentially where available. Include offline checks. Report distinct questions separately from repeated attempts. Never count a generic fallback as correct.
- Show counts for complete, partial, missed and false answers, irrelevant replies, context errors, fallback responses and execution errors. Separate raw model drafts from displayed answers and code-only replies. Compare median response length, latency and retries, identifying whether loading is included. Manually check a blind sample and inspect disagreements. If a key changes, preserve the original results and regrade both versions. Label any rerun after tuning as regression evidence.
- Require the reported failure cases to pass without new unsupported claims or broken safeguards. Investigate regressions and disclose unresolved cases. Verify cancellation, streaming, saved notes, privacy and small-model behavior.
- Follow AGENTS.md for the full test sequence. Exercise ordinary Ask Grace in the browser with synthetic fixtures. Verify packaging, updater, fresh install, upgrade from v1.1.3.1 and rollback in an isolated profile. Use a disposable Git copy for builds requiring tracked new files. Do not touch the user's installed app, live vault, caches or personal profile. Update release references and changelog. Preserve the roadmap backlog.
- Deliver a concise handoff with changed and untracked files, tests and skipped checks, before/after results, representative successes and failures, book coverage and remaining limitations. Include reproducible commands and a short manual walkthrough for both PCs. Stop before publication.

Out of scope are Journal, Golden Pocket alerts, new drawing tools, dashboard redesign, filing-report generation changes, trading automation and additional books.
