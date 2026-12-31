# Image-model-to-clean-vector pipeline

One vendor-independent, deterministic pipeline converts raster PNGs (from any drawing tool, scan, or image model) into checked, metadata-stripped, registered SVG and layered `motion.json` v1 scenes:

```text
brief -> prompt -> pictures -> choose -> trace -> split into parts -> clean -> fit to recipe -> check -> register
```

## 1. Build a brief and prompt

```sh
npm run brief -- "an empty notifications page" --kind page --name no-notifications
```

`scripts/pipeline/brief.mjs` reads every numerical limit straight from `styles/quiet-ink/recipe.json`, attaches two reviewed references from `styles/ink-illustration/catalog.json` (never pending-review scenes), and outputs a 6-line brief plus a 6-part prompt. For a separate moving part with its hidden area drawn complete:

```sh
npm run brief -- "an empty notifications page" --kind page --part clapper --joint top
```

Generated Markdown briefs use full GitHub URLs for links outside `styles/` so packaged archive checks pass.

## 2. Provide PNGs through an adapter

`scripts/pipeline/adapter.mjs` defines a minimal `generate({ prompt, references, outDir, partNames })` interface. The default adapter (`folder`) reads PNGs from a local directory with zero network calls, zero API keys, and **never** starts a paid service by default. You can also pass `--adapter ./path/to/custom-adapter.mjs` to plug in another generator.

## 3. Trace deterministically

`scripts/pipeline/trace.mjs` converts each PNG with `sharp` and `potrace` (existing devDependencies; zero runtime dependencies):

| Step | Default | Flag |
| --- | --- | --- |
| Enlarge | `2x` | `--scale` |
| Soften (Gaussian blur) | `1.8 px` | `--blur` |
| Threshold | `132` (of 255) | `--threshold` |
| Close hairline gaps | `0 px` (off to keep dry ends) | `--close` |
| Drop speckles | `< 24 px` at enlarged scale | `--turd-size` |
| Corner / curve optimization | `alphaMax 0.9`, `optTolerance 0.2` | — |

The same input bytes and options always produce byte-identical SVG output.

## 4. Split into parts and fit to recipe

`scripts/pipeline/parts.mjs` supports two modes:

- **Separate part PNGs** (`--parts a.png,b.png,c.png` or a `parts/` subfolder): traces each complete part PNG, fits all parts with **one shared uniform transform** computed from their combined bounding box so registration stays exact, resolves named joint pivots (`left`, `right`, `top`, `bottom`, `center`, via `--joints`), and computes outer-contour `hide` silhouettes for destination-out occlusion.
- **Single candidate PNG** (`--choose file.png`): splits the traced even-odd compound path into atomic ink islands (outer contour + direct interior holes).

For `page` and `sheet` kinds, the pipeline writes a play-once (`loop: false`) `motion.json` v1 under `motion/<name>.json` with `name: "quiet-<name>"` and staggered cause-and-effect tracks starting and ending on the exact still.

## 5. Review step, provenance, and registration

1. **Preview (no writes to the set):**

   ```sh
   npm run pipeline:image -- "an empty notifications page" --kind page --name no-notifications --from ./raw-pngs
   ```

2. **Approve and register (one command; second run changes nothing):**

   ```sh
   npm run pipeline:image -- "an empty notifications page" --kind page --name no-notifications \
     --from ./raw-pngs --parts body.png,clapper.png,wave.png --joints center,top,bottom \
     --reviewer handle --date 2026-12-31 --approve
   ```

Before registering, the pipeline strips all XML comments, `<metadata>`, `<title>`, `<desc>`, `<script>`, `<foreignObject>`, editor namespaces (`inkscape:*`, `sodipodi:*`, `sketch:*`), and inline `on*` handlers, runs `set:check` (`--strict-viewbox`), refuses to register on any error, and records sorted-key entries in `catalog.json` and `provenance.json` (tool kind, prompt, prompt hash, date, reviewer, input/output SHA-256 — no local filesystem paths). After registering into `styles/quiet-ink/`, run `npm run assets:record`.
