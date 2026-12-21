# Bayview Racers 1.0.2

Chrome extension for [nfsu2.xyz](https://nfsu2.xyz/) with live timing, a customizable HUD and local race history.

## Load in Chrome

Download the repository ZIP and extract it. Open chrome://extensions, enable Developer mode, select **Load unpacked** and choose the folder containing manifest.json.

This is the unpacked QA build. Back up your garage before switching installations. The Chrome Web Store package omits the public key in manifest.json. Online features depend on server availability and account access.

## Tests

Run each tests/*.test.cjs with Node.js. Browser tests use Python and Playwright. Migration tests require the matching Chrome Web Store ZIP as an argument. Historical comparisons require separate development history or fixtures.

The Deadfall Delta notes in docs/, tests/README.md and the older text reports describe past versions.
