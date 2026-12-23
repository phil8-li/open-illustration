# Architecture

Open Illustration separates static artwork, variant generation, semantic discovery, HTML/email/React renderers, and interactive browser animation into independent modules with zero runtime dependencies.

## Modules

- **`src/ink-core.ts`**: Versioned `v1.1.0` Ink catalog, compatible aliases, micro-spot vs non-micro frame enforcement, DPR/width variant selection (`saveData` support), and `srcset` builders. Pure TypeScript, no I/O, no React, no guide data.
- **`src/ink-catalog.ts` (`./catalog`)** and **`src/ink-guide.ts`**: `src/ink-catalog.ts` re-exports `src/ink-core.ts` and `src/ink-guide.ts`, and attaches semantic guide fields to `getCatalogManifest()`. `src/ink-guide.ts` loads `src/ink-guide-data.ts` and implements `illustrationGuide`, `illustrationContexts`, `illustrationIntents`, `illustrationEmotions`, and `findIllustrations`. See [API reference](API.md).
- **`src/html.ts` (`./html`)**: React-free HTML renderer (`renderIllustrationHtml`) supporting `delivery: "svg" | "svg-optimized" | "picture" | "img" | "mask"` with reserved 4:3 geometry and escaped URLs/attributes. Imports `./ink-core.js` only.
- **`src/email.ts` (`./email`)**: React-free static email renderer (`renderEmailIllustrationHtml`) emitting table-safe transparent 2x PNG markup (1 to 19 KB up to size `spot`, up to 35 KB for `hero` and `canvas`) with explicit integer `width` and `height` and inline styles. Imports `./ink-core.js` only.
- **`src/ink.tsx` (`./react`)** and **`styles/command-space-filled/source/` (`./react/filled`)**: Optional React 18+ renderers. `src/ink.tsx` imports `./ink-core.js` only.
- **`animation/` (`./animation`, `./animation/lazy`, `./animation/*`)**: Browser ES module motion engine. `engine/player.mjs` and `engine/timeline.mjs` hold the small lifecycle shell; `engine/svg-rig.mjs` and `engine/physics.mjs` load on pointer intent. See [Motion engine](MOTION.md).
- **`scripts/`**: Build and proof tooling — `assets.mjs` (pixel proof and `styles/integrity.json`), `build-variants.mjs` and `png.mjs` (`pako` 2.1.0 deterministic indexed PNG + lossless WebP + optimized SVG), `build-guide.mjs` (`guide.json` -> `src/ink-guide-data.ts`), `vectorize-ink.mjs` (Potrace master trace), and browser CDP checks. See [Asset pipeline](ASSETS.md).
- **`styles/`**: Immutable masters (`styles/command-space-ink/artwork/*`), generated variants (`variants/`), topology maps (`animation/topology/`), 28 story modules, semantic guide (`guide.json`), and the flat ledger (`styles/integrity.json`).
- **`site/`, `tools/`, `index.html`, `compare/`**: Specimen sheet and static AEO page generator (`tools/aeo-gen.mjs`, `tools/entity.json`, `tools/subset-fonts.py`).

## Data flow

### At rest

`name` (or alias) -> `selectIllustrationVariant` (`src/ink-core.ts`) -> URL + 4:3 dimensions -> static HTML, email, or React markup -> browser renders one file with zero JavaScript required after markup exists.

### In motion

Pointer enters host -> player checks `prefers-reduced-motion`, `lowPower`, visibility, and offscreen state -> dynamically imports `svg-rig.mjs`, `physics.mjs`, and the single story module during the 50 ms hover intent window -> fetches master SVG and topology JSON -> overlays a hidden rigged `<svg data-fx-active="true" aria-hidden="true">` as the first child of the slot while setting inline `opacity: 0` on the host's static node -> runs WAAPI transforms, clips, and masks on one `requestAnimationFrame` clock -> removes the stage and restores inline `opacity` and `position` on exit.

## Who owns what

- **The host owns**: DOM placement, static asset hosting and CORS headers, alternative text (`alt` / `label`), page theme and CSS variables, network/power hints (`saveData`, `lowPower`), and retention of previously published raster URLs referenced by sent email.
- **The library owns**: source artwork, naming and aliases, micro-spot vs full-scene frame rules, pixel-verified variants, semantic guide vocabulary, overlay playback, and clean teardown.

## Invariants

1. **Immutable masters and stable URLs**: Masters under `styles/command-space-ink/artwork/` never change. `manifest.json`, `catalog.json`, and `provenance.json` keep their shape. Published file names and variant URLs keep their meaning.
2. **Pixel proof and approval gate**: Every published raster equals its master SVG at that width, pixel for pixel. A variant build never writes changed pixels without `--approve <scene>`.
3. **Host DOM ownership during playback**: The host's static node never leaves its parent because of the player. Nothing else on the page shifts during playback, and the static node keeps its box, colour, role, accessible name, and events.
4. **Immediate yield on host mutation**: If the host removes, replaces, or changes the URL of the static node during playback, the run ends in the same task and the host's new content stays. The player never reinserts an old node.
5. **Zero idle work**: No animation frames, timers, or per-run observers exist at rest, while held, or when hidden.
6. **Conservative semantic matching**: `findIllustrations` returns an empty list rather than an unrelated scene. The same query always returns the same order.
7. **Byte-compatible defaults**: Default output of every existing 0.1 call stays byte for byte identical, except `fallbackSrc` for `format: "png"` with `tone: "light-ink"` (which now points to a transparent light-ink PNG instead of the opaque dark-ink master).
8. **Zero guide bleed into renderers**: Semantic guide data (`ink-guide-data`) never enters the module graph of `./html`, `./email`, or `./react`.

## Composition

[Open Design System](https://github.com/phil8-li/open-design-system) uses Open Illustration artwork while keeping spacing tokens and components independent. Keep optional framework adapters separate from the React-free core.
