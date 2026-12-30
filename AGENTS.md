# Grace Finance development guide

Grace is a local Windows finance research assistant. The desktop launcher serves a local dashboard. Ollama handles language tasks. No paid runtime, cloud inference or broker execution is required. Keep network access tied to user settings. Do not add work that survives the last window closing.

## Working on finance skills

Start with finance-skills.mjs for the six routing rules. Each entry has an ID, a case-insensitive trigger and a short instruction. Chat selects up to three matching skills. Put new formulas in tested functions, never in free-form generated prose. Add a positive example, a wrong-symbol or missing-data case and a boundary test in test-academy.mjs.

- statements.mjs reads SEC facts. Preserve date, unit, filing and source IDs. A quarter, fiscal year and trailing period are distinct. Do not sum quarterly EPS or derive it from period-end shares.
- Screening rows use eps for annual growth in percent. inference.mjs maps it to annualDilutedEpsGrowthPct. A Yahoo listing uses eps for trailing dollars per share. Keep these schemas separate.
- fundamentals.js exports valuation for both Node and the dashboard. Check dates and stock splits. Identify cap-based proxies and estimates. Keep unavailable distinct from a nonpositive denominator. Avoid stale or mismatched comparisons.
- chart-levels.js holds chart arithmetic without page access: line periods, label layout, Fibonacci styles, snapping and price zones. patterns.js holds the drawn Fibonacci levels. The canvas, legend, alerts and Ask Grace read these, so change a formula there and test it in test-levels.mjs. chart-controls.js is the interface. Check it with node verify-drawing.mjs.
- chart-claims.mjs ties each chart number in a reply to its item: ratio, drawing, band side, zone edge, average and date. claims.mjs calls it. Add a correct and a wrong sentence to test-chart-claims.mjs for any wording change. drawnBy in chart-levels.js decides which drawings existed at a candle. Use it for anything that describes an earlier view. evidence-route.mjs repeats that cutoff before the model sees the data.
- server.mjs handles local lookups and calls Ollama. Never use assistant history, correction flags or untrusted articles as verified financial facts. Keep the short default response, cancellation and final-answer checks.
- Store settings through the local vault. Keep profiles, contact details, downloads, credentials, caches and installer archives out of source commits. Use fictional data when sharing examples.

## Testing and releases

Run node test-academy.mjs, node test-chat.mjs, node test-stream.mjs and node test-statements.mjs first. Run all test*.mjs scripts sequentially, then node lifecycle.mjs. Release checks also include node verify-updates.mjs and verify-install.ps1 with an isolated profile. Live tests may use the network. Build from tracked root files using build-desktop.ps1. Update version references, changelog and previous-version rollback targets together. Check the Git diff before an authorized release. Model quality requires separate controlled evaluation.

## Next work

Follow the current plan in ROADMAP.md. Work on the requested release only. Market-open quotes and optional streaming are a separate backlog item. Keep correction review manual until a verified learning workflow exists. Document methodology changes and unresolved limitations in the changelog.
