# Coinlog 0.10.4 — 2026-12-11 (Asia/Seoul)

Trade-list charts now have an independent 100–300% whole-screen scale slider, an optional 240–1000px height control, and a scrollable SVG surface. The scale enlarges candles, price text and RSI together without changing the candle viewport. Mobile automatic height is at least 300px, even below tall toolbars. The existing large-view button also enlarges the surface to 180%.

Candle mode retains anchored candle pinch/pan. Screen mode uses native one-finger scrolling and anchored two-axis whole-surface pinch, with a smooth transition to one remaining finger. Controls show the selected mode. A mouse can drag the enlarged surface; normal wheel scrolls it, Ctrl/Cmd+wheel follows the selected mode, and scrolling over the scale slider changes screen scale. Settings persist locally per device; screen reset restores automatic height and 100% without changing the candle range, trade or review. Repainting keeps the same SVG/touch target and does not transiently shrink the enlarged surface, preserving scroll position.

Validation:
- chart-screen-test.cjs: independent SVG/text/RSI scaling, useful mobile height, anchored pinch, scroll, transitions, reversal at limits, cancellation, mode isolation, wheel, input bounds, repaint scroll retention, cached reflow, preferences and unchanged records.
- chart-gestures-test.cjs, inline-chart-test.cjs, mobile-list-test.cjs: existing gestures, reflow, edit return and grouped screenshots.
- indicator-settings-test.cjs, background-storage-test.cjs: volume, indicator settings, saved reviews and storage.
- review-screenshot-test.cjs, updater-test.cjs, update-ipc-test.cjs, update-ui-test.cjs.
- Site mobile-studio-test.cjs, mobile-cache-test.cjs, mobile-connection-test.cjs, trade-filters-test.cjs.

Browser QA with generated records checked real slider events, whole-chart enlargement, scroll dimensions, restore, mobile 390×844 layout, height changes, and 844×390 rotation. QA fixtures are excluded from all releases. A physical Android multitouch screen and a real Windows install/relaunch were not available; synthetic gesture tests and browser layout checks do not certify touch feel on the user's phone.
