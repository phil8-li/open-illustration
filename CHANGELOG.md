# Changelog

All notable changes to `@phil8-li/open-illustration` are documented in this file.

## 0.2.0 — 2026-12-23

### Added

- **Pixel-exact asset proof and flat ledger:** `npm run assets:verify` (`scripts/assets.mjs`) rasterizes each master SVG and proves every published PNG and WebP variant pixel for pixel in a few CPU seconds. `styles/integrity.json` records SHA-256 digests, pixel digests, dimensions, colour spaces, licences, and origins for every file under `styles/`.
- **Approval gate for variant writes:** `npm run variants` refuses to overwrite published pixels unless the changed scene is named with `--approve <scene>`, and replaces `variants/` atomically.
- **Semantic catalog guide and query API:** `styles/command-space-ink/guide.json`, `npm run guide` / `npm run guide:check`, and `./catalog` exports `illustrationGuide`, `illustrationContexts`, `illustrationIntents`, `illustrationEmotions`, and `findIllustrations(query, options)` (kept out of `./html`, `./email`, and `./react` bundles).
- **Theme-following raster delivery (`delivery: "mask"`):** `./html` and `./react` support `delivery: "mask"`, using the small lossless WebP as a CSS mask over `currentColor` so a single file follows page light/dark themes and forced colours.
- **Bandwidth and power hints:** `saveData?: boolean` on `IllustrationVariantOptions` (caps selection at 1x density) and `lowPower?: boolean | (() => boolean)` on `LazyPlayerOptions` and `IllustrationMotionPlayer` (defaults to `navigator.connection?.saveData === true`).
- **TypeScript declarations for animation entries:** `animation/index.d.mts` and `animation/engine/player.d.mts` cover `./animation` and `./animation/engine/player.mjs`.
- **Verification suites and CI guards:** `test/package.test.mjs`, `test/types.test.mjs`, `test/pin.test.mjs`, `npm run test:smoke`, `test:regression`, `test:integration`, `test:compatibility`, `test:performance`, stale-`dist/` check in CI, and a 3-OS / 3-Node `assets:verify` CI matrix.
- **Documentation set:** `CHANGELOG.md`, `docs/API.md`, `docs/ASSETS.md`, `docs/COMPATIBILITY.md`, `docs/MIGRATION.md`, `docs/MOTION.md`, and `docs/PERFORMANCE.md`.

### Changed

- **Cross-Node deterministic PNG encoding:** `scripts/png.mjs` compresses indexed PNG scanlines with pinned `pako` 2.1.0 (dev-only) and writes an `sRGB` chunk so PNG bytes match across Node 22, 24, and 26 regardless of linked system zlib. All 134 PNG files change bytes once with 0 changed pixels and unchanged URLs.
- **Overlay animation stage:** the motion player overlays a hidden stage SVG over the host's static node and sets `opacity: 0` on the static node during playback instead of calling `slot.replaceChildren(...)`. Host DOM ownership, React reconciliation, frame box, ink colour, and accessible name stay intact across all playback states.
- **On-demand rig loading:** `animation/engine/player.mjs` loads `svg-rig.mjs` and `physics.mjs` on pointer intent rather than at page load, cutting `./animation/lazy` initial load size.
- **Lighter specimen site first screen:** `tools/subset-fonts.py` subsets self-hosted `Inter` (weights 400–700, keeping `opsz`) and `Instrument Sans` from 104,740 bytes to 50,044 bytes with no visible layout change.

### Fixed

- **Light-ink PNG fallback:** `selectIllustrationVariant(..., { format: "png", tone: "light-ink" }).fallbackSrc` now points to a transparent light-ink PNG variant instead of the opaque dark-ink master PNG.
- **`npm run trace -- --all`:** traces all 23 master pairs from `catalog.json` instead of guessing filenames; adds `--check`.
- **Polarity preview clones on the specimen site:** `syncPolarityPreview` strips inline `opacity` when cloning a slot's static node during playback.
- **Install pin and docs:** README install pin updated and guarded by `test/pin.test.mjs`; removed inaccurate hardcoded test counts from generated pages.
