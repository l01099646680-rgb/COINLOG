# Coinlog Review 0.9.2 validation

2026-12-02. Windows x64 package built on Linux with Electron 40.10.6 and Coinlog NSIS update protocol 1.

Passed automated checks:
- Studio stop setting: manual entry, exit-price copy, chart pick, explicit confirmation/cancel, clearing, long/short validation, concurrent edit protection and storage failure rollback.
- Existing notes and drawings preserved; ordinary trade edit shortcut and R calculation checked.
- Hover values use previous contiguous candle close; positive/negative/zero changes and missing preceding data handled.
- Disjoint candle cache repaired in multiple fetch pages to 600 unique bars; cache persisted. Empty/error responses do not fabricate candles or loop; retry and aborted market changes checked. Monthly intervals handled with calendar-aware shifts.
- Mobile studio layout, rotation fallback, pinch/drag, drawing persistence, connection/cache and trade filters.
- Desktop signed updater, IPC/UI lifecycle, stop guidance, background storage and review screenshot regressions.

Browser QA on the production app in isolated fixture storage:
- PC 1280x810 and mobile 390x760: stop dialog opens, exit copy confirms and combines price labels, chart pick enters price, cancel keeps the saved price.
- Internal missing candle ranges automatically backfilled; hover percentage remains visible on mobile. No mobile horizontal overflow.

Limits: no physical Windows installation/relaunch or Android device smoke test available. UI/network checks use fixtures; the user's live exchange history and synchronized records were not modified.
