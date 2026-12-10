# Coinlog 0.10.3 — 2026-12-11 (Asia/Seoul)

Volume labels now identify the selected exchange and candle. OKX USDT swap bars use the reported contract count (array index 5), with base quantity (index 6) and USDT turnover (index 7) available by opening the volume label. Binance spot volume uses base quantity at index 5 and USDT turnover at index 7; index 6 is close time and is never treated as volume. Missing fields in older cached candles remain absent; no quote volume is estimated from a closing price. Zero and missing volume are distinguished. The inline trade chart also shows volume and supports cursor/tap selection.

MA is off for a new review. Explicitly saved MA state remains respected. RSI and volume headers provide up/down controls. Moving overlay volume detaches it into an independently resizable pane; the overlay control restores it to the price chart. Pane order and sizes are saved with the review. Price and RSI drawings retain time/value anchors when panes move or resize; volume panning cannot move the manual price scale.

Double-clicking an unannotated RSI area or its axis opens settings. The header and gear button also open the same accessible dialog on mobile. Settings include period 2–200, color, width, line style, up to eight editable reference levels (0–100), each level's color/style/width/visibility, and numeric axis labels. Confirm applies and saves; Cancel and Escape preserve the previous settings. Short panes suppress colliding axis labels while keeping all enabled reference lines. Settings and pane layout participate in backup/sync normalization and screenshot identity. Screenshot rendering contains indicator headings without duplicating the visible HTML labels.

Passed regressions in this release:
- indicator-settings-test.cjs: correct API fields and units, zero/missing/legacy volume, hover details, MA default and saved choice, RSI double click and configuration validation, cancel/defaults, level add/remove limits, indicator rendering, pane ordering/resize, independent drawing hit testing, small portrait/landscape dimensions, manual price scale preservation, screenshots and backup/reopen.
- chart-gestures-test.cjs, inline-chart-test.cjs, rsi-tools-test.cjs, review-screenshot-test.cjs.
- paint-marker-drag-test.cjs, annotation-resize-test.cjs, quick-drawing-test.cjs, mobile-list-test.cjs.
- background-storage-test.cjs, updater-test.cjs, update-ipc-test.cjs, update-ui-test.cjs.
- Site mobile-studio-test.cjs and mobile-cache-test.cjs.

Browser QA with generated candles covered desktop, 390×844 portrait and 844×390 landscape. Volume detail values, pane movement, the RSI modal, changing period/levels and reopening it by double click were observed in the UI. Test pages/data are excluded from release artifacts. Physical Android multitouch feel and a real Windows install/relaunch were not tested on this Linux host. Previous unrelated legacy harness issues remain documented in VALIDATION-0.10.0.md.

API references checked: https://www.okx.com/docs-v5/en/#rest-api-market-data-get-candlesticks-history and https://developers.binance.com/en/docs/catalog/core-trading-spot-trading/api/rest-api/market .
