# Open Illustration Maintainer Handoff

Open Illustration (`@phil8-li/open-illustration`, v0.2.0) ships 28 editable SVG scenes, 291 pixel-verified responsive delivery variants, a flat integrity ledger (`styles/integrity.json`), a semantic guide (`styles/command-space-ink/guide.json`), React-free `./catalog`, `./html`, and `./email` entries, optional React 18+ renderers (`./react`, `./react/filled`), and a zero-dependency overlay motion engine (`./animation`, `./animation/lazy`, `./animation/*`).

## Start here

Read [Architecture](ARCHITECTURE.md), [API reference](API.md), [Asset pipeline](ASSETS.md), [Motion engine](MOTION.md), [Compatibility](COMPATIBILITY.md), [Performance](PERFORMANCE.md), [Migration](MIGRATION.md), and [Testing](TESTING.md).

## Key contracts

- **Immutable masters:** Never edit `styles/command-space-ink/artwork/*`. All 23 SVGs and 23 PNG masters match `provenance.json` and `styles/integrity.json`.
- **Pixel proof and cross-Node PNG bytes:** In `0.1.0`, `variants:check` was byte-deterministic only with bundled zlib 1.4 (Homebrew Node 26 linked system zlib 1.2.12 and differed on all 134 PNGs with 0 pixel changes). In `0.2.0`, `scripts/png.mjs` compresses PNGs with dev-only `pako` 2.1.0 so bytes match across Node 22, 24, and 26, and `npm run assets:verify` proves decoded pixels directly from master SVGs in a few CPU seconds.
- **Approval gate:** `npm run variants` refuses to overwrite published pixels unless the changed scene is passed with `--approve <scene>`.
- **Host DOM ownership and CLS = 0:** In `0.1.0`, `CLS = 0` held for initial image loading, but playback in a wider slot (e.g. a 224 px scene inside a 600 px card) replaced the host's node and shifted following text by `286 px` (`CLS = 0.0154`), and crashed React when a raster scene swapped mid-play. In `0.2.0`, the player overlays a hidden stage SVG over the host's static node (`opacity: 0` on the static node), keeping `CLS = 0` during both loading and playback.
- **First-paint byte reductions (clarified):** The earlier `96.72%` / `94.60%` figures compared WebP variants against the `1448 × 1086` PNG masters (which no default path loads). Against the default master SVG (`31,320 B` gzipped at 224 px), `delivery: "mask"` and `delivery: "picture"` reduce transfer by `86%` at 1x (`4,500 B`) and `78%` at 2x (`6,866 B`), and `svg-optimized` reduces transfer by `62%` (`12,019 B`).
- **Backwards compatibility:** Existing `0.1.0` callers keep working with identical defaults, except `selectIllustrationVariant(..., { format: "png", tone: "light-ink" }).fallbackSrc` now returns a transparent light-ink PNG instead of the opaque dark-ink master PNG.

## Release pin workflow (two-commit rule)

Because consumers install from a pinned GitHub commit tarball, every release ends with two commits:

1. **Commit R (release tree):**
   ```sh
   npm ci && npm run build && npm run guide && npm run assets:record
   npm pack --dry-run --json   # update updatedDate, packedFiles, packedSizeMb, unpackedSizeMb in tools/entity.json
   node tools/aeo-gen.mjs
   ```
   Commit the release tree and record its 40-character SHA `R`.
2. **Commit P (install pin):**
   Update `pinnedCommit`, `pinnedCommitShort`, `tarballUrl`, and `installCommand` (plus `pinnedCommitDate`) in `tools/entity.json`, and update the matching tarball URL in `README.md` to `R`. Then run:
   ```sh
   node tools/aeo-gen.mjs
   node --test test/pin.test.mjs
   node tools/aeo-gen.mjs --check
   node tools/aeo-audit.mjs
   ```
   Commit as P, and re-run `node tools/aeo-gen.mjs --check` after committing (`sitemap.xml` uses `tools/entity.json#updatedDate` only, so commit dates do not drift). Ensure commit `R` remains reachable on the remote (do not discard the ref containing `R` during a squash merge).

## Unverified boundaries

- Safari and Firefox were not tested; automated browser checks run in headless Chromium only.
- React 18 was not tested; this repository installs and tests React `19.2.4` only.
- Physical email clients (Outlook Windows, Apple Mail, Gmail Android dark-mode force-inversion) have not been tested; email output is checked in headless Chromium with JavaScript disabled.
- Linux x64 and Windows x64 `assets:verify` runs are checked by GitHub Actions CI (`test.yml` `assets` matrix).
- Hardware energy/battery draw is not measured directly.

## Related repositories

- [Open Design System](https://github.com/phil8-li/open-design-system) — consumes artwork from Open Illustration.
- [Open Icon Library](https://github.com/phil8-li/open-icon-library) — sibling repository for `16` to `24 px` UI glyphs.
