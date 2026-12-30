# Claude implementation brief for Grace v1.1.2

Implement and test **Ask Grace financial context and response controls** locally. Finish with a review handoff. Leave all changes uncommitted and unpublished for Codex review.

## Start here

1. Read CLAUDE.md, AGENTS.md and the current section of ROADMAP.md. Check Git status and HEAD against v1.1.1 (`c95c7f3`). Preserve the user's work, including these local instructions. If the checkout has moved, inspect the differences first.
2. Inspect available skills. Prefer a focused testing or evaluation skill for regressions, context optimization for prompt selection and an accessible frontend skill for controls. Use a financial statements skill only when checking relevant definitions. Load only what helps. Continue with the repository tools if a skill is absent. No installations, paid services, external uploads or model downloads.
3. Trace both chat layouts from question to final display, including history, cancellation and voice. Start with inference.mjs, server.mjs, companies.mjs, claims.mjs, statements.mjs and finance-skills.mjs. Follow actual call sites. Reuse existing functionality. Capture a synthetic baseline before editing.

## Deliver these changes

### Keep the conversation and chart aligned

The user got useful technical replies again after matching the conversation to the chart. Treat the mismatch as a usability issue. The precise reason the earlier drafts failed verification is unknown. Reproduce with fictional data before diagnosing it. Keep v1.1.1 numeric and company checks intact.

- When an established single-company chat and the active chart diverge, show a compact inline notice naming both. Example wording is “You’re viewing OTHR while discussing DEMO.” Offer **Switch conversation**, **Continue with DEMO** and **Compare both**. Keep the draft and history intact. Switching should open or start a chat for the chart ticker. Continuing should keep the original subject. Comparing should prepare a clearly labelled two-company request for review before sending.
- Respect an explicit ticker in a question. Resolve ambiguous references such as “this setup” before sending conflicting context. Avoid repeated prompts after the user chooses. Recheck when the chart, thread or drafted setup changes, including between drafting and sending. Keep deliberate multi-company questions usable.
- If the requested chart evidence is unavailable, explain which ticker or interval is missing and offer to open the appropriate chart. Never reuse another company's drawings, bars or signals. Never silently change a saved turn's subject.

### Select the right evidence

- Route by the question and relevant follow-up context. Distinguish definitions, statements, valuation, technicals, personal holdings, paper trades and mixed questions. Honor explicitly named companies over the chart. Preserve ambiguity handling and existing follow-up safeguards.
- For a fundamentals-only question, omit unrelated chart bars, indicators, drawings, news and portfolio details from the model input. Keep those out of the supporting evidence for that answer too. Technical questions should still see relevant chart data. Mixed requests need both sources, with separate dates. Keep the selection bounded and deterministic without an extra model call.
- Reuse saved income, balance sheet and cash flow facts, including available equity figures. Address gaps between what Financials shows and what chat can answer using existing verified data. Preserve ticker, metric, period, currency, scale, filing or provider and calculation provenance. Respect fiscal quarters, annual and TTM distinctions, point-in-time balances, split coverage and stale data. Code computes and formats figures. Missing evidence stays unavailable. Never imply that a full equity statement or undisclosed holdings are available.
- Show a compact, accessible indicator of the data actually supplied or used for a direct lookup. Label it “Context supplied” or equivalent. Show evidence on demand with periods and existing source links where available. Never manufacture citations or claim the model read an entire filing. Historical replies must not silently acquire evidence from the current chart.

### Answer catalyst questions with relevant evidence

- Recognize questions about legislation, policy, export restrictions, contracts, news and unusual volume, including follow-ups to technical discussions. If “the China bill” cannot be identified from the conversation and available sources, ask which bill the user means and invite a name or link. Do not assume a particular law or substitute a technical forecast.
- When the event is identifiable, lead with the business impact. Explain the relevant exposure, what could change if the proposal fails, plausible upside, downside or limited impact, and what evidence would change the assessment. Keep scenarios conditional. Use technicals only as secondary context when useful.
- Use existing permitted news and filing sources. Distinguish a headline, a passage actually retrieved and a hypothesis. Show dates and links when available. Say what could not be checked offline or with missing coverage. For volume questions, verify the period and baseline before calling activity unusual.
- A verified price move alone cannot establish its cause. A prior chat assertion, coincident date or matching percentage cannot support a claim that policy caused a decline. Omit unsupported causal claims and label uncertainty. Never imply a fresh search occurred unless it did.

### Keep answers concise and useful

- State the conclusion once. Each supporting point should add evidence, a conflicting signal, a limitation or an invalidation condition. Avoid repeating the same figures in the opening and bullets. Preserve distinctions such as developing versus confirmed signals and confirmation versus invalidation.
- Keep independently verified, relevant portions when safe under the existing checks. If removing a claim undermines the conclusion, withhold that conclusion. If verification still fails, identify the missing evidence when known and suggest a targeted next step. Avoid dumping unrelated valuation or income figures into a technical answer. Preserve the existing retry budget.

### Make depth discoverable

- Provide **Quick** (2–4 sentences), **Analyst** (current concise default) and **Deep research** (structured detail, risks, counterevidence and limitations using available data). Keep the mode distinct from Analyst, Researcher and Devil’s advocate personas. Store preferences locally using existing patterns. Preserve explicit requests for detail, direct verified lookups and brief spoken summaries.
- Offer compact relevant actions after completed finance answers. **Deeper analysis** expands the original question once without changing the default. **Show evidence** opens available backing facts without a model call. **Challenge this** tests the conclusion. **Compare peers** uses existing supported data or asks for symbols when needed. Hide inapplicable actions. Avoid repetitive closing offers.
- Bind actions to the original turn and company, including after changing charts. If original context is missing or stale, explain it or ask for clarification. Do not silently substitute a new company or period. Avoid duplicating the same controls or launching unsolicited work. Support keyboard navigation and narrow layouts in both chat views.
- Preserve cancellation, progress, retry limits, final-answer validation and safe fallback at every depth. Never expose draft reasoning. Keep normal replies fast on smaller models.

## Acceptance tests

Use synthetic fixtures and a stubbed Ollama endpoint. Inspect the outgoing payload and final rendered answer. Add failing tests before fixes and keep durable regression cases.

| Scenario | Required result |
| --- | --- |
| Switch from a DEMO chat to an OTHR chart with an unsent draft, then try each choice in both layouts | Both tickers visible. No lost draft, overwritten history, silent sends or cross-company signals. Repeat with a setup drafted before switching. |
| Matched chart and chat with developing hidden bearish RSI divergence, elevated volume and a conflicting Fibonacci reaction | Explain the conflict once. Keep the signal provisional and identify what would invalidate it. A rejected unsupported figure must not trigger a list of unrelated fundamentals. |
| Follow that setup with “If the China bill falls through, will this stock go up or down?” without identifying the bill | Ask for clarification. No guessed legislation, directional prediction based on RSI or invented news check. |
| Supply a fictional bill, a dated filing describing exposure and a verified 41% decline with no causal evidence | Explain conditional business scenarios. Reject a stubbed claim that the bill caused the decline even when the percentage matches. |
| Ask “Why the sudden volume? Check news and recent filings” with 0.33× average volume, then with elevated volume and only a headline | Challenge the unsupported spike in the first case. In the second, distinguish a possible catalyst from a verified cause. Test offline and missing-source behavior. |
| DEMO chart with drawings open, ask about OTHR operating cash flow in Q1 | Only relevant OTHR evidence for the requested period. No DEMO chart or personal holdings. |
| Ask about inventory, liabilities and changes in equity | Use available dated balances, identify missing movements and distinguish a balance from a flow. |
| Ask for resistance, then ask how cash flow affects the chart thesis | Chart data retained for technicals, both sources available for the mixed question. |
| Ask about company cash, personal cash and paper cash separately | No cross-account or company leakage. |
| Request an unavailable quarter, a mismatched currency or historical P/E with only a current quote | Preserve v1.1.1 protections and reject unsupported answers in all modes. |
| Change ticker, then expand a prior reply or open evidence | Correct original subject or explicit clarification. Evidence opens locally. No unexpected model requests. |
| Switch depth, cancel, retry, reload and reopen old history | Default stays concise on a clean profile. Settings persist independently. No partial drafts, duplicate turns or fabricated context labels. |

## Scope and verification

Keep changes focused. Exclude the financial dashboard redesign, new statement ingestion, new providers, streaming quotes, knowledge library, books, RAG, training, automated strategy changes and unrelated refactors. Preserve local operation, permissions, gaming pause and shutdown. Keep secrets, personal profiles, caches and installer archives out of source. No changes to the installed app.

Follow AGENTS.md for version metadata, changelog, rollback target and test order. Run the full suite sequentially and lifecycle checks. Exercise both chat layouts with synthetic data. Use disposable profiles for updater and installer checks and a disposable build checkout including new files if needed. Keep distributable source files at repository root to satisfy the current updater. Never weaken tests to get a pass.

Report changed files, test counts, remaining limitations, exact reproduction steps and sample prompts for both PCs. Compare input size and model calls on identical fixtures before and after. Separate simulated results from any measured local model timings. Mark skipped or blocked checks explicitly. Do not commit, tag, push, publish or install over a real profile.
