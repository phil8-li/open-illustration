# Make your own set

One page from a single sentence (such as `"an empty notifications page"`) to a merged, checked illustration — for people and for coding agents, using either the **program route** or the **image-model route**.

## 0. Pick the right route

| Need | Set / folder | Route | Entry point |
| --- | --- | --- | --- |
| New `quiet-ink` picture (`page` 220×165, `sheet` 176×132, `spot` 40×40) | `styles/quiet-ink/` | **Program route** (clean objects, hands, characters, exact motion) | Write `scenes/<name>.mjs` (no imports), compile via `compile()`, check with `set:check` |
| New `quiet-ink` picture drawn from PNGs (image model, scan, or hand drawing) | `styles/quiet-ink/` | **Image-model route** (organic texture, multi-part PNGs) | `npm run brief` → `npm run pipeline:image` |
| Legacy 4:3 looping scene (`64×48`, `224×168`, `520×390`) | `styles/ink-illustration/` | Existing scene compiler | [Add an ink scene](../CONTRIBUTING.md#add-an-ink-scene) |
| Brand-new custom set (your own frames, density, or stroke range) | `styles/<your-set>/` | Either route above | Copy `styles/quiet-ink/recipe.json` and edit numbers once |
| 16–24 px toolbar or navigation glyph | Not here | Dedicated icon library | [Open Icon Library](https://phil8-li.github.io/open-icon-library/) |

Never put a host's name, brand, screens, copy, or private addresses in code, briefs, commits, or SVG metadata. If a task names a product, translate it to a generic need first (e.g. `"empty inbox page, 220 pt wide"`).

---

## 1. Create or inspect a set recipe

Every number lives in one file: `styles/<set>/recipe.json` (validated by `scripts/set/recipe.schema.json`). Never copy limits into prompts, scripts, or docs by hand.

To start a brand-new set:

```sh
mkdir -p styles/my-set/{page,sheet,spot,motion,briefs,scenes}
cp styles/quiet-ink/recipe.json styles/my-set/recipe.json
printf '{}\n' > styles/my-set/catalog.json
printf '{\n  "version": 1,\n  "set": "my-set",\n  "assets": {}\n}\n' > styles/my-set/provenance.json
```

Edit `name`, `idPrefix`, and any numbers in `styles/my-set/recipe.json`, then regenerate types and docs:

```sh
node scripts/set/gen-recipe-docs.mjs --recipe styles/my-set/recipe.json --types styles/my-set/recipe.d.mts --docs docs/SETS-MY-SET.md
```

For `quiet-ink`, see the generated reference in [SETS.md](SETS.md) and the 40×40 placement rules in [LIST-SPOTS.md](LIST-SPOTS.md).

---

## 2. Study two GOLD masters and write a 6-line brief

Before drawing or generating anything, open the full-size PNGs of **two reviewed GOLD masters** in `styles/ink-illustration/artwork/` (never pending-review scenes) and the paired interface icon (for example from Open Icon Library). Record:

1. **Message** (one idea — if it needs `"and"`, make two pictures)
2. **Next step** (button label or `"none"`)
3. **Physical action** (one telling moment; write *who or what* does *what* to *what* — **if there is no verb, stop**)
4. **Weight** (what presses, bends, hangs, or carries the load)
5. **Solid shape** (one solid black shape anchors pages/sheets; none in 40×40 spots)
6. **What is left out** (no arrows, plus signs, bare icon shapes as the main subject, smiles, sparkles, motion ticks, light bulbs, rockets, thumbs up, or sign inside its own shape)

Before drawing anything, pass all four subject checks:

- **One sentence with a verb:** *who or what* does *what* to *what*. If there is no verb, stop and rethink.
- **No bare icon clichés:** arrows, plus signs, and a bare icon shape are banned as the main subject.
- **No copied subjects:** compare the idea with the released scenes and with both reference pictures. The same object in the same pose is a copy.
- **Cover-the-icon test:** cover the paired icon beside the picture. Does the picture still say something the icon doesn't?

Generate a brief and prompt directly from the recipe:

```sh
npm run brief -- "an empty notifications page" --kind page --name no-notifications
```

For a single moving part drawn complete (including hidden overlap areas):

```sh
npm run brief -- "an empty notifications page" --kind page --part clapper --joint top
```

---

## 3A. Program route

1. Write a declarative scene program in `styles/<set>/scenes/<name>.mjs` (no imports; export `kind` as `"page"`, `"sheet"`, or `"spot"`, plus a default function returning a scene compiler program, using optional `engine: "gesture"`).
2. Keep one rise and one fall per stroke (avoid lumpy multi-swell width arrays) and at most one or two long dry-brush slits inside the thickest stroke (none in spots).
3. Canonical `viewBox`: `1448×1086` for `page` (`220×165 pt`, `6.58 u/pt`) and `sheet` (`176×132 pt`, `8.23 u/pt`); `1086×1086` for `spot` (`40×40 pt`, `27.15 u/pt`).
4. Build the still SVG (`styles/<set>/<kind>/<name>.svg`), play-once `motion.json` v1 (`loop: false`, starting and ending on the exact still, never whole-picture scale/fade/slide only), and matching `catalog.json` + `provenance.json` entries with `npm run quiet:build` (or `npm run quiet:build -- --set styles/<your-set>` for another set; add `--check` in CI).
5. Still SVGs use `<g id="ink" fill="currentColor">` and `fill-rule="evenodd"`, with no opaque white patches, `<script>`, `<image>`, `<text>`, or inline `on*` handlers.
6. Any links inside `styles/<set>/briefs/*.md` pointing outside `styles/` must use full GitHub URLs.

---

## 3B. Image-model route (vendor-independent)

See [IMAGE-PIPELINE.md](IMAGE-PIPELINE.md) for full details. Produce black-ink-on-pure-white PNGs with any tool (image model, scan, or hand drawing) and drop them in a local folder. No paid service or API key is ever started by default.

1. **Preview and inspect the assembled picture (no writes to the set):**

   ```sh
   npm run pipeline:image -- "an empty notifications page" --kind page --name no-notifications \
     --from ./raw-pngs --parts body.png,clapper.png,wave.png --joints center,top,bottom \
     [--work .local/pipeline/no-notifications]
   ```

   Defaults: `2x` enlarge, `1.8 px` Gaussian blur, threshold `132`, speckles under `24 px` dropped, deterministic Potrace. Pass `--work <dir>` to override the scratch directory (default: `.local/pipeline/<name>`). When `--from` holds a single PNG without `--parts`, it is auto-selected and written to `<work>/preview.svg` without `--choose`. Inspect `<work>/preview.svg` and copy its 12-character `previewHash`.

2. **Optionally author motion:** edit `.local/pipeline/no-notifications/parts-template.motion.json` (empty `tracks: {}` — the pipeline never invents fake motion) into a real cause-and-effect `motion.json` v1.

3. **Approve and register (second run changes zero bytes):**

   ```sh
   npm run pipeline:image -- "an empty notifications page" --kind page --name no-notifications \
     --from ./raw-pngs --parts body.png,clapper.png,wave.png --joints center,top,bottom \
     --preview-hash <12+ hex chars> --tool-kind image-model --reviewer <handle> --date 2026-12-31 \
     [--motion ./authored.motion.json] --approve
   ```

   (`--choose <file>` is required when a folder holds more than one candidate PNG without `--parts`.)

---

## 4. Check, review, and merge

```sh
# 1. Measure every registered picture strictly (also catches unregistered SVGs and forbidden tags)
npm run set:check -- quiet-ink --strict --style

# 2. Check paired interface icons (tail/tab side, repeated dots/lines, silhouette)
npm run set:icons -- quiet-ink --icons /path/to/open-icon-library/svg

# 3. Build a standalone HTML set sheet (and optional Chrome CDP PNG)
npm run set:sheet -- quiet-ink --icons /path/to/open-icon-library/svg --png

# 4. Record the integrity ledger and refresh package counts
npm run assets:record && npm run assets:verify
npm pack --dry-run --json   # update tools/entity.json counts.packedFiles if file count changed
node tools/aeo-gen.mjs && node tools/aeo-gen.mjs --check && node tools/aeo-audit.mjs

# 5. Run repository checks before opening a PR
npm test && npm run check:static && npm run scenes:build -- --check && npm run guide:check
```

Then verify by eye (a number is a guard, not taste):

- Flip between pages at real size (`220×165 pt`): nothing jumps.
- In a neutral page, light and dark (or in the interactive [set browser](../sets/index.html)): the heading is seen first.
- Run a **blind 2-second test** with at least 3 fresh viewers who have not read the brief (pass when `≥ 2/3` match a pre-registered rubric for *"What is this screen telling you?"* and *"What would you do next?"*). Publish verbatim answers, including misses.
- Fill out [`.github/PULL_REQUEST_TEMPLATE.md`](../.github/PULL_REQUEST_TEMPLATE.md) with your brief, sheet, motion strip, check table, and provenance.

---

## 5. Fresh-maker trial results

Timed trials of this guide from a single sentence alone (zero-context coding agents; **no human participant was tested in this session**). Gate: at least `2/3` pass visual review.

### Round 1 — 3/3 measured check, 1/3 visual review (gate not yet met)

| Trial | Kind & route | Time | Rounds | `set:check` | Visual review | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `maker-1-bookmarks` | `page` · program | `172.4 s` | 3 | PASS (`141.5 pt`, `13.1%`, `3.75 strk`) | PASS (weak) | Good solid ribbon anchor and hand-drawn book, but little happens. |
| `maker-2-inbox-spot` | `spot` · program | `136.8 s` | 2 | PASS (`34.0 pt`, `16.2%`, `2.25 strk`) | FAIL | Bare bookmark icon with a stray dash; no verb (also mismatched the `inbox-spot` label). |
| `maker-3-downloads` | `page` · image-pipeline (script-rendered PNG) | `184.5 s` | 2 | PASS (`143.0 pt`, `11.8%`, `4.00 strk`, `5.69 gap`) | FAIL | Floating arrow over a tray reads as a download icon and closely copies released reference `A10`. Input PNG came from a local script (`make-sketch.mjs`), so this tested tracing rather than an image model. |

### Round 2 — 3/3 measured check, 3/3 visual review (gate ≥ 2/3 met)

After adding the four subject checks in step 2 (and matching prompt lines in `npm run brief`), explicit single-PNG auto-selection, and `--work <dir>` docs, three new zero-context coding agents (Gemini models; **no human participant was tested in this session**) ran the exact three prompts from this guide alone:

| Trial | Kind & route | Time | Rounds | `set:check` | Visual review | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `r2-maker-1-bookmarks` | `page` · program (`compile()`) | `181.9 s` | 2 | PASS (`138.5 pt`, `10.4%`, `3.25 strk`) | **PASS** | Hand lowering a solid black ribbon bookmark into an open tilted book gutter; strong fude voice and clear action at 1x and 3x. |
| `r2-maker-2-bookmark-spot` | `spot` · program (`brush.mjs`) | `173.3 s` | 2 | PASS (`32.3 pt`, `22.0%`, `2.00 strk`) | **PASS** | Tilted open book with cloth ribbon draped over the bottom lip; tactile physical verb, clean at 40×40 (resolved Round 1's bare icon). |
| `r2-maker-3-downloads` | `page` · image-model (`image-generator` + `pipeline:image`) | `335.6 s` | 2 | PASS (`143.0 pt`, `13.8%`, `2.25 strk`, `1.55 gap`) | **PASS** | Hand pulling an empty desk drawer open by its solid black knob via a real image model + `pipeline:image` (`--threshold 155 --close 4`); original subject with zero arrow or A10-tray copy. |

All three makers converged in 2 rounds without human help (`npm run quiet:build` was wired after Round 2 so program-route makers no longer need to hunt for scene examples).
