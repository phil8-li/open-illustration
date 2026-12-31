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
- `compile(program, { engine: 'gesture', breathingGap: 8 })` cuts eight source units of clear air around nearer layers using the same silhouette for the still and the animated erase mask. Use it for separated overlaps, not parts that have to touch. A bending part needs matching hand-authored bend masks instead.

## What is measured

`node scripts/scene-compiler/measure-gold.mjs` regenerates [the readings](../scripts/scene-compiler/data/gold-stroke-measurements.json) directly from the seven reviewed vectors. Width quantiles and local change use the existing two-direction scan, suppressing narrow slits. Segment counts and slit ratios come from paired edge samples, not counts of original pen movements. Speed, order of strokes and nib forces are **inferred**, not measurements of an artist. Fit values are family medians. Canvas has no such sample and borrows compact ratios.

## Blind review

Run `node scripts/build-brush-blind-row.mjs --out .local/brush-row` in a checkout. Use an empty directory. Share **only** `blind/`. The two sheets have the same order; count 1–12 left to right in reading order. Both routes have four compact and two micro examples. Some are paired pressure studies of the same subject. The compiler can reuse reviewed hand cuts; this is not a pure test of previously unseen silhouettes.

Ask two fresh judges independently to pick the six compiled examples. Keep their answers before opening `answer-key.json`. Count both correct labels, out of 12. The goal is at most eight correct for **each** judge. Use `--seed` with the key's seed to reproduce a row. Publish answers after judging even on a miss; a pass is about this sample, not proof of indistinguishability.
