# Performance and Budgets

All numbers below are development-machine measurements unless marked otherwise. Baseline measurements were recorded at commit `9844aca3d18df6f3b0fd629c55b59c9b1e354e3a` on an Apple M5 Pro (15 cores, 48 GB RAM), macOS 27.2, Node.js 24.24.0, sharp 0.35.5, and headless Chromium. Post-merge serial benchmark values are filled at release commit time.

## Targets and baseline measurements

| Metric | Scope | Baseline (`9844aca`) | Target (`0.2.0`) | Measurement command |
| --- | --- | --- | --- | --- |
| Asset proof CPU time (`pixel-proof-cpu-s`) | algorithm | 243 CPU s (full re-encode) | `<= 6 CPU s` | `npm run assets:verify` |
| Wrong picture detection (`wrong-picture-caught`) | library | 0 of 1 in `npm test` | 291 of 291 in `npm test` | `npm test` |
| Cross-Node PNG byte diffs (`build-byte-diff-node26`) | library | 135 files on Homebrew Node 26 | 0 | `npm run variants:check` |
| Cross-Node pixel diffs (Node 22, Node 26) | library | 0 | 0 | `npm run assets:verify` |
| Repeat build outputs / CPU time (`build-cpu-s`) | library | 1 distinct / 243 CPU s | 1 distinct / `<= 255 CPU s` | `npm run variants:check` |
| Integrity ledger coverage (images / motion) | library | 98.5% / 0% | 100% / 100% | `npm run assets:verify` |
| Hover layout shift (`shift-hover-px` / `cls-hover`) | browser | 286 px / 0.0154 | 0 px / 0 | `node scripts/verify-browser-cdp.mjs --only stage` |
| Lazy player initial import (`import-animation-lazy-bytes`) | library | 27,257 B (gzip) | `<= 14,000 B` | External payload harness (not in this repository) |
| First hover extra transfer (`motion-first-hover-bytes`) | browser | 48,317 B | `<= 67,000 B` (load + hover delta `<= +3,000 B`) | External browser harness (not in this repository) |
| Idle frames (at rest, held, offscreen, hidden, removed) | browser | 0 frames / 2 s | 0 frames / 2 s | External browser harness (not in this repository; lifecycle teardown tested by `node --test test/lifecycle.test.mjs`) |
| Mask contrast across 4 page/OS theme pairs (`theme-contrast-min-mask`) | browser | n/a (`picture`: 1.17:1) | `>= 14:1` | External browser harness (not in this repository) |
| One 224 px scene, `delivery: "mask"` (1x / 2x) | browser | n/a (default SVG: 31,320 B) | `<= 4,600 B` / `<= 7,000 B` | External browser harness (not in this repository) |
| Semantic metadata coverage (`metadata-coverage`) | library | 0% | 100% | `npm run guide:check` |
| Subpath import sizes (`./html`, `./email`, `./react`, `./catalog`) | library | 5,664 / 7,021 / 7,568 / 4,171 B | `<= 6,500 / 7,700 / 8,600 / 9,000 B` | External payload harness (not in this repository) |
| Specimen first screen, desktop & phone (gzip) | browser | 211,031 B | `<= 147,721 B` (`-30%`) | External browser harness (not in this repository) |
| Specimen font bytes (`Inter` + `Instrument Sans`) | browser | 104,740 B | `<= 52,000 B` (measured: `50,040 B`) | `ls -l site/fonts/*.woff2` |
| Specimen first-screen CLS (desktop / phone) | browser | 0 / 0 | `<= 0.01` | External browser harness (not in this repository; live-site CLS checked by `node scripts/verify-browser-cdp.mjs`) |

Rows marked "External ... harness (not in this repository)" were measured with a separate benchmark harness that is not shipped inside this repository and cannot be reproduced by running a single repository script alone. Repository scripts (`npm run assets:verify`, `npm test`, `npm run variants:check`, `npm run guide:check`, `node scripts/verify-browser-cdp.mjs`, and `ls -l site/fonts/*.woff2`) verify the contracts and measurements for every other row.

## Trade-offs and targets intentionally left unchanged

- **Default `delivery: "svg"` stays at 31,320 B:** Changing the default URL from `artwork/*.svg` to `variants/svg/*.svg` would return 404 for existing hosts that copied only `artwork/*.svg`. Use `delivery: "mask"` (`4,500 B` at 1x, `-86%`) or `delivery: "svg-optimized"` (`12,019 B`, `-62%`) to cut payload.
- **Hero artwork on the specimen site stays `svg-optimized` (30,819 B):** The three hero plates render at `302` to `368 px` (`2x` needs `800w` WebP files totaling `39,980 B`), so WebP would increase hero bytes. The `-30%` first-screen reduction comes from font subsetting (`-54,700 B`) and lazy rig loading (`~-17 KB`).
- **`motion-first-hover-bytes` rises by ~17 KB:** Moving `svg-rig.mjs` and `physics.mjs` off initial page load shifts those bytes to the first pointer hover. Total bytes across initial load plus first hover stay within `+3,000 B` of `75,574 B`.
- **Software raster frame interval at 100 simultaneous scenes (`33.3 ms` median):** Script time is `0.7 ms` per frame; the remaining cost is software SVG rasterization of 14,750 DOM nodes in headless Chromium without a GPU.
- **Hero decorative shader (`120 frames / 2 s` on desktop):** Runs only on desktop while the hero is visible with motion enabled; drops to `0` frames on phone, offscreen scroll, hidden tabs, and `prefers-reduced-motion: reduce`.
