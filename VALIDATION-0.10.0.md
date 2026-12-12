# Coinlog 0.10.0 — trade ranges and list visibility

## Behavior

- Trade tab → 매매 구간 추천 suggests ungrouped, visible records of the same market within a selectable 30/60/120 minute entry-after-exit interval. Recommendations respect list filters and cap a range at 24 hours / 80 trades. Missing exit times use entry time only for recommendations.
- The user chooses members and confirms. Group metadata references original trade IDs; individual financial values, notes, drawings and screenshots remain on those records. Edit the title/membership, or uncheck all members to disband.
- 구간 복기 displays numbered buy/sell markers for all group members, including hidden members. No exit marker is synthesized when exit time is missing. The selected trade owns drawing, note, stop and screenshot changes; switching members keeps chart range, source and timeframe.
- 목록에서 숨기기 excludes a record from the default list and new recommendations. It remains in statistics and backup/sync. 숨긴 거래 → 숨김 해제 restores it.
- Group and visibility changes have independent timestamps; legacy copies cannot erase known metadata merely by missing fields. Explicit ungroup/unhide states survive stale merges. Selection dialogs reject concurrent membership/financial changes. Local quota failure rolls back before replacing in-memory records.

## Validation performed

- New `tests/trade-groups-test.cjs`: suggestion boundaries, market separation, explicit checked selection, hidden filtering with unchanged statistics inputs, independent sync metadata, normalization, quota failure atomicity, concurrent changes, long/short B/S markers, no synthetic exit, per-trade note/drawing preservation, screenshot identity, disband with stale sync.
- Browser preview with synthetic records: hide one record, recommend remaining trades, exclude one member, name/confirm group, expand group, open shared chart, and change selected trade. Confirmed numbered B/S markers visually.
- Passed native regressions: updater, update IPC/UI, background storage, screenshots/reopen, pagination, OKX tests, stop/candle tests, drawing geometry/settings, quick editing, paint-marker gestures, annotation resizing, text timeframes, RSI, inline chart and expanded studio.
- Passed Site regressions: mobile connection/recovery, installed-app cache, mobile studio/rotation, trade filters with 3,996 records, stop/candles, encrypted sync template, download assembly/hash/error/cancel checks.
- Eight old broad-suite tests also fail on the unchanged 0.9.4 source: dom, drawing-studio, live-favorites, performance, recent-tool-settings, text-palette-panel (missing matchMedia test mock); close-toolbar (outdated toolbar assertion); project-links (test require path). These are baseline harness failures, not introduced by this release. The two preview-file tests passed after their expected temporary directory was created.
- Built Windows x64 NSIS installer. Verified every packaged runtime source against tested files and version 0.10.0. Verified the Ed25519 update signature, each of 17 chunks, and complete installer hash against both feeds.
- Real Windows installation/relaunch and the user's live PC/mobile account sync were not directly exercised on the Linux build host. No user trade data was modified during QA.

## Running new tests

From this source directory, install test dependencies with `npm ci --prefix tests`, then run `node tests/trade-groups-test.cjs`. Existing regressions remain in `tests/`.
