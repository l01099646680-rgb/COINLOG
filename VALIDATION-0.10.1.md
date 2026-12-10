# Coinlog 0.10.1 validation — 2026-12-10 (Asia/Seoul)

Changes: actual mobile inline-candle zoom and pan; stable-ID return after trade editing; screenshots visible on collapsed trade-group cards. Trading data, statistics, drawing storage, synchronization schema and app origins are unchanged.

Passed: mobile-list-test.cjs, inline-chart-test.cjs, edit-focus-test.cjs, pagination-test.cjs, trade-groups-test.cjs, review-screenshot-test.cjs, background-storage-test.cjs, updater-test.cjs, update-ipc-test.cjs, update-ui-test.cjs.

New regression covers visible candle count/body width, full-history RSI, offscreen trade markers, pinch/pan/vertical-scroll behavior and cancellation, bounds, resize without fetching, out-of-order timeframe responses, older-page/group return after save/cancel, changed-date relocation, filter preservation, cached chart zoom after memo edits, collapsed group photos, local/remote loading, stale completion and lightbox.

Browser smoke before workspace recovery confirmed a 390px-wide layout: 20 candles at 4.6px became 14 candles at 6.6px; editing an older trade returned to that trade on page 2; group screenshot remained visible when collapsed. The recovered source was regression-tested again. Browser data was generated test data, not user records.

The build host is Linux. No physical Android multitouch or real Windows upgrade/relaunch test is claimed. Existing legacy harness failures documented in VALIDATION-0.10.0.md are not represented as passing.
