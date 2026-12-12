# Coinlog Review 0.11.1 validation

Release preparation date: 2026-12-12 (Asia/Seoul). The owner requested data-protection work followed by resumption of automatic updates.

## Completed preparation

- Restored saved development source revision 50 and verified its SHA-256 before extraction.
- Restored locked application and test dependencies using npm ci. Toolchain: Electron 40.10.6, electron-builder 26.18.0, @electron/asar 3.4.1.
- Prepared the official electron-builder NSIS toolset nsis@1.2.1 / nsis-bundle-3.12 with its downloader's pinned checksum verification.
- Bumped package, root lockfile entries, NSIS resource/uninstall version metadata, visible workspace/footer and diagnostics to 0.11.1.
- Compared application identity, desktop/main.cjs, preload.cjs, updater.cjs and the public update key against source revision 50. They are unchanged. The installer differs only in version metadata, preserving userData, installation path, backup/rollback/relaunch and trust identity.
- Confirmed the installer allowlist includes practice.js and practice.css.
- Passed updater-test.cjs and update-ipc-test.cjs: signed-manifest verification, bounded and cached downloads, tampering/offline cleanup, preparation before quit, post-window-close launch, fixed IPC actions, one-use preparation tokens and failed-install loop protection.
- Passed practice-ui, practice-workspace, startup-storage, rsi-preferences, workspace-timeframes, multi-chart and update-ui renderer regressions.
- Passed the real-client/new-Worker integration: actual records, practice records and R2 photos round trip into a new device; original KV data is retained; the server rejects legacy downgrade; exact 0.11.0 client flows issue zero writes against protected state.
- Built the Windows x64 installer successfully after client code freeze with `npm run dist:win` and the verified NSIS toolset.
- Inspected `app.asar`: every explicitly packaged source asset matches the frozen source byte for byte; runtime identity is `coinlog-review`, main `desktop/main.cjs`, version `0.11.1`. No private signing material, recovery requests or QA fixtures are packaged.
- Verified installer PE magic, version/product resources and `Coinlog NSIS update protocol 1` marker.

## Built artifact

- File: `Coinlog-Review-Setup-0.11.1.exe`
- Size: 137,986,705 bytes
- SHA-256: `a90bab0b9db7154b4a7ae500a564fecf5449907f2b69019d79efd1497f67500a`
- Packaged app.asar SHA-256: `df4a5be3150d89a544a6f96beaa7f05663163e4f6a9573d40c862f6313317100`

## Completed data-protection and distribution checks

- Passed practice schema and guarded-server capability checks, including authenticated stateSchema:3 envelopes, unknown/tampered schema rejection and sticky inner syncSchema:3 after deletion/import/restart.
- Passed atomic R2 revision compare-and-swap, legacy uploads already in flight, stale revision rejection, namespace separation, rotation/photo authorization and non-destructive KV migration tests. The same suite passes against the downloadable Site Worker.
- Passed cold startup, 4,000-record preservation, backup/import, quota/IndexedDB rollback, concurrent edits, group screenshot scope and encrypted photo round trips.
- Passed practice UI/workspace, screenshots, RSI persistence, common timeframe row and actual-trade isolation regressions.
- Signed and verified the automatic update manifest using the unchanged application trust identity. Both release feeds reference the identical installer hash and 17 independently verified chunks.
- Passed full download-site tests: guide/history UI, actual installer assembly, corrupt download rejection, cancellation and mobile read-only recovery. Passed mobile cache and studio regressions with practice assets included in the application shell.

## Server activation follow-up — 2026-12-12 (Asia/Seoul)

- Inspected the actual production Worker before mutation. It used COINLOG KV and COINLOG_SHOTS R2 with screenshot keys `shots/v1/<digest>`, unlike the earlier downloadable PHOTOS template. Preserved the exact previous code as `tests/fixtures/production-worker-2.1.js` (8,565 bytes).
- Added compatibility for COINLOG_SHOTS and its existing picture paths; retained PHOTOS compatibility, original binding precedence, bounded byte streaming, idempotent picture uploads, R2-mode downgrade refusal and both-sided R2 rotation refusal.
- Passed source and standalone Site Worker tests plus an independent old-production-Worker-to-new-Worker audit: existing screenshot GET/HEAD bytes unchanged, duplicate PUT does not overwrite, original KV retained, stale/downgrade/auth/rotation requests rejected.
- Re-ran the real-client integration after updating its R2 mock to store exact Uint8Array bytes instead of stringifying byte values; actual/practice records, encrypted photos, new-device restore and backup all passed. This adjustment changes test fidelity only.
- Deployed the verified Worker on the existing service without changing its URL, COINLOG/COINLOG_SHOTS bindings or private bucket. Cloudflare reported active latest version `116d325b` (previous `fc7ea618`). Editor contents exactly matched the verified source.
- The actual public `/capabilities` endpoint returned `ok:true`, `version:3.0-r2-cas`, `screenshots:true`, `recordProtocol:r2-cas-v1`, `maxStateSchema:3` after deployment. This metadata check does not read or modify user journal records.
- Deployed Worker SHA-256: `868895435dce374b4b55075698105208763ce0cb38b431a93ac8caa5c366191b`. Windows installer and app version remain 0.11.1; this follow-up changes server compatibility and source documentation only.

Protected uploads still require the guarded protocol on other configured servers; unsupported or unreachable capability checks retain local records/photos. If multiple hostnames serve one journal, set one stable RECORD_NAMESPACE before migration and retain it afterward.

## Verification limits

The Linux build host can compile and inspect the Windows installer and exercise mocked Windows lifecycle tests. It cannot establish a physical Windows installation/relaunch result. Production deployment and metadata responses were verified, but the user's private records were not fetched and an actual PC-to-phone sync was not initiated; verify that flow from the installed apps.
