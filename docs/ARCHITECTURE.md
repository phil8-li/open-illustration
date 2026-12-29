# Architecture

Drawings are data. Small functions turn a scene name into a URL and markup. A player, loaded apart, plays a scene over markup that already works. Nothing runs on a server of ours, and the package has no runtime dependencies.

## Data flow

```text
PNG drawing ─ trace ─► master SVG ─ build-variants ─► SVG, WebP, PNG variants ─┐
                          │                                                    ├─► styles/integrity.json (proof)
                          └─ analyze-ink-topology ─► shapes ─► story ──────────┤
scene .mjs ─ scene-compiler ─► master SVG/PNG, motion.json, offline, lottie ───┘
guide.json + master + story ─ build-guide ─► src/ink-guide-data.ts

At rest:   name ─► selectIllustrationVariant ─► URL + 4:3 box ─► HTML, mail or React ─► the browser loads one file
In motion: pointer ─► player checks reduced motion, data saving and visibility ─► rig + story + shapes + master SVG, unless the page has it inline
           ─► a stage lies over the host's picture ─► the stage goes away and the picture is as before
```

## Modules

| Module | Job | It must not import |
| --- | --- | --- |
| `src/ink-core.ts` | Catalog, aliases, frame rules, choice of a file | Anything |
| `src/ink-guide.ts`, `src/ink-guide-data.ts`, `src/ink-state.ts` | Meaning, search, and explicit host-state lookup | React |
| `src/ink-catalog.ts` (`./catalog`) | The modules above together, and the manifest | React |
| `src/html.ts` (`./html`) | HTML for five deliveries | Meaning data, React |
| `src/email.ts` (`./email`) | One table with one PNG | Meaning data, React |
| `src/ink.tsx` (`./react`) | React components | Meaning data |
| `animation/lazy.mjs`, `engine/player.mjs`, `engine/timeline.mjs`, `engine/cache.mjs` | Life cycle: start, stop, clock, bounded caches. Loads with the page | The rig and the motion maths, statically |
| `animation/engine/svg-rig.mjs`, `physics.mjs` | Builds the stage and moves it. Loads when a pointer enters | |
| `animation/engine/motion-player.mjs`, `animation/motion.schema.json` | Zero-import player for `motion.json` v1 stories (`<= 4,000 B` gzipped) and its Draft 2020-12 schema. Loads only when a compiled story runs | Anything |
| `scripts/` | Trace, scene compiler (`scripts/scene-compiler/`, with default per-family brush engines `harvested` for `micro-spot` and `synthetic` for `compact`/`canvas`), build, proof and browser checks. Not in the package | |
| `index.html`, `compare/`, `site/`, `tools/` | The website and its generator. Not in the package | |

## Who owns what

| The host owns | The library owns |
| --- | --- |
| Where the scene is, and its text alternative | The drawings, their names and what they mean |
| Serving files, CORS headers, and old files that mail links to | Which file fits a size, density and tone |
| The page theme and its CSS variables | The box of 4:3 and the colour of the ink |
| Whether to save data or power | One stage element during playback, and the inline `opacity`, `transition` and `position` that it needs |

## Invariants

1. **Masters never change.** Files in `styles/ink-illustration/artwork/` and every published file name stay as they are. A new drawing gets a new name.
2. **Every picture equals its master, pixel by pixel.** A build does not write changed pixels unless a person names the scene with `--approve`.
3. **The host's picture never leaves its parent because of the player**, and nothing else on the page moves.
4. **The host wins.** If it removes or replaces the picture during playback, the run ends in the same task and no old node comes back.
   A build that is late never shows: before the stage goes up, the player checks that the slot still has the same scene, a picture, and no error.
5. **At rest nothing runs**: no frames, no timers and no observers of a run. A bound slot keeps one screen observer.
6. **An empty search result is better than a wrong scene.** The same query gives the same order.
7. **Old calls keep their output**, byte for byte, with the one exception in [Migration](MIGRATION.md).
8. **Meaning data stays out of the renderers.** `test/size.test.mjs` checks it.

## Decisions that look odd

- `svg` is the default although it is the largest delivery. See [Performance](PERFORMANCE.md#what-a-visitor-downloads).
- `dist/` is in Git, because people install a commit and not a registry package.
- PNG files are packed with `pako` and not with Node's zlib, because Node builds link different zlib versions and gave different bytes.
- The player knows an inline master by a mark of its path and not by an attribute, because an attribute survives an edit of the drawing. `analyze-ink-topology.mjs` writes the mark into the topology file with the `markOf()` of the rig, so both sides count alike.
- Topology files are written without spaces. The bytes that this saves pay for the check of the mark.
- The rig is loaded on `pointerenter` and not at the first play, so that the 50 ms wait hides part of the download.
- The mask markup has two elements: forced colours reach a mask only from a parent. The player looks for the file inside the frame for the same reason.
- `StageOverlay.place()` measures where its stage lands and corrects it, and does not compute it from styles. So any transform of the slot works, also perspective, with 7 reads of a box in a flat slot and up to 25 in a tilted one.
