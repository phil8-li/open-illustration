# Migration Guide (0.1 to 0.2 and Back)

## Upgrading from 0.1.0 to 0.2.0

All API changes in `0.2.0` are additive. Existing callers written for `0.1.0` compile and run without code changes.

### What changes automatically

1. **PNG variant bytes (134 files, 0 changed pixels):**
   - `styles/command-space-ink/variants/png/*.png` are now compressed with `pako` 2.1.0 and include an `sRGB` chunk (`0`).
   - All 134 PNG files have new SHA-256 digests and +0.23% total size, with **0 changed pixels** and **unchanged filenames and URLs**.
   - Hosts that mirror `styles/command-space-ink/variants/` should sync the updated directory alongside `styles/integrity.json`. Sent email referencing existing URLs keeps working without changes.
2. **Dark-page PNG `fallbackSrc`:**
   - `selectIllustrationVariant(ref, { format: "png", tone: "light-ink" }).fallbackSrc` (also returned by `renderEmailIllustrationHtml` with `tone: "light-ink"`) now points to the next larger (or next smaller at the widest step) transparent light-ink PNG variant instead of the opaque white-paper dark-ink master PNG.
   - `tone: "ink"` keeps the master PNG as `fallbackSrc`, and `masterRasterSrc` is unchanged for all calls.
3. **Overlay animation stage:**
   - The motion player no longer removes the static node from the slot during playback; instead it inserts the animated `<svg data-fx-active="true" aria-hidden="true">` as the first child and sets inline `opacity: 0` on the static node.
   - If host code clones `slot._oiStaticNode` while an animation is playing (for example, a preview drawer), call `clone.style.removeProperty("opacity")` on the clone.

### Opt-in improvements to adopt

- **Theme-safe small web delivery:** switch from `delivery: "picture"` to `delivery: "mask"` (requires serving `variants/webp/` same-origin or with CORS) to follow page-level light/dark toggles and forced colours at `4.5 KB` (1x) / `6.9 KB` (2x).
- **Data-saver and low-power hints:** pass `saveData: true` to `selectIllustrationVariant` / `renderIllustrationHtml` / `<Illustration>`, and `lowPower` to `attachIllustrationAnimation` / `createLazyIllustrationPlayer` / `IllustrationMotionPlayer`.
- **Semantic scene selection:** import `findIllustrations`, `illustrationGuide`, `illustrationContexts`, `illustrationIntents`, and `illustrationEmotions` from `@phil8-li/open-illustration/catalog`.
- **TypeScript animation imports:** `@phil8-li/open-illustration/animation` and `@phil8-li/open-illustration/animation/engine/player.mjs` now ship `.d.mts` declarations automatically.
- **Asset verification:** run `npm run assets:verify` in CI or local scripts to prove every published raster against its master SVG in a few CPU seconds.

## Downgrading from 0.2.0 to 0.1.0

1. Remove calls to new `0.2.0` options and exports (`delivery: "mask"`, `saveData`, `lowPower`, `findIllustrations`, `illustrationGuide`, `illustrationContexts`, `illustrationIntents`, `illustrationEmotions`).
2. Reinstall the `0.1.0` commit tarball.
3. HTML already rendered with `delivery: "mask"` points to `variants/webp/*.webp` URLs that already exist in `0.1.0`, so cached markup continues to render.
4. `0.1.0` ignores `styles/integrity.json` and `styles/command-space-ink/guide.json`.

## Rollback

There is no stored user data or database schema. To roll back a release commit, revert the merge commit and reinstall the prior pinned tarball. Under Node 24, running the `0.1.0` variant build script reproduces the prior `0.1.0` PNG bytes.
