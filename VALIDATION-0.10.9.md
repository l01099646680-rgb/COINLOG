# Coinlog 0.10.9 — volume rectangles, indicator presets, review screenshot scopes

Separate volume panes accept candle-anchored rectangles and free-drag paint rectangles. Volume annotations use time and relative pane height (0..100), explicitly tagged volumeCoord:relative. Eight directional handles, move/lock/undo, clipping, pane reorder/resize, unit switching and screenshots preserve their meaning. Price OHLC snapping is not applied to volume markings. Hidden or overlaid volume panes hide their annotations; untagged or unsupported imported volume drawings are not rendered on price.

The standalone MA toolbar button is removed. The indicator picker adds MA 20/50/100/200 and EMA 20/50/100/200 presets atomically as four ordinary, independently editable lines, with distinct colors and close as the source. Existing individual indicators and saved legacy MA remain. The 12-line limit rejects an entire preset if four slots are unavailable. History paging obtains calculation bars before the visible interval without changing the viewport, including saved reopens and period edits. Empty/error responses and the existing 32-request budget stop paging. Screenshot capture waits while the required indicator history is still obtainable, preventing a cached incomplete capture.

New screenshots carry reviewScope (group/trade), a fixed group ID for whole-group reviews, and an optional group name. The grouped gallery separates whole-group, individual-trade and unclassified/other-group legacy sections. Individual captions identify symbol, direction and Korean entry time. Images retain their owning trade and stable IDs. Legacy images are never guessed into a category. Metadata survives local storage, backup/import, merge and encrypted R2 hydration, including older clients returning an existing ID without metadata. Scope-specific deduplication cannot reuse a group image for individual review or another group.

## Validation

- New volume-drawing-test: real pointer and touch events, both rectangle kinds, magnet independence, eight handles, reversed anchors, move/lock/undo/eraser, bounds, reorder/splitters/units, properties, screenshot pixels, hide/overlay, malformed imports and save/reopen.
- New indicator-bundles-test: exact SMA/EMA values, periods/colors/IDs, search, atomic capacity limits, individual settings, visibility/removal, saved state and legacy preservation.
- New indicator-history-test: uncached 100-bar startup, 200-period lines over the visible interval, 500-period edits, reload, viewport preservation, no redundant calls, empty/error stopping, bounded requests and pending-capture handling.
- New group-shot-scope-test: separate galleries, captions/pagination/regrouping, stable IDs, scope-aware dedup, normalization/import/merge, metadata-only writes, encrypted R2 upload/hydration/backup and reopening.
- Existing indicator-library, indicator-settings, rectangle-resize, paint-marker-drag, drawing-geometry, volume-units, mobile-list, trade-groups, review-screenshot, screenshot-reopen, startup-storage and background-storage checks passed. The MA settings test now uses the indicator picker.
- Browser checks with generated data confirmed both presets, automatic 200-period history, volume rectangle dragging and cardinal resizing, pane movement, gallery sections and saving a new whole-group screenshot into the correct section.
- Physical Windows installation and Android device testing are not available in this environment.

The 0.10.6 storage-load guards, application/profile identity and Electron 40.10.6 are preserved. Automatic desktop publication remains held at 0.10.4 under RELEASING.md; this release uses a manual Windows installer and GitHub web assets only.

Windows x64 installer built. ASAR verified: 11 runtime files byte-identical, package identity/version/main matched. Installer 138,031,941 bytes; SHA-256 `378b567ee39c1a700f38f8b06cef28c46f37019f4005900b34911dbff9b79cd8`.
