# Open Illustration handoff

The `./catalog`, `./html`, and `./email` entries expose the versioned `v1.1.0` catalog, compatible aliases, width/DPR variant selection, and static HTML/email rendering without importing React. The `./react` and `./react/filled` entries remain available for interactive React rendering, and `./animation/lazy` loads a single scene's animation on demand without pulling all 28 stories.

## Start here

Read [requirements](REQUIREMENTS.md) and [architecture](ARCHITECTURE.md). Exercise `illustrationSizeFor(name, requested)`, `selectIllustrationVariant(name, opts)`, `renderIllustrationHtml`, and `renderEmailIllustrationHtml` before changing the implementation.

A welcome message shows an illustration in a web view and an email. Both use the same version even when the web client switches themes.

## Key contracts

- **Original masters are immutable:** Never overwrite `styles/command-space-ink/artwork/*`. All 23 SVGs and 23 PNG masters match `styles/command-space-ink/provenance.json` SHA-256 digests.
- **Deterministic delivery variants:** Generated into `styles/command-space-ink/variants/` by `npm run variants` and verified byte-for-byte by `npm run variants:check`.
- **Backwards compatibility:** Existing `<Illustration name="welcome" assetBase="/illustrations" />`, `<MicroSpotIllustration action="add-note" assetBase="/illustrations" />`, and `./catalog` exports keep their original defaults. `targetWidth` validates the rounded integer `displayWidth = Math.max(1, Math.round(targetWidth))` against micro-spot (`<= 96`, e.g. `96.4` -> `96` passes, `96.5` -> `97` throws `RangeError`) and full-scene (`> 72`, e.g. `72.1` -> `72` throws `RangeError`, `72.5` -> `73` passes) bounds. New `delivery`, `tone`, `darkTone`, `dpr`, `targetWidth`, `fallback`, `onError`, `./html`, `./email`, and `./animation/lazy` capabilities are opt-in.
- **Migration and rollback:** Existing callers require zero code changes. To opt into responsive delivery, pass `delivery="picture"` (HTML/React) or switch to `./email` for raster mail. Rollback to legacy flat-artwork hosting by removing `delivery`/`variantBase` options or reverting to `4db7d2ffa441c5d3675d2ee660fb8b40ed4c7f66`.

## Hardening & verification (Linux, Node.js v24.23.0, Chrome 159)

Verified on `feat/hardening-20261223` (base `ce7223ae2ad8fc1feeb454e12f0fc0cef599f530`):

- **Hardened defects:**
  - `src/ink-catalog.ts`: validates rounded integer `displayWidth = Math.round(targetWidth)` against micro-spot (`<= 96`) and full-scene (`> 72`) bounds so fractional inputs like `72.1` cannot emit `displayWidth = 72`.
  - `src/ink.tsx`: adds optional `targetWidth` to `IllustrationProps` (and applies `variant.displayWidth` to frame `maxWidth`), forwards optional `delivery`/`tone`/`darkTone`/`dpr`/`variantBase`/`targetWidth`/`loading`/`decoding`/`label`/`fallback`/`onError` in `MicroSpotIllustration`, and supports `fallback`/`onError` on SVG deliveries (attaching both `onErrorCapture` on `<svg>` and `onError` on `<use>`, deduplicated per mount) while preserving direct `<svg>` output when omitted.
  - `animation/engine/player.mjs` & `animation/lazy.mjs`: checks hover state across all bound hosts via `_getHostsForSlot(slot)` / `_isSlotHovered(slot)` and keeps click-hold release timers exclusively owned by `slot` (cleared only on true last detach, cancel/done, visibility hide, or hover).
  - `site/app.js`: guards `LazyIllustrationPlayer.playSlot` against `this._destroyed`, `document.hidden`, `!slot.isConnected`, and `this._offscreenSlots.has(slot)` before hydrating DOM or fetching manifest/story modules.
- **Exact commands verified:**
  - `npm run build` (`tsc && tsc -p tsconfig.filled.json`) and `./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/tsc -p tsconfig.filled.json --noEmit`
  - `npm test` (38/38 passed)
  - `npm run variants:check` (292/292 SHA-256 byte-for-byte match)
  - `npm run check:static` (11/11 PASS)
  - `node tools/aeo-gen.mjs --check` (8 files up to date) & `node tools/aeo-audit.mjs` (52/52 passed)
  - `node scripts/verify-browser-cdp.mjs` (Chrome 159 CDP: 200 mixed assets strict no-prefetch = 0/188 offscreen hydrated, CLS = `0.000000`, live `index.html` CLS = `0.003551`, DPR 1/2 first-paint byte reduction vs master PNGs = `96.72%`/`94.60%` WebP, `96.25%` PNG, `86.25%` optimized SVG, WebP -> PNG & broken-image fallback, JS-disabled email HTML at 320px/600px, and 50× `attachIllustrationAnimation` detach cycles with 0 leaks)
  - `npm pack` (443 files, 8.9 MB packed / 12.5 MB unpacked) installed in clean isolated external directories both without React (`./catalog`, `./html`, `./email`, `./animation/lazy`) and with React (`./react`, `./react/filled`).
- **Unverified boundaries:** Physical email clients (Outlook Windows, Apple Mail, Gmail Android dark-mode force-inversion) were not tested outside headless Chromium with JavaScript disabled; React SVG `onError`/`onErrorCapture` is unit-tested via callback invocation without `react-dom` (browser `<use>` error-event delivery varies across engines; prefer `delivery="picture"` or `"img"` when deterministic browser error fallback is required).

## Next change

See [the roadmap](ROADMAP.md) and [verification steps](TESTING.md). Record the commit, operating system, exact command and any unverified case when handing work to the next maintainer. Pass only public, reproducible examples between projects.

## Related library

[Open Design System](https://github.com/phil8-li/open-design-system) — Use shared spacing roles while keeping artwork independently available.
