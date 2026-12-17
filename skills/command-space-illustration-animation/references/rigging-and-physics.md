# Rigging, Occlusion, Physics & Filmstrip Review Reference

## 1. Engine primitives (`animation/engine/physics.mjs`)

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

Use `physicalSpring({ mass, stiffness, damping })` when deriving spring parameters directly from physical inertia.

### Progress-coupled arcs & motion helpers
- `spatialArc(dx, dy, { bow, progress, profile })`: Evaluates perpendicular bow strictly from `q = clamp01(progress(ms))` (`16 * q^2 * (1 - q)^2` by default for zero endpoint derivatives, or `Math.sin(Math.PI * q)` with `profile: "sine"`). Never leaks velocity at start/end.
- `poisedArc(dx, dy, { bow, at, within, spring })`: Convenience wrapper around `spatialArc` using `SPRINGS.poised`.
- `easedArc(dx, dy, { bow, at, dur, ease })`: Convenience wrapper around `spatialArc` using smooth eased progress.
- `hoist(to, { at, out, hold, back, easeOut, easeBack })`: Bounded rise → supported hold → smooth descent with zero underground overshoot. Use for supported lifts, **not** airborne flight.
- `ballisticArc({ height, at, flight })`: Parabolic gravity arc with zero suspended plateau for genuinely airborne bodies.
- `paperSettle(toDeg, { dragDeg, at, dur, spring })`: Single restrained air-drag resistance and calm settle without continuous artificial flutter.
- `frictionCushion({ peak, at, dur })`: Single friction-damped contact cushion (e.g., pencil catching on a door stile).
- `tickBreath({ dx, dy, rotate, at, dur, ease })`: Quiet radial breath for existing source ticks at steady opacity `1`.
- `strideBob(...)`: Smooth C1 raised-cosine vertical bob driven by eased horizontal progress (for figures whose feet are occluded; never use alone as a foot-locked walk).
- Geometry & constraint solvers: `rotatePt`, `xformPt`, `invXformPt`, `lerpPt`, `shortestAngleDeg`, `pinPoint`, `linkTracks`, `hingeAffine`, `twoBoneIK`.

---

## 2. Theme-neutral rigging & occlusion (`animation/engine/svg-rig.mjs`)

Every Ink stage exposes `{ svg, defs, uid, width, height, actors, extras, reveals, frames, layers }`.

- **Structural continuations vs narrative extras:**
  - `attachPaths` (on cuts/actors) and `rig.continuations` reconstruct edges hidden behind foreground objects at rest (`0.00%` frame-0 delta). These are **Rung 1**.
  - `rig.extras` are newly visible story marks (arrows, acoustic ticks, drawn lines) when existing parts alone cannot tell the story. These are **Rung 2**.
- **Shared occlusion API:**
  - `mountOccluder(stage, { name, targets, pivot, polygon, space })` mounts a `maskUnits="userSpaceOnUse"` luminance mask (`#ffffff` reveal / `#000000` conceal) on target layers or actor wrappers, returning `{ id, mover, poly }`.
  - `mountSelfArtMask(stage, actorName, { name, polygon })` masks *only* an actor's own artwork without hiding its skeletal children.
  - `mountDynamicClip(stage, actorName, { name })` attaches a dynamic polygon clip wrapper.
  - `extractIslandHole(stage, { actor, island, expectedBounds, pivot })` safely separates an interior even-odd hole (such as a bell clapper) only when its measured bounds match—never guessing a fallback subpath index.
- **Mask invariants:** Stage-scoped IDs; `maskUnits="userSpaceOnUse"`; never paint opaque white fills over artwork; wrap targets in untransformed holders when masking world-space moving actors; evaluate at `t = 0` synchronously.

---

## 3. Filmstrip & visual craft review checklist

Run `scripts/verify-animations.mjs` and inspect every filmstrip at **both** enlarged review scale and actual delivery size (`64 × 48` / `160 × 120` / `224 × 168` / `520 × 390`) in light and dark themes:

1. **Temporal distribution:** Check frame-to-frame change across `0% → 8% → 25% → 48% → 72% → 96%`. Reject animations that slam to 90% of travel by `8%` or sit frozen from `70%` to `96%`.
2. **Rig-zero & pre-rest fidelity:** Verify `seek(0)` matches rest (`0.00%`) and, for one-shots (`holds: false`), verify `seek(duration)` arrives seamlessly at rest before DOM swap.
3. **Contact & joint audit:** Trace hands on grips, shoes on floor, hinges on spines, and nib on ink across dense mid-frames. Zero floating, sliding, cracking, or ink-weight distortion.
4. **Polarity parity:** Toggle light and dark themes at mid-motion (`25%`, `48%`, `72%`) to catch any background bleed through hollow figures, cuffs, or pages.
5. **Interruption & reduced motion:** Hover, leave mid-flight, re-enter mid-reverse, change speed (`0.25×` / `0.5×` / `1×`), and toggle `prefers-reduced-motion: reduce` live—zero snaps, orphaned holds, or desynced masks.
