# Mobile sync recovery regression tests

Use Node.js 24 or newer. From a normal clone with Git history:

```sh
cd tests
npm install
npm test
```

The legacy client is loaded from commit `c9ab857f8e9daee6a6ac18148de85f7943d128c2` to reproduce the R2 rejection. For a source-only checkout, set `COINLOG_LEGACY_HTML` to a local copy of that commit's `coinlog.html`.

All records, credentials, encryption and network responses in these tests are synthetic. Tests never contact the user's sync server. They verify read-only first recovery, preservation of local-only edits and the original backup, R2 screenshots and drawing data, tombstones, later R2 uploads, and network/key/empty/malformed/quota failures. The service worker test checks scoped cache replacement and API exclusion.
