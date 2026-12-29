# Changelog

All notable changes to `@phil8-li/open-illustration` are documented in this file.

## Unreleased

### Breaking

- **One style, Ink Illustration.** The ink folder in `styles/` is now `styles/ink-illustration/`, and the skills are `skills/ink-illustration/` and `skills/ink-illustration-animation/`. Scene names, `ink/<name>` story keys, and the picture file names and renderer outputs of the 23 v0.2.0 scenes (A01–A23) are unchanged; three new state scenes (`load-error`, `loading-micro`, `load-error-micro`) were optically rebalanced to `v3` before release.
- **Removed the archived colour scenes and the interface study:** the export `./react/filled` (`LegacyIllustration`), the filled folder in `styles/`, `styles/interface-studies/`, the story keys `filled/…` and `study/…`, and `buildFilledStage` and `buildStudyStage` of `svg-rig.mjs`. The package has 30 scenes and 9 exports.
- **A click plays a scene by default.** `clickToReplay` of `attachIllustrationAnimation` is now `true`, and `bindHost` has `playOnClick`, also `true`. The second click brings the scene to rest; before, it started it again. [Migration](https://github.com/phil8-li/open-illustration/blob/main/docs/MIGRATION.md#upgrade-to-the-ink-only-package) has the options for hover only.

### Website

- **New landing page (`index.html`, `site/`, `compare/`).** It opens on lamp yellow with one large drawing that moves on the first touch. All 30 scenes come directly after it, five in a row. A hover plays a scene, **Play all** plays the ones on the screen, and three swatches color the whole sheet. A click opens a scene on the full screen with time, speed, Copy SVG and Copy React. The footer shows the last chosen scene in a row of five.
- **The page plays scenes with `animation/lazy.mjs`,** the same entry that the package exports, and loads it on the first contact with a drawing. The player that only the website had is gone.
- **Removed from the page:** the theme switch, scroll story, story inspector, showcase loop, three-size section and skill cards. The sizes, exports and skills stay in `compare/` and `setup.md`, and `animation/lab.html` has the frame-by-frame view.
- **Fonts:** Instrument Sans with its width axis, and Fragment Mono. `tools/subset-fonts.py` is gone with the old subsets.

### Added

- **Zero-WAAPI cinema motion kernel (`animation/engine/cinema.mjs`, `animation/engine/cinema-fx.mjs`) and shared clock (`player.mjs`):** replaced per-element WAAPI transform keyframes across all 30 stories with direct SVG `transform` / `opacity` evaluation (`move`, `drive`), typed-array visibility-culled `bend` deformation with an adaptive frame-time governor, `carried` pin constraints, `restUncut`, and calligraphic ink accents (`blink`, `eyeDart`, `followChain`, `particles`, `smear`, `inkStroke`, `mountContactShadow`, `breath`, `cameraBreath`). All active runs share a single module-level `requestAnimationFrame` clock, eliminating WAAPI first-frame softness blur and cutting startup and multi-scene frame cost.
- **Opt-in snappy clipped-ink contour draw-on entrance (`animation/engine/entrance.mjs` + `.d.mts`, `bindHost({ entrance })`, `player.playEntrance`):** fast strictly in-place pen draw-on (`300 / 380 / 460 ms` across micro-spot / compact / canvas) using up to 3 real-contour stroke passes inside the exact artwork clip followed by an edge-in ink fill to untouched rest — zero translation, tilt, bounce, scale, opacity fade, or synthetic shadow. Loads on demand without fetching story modules or `manifest.json`, preserves zero layout shift, respects `prefers-reduced-motion` and `lowPower`, and hands off smoothly within 130 ms when hovered or clicked mid-entrance.
- **All 30 looping mini-movies refined on the cinema kernel (`3,400–5,600 ms`, `203` beats, `3` Rung 1 / `27` Rung 2):** grounded editorial motion with zero camera zoom, constant ink weight (no rubber squash/stretch, smears, hairline FX strokes, or comic spark bursts), honest height-coupled contact shadows, organic gaze-led human biomechanics with anchored joints, expressive UI state storytelling (`loading`, `load-error`, `offline`, `empty`), purposeful living *ma* pauses, calm subtle endings settling cleanly into exact `0.00%` rest-frame loop seams, and automated craft invariants (`test/motion-craft.test.mjs`).
- **3-pillar cinematic evaluation framework, telemetry CLI (`scripts/eval-motion-metrics.mjs`, `test/eval-motion-metrics.test.mjs`), and `open-illustration` / `ink-illustration-animation` skill hill-climb (`v2.1.0`):** added deterministic kinematic telemetry (`--strict`, clip-aware `bend()` + `move` sampling, delivery-size readability, `doubleBob`, `deadPlateau`, `hairlineFxPreset`, `lateShadowResidual`, `bendSizeRatio`, `restExact`, `hardCraftPass`), codified the 5-dimension blind rubric and randomized 50/50 blind pairwise A/B protocol in `skills/ink-illustration-animation/references/cinematic-eval-framework.md`, updated all skill references for the zero-WAAPI cinema kernel, and recorded the verified hill-climb progression in `skills/open-illustration/references/evolution-and-evaluation.md`.
- **Optical artwork rebalance (`v3` redraws for `load-error`, `loading-micro`, and `load-error-micro`):** redrew the three remaining density/silhouette outliers (`A25`, `A28`, `A29`) in organic brush ink matching the core collection (`4,013` subpaths across `1,195` islands, verified SHA-256 provenance and pixel-exact asset proof), and corrected `A27` (`empty`) copy from `"hamper"` to `"pot"`.
- **Screening-room specimen site & Lab entrance mode (`index.html`, `site/`, `animation/lab.html`):** active playing cards lift onto luminous paper with vermilion beat progress and live beat captions; click-pinned scenes dim inactive cards ("House lights"); micro-spot cards display in a 5-up row with an actual-size `64 × 48` reference strip and canvas scenes display at full `513 px` width for optical stroke parity; added a toolbar `"Replay entrances"` control and `animation/lab.html` Entrance Mode.
- **`toggleClickPlay(slot)`**, `onRun`, `data-fx-click-pinned` on the slot, and `loop` in `animation/manifest.json`. A story can be up to 8,000 ms long, and its `trigger` can be `"hover+click"`.
- **Loop helpers in `physics.mjs`:** `loopEnvelope`, `loopBeat`, `loopArc`, `loopPendulum`, `loopWave` and `multiBeat`, all exactly 0 at both ends. `sampleKeyframes` has the option `loop`.
- **Format tabs on the website** (All, Micro-spot, Compact, Canvas) and a section that shows each optical size at its real size. A click on any artwork plays it.
- **Explicit UI state resolver (`./catalog`):** `illustrationStates` and `resolveStateIllustration(state, { targetWidth })` map explicit host states (`loading`, `empty`, `offline`, `error`, or `unknown`) to dedicated scenes and a `retry` hint without reading network state or falling back failures to empty states (kept out of `./html`, `./email`, and `./react`).
- **Seven organic fude-ink state illustrations (A24–A30, `v2` redraws):** compact scenes `loading`, `load-error`, `offline`, and `empty`, plus dedicated micro-spot drawings `loading-micro`, `load-error-micro`, and `offline-micro` (with `MicroSpotIllustration` actions `wait`, `retry`, and `reconnect`), redrawn in organic brush-ink matching the core collection with seamless looping motion and verified SHA-256 provenance.
- **Upgraded `open-illustration` v2.0.0 skill & single-owner Ink grammar:** added `styles/ink-illustration/references/gold-ink-grammar.md` and updated all three bundled skills (`open-illustration`, `ink-illustration`, `ink-illustration-animation`) around organic brush construction, mandatory visual anchors, and three-act looping film choreography.
- **Guide intents `wait`, `retry`, and `reconnect`:** `findIllustrations({ context: "loading" | "error" })` now returns deterministic compact and micro-spot matches aligned with `resolveStateIllustration`.
- **Opt-in React retry and pre-hydration error check (`./react`):** optional `retryKey?: string | number` on `Illustration` and `MicroSpotIllustration` remounts failed art without altering URLs and detects raster images that failed before hydration (`img.complete && img.naturalWidth === 0`), while preserving byte-identical output when omitted.
- **State matrix & regression tests (`test/state.test.mjs`):** seeded characterization and verification across all 45 width × keyword × state combinations plus strict NodeNext type checks (`test/fixtures/consumer-state.tsx`).
- **Verified inline master SVG reuse (`./animation/lazy`, `animation/engine/svg-rig.mjs`):** `scripts/analyze-ink-topology.mjs` writes compact topology JSON with a dual-hash content `mark` (`<d.length>.<djb2>.<fnv1a>`). `buildInkStage` verifies single-`<path>`, no `<use>`, `viewBox`, optional identity attributes, and `mark`, achieving 0 extra master SVG requests when a matching library inline master is already in the slot while strictly falling back to `fetch` on optimized variants, edited paths, wrong scenes, or non-ink inputs (`test/reuse.test.mjs`).
- **100-cycle browser state-transition stress suite (`scripts/verify-browser-cdp.mjs --only stateTransitions`):** verifies 100 fixed + 100 seeded random gallery cycles (`loading → error → retry → success / empty / offline`) with delayed animations, 404/non-SVG faults, offline recovery, offscreen eviction, SSR adoption, touch no-hover, keyboard focus, reduced motion, dark mode, forced colors, 0 illustration CLS (excluding text height), 0 stale overwrites, and single live-region announcements.

### Fixed

- **A callback that releases a run no longer starts a second frame loop** (`animation/engine/player.mjs`).
- **Engine race and fault guards (`animation/engine/player.mjs`, `animation/lazy.mjs`, `animation/engine/svg-rig.mjs`):** hover no longer clobbers in-flight programmatic/seek builds; `isAllowed` checks `_storyKeyOf`; playback never overlays `data-illustration-state="error"`; `sourceOf` watches inline `<path d>` and `data-illustration`; `fetchTextCached` rejects non-`<svg` HTTP 200 error pages before caching with a 30 s timeout; superseded or detached build failures stay silent.
- **Specimen site retry, race, and accessibility hardening (`site/app.js`):** per-slot hydration and showcase loop generation tokens drop stale async results; `fetchSvgText` rejects non-SVG 200 responses; errored slots ignore passive hover/focus retries; removed per-slot `role="status"` live-region floods and guarded nested retry `<button>` insertion; `window.__oiRetry` uses `Promise.allSettled`, announces success only when zero slots remain in error, restores focus cleanly, and retries failed assets on browser `online` events.

## 0.2.0 — 2026-12-24

### Added

- **Pixel-exact asset proof and flat ledger:** `npm run assets:verify` (`scripts/assets.mjs`) rasterizes each master SVG and proves every published PNG and WebP variant pixel for pixel in a few CPU seconds. `styles/integrity.json` records SHA-256 digests, pixel digests, dimensions, colour spaces, licences, and origins for every file under `styles/`.
- **Approval gate for variant writes:** `npm run variants` refuses to overwrite published pixels unless the changed scene is named with `--approve <scene>`, and replaces `variants/` atomically.
- **Semantic catalog guide and query API:** `guide.json` in the ink folder, `npm run guide` / `npm run guide:check`, and `./catalog` exports `illustrationGuide`, `illustrationContexts`, `illustrationIntents`, `illustrationEmotions`, and `findIllustrations(query, options)` (kept out of `./html`, `./email`, and `./react` bundles).
- **Theme-following raster delivery (`delivery: "mask"`):** `./html` and `./react` support `delivery: "mask"`, using the small lossless WebP as a CSS mask over `currentColor` so a single file follows page light/dark themes and forced colours.
- **Bandwidth and power hints:** `saveData?: boolean` on `IllustrationVariantOptions` (caps selection at 1x density) and `lowPower?: boolean | (() => boolean)` on `LazyPlayerOptions` and `IllustrationMotionPlayer` (defaults to `navigator.connection?.saveData === true`).
- **TypeScript declarations for animation entries:** `animation/index.d.mts` and `animation/engine/player.d.mts` cover `./animation` and `./animation/engine/player.mjs`.
- **Tests and CI guards:** `npm run test:smoke`, `test:regression`, `test:integration`, `test:compatibility`, `test:performance`, `test:stress` and `test:soak`; a size limit for each entry (`test/size.test.mjs`); a stale-`dist/` check; and an asset proof on Linux, macOS and Windows in the CI file.
- **One command for the install pin:** `node tools/set-install-pin.mjs [commit]` sets it in `tools/entity.json`, `README.md` and the generated pages.
- **A check of the README:** `npm run test:stress` runs the quick start and the hover example with their own copy commands.
- **Documents:** API, Motion, Troubleshooting, Compatibility, Performance, Migration and Assets, and this changelog. The steps for a new or a redrawn scene are in the order that works.

### Changed

- **Cross-Node deterministic PNG encoding:** `scripts/png.mjs` compresses indexed PNG scanlines with pinned `pako` 2.1.0 (dev-only) and writes an `sRGB` chunk so PNG bytes match across Node 22, 24, and 26 regardless of linked system zlib. All 134 PNG files change bytes once with 0 changed pixels and unchanged URLs.
- **Overlay animation stage:** the motion player overlays a hidden stage SVG over the host's static node and sets `opacity: 0` on the static node during playback instead of calling `slot.replaceChildren(...)`. Text below a scene no longer moves on hover, React no longer crashes when a scene changes during playback, and the picture keeps its box, colour and name. The stage also follows a slot or a picture that is turned, mirrored, skewed, scaled, zoomed or in perspective.
- **On-demand rig loading:** `animation/engine/player.mjs` loads `svg-rig.mjs` and `physics.mjs` when a pointer enters rather than at page load: `./animation/lazy` is 12,020 bytes instead of 27,257, and page load plus first hover is 2,916 bytes more (gzipped).
- **Lighter specimen site first screen:** `tools/subset-fonts.py` subsets self-hosted `Inter` (weights 400–700, keeping `opsz`) and `Instrument Sans` from 104,740 bytes to 50,356 bytes. No text moves by more than 0.05 px. The first screen of the page is 114,595 bytes instead of 211,031, together with the redesign and the later loading of the rig.
- **Error messages name the option and list the allowed values.** A wrong `delivery` or `darkTone` and an unknown option of `findIllustrations` now throw. The guide is frozen.
- **A callback that throws ends only its own run.** The error is logged. Before, an error in `onTime` while the tab was hidden left other scenes running.
- **Bounded caches:** the player keeps at most 64 SVG files, 64 topology files and 64 stories of each loader.

### Fixed

- **Forced colours:** the inline SVG of `./react`, and of `./html` with a class, an id or `light-ink`, takes the text colour of the system. Before, it could disappear on a forced dark background.
- **A run that its first frame pauses or ends** no longer asks for one more frame.
- **The browser commands end** when a helper process of Chrome lives longer than Chrome.
- **After a failed load,** the documents say which browsers need a new page load before a scene can play. The browser suite measures it.
- **A late seek:** `run.renderAt(ms)` after the end of a run does nothing. Before, it kept the removed stage in memory.
- **Light-ink PNG fallback:** `selectIllustrationVariant(..., { format: "png", tone: "light-ink" }).fallbackSrc` now points to a transparent light-ink PNG variant instead of the opaque dark-ink master PNG.
- **`npm run trace -- --all`:** the command traces all 23 master pairs from `catalog.json` instead of guessing filenames; adds `--check`.
- **Polarity preview clones on the specimen site:** `syncPolarityPreview` strips inline `opacity` when cloning a slot's static node during playback.
- **Install pin and docs:** README install pin updated and guarded by `test/pin.test.mjs`; removed inaccurate hardcoded test counts from generated pages.
