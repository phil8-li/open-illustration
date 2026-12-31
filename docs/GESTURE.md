# Drawing with gesture pressure

Use `compile(program, { engine: 'gesture' })` in the scene compiler. This is an opt-in authoring tool, not an extra dependency in the player. Existing scene defaults are unchanged.

Start with one continuous route instead of several ruled edges. For example:

```js
const stroke = {
  name: 'return',
  d: 'M230 170 Q440 134 806 154 C827 468 843 539 852 776 Q700 806 269 842 Z',
  width: [14, 18, 19, 25, 23, 17],
  open: .055,
  contact: [.63],
  tooth: [.7],
};
```

- `width` is a single load or a profile in master units. The nib slows for curves and at `contact` fractions. Landing and lift lighten the line; the two sides carry pressure for different distances. The faster side dries first. A straight gesture stays straight unless you give it a `bow`. Renaming or reseeding doesn't change the resulting mark.
- `open` leaves the final fraction of a **closed centreline** undrawn. Put the seam where the eye can complete the shape. The final ink is always filled and closed. `tooth` takes small slits out of the dragged ink. Keep it away from contact points.
- `compile(program, { engine: 'gesture', breathingGap: { find: 22 } })` cuts 22 source units of transparent air around just the `find` layer in the `search` program. It uses the same silhouette for the still and the animated erase mask. Choose a distance above the family's minimum (compact 18, micro 34, canvas 7) to allow for curve fitting. Run `checkGeometry` on the result. Accent marks, weave patches and parts with `silhouette: false` never cut gaps. Use this option for separated overlaps, not parts that have to touch. A bending part needs matching hand-authored bend masks instead.

## What is measured

`node scripts/scene-compiler/measure-gold.mjs` regenerates [the readings](../scripts/scene-compiler/data/gold-stroke-measurements.json) directly from the seven reviewed vectors. Width quantiles and local change use the existing two-direction scan, suppressing narrow slits. Segment counts and slit ratios come from paired edge samples, not counts of original pen movements. Speed, order of strokes and nib forces are **inferred**, not measurements of an artist. Fit values are family medians. Canvas has no such sample and borrows compact ratios.

## Blind review

Run `node scripts/build-brush-blind-row.mjs --out .local/brush-row` in a checkout. Use an empty directory. Share **only** `blind/`. The two sheets have the same order; count 1–12 left to right in reading order. Both routes have four compact and two micro examples. Each subject appears only once; a judge cannot compare a rebuild to its traced twin. The compiler can reuse reviewed hand cuts; this is not a pure test of previously unseen silhouettes.

Ask two fresh judges independently to pick the six compiled examples. Keep their answers before opening `answer-key.json`. Count both correct labels, out of 12. The goal is at most eight correct for **each** judge. Use `--seed` with the key's seed to reproduce a row. Publish answers after judging even on a miss; a pass is about this sample, not proof of indistinguishability.

## Review record

Two fresh, independent automated judges per round saw the anonymous sheets without answer keys. Each selected six compiled pictures; scores count correct labels for both routes. No human votes are represented.

| Round | Evidence | Judge | Picked as compiled | Correct | Gate |
| --- | --- | --- | --- | ---: | --- |
| 1 | [1×](reviews/brush-1/row-1x.png) · [3×](reviews/brush-1/row-3x.png) · [answers](reviews/brush-1/answer-key.json) | A | 4, 5, 8, 9, 11, 12 | 12/12 | miss |
| 1 | same sheets | B | 4, 5, 8, 9, 11, 12 | 12/12 | miss |
| 2 | [1×](reviews/brush-2/row-1x.png) · [3×](reviews/brush-2/row-3x.png) · [answers](reviews/brush-2/answer-key.json) | C | 4, 7, 8, 9, 10, 11 | 8/12 | pass |
| 2 | same sheets | D | 1, 5, 6, 7, 10, 11 | 8/12 | pass |

Round 1 paired three subjects, making direct comparisons possible. Heavy knots in turns, even grooves and pointed ends gave the brush away. A separate reviewer familiar with the examples also scored 12/12; that vote is excluded. Round 2 used twelve different subjects, gentler corner pressure, less double taper and shorter, broken slits. The subject mix changed too, so these votes do not isolate the effect of pressure. These files preserve the exact review inputs, before a subsequent change to blend mismatched closed-stroke seams. A `--seed` rebuild with the final code keeps the order but is not byte-identical: the seam fix changes about 16 pixels across pictures 2 and 10 at 3×.
