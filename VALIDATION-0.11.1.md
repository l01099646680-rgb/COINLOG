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

## Server activation status at packaging

The user's existing personal Worker has not been changed. Protected record uploads require its advertised `r2-cas-v1` protocol with `maxStateSchema >= 3`; unsupported or unreachable capability checks stop uploads and retain local records/photos. Apply the included Worker to the existing service, preserving its URL and COINLOG/PHOTOS bindings. If aliases serve the same journal, set one stable RECORD_NAMESPACE before migration. No live-server deployment claim is made by this release.

## Verification limits

The Linux build host can compile and inspect the Windows installer and exercise mocked Windows lifecycle tests. It cannot establish a physical Windows installation/relaunch result. A prepared server file is not proof that the user's existing sync service has been deployed; verify the real endpoint before making that claim.
