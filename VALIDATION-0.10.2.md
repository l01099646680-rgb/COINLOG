# Coinlog 0.10.2 — 2026-12-11 (Asia/Seoul)

Mobile chart navigation now uses fractional candle coordinates and an anchored pinch transform. The inline SVG root and touch target survive repainting; visible candles and RSI are clipped at the plot boundaries. Pointer updates are coalesced to animation frames, with a short automatic price-scale transition. The reduced-motion setting disables this transition. Zoom controls use reciprocal factors, larger targets and gold labels.

Both the inline chart and review studio continue panning with the remaining finger after a pinch, rebase when another finger joins, and respond immediately when reversing at the zoom limits. Studio touch rendering can run up to 60 Hz; ordinary hover retains its existing 30 Hz budget. Studio screenshots render the final automatic price range. Existing chart drawings, trade records, groups, screenshots, synchronization schema and application identities are preserved.

Passed regressions:
- chart-gestures-test.cjs: continuous anchored pinch and fractional pan, CSS-scaled SVG coordinates, retained original touch target across frames, two-to-one-to-two finger transitions, cancellation, limit reversal, 120 input events coalesced into one paint, native vertical scrolling, zoom buttons, no market refetch, stale timeframe events and studio drawing preservation.
- mobile-list-test.cjs: zoom, full-history RSI, markers, ordering, edit return, pagination, group expansion, filters, cached chart retention and group screenshot previews.
- inline-chart-test.cjs, edit-focus-test.cjs, pagination-test.cjs, trade-groups-test.cjs.
- paint-marker-drag-test.cjs, annotation-resize-test.cjs, quick-drawing-test.cjs, review-screenshot-test.cjs.
- background-storage-test.cjs, updater-test.cjs, update-ipc-test.cjs, update-ui-test.cjs.

Browser QA used generated trade data at 390px and 844px widths. Zoom controls changed the viewport from 25 to 19 candles and back, candle bodies grew, dragging moved the chart and rotation resized the actual plot. No application console error was observed; unrelated browser-extension messages were present. QA pages and records are excluded from the release.

This Linux build host does not provide a physical Android multitouch screen or a real Windows upgrade/relaunch session. Synthetic gesture regressions and browser layout checks do not certify subjective touch feel on the user's handset. Existing unrelated legacy harness failures documented in VALIDATION-0.10.0.md are not represented as passing.
