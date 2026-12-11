# Coinlog 0.10.8 — rectangle handles and selected-text editing

Candle-anchored rectangles now expose four midpoint handles in addition to four corners. Top/bottom changes only price; left/right changes only time. Opposite edges and original a/b anchor order are preserved, including reversed rectangles and strong candle snapping. Corners resize both axes; a 6px minimum prevents crossed edges. RSI rectangles stay inside 0..100. Paint rectangles retain their existing eight independent resize handles and magnet-free pixel dimensions.

First click on a text object selects it and shows the existing quick toolbar. A single click on the already selected text body opens the existing chart textarea after a 500ms double-click discrimination window. Native double-click and touch double-tap keep the staged detailed properties dialog. Dragging/resizing/locks do not enter text editing. Other clicks, actions, wheel gestures, Escape and closing cancel pending activation. Existing Korean IME handling, commit/cancel and undo/redo are reused.

No trade schema, storage key, profile path, updater identity, or sync changes were introduced. The 0.10.6 record-load guards and 0.10.7 volume units remain. Electron dependency metadata is pinned to the already used and installed 40.10.6 build runtime; application version updates do not change it.

## Validation

- Passed rectangle-resize-test: pure geometry plus real Studio pointer events for all 8 handles × 4 anchor orientations, diagonal cardinal motion, only active axis snapping, move/lock, undo/redo, minimum size, RSI bounds, legacy save/import/reopen preservation.
- Passed selected-text-edit-test: first selection/quick toolbar, selected-body editing, desktop/touch detailed settings, IME, commit/cancel/undo/redo, drag/resize/locks, pending cancellation, persistence and reopening.
- Passed annotation-resize-test, quick-drawing-test, paint-marker-drag-test, startup-storage-test, review-screenshot-test, background-storage-test (4,000 generated records), update-ui-test, update-ipc-test and updater-test.
- Browser checks with generated data confirmed all 8 rectangle handles, diagonal drag of the top handle changing height only, retained quick toolbar, direct Korean text editing/save and native double-click opening detailed settings.
- Physical Windows installation and Android gesture testing are not available in this environment.

Automatic desktop publication remains held at 0.10.4 as described in RELEASING.md. This release is delivered through a manual Windows installer and GitHub web assets; do not publish a new automatic update feed until the recovery hold is explicitly resolved.

Windows x64 compilation completed. ASAR: all 11 runtime files byte-identical to source and package name/version/main verified. Installer 138,029,299 bytes; SHA-256 `a4922e910d8a077f03d19dd6cc7b855c3028da0d924e81c9ab164a62e77f2235`.
