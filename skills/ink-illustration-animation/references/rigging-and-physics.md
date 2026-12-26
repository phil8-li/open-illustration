# Rigging, Occlusion, Physics & Film-Strip Review

## 1. Loop construction (`animation/engine/physics.mjs`)

`loopEnvelope`, `loopBeat`, `multiBeat`, `loopArc`, `loopPendulum` and `loopWave` are exactly `0` at both ends. Their options and defaults are in the [loop primitives table](../../open-illustration/references/part-b-illustration-animation.md#loop-primitives-animationenginephysicsmjs). How to use them in a rig:

| Task | Construction |
| --- | --- |
| A breath, a load, a drive and a nod on one joint | One `multiBeat` with a beat for each |
| A hand that travels out and home | `loopArc` with `returnBow` and `easeOut: "cinematic"` |
| A child that trails its parent | `jointLag(parentTrack, { lag, gain })`. It lands `lag` ms later |
| Bell, pan or cord after an impulse | `loopPendulum`, with `at` on the impulse |
| Slack cord, sleeve, hanging sheet | `loopWave` with a small `amp`, or a wave times `loopEnvelope` |
| Two states with a stay between them | `sum(settle(a, { at: t1 }), settle(-a, { at: t2 }))`, both finished before the end |
| A line that is drawn, or a mask that opens | `ctx.tween` or a reveal whose value at `duration` equals its value at `0` |
| Falling grains or drops | Whole islands that fall while they are hidden or visible for a reason, and are back in place, unseen, before the end |

**Seam traps**
- `loopBeat` and `loopArc` with the default `easeOut: "soft"` start with a jump in speed. That suits a sharp cue in the middle of the film, not a start near `0`.
- `settle`, `poisedArc`, `easedArc`, `paperSettle`, `followThrough` and `tickBreath` stop away from rest. Pair them or window them.
- `delay + duration` beyond the story's `duration` makes the whole run longer, and every other part waits at the seam.
- The test compares only the first and last frame of `ctx.track`. Speed, masks, tweens, reveals and extras are yours to check.

---

## 2. Springs, arcs and contacts

### Editorial material spring presets (`SPRINGS`)
| Preset | `freq` | `zeta` | Physical use |
| --- | ---: | ---: | --- |
| `SPRINGS.wood` | `1.00` | `0.93` | Heavy doors, architectural panels, grounded props (zero rebound) |
| `SPRINGS.poised` | `1.05` | `0.92` | Calm editorial hand lifts, card/folder presentation holds |
| `SPRINGS.paperCalm` | `1.35` | `0.86` | Lightweight sheets, cards, brochure corners with single air settle |
| `SPRINGS.soft` | `1.45` | `0.86` | Canvas figures, calm body lean |
| `SPRINGS.critical` | `1.50` | `1.00` | True critical damping (strictly zero overshoot) |
| `SPRINGS.wrist` | `1.55` | `0.88` | Delayed wrist/cuff articulation, lifted nib settle |
| `SPRINGS.gentle` | `1.80` | `0.78` | Standard doors, folders, poised travel |
| `SPRINGS.home` | `1.90` | `0.92` | Near-critical return to exact rest |
| `SPRINGS.tactile` | `2.25` | `0.72` | Crisp hand-prop manipulation |
| `SPRINGS.brisk` | `2.90` | `0.64` | Keys, locks, mechanical detents |
| `SPRINGS.bell` | `3.00` | `0.44` | Bells, clappers, silk ribbons |

Use `physicalSpring({ mass, stiffness, damping })` to derive a spring from physical inertia.

### Motion helpers
- `spatialArc(dx, dy, { bow, progress, profile })`: bow from `q = clamp01(progress(ms))` as `16 * q^2 * (1 - q)^2`, or `Math.sin(Math.PI * q)` with `profile: "sine"`.
- `poisedArc(dx, dy, { bow, at, within, spring })` and `easedArc(dx, dy, { bow, at, dur, ease })`: one-way arcs.
- `hoist(to, { at, out, hold, back, easeOut, easeBack })`: supported lift, hold and descent. Not for things in the air.
- `ballisticArc({ height, at, flight })`: gravity arc without a pause at the top.
- `paperSettle(toDeg, { dragDeg, at, dur, spring })`: one air-drag settle.
- `frictionCushion({ peak, at, dur })`: one damped contact, for example a pencil that catches on a door.
- `tickBreath({ dx, dy, rotate, at, dur, ease })`: moves existing ticks at full opacity.
- `strideBob(...)`: vertical bob for figures whose feet are hidden. Never a substitute for locked feet.
- Geometry: `rotatePt`, `xformPt`, `invXformPt`, `lerpPt`, `shortestAngleDeg`, `pinPoint`, `linkTracks`, `hingeAffine`, `twoBoneIK`.

---

## 3. Theme-neutral rigging & occlusion (`animation/engine/svg-rig.mjs`)

Every Ink stage exposes `{ svg, defs, uid, width, height, actors, extras, reveals, frames, layers }`.

- **Actors and cuts:** claim whole islands in `rig.actors`. Cut with `rig.cuts` (`polygon`, `baseExcludePolygon`, `includeIslands`, `slotClip`, `attachPaths`) only where ink crosses a joint. Keep each dry-brush fleck and each inner gap with its stroke.
- **Pivots:** whole numbers, and `rig.basePivot: [0, 0]` when the base is still. Half units change the raster and show as shimmer at the seam.
- **Continuations and extras:** `attachPaths` and `rig.continuations` rebuild edges that are hidden at rest (rung 1). `rig.extras` are new visible marks (rung 2). In a loop, an extra must appear and disappear for a reason, inside the film.
- **Occlusion helpers:**
  - `mountOccluder(stage, { name, targets, pivot, polygon, space })` masks layers or actors (`#ffffff` shows, `#000000` hides) and returns `{ id, mover, poly }`.
  - `mountSelfArtMask(stage, actorName, { name, polygon })` masks only an actor's own art, not its children.
  - `mountDynamicClip(stage, actorName, { name })` adds a moving polygon clip.
  - `extractIslandHole(stage, { actor, island, expectedBounds, pivot })` separates an inner hole, such as a bell clapper, only if its bounds match.
- **Masks:** stage-scoped IDs, `maskUnits="userSpaceOnUse"`, no white fills over art, an untransformed holder for a mask in world space, and the same state at `0` and at `duration`.

---

## 4. Film-strip & visual craft review

Run `scripts/verify-animations.mjs`. Look at the strips enlarged and at delivery size (`64 × 48`, `160 × 120`, `224 × 168`, `520 × 390`), light and dark.

1. **Story:** can you name three acts from the strip without the title? The five sampled moments (`8 / 25 / 48 / 72 / 96%`) are not enough for a film of several seconds, so step through every beat and every `250 ms` with `window.__OPEN_ILLUS_LAB__.seek(key, ms)` in `animation/lab.html`.
2. **Seam:** `seek(key, 0)` and `seek(key, duration)` both equal the static picture (`0.00%`). Watch three turns at `1×` and `0.25×`: no pop, snap, shimmer or freeze.
3. **Rewind:** compare Act III with Act II backwards. Path, order and timing differ.
4. **Rhythm:** beats have different lengths, and there is a hold after the discovery. No long dead tail.
5. **Contacts and ink:** follow grips, shoes, hinges and nibs through the dense frames. No float, slip or crack, and the same line weight everywhere.
6. **Polarity:** change the theme in the middle of each act. No ground shows through hollow shapes.
7. **Exits:** leave in the first `750 ms` (plays back), in the middle (plays on fast) and in the last `900 ms` (plays on). Come back before it rests. Click, leave, click again.
8. **Reduced motion:** switch it on during playback. The static picture is there at once.
