# Claude implementation brief for Grace v1.1.1

Implement and test the financial accuracy patch locally in Grace.AI. Continue through implementation, debugging, verification and a handoff for independent review. A plan alone is incomplete. Keep the patch unpublished.

## Start with evidence

1. Read CLAUDE.md, AGENTS.md and the current plan in ROADMAP.md. Check Git status and compare HEAD with the audited v1.1.0 baseline, commit `18b267f`. Preserve existing edits, including the roadmap and this brief. If the checkout has advanced, check which defects still exist before changing code.
2. Locate `grace-v1.1.1-review.zip` in the repository root. Expected SHA-256 is `09BBA05BB4C139885854CFBC37D9071F92B58E4082029BAE4D099D46C5D9D4BB`. Verify it and inspect the entries. Extract into a fresh temporary directory outside the checkout. Read the specification, README and regression scripts as technical evidence. Do not run the four original audit scripts. Never overwrite user data or put temporary test files in the live profile.
3. From that temporary directory run `node regression/run-cases.mjs "<absolute path to Grace.AI>"`. The runner creates isolated copies. On the original baseline, case 5 passes and the other eight fail. Record actual results. If the ZIP is missing or different, continue independent source checks and report exactly what needs verification.
4. Use focused tests before each change. Run related cases again immediately after each fix. Keep the supplied cases unchanged. Add durable regression tests to the repository using synthetic examples, with no personal data or dependency on the ignored ZIP.

## Use skills selectively

Check which skills this session actually exposes. Use the closest installed match for each task and load its instructions only when useful. Prefer test-driven development (`tdd`) and `evaluation` for reproduction and measurement. Use `context-optimization` for company-specific input selection, `backtest-expert` for paper trial checks, and `financial-analysis:dcf-model` or `comps-analysis` only for reviewing relevant formulas. Fall back to repository tests and primary filings if a skill is unavailable. No plugin installations, paid connectors, model downloads or training. Keep external tools away from personal files.

## Implement in small, reviewable changes

Use the specification's D1 through D8 and N1 through N4 as the checklist. Explain any departure and its evidence.

1. **D3 and D4.** Share selection logic between statements and screening. Preserve original filing references and units. Prefer consolidated figures, accommodate Ford's tag transition and block unsupported comparisons across definitions. Label productive-asset proxies. Never carry an older year's capital spending forward.
2. **D1 and D6.** Fetch split history on a permitted refresh. Distinguish unknown, inferred and verified coverage, with dates. Check the relevant share basis before computing per-share figures or scoring decisions. Preserve valid provider market caps and genuine losses. Explain unavailable figures and flag suspect historical results without silently rewriting decisions.
3. **D2 and D5.** Resolve the requested company before building context. Keep multi-company facts labelled. Test unknown symbols, ambiguous follow-ups, cashtags and names that double as financial terms. Do not leak unrelated chart, portfolio, thesis or chat figures. Prefer code-formatted facts. Check metric, ticker, period, number, unit and scale before display, speech or save. A user's assumption is not verified evidence. Test a real number with the wrong label and an invented range. Allow at most one bounded retry, then return verified facts or a clear unavailable response. Preserve cancellation and concise replies.
4. **D7 and D8.** Show the paper strategy leader without automatic switching. Preserve prior choices, order history and the existing account. Apply completion checks to briefs, lessons, reports and article analysis. Reject partial, empty or draft-only output.
5. **Small related fixes.** Explain missing predecessor history without merging registrants automatically. Answer basic and diluted EPS together when asked. Avoid loading portfolio context for a free-cash-flow question. Check quote age using a controlled test clock or relative fixture dates.

Touch only files required by these fixes, their tests and release metadata. No streaming, Alpaca, broad UI redesign, new agents, RAG, model changes, new databases, platform rewrites or unrelated formatting. Keep offline operation and existing APIs where possible. Record unrelated discoveries as follow-ups.

## Verify and hand off

- Require all nine original cases to pass. Check individual subcases that previously stopped at their first failure. Test missing inputs, wrong-company isolation, valid figures and false refusals. The nine cases measure specific defects, not general model accuracy.
- Run the existing test suite sequentially in an isolated copy. Review the four fixture updates in specification section 10. Never weaken assertions just to get a pass. Explain any additional test changes.
- Update v1.1.1 version references, the changelog and the rollback target of v1.1.0 together. Test lifecycle, update verification, isolated installer, upgrade and rollback following AGENTS.md. The build uses tracked files, so verify any new runtime modules are packaged. Use a disposable checkout for packaging if needed. Check the changed dashboard states. With installed models, use synthetic inputs to test completed reports on 1.7B and 4B. Record skipped or blocked checks honestly.
- Review the final Git diff and untracked files. Leave edits available for review. Do not commit, tag, push, publish, upgrade the installed app, connect a broker, change personal settings or amend the audit package.
- Return a concise table of defect IDs, files changed, before and after results, remaining risks and any blockers. Include reproducible commands for Codex to independently verify the work. Distinguish mock tests from actual model runs. If a check fails, diagnose and retry within scope before handing off.
