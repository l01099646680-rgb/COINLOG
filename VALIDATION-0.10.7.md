# Coinlog 0.10.7 — exchange volume display units

OKX-USDT perpetual candles still come from the same SWAP instrument. The chart now defaults to the API base-currency volume (BTC for BTC-USDT-SWAP) rather than contract count. The volume dialog offers base coins, contracts (OKX only), and quote value in USDT. Labels, standalone volume axis, overlaid volume bars, inline-chart volume and screenshots use the selected display unit. Exact values and all provided units remain in the details dialog. This does not introduce spot-market data or change VWAP/volume-profile calculation inputs.

Fields: OKX derivative row[5] = contracts, row[6] = base coins, row[7] = quote currency. Binance row[5] = base coins, row[7] = quote currency; row[6] is never treated as volume. Reference: https://www.okx.com/docs-v5/en/#order-book-trading-market-data-get-candlesticks . A screenshot alone cannot verify an exact numeric match without the same instrument, bar timestamp and completed/live candle state.

Missing old-cache base or quote quantities remain unknown (—), never mislabeled contracts or invented zeroes. Small positive volumes retain up to 8 decimal places (scientific notation below that); actual positive maxima below one are respected for histogram scaling. Preference is device-local coinVolumeUnit_v1 and does not update the trade record. Snapshot identity includes the selected unit. No new startup normalization dependency or migration was added; the 0.10.6 cold-start protection is retained.

Automatic desktop publication remains on the 0.10.4 recovery hold described in RELEASING.md. 0.10.7 is provided as a manual installer; do not publish a new automatic feed until the hold is explicitly resolved.

## Completed validation

- Passed volume-units-test, startup-storage-test, background-storage-test (4,000 generated records), indicator-settings-test, indicator-library-test, review-screenshot-test and chart-screen-test. Unit changes caused zero trade-record writes and left the stored record bytes unchanged in the regression fixture.
- Browser UI checks passed in desktop and 390×844 mobile layouts using generated data: default BTC quantity, contracts/USDT selection, exact detail values, chart labels and panel fit. The cold-start fixture retained a saved MA-enabled review.
- Windows x64 installer compilation completed on Linux. Physical Windows installation and Android gestures have not been directly tested in this environment.
- ASAR verification: all 11 packaged runtime files match source byte-for-byte; package name/version/main match after builder pruning. Installer: 138,028,711 bytes, SHA-256 `5d39108274ebd32a3be9b42658ffd98ad6d7a94c3195399211a401b5d55be640`; PE and NSIS update protocol verified.
