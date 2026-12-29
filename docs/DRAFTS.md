# Drafts (outside the published catalog)

> **Status: DRAFT — outside the published catalog.** None of the 10 scenes below is registered in `styles/ink-illustration/catalog.json`, `guide.json`, `provenance.json`, `src/ink-core.ts`, or shipped inside the npm package (`package.json#files` excludes `docs/`). They are preserved here strictly as evidence of the 10-subject fresh-author scale proof.

## Method & summary

Ten fresh isolated authors received only the public repository documentation ([CONTRIBUTING.md](../CONTRIBUTING.md), [GOLD Ink Grammar](../styles/ink-illustration/references/gold-ink-grammar.md), [MICRO-SPOTS.md](MICRO-SPOTS.md)) and a single one-line subject brief each (7 `compact`, 3 `micro-spot`), with no access to prior scene development history. Each author wrote a zero-import Scene Program Format v1 file (`<= 40` lines) and iterated against `compile`, `styleMeter`, `checkGeometry`, `checkMotion`, and visual renders.

- **Passed all code checks (`styleMeter`, `checkGeometry`, `checkMotion`, `inspect` = 0 issues):** **10 / 10**
- **Line count:** `33–40` lines each (`0` imports)
- **Compile time:** `118.9–334.1 ms` per scene
- **Wall time:** median **`490.36 s` (`8 min 10 s`)**, range `380.24–896.18 s` (under the 10-minute median target; 8 of 10 individually under 10 minutes)
- **Iteration rounds:** `3–4` rounds (median `3.5`)

![Draft gallery of all 10 scale-proof illustrations (Drafts — outside the published catalog)](drafts/scale-proof-10-gallery.png)

## Per-draft report (time, rounds, and failures)

| # | Status | Family | One-line brief | Lines | Compile | Wall time | Rounds | Draft SVG & source | Early-round failures resolved (and remaining notes) |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | --- | --- |
| 01 | `DRAFT` | `compact` | An invoice was sent. | 37 | 160.9 ms | 380.2 s | 3 | [SVG](drafts/draft-01-compact.svg) · [source](drafts/scenes/draft-01-compact.mjs) | Initial sleeve out-of-frame; R1 small-gap (`<20u`) at envelope V-lip and undeclared layer overlap; R2 pinched white-island under curled finger and `17.7u` inter-tick gap; R3 resolved all (`minGap 20.1u`, 4/4 range corners pass). |
| 02 | `DRAFT` | `compact` | Nothing is on the calendar today. | 40 | 172.6 ms | 620.9 s | 3 | [SVG](drafts/draft-02-compact.svg) · [source](drafts/scenes/draft-02-compact.mjs) | R1 failed `styleMeter` `p90/p98` (`141.5/143.7`) from a 140u solid header fill; R2 passed checks at 55 lines with a small top-right seam gap; R3 closed seam, trimmed to 40 lines, 4/4 range corners pass. *(Exceeded 600 s wall time by 20.9 s.)* |
| 03 | `DRAFT` | `compact` | A large file is on its way up. | 39 | 205.0 ms | 484.5 s | 3 | [SVG](drafts/draft-03-compact.svg) · [source](drafts/scenes/draft-03-compact.mjs) | R1 undeclared folder/hand/cord overlaps, 4 white-islands, `10.4u` ground gap, `p50=20.24`; R2 strap silhouette crossings, top-beam pinch, misaligned cord knot; R3 removed redundant strap silhouette and cleared all (`minGap 29.9u`). |
| 04 | `DRAFT` | `compact` | The storage is full. | 39 | 226.0 ms | 464.7 s | 4 | [SVG](drafts/draft-04-compact.svg) · [source](drafts/scenes/draft-04-compact.mjs) | R1 `p50=19.54`, white-island on `s1`, `17.9u` tick gap, 3 undeclared overlaps; R2 two paper-line clearance issues; R3 `6.8u` prose-to-box gap; R4 cleared all (`minGap 32.0u`, 8/8 range bounds pass). |
| 05 | `DRAFT` | `compact` | Thank you, we got your feedback. | 33 | 183.5 ms | 534.0 s | 4 | [SVG](drafts/draft-05-compact.svg) · [source](drafts/scenes/draft-05-compact.mjs) | R1–R3 `pinch-above` grip trapped a white-island pocket under the thumb against the curved speech bubble rim plus small-gap/margin errors; R4 switched to `hold-edge` grip and passed all (`minGap 20.0u`, 4/4 range corners pass). |
| 06 | `DRAFT` | `compact` | This folder is locked. | 37 | 334.1 ms | 896.2 s | 4 | [SVG](drafts/draft-06-compact.svg) · [source](drafts/scenes/draft-06-compact.mjs) | R1 lacked actor and collided padlock with centered folder label; R2–R3 mark spacing and `p50` (`20–21` when combining heavy `folder` + `padlock`); R4 rotated grip and balanced weights (`p50=18.79`, `minGap 25.4u`). *(Exceeded 600 s wall time by 296.2 s.)* |
| 07 | `DRAFT` | `compact` | Two versions of a page do not match. | 39 | 163.0 ms | 496.2 s | 3 | [SVG](drafts/draft-07-compact.svg) · [source](drafts/scenes/draft-07-compact.mjs) | R1 `p98=92.5` from oversized fills, hand frame-margin, white-island under `pinch-above`; R2 fixed `p98` and margins; R3 switched to `hold-edge` grip (`minGap 26.3u`, 4/4 range corners pass). |
| 08 | `DRAFT` | `micro-spot` | Pin this message. | 40 | 164.4 ms | 471.4 s | 4 | [SVG](drafts/draft-08-micro-spot.svg) · [source](drafts/scenes/draft-08-micro-spot.mjs) | R1 failed `p90/p98` from overly thick solid cap fill; R2 passed; R3 enlarged pushpin and hit `32.9u` tick-to-flange gap (`<34u`) + variant inner-bend pinch; R4 shifted ticks and softened flange (`minGap 59.7u`, 4/4 range corners pass). |
| 09 | `DRAFT` | `micro-spot` | Set a reminder. | 38 | 137.4 ms | 455.4 s | 3 | [SVG](drafts/draft-09-micro-spot.svg) · [source](drafts/scenes/draft-09-micro-spot.mjs) | R1 accent collision during clock hop + minor interior stem nubs; R2 passed at 41 lines; R3 trimmed to 38 lines, tuned `inkShare` into `12–22%`, widened `tickCluster` past `33.7u` gap (`minGap 42.6u`, 8/8 range corners pass). |
| 10 | `DRAFT` | `micro-spot` | Attach a file. | 37 | 118.9 ms | 544.1 s | 3 | [SVG](drafts/draft-10-micro-spot.svg) · [source](drafts/scenes/draft-10-micro-spot.mjs) | R1 failed `checkGeometry` `small-gap` (`30.95u`) at left tick; R2 cleared gap (`41.7u`) with minor wire seam step; R3 smoothed wire return (`minGap 42.9u`). *Note:* extreme upper-bound `clipTilt=38` range probe triggers `small-gap` at `marks`; tighten upper bound or nudge ticks if ever promoted. |

## Verification

Each draft file was compiled independently with `scripts/scene-compiler/compiler.mjs` and checked with `inspect()` (`checkGeometry`, `styleMeter`, `checkMotion`). Zero edits were made to the published catalog or `styles/`.
