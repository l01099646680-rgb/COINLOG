# 0.11.0 — wheel navigation and up to four charts (2026-12-12)

The review workspace supports six arrangements from one to four charts of the same reviewed trade. Each pane has its own timeframe, drawings, indicators and viewport. Optional time-range and crosshair-time links, selected-pane maximize, and composite screenshots are included. Wheel zoom is cursor anchored, eased and delta-mode aware; Shift/horizontal wheel pans and the price axis scales around the cursor.

The primary review remains compatible at the top level. Bounded secondary states live in reviewStudio.multiChart and save atomically with the primary; collapsing the layout preserves hidden panels. Storage failure refuses closing/updating, and update preparation checks every pane. Keep the original application identity, storage keys, signing key and update origin. Retain the 0.10.5 manual-install recovery notice below.

# Automatic updates resumed — 0.10.9 (2026-12-12)

The owner explicitly requested resuming automatic updates after record recovery. The recovery hold below is historical and is resolved for the signed 0.10.9 release using the original trust key and fixed Site origin. Both public release feeds and all retained installer chunks must target the same verified EXE.

Keep a visible manual-install notice for any remaining 0.10.5 users: fully close that app and run the latest installer directly. The old updater has no minimum source-version gate; its pre-install renderer save cannot be repaired by a newly downloaded installer. Current 0.10.9 retains the 0.10.6 storage-read and write protections. Automated tests do not establish a physical Windows upgrade result.

# Historical recovery hold — 0.10.6 (2026-12-11)

0.10.5 has a cold-start TDZ bug when saved reviews contain legacy MA-on or chart indicators. Its renderer can display zero records while original localStorage remains present. The old desktop-update.js calls save() before install, so publishing any newer automatic update can overwrite that surviving source with an empty list. Affected users must fully close 0.10.5, preserve their profile, and install 0.10.6 manually; do not instruct them to use the in-app update button.

The public download Site was rolled back to its complete 0.10.4 version (saved Site version 26), including the signed 0.10.4 update feed and all installer chunks. Keep that automatic feed held until affected users confirm successful manual recovery. A later release must intentionally resolve this hold, not blindly run prepare-desktop-release against production. Already-downloaded updater state cannot be revoked by changing the feed, so closing 0.10.5 remains necessary.

0.10.6 moves indicator constants ahead of initial record normalization. Read errors now block record writes, backup exports, screenshot state replacement, sync, OKX merging and in-app updater preparation, with a recovery dialog offering an exact raw-record export. If old code has already overwritten the records, loading alone cannot restore them: preserve the profile and inspect existing backups or another device before writing to any sync source.

# Coinlog desktop releases

Starting with 0.7.0, Windows installs check the fixed download Site on startup.
Older 0.6.x copies need one manual installation of 0.7.0 or later.

Preserve the Site origin in `desktop/updater.cjs`. Preserve the Ed25519 public
key in `desktop/update-public-key.pem`; installed copies trust this key.

The matching private key is a separate owner-private ChatGPT Library file named
`coinlog-desktop-update-signing-key.pem`. Resolve and materialize that exact file
using the current Library workflow before publishing. Never place its contents
in Git, the development ZIP, the installer, logs, or the public Site. Do not
generate a replacement key for a normal release: existing clients would reject it.

For each release:

1. Update `package.json`, the root versions in `package-lock.json`, visible app
   version labels, and `desktop/installer-source.nsi`.
2. Run the affected tests, including `updater-test.cjs`, `update-ipc-test.cjs`,
   `update-ui-test.cjs`, and draft/review/storage regression tests.
3. `npm run dist:win` builds the unpacked Electron runtime and invokes the Coinlog
   NSIS script (install NSIS or set `COINLOG_MAKENSIS` to its compiler path). The
   release signer rejects an installer without the Coinlog updater protocol marker.
   Package `coinlog.html`, `desktop-update.js`, the four review assets, the three
   desktop main/preload/OKX modules, `desktop/updater.cjs`, the public PEM, and the
   runtime package JSON in `app.asar`. Use the current NSIS script, including its
   `/COINLOGUPDATE`, `/WAITPID`, backup, rollback, and automatic-relaunch support.
4. Prepare the installer and signed feed together:

   ```sh
   node scripts/prepare-desktop-release.cjs --installer /absolute/Coinlog-Review-Setup-VERSION.exe --site /absolute/site-checkout --signing-key /absolute/private-key.pem
   ```

5. Copy the matching web assets with the Site's `scripts/prepare-app.py`, update
   the guide, release notes, homepage and PWA cache version, and remove QA fixtures.
   Validate that every installer chunk and both release feeds refer to the same
   executable. Keep the private PEM outside this checkout and ZIP.
6. Save the installer and development ZIP back to their existing Library IDs.
   Push the Site in packs below its 64 MiB Git limit, package the exact pushed
   source, then save and deploy that Site version. Preserve its current audience.
   The deploy archive must stay below 256 MiB. Keep only the current installer
   chunks under dist/files; earlier installers remain in Git and saved Site
   versions. Verify both feeds reference only retained chunks before packaging.

The updater uses bounded downloads, rejects unsigned/untrusted manifests,
prevents version downgrades, verifies each chunk and the complete executable,
and verifies again before launch. The renderer must acknowledge that drafts,
review work and pending image writes are saved. Once the user starts interacting,
automatic restart is deferred for that session; “저장 후 업데이트” remains available.
The installer launches only from Electron's `will-quit` event after windows close,
waits for the old main process, and returns to the previous release on copy failure.
An attempted version is recorded to prevent repeated failed-install startup loops.

This project's build host is Linux. NSIS compilation and mocked Windows lifecycle
tests do not replace a real Windows upgrade/relaunch smoke test when one is available.
