# YouTube Hider

This Chromium extension hides YouTube video cards when their visible watch progress reaches a threshold you choose.

![Popup with filtering enabled at 10%](docs/popup.png)

## Install

Download [YouTube Hider 1.1.1](https://github.com/1Parad0x/youtube-hider/releases/tag/v1.1.1) and extract **youtube-hider-1.1.1.zip**, or clone this repository.

1. Open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked** and select the folder containing `manifest.json`. No build is needed.
2. Reload any YouTube tabs that were open during installation. Open the extension and turn on filtering.
3. Set a threshold from 1 to 100%. At 50%, a video watched halfway is hidden. Settings apply to open tabs automatically. Reset turns filtering off and restores 10%.

The popup is in Russian. The only API permission is `storage`, used to sync preferences. The content script runs on `https://www.youtube.com/*`. It keeps no viewing history and sends no analytics.

The filter looks for a percentage width on a resume indicator in rich or compact video cards. Missing indicators, pixel widths and unsupported markup leave cards alone. YouTube changes its layout, so check a feed with visible progress bars before relying on the filter.

## Verify

With Node.js 24 and npm, run the following commands.

```sh
npm ci
npx playwright install chromium
npm run verify
```

To package the extension, run `npm run package` with Python 3 available as `python3`. This writes a versioned ZIP to `dist/`. CI extracts it and runs the same browser scenario against the packaged files.

Tests load the unpacked extension in a temporary Chromium profile and serve a synthetic feed locally. To check a live feed manually, find a partly watched video, set the threshold below its progress, then above it. Check the same card after scrolling and navigating back. Disable filtering to restore the original layout.

The observer batches affected cards once per frame. Run `node tests/feed.cjs` to count full scans and settings reads on 1,000 cards with 100 indicator replacements in separate frames. In local Chromium, both counts went from 101 on `cbc46bf` to 1. To repeat the baseline, pass the path to an exported copy of that revision as the first argument. The experiment counts operations without measuring elapsed time.

Source code by [1Parad0x](https://github.com/1Parad0x) · [MIT](LICENSE). The license covers the code only. The origin of `logo.png` is unconfirmed.
