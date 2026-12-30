# Grace v1.1.2.5 — Chart labels and drawing tools

Implement and test this patch locally in Grace.AI. The main user request is to read the exact value of a moving average as easily as a Fibonacci price. Use Webull as a reference for compact interaction and keep Grace’s existing visual style. Finish with a handoff for independent review. Leave the installed application, live profile and GitHub untouched.

## Before editing

- Read CLAUDE.md, AGENTS.md and the active ROADMAP.md section. Check Git status and compare the checkout with v1.1.2 (`3dd0b7d`). Preserve existing edits, including this brief. Work in the shared source checkout. Use disposable copies and fictional data for tests that write files.
- Inspect the available skills. Use only those that help with canvas interaction, accessible frontend design, automated testing or performance measurement. Read each selected skill before using it. Continue with repository tools when skills are unavailable. No new services, model downloads, paid dependencies or external uploads.
- Inspect the running baseline in an isolated profile. Trace desk.js, charts.js, chart-extras.js, technicals.js, grace.js, patterns.js, pattern-view.js, panel.js and the relevant chat, storage and UI code. Follow the actual call sites. Grace already has drawing gestures, undo/redo, indicator readouts and automatic Fibonacci levels. Extend the existing paths. Record baseline screenshots and chart timings for comparison.

## Implementation order

### 1. Make indicator prices readable

- Start with the existing SMA 20/50/200, EMA 9/21/50/200, VWAP and Bollinger upper, middle and lower lines. Show the enabled line’s name, period where applicable and price in its color at the right edge. Use the same numeric series as the line. Keep RSI and MACD in their own panes and units.
- Keep the right-edge values anchored to the last visible candle. Identify historical views when panned back. The compact legend follows the mouse crosshair and keyboard-selected candle, shows its time and resets on exit. Keep the latest quote distinct. Use the active interval and identify incomplete candles. Missing history must never become zero.
- Lay out prices, current-price marker, Fibonacci levels and indicator labels together. Preserve the true price coordinate with a short connector if a label moves. Avoid overlap, clipping and excessive chart shrinkage. Collapse excess labels into an accessible list when space runs out. Preserve clean mode and existing chart navigation.
- Make line, price-label and legend visibility independently controllable. On hover or focus show a plain-language explanation and signed percentage distance using the selected close and the matching indicator value. Test zero denominators and negative distances. Format prices with existing precision rules.

### 2. Settings and drawing gestures

- Add compact, keyboard-accessible settings beside the indicators. Support editable moving-average periods, color, thickness and opacity, plus reset. Persist preferences locally. Label a custom period correctly in the controls, chart and chat. Keep dedicated 50/200 crossover signals and screening formulas unchanged.
- Group Fibonacci settings together. Give manual and automatic levels separate defaults, toggles for individual levels, color, 1–5 px width, 10–100% opacity, solid/dashed/dotted strokes, label size and position, and optional right extension. Preserve the current default anchors and orientation. Keep labels readable when the lines are faint.
- With Fibonacci selected, press and drag either direction to preview, release to commit and drag handles to change endpoints. Make the selected drawing editable from the chart. Offer snapping to nearby candle highs/lows, locking, hide/show all, delete and undo/redo. Support Escape and pointer cancellation without saving an unfinished edit. One completed gesture equals one undo step. Preserve panning, zoom and selection, including near pattern markers. Never intercept typing or native text undo in chat or settings.
- Save anchors by candle identity and price through resizing, zoom, reopen and symbol changes. Keep automatic levels separate from user marks. Preserve existing saved drawings, other drawing types, backups and defaults when new fields are absent. Avoid writes during pointer movement.

### 3. Ask Grace and optional confluence

- Provide Ask Grace on a selected indicator, drawing or zone. Prepare an editable question and wait for Send. Preserve unsent text, chart alignment and evidence validation. Include the actual symbol, interval, candle date, anchor data, settings and selected values. Explicitly include an older selected drawing even beyond the normal recent-mark limit. Mark drawings as user annotations.
- Centralize calculations where the renderer and chat currently duplicate level lists, particularly panel.js. Verify the displayed values, evidence and outgoing prompt agree after edits. Hidden or deleted drawings must not silently inform a visible-chart request. No automatic model calls while charting.
- Add optional support/resistance zones where multiple enabled levels cluster. Use a documented, adjustable tolerance and deterministic grouping. Show contributing names and prices, distance, interval and conflicting signals. Deduplicate repeated inputs such as SMA 20 and an identical Bollinger midpoint. Explain shared price inputs and avoid confidence scores based on counting correlated indicators. Historical inspection must exclude later candles.

## Acceptance and verification

Add focused regression tests for calculations and interaction. Use synthetic OHLCV fixtures and a stubbed model to inspect what Grace actually receives. Cover the following before handoff.

| Scenario | Expected result |
| --- | --- |
| Daily and 4-hour candles, custom periods, missing 200-bar history | Correct periods and values, clear missing data, fixed 50/200 signals unchanged |
| Crosshair, keyboard, panned history, latest candle and pointer exit | Correct dates and values, no future data or stale symbol values |
| Crowded near-identical prices on narrow and expanded charts, linear and log scales | Legible labels, accurate anchors, usable candles and price axis |
| Drag both directions, snap, edit, lock, cancel, hide, delete, undo and redo | Accurate levels, no accidental pan, one undo step per edit, chat input unaffected |
| Old saved drawings, new styles, restart, symbol changes and backup restore | Preferences persist, existing drawings survive, no cross-symbol leakage |
| Selected older drawing, custom levels, hidden marks, topic mismatch | Prompt and evidence match the intended chart, no silent send or overwritten draft |
| Duplicate levels, tolerance boundaries, missing inputs and historical zones | Stable grouping, no double counting or unsupported conclusions |

Follow AGENTS.md for test order and release checks. Include test-charts.mjs, test-patterns.mjs, test-context.mjs and the corresponding browser checks, including verify-chat.mjs. Compare before/after average and 95th-percentile draw times on the same fixture and viewport. Inspect screenshots at narrow and desktop widths, including a crowded example. Avoid recalculating full series on every pointer move.

Use the four-part version **1.1.2.5** consistently. Verify updater ordering `1.1.2 < 1.1.2.5 < 1.1.3`, upgrade from 1.1.2 and rollback to 1.1.2. Update release metadata, changelog and documentation. Keep distributable source at repository root. Build and test installers in a disposable tracked checkout. Do not stage the user's checkout, commit, push, tag, publish or install over a live profile.

Keep v1.1.3 financials, live pricing, new providers, library features and unrelated refactors out of scope. Report changed files, screenshots, test results, performance measurements, remaining limitations and manual checks for both PCs. Identify anything skipped or blocked. Finish implementation and verification before handing back to Codex.
