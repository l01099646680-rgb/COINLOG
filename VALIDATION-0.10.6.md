# Coinlog 0.10.6 — record loading hotfix

Incident: 0.10.5 called load()/normalizeState() before CHART_INDICATOR_TYPES had initialized. Saved MA-on reviews or chart-indicator arrays triggered a ReferenceError, which load() swallowed and converted into an empty in-memory list. Opening the app alone preserved raw localStorage; later saves could overwrite it.

Fix: move the indicator catalog before initial load, distinguish failed reads from a legitimate empty journal, prevent persistence/sync/backup and updater preparation while recovery is pending, and show a blocking recovery dialog with exact raw-record export and reload. Existing record, photo, sync and application identity keys are unchanged. This is a manual Windows recovery installer; the automatic-update feed is intentionally held at 0.10.4 to protect running 0.10.5 clients.

Validation results are recorded below after tests complete. Actual user-profile recovery and a real Windows installation still require user confirmation; no claim of recovered personal records is made.

Passed: startup-storage-test.cjs against both native and GitHub HTML, background-storage-test.cjs (4,000 records), indicator-library-test.cjs, indicator-settings-test.cjs, update-ui-test.cjs, review-screenshot-test.cjs. The new cold-start test fails on 0.10.5 (0 of 5 records loaded) and passes with the fix, preserving the original localStorage bytes. Invalid nonempty JSON/object/null/string storage blocks writes, screenshot transactions, normal backup, sync and updater save/quit. Missing storage and an intentionally empty array remain writable. Electron ASAR files match the final runtime source byte-for-byte. NSIS Windows installer build completed successfully. No automatic update manifest for 0.10.6 was published.
