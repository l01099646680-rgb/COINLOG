# Coinlog 0.10.5 — 2026-12-11 (Asia/Seoul)

The review workspace has a searchable Indicators menu for MA/SMA, EMA, Bollinger Bands, RSI and Volume. Add multiple independent price studies (up to 12), edit period/source/colors/width/dashes, configure Bollinger basis/multiplier/band colors/fill, hide or remove studies. Click the study label or double-click its line to edit. Settings save with the trade review, survive backup/reopen, and are rendered in chart snapshots. New reviews keep MA off; saved legacy MA-on reviews migrate to periods 20 and 60.

Volume labels use exchange-specific compact values (Volume 2.92K) with candle direction colors. Hover/tap follows the selected candle; clicking the workspace volume label opens exact exchange, unit and available base/quote amounts. Missing values stay unknown, not zero. Pane layout and all existing chart/screen zoom controls are preserved. The duplicate standalone parallel-channel toolbar button is removed; the trend menu and explicit favorites retain that tool.

Math: SMA uses a rolling period mean; EMA is seeded with the first full SMA window and then uses alpha=2/(period+1). Bollinger defaults to SMA20 plus/minus 2 population standard deviations, with optional EMA basis. Calculations reset warmup across missing/nonconsecutive bars and never bridge gaps or use future bars. Values depend on available exchange history and warmup; exact cross-platform numerical identity is not guaranteed.
Official formula references:
- https://www.tradingview.com/support/solutions/43000696841-simple-moving-average/
- https://www.tradingview.com/support/solutions/43000592270-exponential-moving-average/
- https://www.tradingview.com/support/solutions/43000501840-bollinger-bands-bb/

Passed automated checks:
- indicator-library-test.cjs: known SMA/EMA/BB values, sources, gaps, no lookahead, compact units, legacy migration, stable IDs, multiple studies, search, validated edits/cancel, styles/snapshots, hit tests, hide/remove, limits, backup and reopen.
- indicator-settings-test.cjs and review-screenshot-test.cjs.
- chart-screen-test.cjs, chart-gestures-test.cjs, inline-chart-test.cjs, mobile-list-test.cjs.
- background-storage-test.cjs, quick-drawing-test.cjs.
- updater-test.cjs, update-ipc-test.cjs, update-ui-test.cjs.
- Site mobile-studio-test.cjs, mobile-cache-test.cjs, mobile-connection-test.cjs, trade-filters-test.cjs.

Browser QA used generated records at desktop, 390×844 portrait and 844×390 landscape sizes. Added MA/EMA/BB through the real picker, changed EMA period/width and BB multiplier, checked chart lines, mobile settings fit/scroll, compact volume and exact-value dialog. Fixtures are excluded from the release. Electron ASAR runtime files were compared byte-for-byte with the source. Windows installer building and signed update-manifest validation succeeded; a real Windows installation/relaunch and physical Android device were not available.
