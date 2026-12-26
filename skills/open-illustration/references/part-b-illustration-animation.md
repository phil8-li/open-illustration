# Part B — Illustration Animation & Editorial Motion Guide

Animate the **meaning, physical weight, and causal clarity** of an illustration — never its bounding box and never for idle decoration. The static drawing is the authoritative source of truth; motion must deepen comprehension while preserving brush-pen weight, silhouette economy, dry-brush tooth, negative space, and light/dark themeability.

---

## 1. Editorial Motion Philosophy — "Clarify, Never Decorate"

Distilling Anthropic's dignified stillness and Sutter Health Scout's anxiety-lowering deceleration into Open Illustration yields one binding rule: **stillness is the default state, and every moving pixel must earn its motion.**

### The "Clarify, Never Decorate" Gate
Before assigning a track to any actor, pass all three questions:
1. **Causal clarity:** Does this motion show *what happens first* and *what it physically causes next* (state opening, stroke being drawn, balance settling to equilibrium)?
2. **Removal test:** If this actor stayed stationary, would the verb become less clear or less physically truthful?
3. **Stillness test:** Does the motion settle cleanly into composed stillness without lingering loops, ambient bobbing, or competing accents that distract from adjacent UI text?

If an actor fails any question, **leave it stationary** as part of `base`. Stationary anchors are what make focal motion legible at `64 × 48` and `160 × 120`.

### Hard Motion Bans
- **Zero idle loops:** Never keep illustrations perpetually breathing, floating, pulsing, or bobbing at rest or after arrival. A story with `loop: true` repeats only while a pointer or a click keeps it, tells its whole action in each turn, and starts and ends at the exact rest pose.
- **Zero uniform or squash ink scaling:** Potrace paths are filled ink outlines; `scale(1.08)` or `scaleX(1.06) scaleY(0.92)` thickens strokes, warps dry-brush grain, and breaks the family voice.
- **Zero meaning-reversing anticipation:** Never push a card deeper into a tray before lifting it, close a folder lid before opening it, or erase an existing ink mark on a `holds: false` return.
- **Zero decorative accent spam:** Never trigger three simultaneous unrelated accents (ticks + floating sparks + bouncing props) or drop ink opacity into flickering pulses.

---

## 2. Three Motion Restraint Tiers Reconciled with Disney 12 Principles

A scalable design system cannot apply full theatrical cartoon choreography to every editorial spot. Open Illustration calibrates Disney's 12 principles through **three restraint tiers** matched to optical family and tonal register:

- **Budget *visible actions*, not raw rig nodes:** An articulated editorial skeletal chain (for example, `torso → shoulder → forearm → hand/pen` executing one calm writing sweep across a manuscript sheet) counts as **1 primary visible action**, even if it uses 4–6 anatomical rig nodes to preserve solid drawing and natural arcs. Unaccented articulated editorial chains belong cleanly in **Tier 2** — never force a quiet editorial figure into theatrical Tier 3 just because its arm has real joints.
- **Intersect Tier & Format duration budgets:** Every story's effective duration MUST lie inside **`Tier budget ∩ Format budget`** (`micro-spot` `900–1300 ms`, `compact` `1100–1800 ms`, `canvas` `1400–2200 ms`). In particular, a **Tier 3 `compact`** scene caps at **`1800 ms`**, not `2200 ms`.

| Restraint Tier | Best Fit (Family & Register) | Visible Action Budget | Tier ∩ Format Duration | Default Springs | Disney Principles Emphasized | Principles Intentionally Omitted / Restrained |
| --- | --- | --- | --- | --- | --- | --- |
| **Tier 1 — Whisper / Micro-Poise** | `micro-spot` (`64 × 48`), sparse object vignettes, solemn status marks | **1 primary visible action** (+ at most 1 quiet micro-settle) | `micro-spot`: `900–1300 ms`<br>`compact`: `1100–1300 ms` | `SPRINGS.poised`, `SPRINGS.paperCalm`, `SPRINGS.critical`, `SPRINGS.home` | Staging, Slow In/Out, Arcs, Timing, Solid Drawing, Appeal (poised stillness) | Omit multi-beat anticipation, full-body squash/stretch, head nods, and multi-cluster ticks. |
| **Tier 2 — Editorial Focal Beat** *(Default)* | Most `compact` scenes (`160 × 120`–`400 × 300`), tactile object vignettes, formal/legal instruments, poised editorial craft (**including unaccented articulated chains**) | **1 primary causal action chain + at most 1 restrained secondary settle / lagged follower** (zero competing accents) | `compact`: `1100–1650 ms`<br>`canvas` (quiet focal beat): `1400–1800 ms` | `SPRINGS.wood`, `SPRINGS.poised`, `SPRINGS.paperCalm`, `SPRINGS.wrist`, `SPRINGS.tactile` | Staging, Pose-to-Pose, Overlapping Action (`55–120 ms` joint/follower stagger), Slow In/Out, Arcs, restrained Secondary Action (max 1 lagged follower), Timing, Solid Drawing, Appeal | Anticipation limited strictly to a brief causal cue or subtle weight load; zero cartoon bounce; zero competing accents; zero tick clusters in formal/editorial registers. |
| **Tier 3 — Character Choreography** | Expressive full-body `compact` figures & `canvas` rooms (`400 × 300`–`520 × 390`) in casual or collaborative registers | **1 primary multi-beat performance + 1–2 coordinated secondary physical responses** (full-body weight transfer & expressive staging) | `compact`: **`1400–1800 ms`**<br>`canvas`: `1400–2200 ms` | Full material palette (`soft`, `poised`, `wrist`, `paperCalm`, `wood`, `bell` for silk/chimes) | All applicable principles — including **articulated joint** Squash & Stretch (knee/hip/elbow/toe-roll), grounded weight transfer, staggered follow-through (`55–140 ms`), and Straight-Ahead secondary physics | Still forbids rubbery ink scaling, `skewX` leg shear (legacy `first-project.mjs` anti-pattern), meaning-reversing anticipation, and idle post-settle loops. |

> **Legacy anti-pattern warning:** Do **not** treat legacy `first-project.mjs` (586 lines, 8 hand-measured polygon cuts, 4 theatrical beats, and `skewX` leg shear) as a template for calm editorial scenes. Prefer clean whole-island rigs and the lowest Restraint Tier that clearly expresses the verb.

### Disney 12 Principles — Enforceable Editorial Ink Adaptation

| # | Principle | Editorial Ink Rule (Do) | Reject (Do Not) |
| --- | --- | --- | --- |
| **1** | **Squash & Stretch** | Compress/extend posture strictly through **articulated joints** (knee bend, hip drop, elbow fold, wrist tilt, toe roll). Reserve `scaleX` `0.84–1.0` or `hingeAffine` solely for 3D foreshortening of flat hinged doors, covers, or pages. | Uniform/rubbery scaling on Potrace ink paths; `skewX` shearing of a rigid lower-body slab instead of knee articulation. |
| **2** | **Anticipation** | Prepare in supporting joints (subtle weight shift, grip settle) or a causal cue (bell chime, pen lift to stroke start). | Reversing the primary objective (dipping a card deeper before lifting; closing a lid before opening). |
| **3** | **Staging** | One focal action, one clear eye path, strong stationary anchors (`base`) so movement reads at `64 × 48` and `160 × 120`. | Moving the entire frame at once or running two unrelated visual performances simultaneously. |
| **4** | **Pose-to-Pose + Straight Ahead** | Author **Rest (0%) → Cue/Load (0–15%) → Drive Extreme (15–65%) → Calm Closure (55–95%)** first, then layer continuous physics (paper air drag, ribbon decay, pan inertia). | Driving every actor from one blind spring or bringing connected joints to a dead halt between beats. |
| **5** | **Follow-Through & Overlapping Action** | Nest skeletal chains via `parent: "<actor>"` and stagger peaks **55–140 ms** (`jointLag`, `followThrough`). | Locking hand, wrist, cuff, and prop to the exact same millisecond peak. |
| **6** | **Slow In & Slow Out** | Match acceleration/deceleration to physical mass and inertia; carry velocity cleanly through mid-travel. | Linear mechanical slides, identical ease-out on every material, or slamming to 90% travel by 8% of the clock. |
| **7** | **Arcs** | Move hands, tools, cards, and limbs along progress-coupled spatial arcs (`spatialArc`, `poisedArc`, `easedArc`) or exact rotational joints. | Straight-line robotic hand translations or linear-clock bow offsets that hook sideways near rest. |
| **8** | **Secondary Action** | At most **one** physically motivated secondary response per beat (Tier 3 may stage two coordinated responses across separate beats): e.g., a single lagged sticky flag, subtle tray relief cushion, quiet paper corner settle, or restrained ticks at steady opacity `1` in casual scenes. | Three simultaneous competing accents, ticks out-traveling the hero, or flickering opacity drops. |
| **9** | **Timing** | Differentiate heavy plinths/wood, human effort, crisp paper, brass inertia, and silk ribbons via material-calibrated `SPRINGS`. | Burning the final 25–30% of the clock on an imperceptible dead spring tail; mislabeling `ζ < 1.0` as "critically damped." |
| **10** | **Exaggeration** | Push **meaningful silhouette delta** (opening angle, tilt legibility, clear separation) so the verb reads effortlessly at actual delivery size. | Inflating cartoon bounce, excessive overshoot, or tick scatter to hit an arbitrary pixel-delta target. |
| **11** | **Solid Drawing** | Maintain constant ink weight, exact contact locks, seam-free continuations, and opaque hollow-interior occlusion on light and dark grounds. | Skating feet, nib-to-ink drift, pan hooks detaching from beam tips, white cracks, or dark-mode bleed. |
| **12** | **Appeal** | Asymmetric human timing, calm intentional gaze, balanced equilibrium, and **complete poised stillness** on arrival. | Nervous trembling holds, mirror-twin robotics, or frantic energy that degrades static composure. |

---

## 3. Authoritative Single Story Clock & Runtime Invariants (`animation/engine/player.mjs`)

Every story exports an ES module (`export default { key, style, name, id, title, src, format, rung, rungWhy, means, says, trigger, holds, duration, reducedMotion, beats, rig, animate(stage, ctx) }`) verified against `animation/engine/README.md` and `test/animation.test.mjs`.

1. **Single authoritative timeline (`IllustrationRun.renderAt(ms)`):**
   Every WAAPI transform (`ctx.track` / `ctx.waapi`, kept paused and driven via `anim.currentTime = t`), progressive brush reveal (`ctx.sweepReveal`), dash stroke (`ctx.drawExtra`), and custom SVG attribute/mask/clip callback (`ctx.tween`) evaluates synchronously from the same `currentTime` in `[0, duration]`. This guarantees zero phase drift across forward playback, `1.4×` reversal (`LEAVE_RATE = 1.4`), mid-reverse `resumeForward()`, live speed scaling (`0.25×`–`1×`), deterministic `seek(ms)`, and main-thread frame stalls.
2. **Exact `0.00%` rest identity & pristine static fallback:**
   At rest, the untouched static SVG sits in the DOM (`slot._oiStaticNode`) with zero wrapper `<g>` nodes or transforms. `seek(0)` must match the static master at `0.00%` pixel delta.
3. **One-shot (`holds: false`) vs. Held (`holds: true`) state contract:**
   - **One-shot (`holds: false`):** Hold a brief supported climax breath (`~220–320 ms`), then bring terminal velocity smoothly to **exact `translate(0px, 0px) rotate(0deg)` before `95–96%`** using C2 quintic feathering (e.g., `smoother`) *before* static DOM restoration (`sampleKeyframes` also clamps the final `24 ms` tail to `durationMs`). Leaving tiny non-zero terminal transforms (`0.02°` / `0.1 u`) near `96%` keeps GPU compositor layers active and causes visible raster shimmer on swap.
   - **Opening ink-intact & ink-permanence rule for `holds: false` re-trace stories:** When a one-shot traces an existing static mark (e.g., an underline or shorthand stroke already inked at rest), **keep the resting stroke `100%` intact during the opening wrist lift/reposition** (never erase it at `t = 10–90 ms`, which creates an abrupt blank hole on the `8%` frame). Reset/re-ink cleanly *only* right as the nib touches down at the stroke start, drive both nib contact and reveal from one shared progress function, and lift the tool cleanly off the page to return so ink stays `100%` permanent through lift-off and rest.
   - **Held (`holds: true`):** Pause cleanly in the open/active climax state on arrival, reverse smoothly at `1.4×` on pointer leave, resume forward smoothly if re-hovered mid-reverse, and schedule click-replay release (`CLICK_HOLD_AFTER_MS = 700`) strictly on `onHeld` arrival (never from a wall-clock timeout that drifts at `0.25×`).
4. **Hover intent, async safety & live reduced motion:**
   - Pointer hover waits `INTENT_MS = 50` ms before building a stage and **never** triggers on touch (`pointerType === "touch"`). A click or a tap starts the scene, and the next one brings it to rest.
   - Early pointer leave invalidates in-flight async builds (`pendingBuilds` token check) so a hover stage never strands open.
   - Live `prefers-reduced-motion: reduce` subscription immediately stops all active runs (`stopAll()`) and restores static artwork.
5. **Format duration budgets:**
   - `micro-spot`: `900–1300 ms`
   - `compact`: `1100–1800 ms`
   - `canvas`: `1400–2200 ms`
   - `loop: true`, any format: up to `8000 ms`
   *(Test harness hard envelope: `400–8000 ms`; stay inside the tighter format budgets above.)*

---

## 4. Material-Calibrated `SPRINGS`, Damping Rigor & Progress-Coupled C1 Kinematics (`animation/engine/physics.mjs`)

### Editorial Material Spring Presets (`SPRINGS`)

| Preset | `freq` (Hz) | `zeta` (ζ) | Damping Class | Physical Material / Editorial Use |
| --- | ---: | ---: | --- | --- |
| `SPRINGS.wood` | `1.00` | `0.93` | Near-critical / highly damped | Heavy doors, architectural plinths, grounded furniture (zero rebound) |
| `SPRINGS.poised` | `1.05` | `0.92` | Near-critical / highly damped | Calm editorial lifts, card/folder presentation holds, measured poise |
| `SPRINGS.paperCalm` | `1.35` | `0.86` | Near-critical / highly damped | Lightweight sheets, manuscript corners, sticky flags (one soft air settle) |
| `SPRINGS.soft` | `1.45` | `0.86` | Near-critical / highly damped | Canvas figures, dignified body lean, balanced weight shift |
| `SPRINGS.critical` | `1.50` | `1.00` | **Critically damped** *(strict)* | Mathematically zero overshoot; formal lock-in or strict equilibrium |
| `SPRINGS.wrist` | `1.55` | `0.88` | Near-critical / highly damped | Delayed wrist/cuff articulation, lifted pen nib settle |
| `SPRINGS.gentle` | `1.80` | `0.78` | Lightly underdamped | Standard hinged covers, poised tool travel with subtle cushion |
| `SPRINGS.home` | `1.90` | `0.92` | Near-critical / highly damped | Clean return to exact rest with zero rebound |
| `SPRINGS.tactile` | `2.25` | `0.72` | Underdamped tactile | Crisp hand-prop manipulation, nimble pen/page adjustment |
| `SPRINGS.brisk` | `2.90` | `0.64` | Crisp underdamped | Keys, locks, mechanical detents, agile short clicks |
| `SPRINGS.bell` | `3.00` | `0.44` | Resonant underdamped | Hanging bells, clappers, silk ribbons, brass balance oscillation (cap to 1–2 diminishing cycles) |

- Use `physicalSpring({ mass, stiffness, damping })` when deriving `{ freq, zeta }` directly from inertia.
- **Strict damping terminology:** Reserve **"critically damped"** strictly for `ζ === 1.0` (`SPRINGS.critical`). Describe `ζ = 0.86–0.96` (`wood`, `poised`, `paperCalm`, `soft`, `wrist`, `home`) as **near-critical** or **highly damped**. Never call an underdamped spring (`ζ < 1.0`) critically damped in docs, beats, or reviews.
- Built-in easings (`EASES`): `linear`, `out`, `outSoft`, `inOut`, `soft`, `draw` (steady pen speed tapering cleanly at stroke end), `cinematic` (C2 quintic `smoother`).

### Progress-Coupled C1 Arcs & Kinematic Helpers
- **Progress-coupled C1 arcs & distributed glide cadence:**
  - `spatialArc`, `poisedArc`, `easedArc`, and `arc` compute perpendicular bow strictly from `q = clamp01(progress(ms))` using `16 * q^2 * (1 - q)^2` by default (zero start/end velocity derivatives even if a spring overshoots past `1`). Never pair a spring progress curve with a linear-time sine bow, which causes endpoint velocity hooks and late sideways drift.
  - **Eliminating `72%–96%` plateaus (measured drafting / travel cadence):** Exponential ease-out curves and early-peaking springs finish ~98% of travel by `72%`, leaving a visually dead ~350 ms plateau across `72%–96%`. For sustained writing sweeps, slides, or deliberate glides (`holds: true` or primary travel phases), shape progress with a **3-phase C1 cruise profile** (brief cosine ramp-in `[0, a]` → steady editorial cruise `[a, 1-b]` → zero-terminal-velocity cosine slow-out `[1-b, 1]`, targeting **`~80–84%` completion at `72%` of that sustained travel window — or `72%` of total duration for full-timeline `holds: true` sweeps — and `100%` poised arrival at `95–96%`**) synchronized across torso, head gaze, articulated limb chain, and dynamic stroke clip.
- **Vertical & gravity curves:** Use `hoist` for supported lifts (bounded rise → hold → descent, zero underground overshoot); use `ballisticArc` for genuinely airborne arcs (instantaneous apex, zero floating plateau); use `strideBob` (C1 raised-cosine) *only* for occluded-foot figures, never as a substitute for locked visible feet.
- **Editorial secondary & settle helpers:** Prefer `paperSettle` (one calm air-drag settle) over fluttery `paperDrag`; use `frictionCushion` for single contact landings, `tickBreath` (steady opacity `1`) over flickering `tickPulse`, `calmTurn` for dials/keys, `pathTrack` for waypoint nib trajectories, `swing` for decaying pendulums/balances, and `jointLag` / `followThrough` for causal parent-child lag.
- **2D Contact, Constraint & Mechanical Attachment Solvers:**
  - `pinPoint({ restPt, pivot, rotAt, targetAt })` — locks planted heels/shoes to the floor or hands to stationary grips under rotation (`0.000 px` slip).
  - `linkTracks({ A0, B0, weight }, evalA, evalB)` — rigid bridge tracking two moving world endpoints.
  - `hingeAffine({ hingeL, hingeR, gripRest }, gripWorld)` — exact `rotate * skewX * scale(sx, sy)` pinning two spine endpoints (`0.000 px` spine drift) for 3D hinged covers/doors.
  - `twoBoneIK({ root, target, upperLen, lowerLen, bend })` — analytic 2-bone IK for articulated knees and elbows.
  - Transform math: `rotatePt`, `xformPt`, `invXformPt`, `lerpPt`, `shortestAngleDeg`.
- **Mechanical & Tool Coupling Invariants (high-value craft checks):**
  - **Suspended balance pans:** Parent each pan assembly at the **moving beam endpoint** (or solve endpoint world position via `rotatePt` / `xformPt`) and counter-rotate `-beamRot` at that exact pivot so hanging pans remain strictly plumb vertical with zero drift off the beam hook; keep the central pointer needle fixed rigidly to the beam against a stationary fulcrum index.
  - **Writing & drawing reveals:** Couple `sweepReveal` or `drawExtra` / dynamic clip progress mathematically to the **exact moving nib tip position** from one shared progress function (not loosely to the wrist or forearm pivot) so ink appears strictly beneath the contact point with `0.0 px` drift; in `holds: false` re-traces, keep resting ink intact through the opening lift and reset only right at touchdown.

---

## 5. Theme-Neutral Occlusion & Seam-Safe Rigging (`animation/engine/svg-rig.mjs`)

1. **Inspect topology first — never guess IDs or coordinates:** Always read `styles/<style>/animation/topology/<name>.json` and measure exact landmarks from the SVG before authoring `rig`.
2. **ViewBox pivot architecture & anti-shimmer integer rule (`wrapPivot`):** Every actor wraps in `<g transform="translate(px,py)"><g data-mover="name" style="transform-origin:0px 0px"><g transform="translate(-px,-py)">`, guaranteeing exact SVG coordinate pivoting at every rendered size (`64 px` to `520 px`).
   - **Stationary `basePivot: [0, 0]` & integer pivots:** Whenever `base` stays stationary, set **`rig.basePivot: [0, 0]`** so `wrapPivot` omits translate wrappers on untouched static geometry, and **snap all rig pivots to exact integer coordinates** (never `.5` half-integer pivots, which trigger Chromium subpixel translate rasterization and ~20% spurious edge diff against pristine static rest).
3. **Whole-island actors first (`rig.actors`), minimal `rig.cuts`:**
   - Claim clean islands via `rig.actors` whenever Part A's animation-ready separation makes them discrete.
   - Use `rig.cuts` (`fromIsland`, `polygon`, `baseExcludePolygon`, `includeIslands`, `slotClip`, `attachPaths`) only where ink genuinely crosses a joint or stationary lip.
4. **Rung discipline:**
   - **Rung 1 (Preferred):** Act with existing topology + rest-hidden structural continuations (`attachPaths` on actors/cuts or `rig.continuations` tucked behind stationary `slotClip` lips) that stay invisible at `t = 0` (`0.00%` rest delta) and seal uncovered seams during motion.
   - **Rung 2 (Opt-in):** Visible `rig.extras` (newly drawn stroke, minimal cue) *only* when existing artwork genuinely cannot carry the verb; document `rungWhy`.
   - **Rung 3:** Dedicated draw-on storytelling when the verb is calligraphic creation itself.
5. **Theme-neutral `userSpaceOnUse` luminance `<mask>` occlusion:**
   - **Never** paint opaque white fills or knockout polygons over artwork (breaks dark mode immediately).
   - Use `createUserSpaceMask`, `mountOccluder(stage, { name, targets, pivot, polygon })`, `mountSelfArtMask(stage, actorName, ...)` (masks an actor's own artwork without clipping its skeletal children), and `mountDynamicClip`. Masks use `#ffffff` reveal and `#000000` conceal in stage-scoped `maskUnits="userSpaceOnUse"` coordinates and evaluate synchronously at `t = 0`.
   - Use `extractIslandHole(stage, { actor, island, expectedBounds, minSize, pivot })` for interior even-odd holes (e.g., bell clappers) — it validates measured bounds and refuses to guess a fallback subpath index.
6. **Preflight rig validation:** Every Ink story must pass `validateRig(story, topology)` (zero duplicate actor names, valid island IDs, existing parents, acyclic parent graph).

---

## 6. Authoring, Verification & Filmstrip Craft Rejection

### Standard Build & Verification Sequence
1. **Write a 5-line Motion Brief first:** (1) Concrete verb & causal chain, (2) Restraint Tier (`1` / `2` / `3`) + visible action count, (3) Stationary anchors (`base`), (4) Material spring class per actor + `holds` boolean, (5) Effective `Tier ∩ Format` duration budget.
2. **Ensure catalog registration & topology exist:** Confirm the asset is registered in `styles/<style>/catalog.json` before running `node scripts/analyze-ink-topology.mjs` (the analyzer enumerates `catalog.json`).
3. **Rebuild animation manifests and run unit & topology tests:**
   ```sh
   node scripts/build-animation-manifests.mjs
   npm test
   ```
   *(Inventory counts in `test/animation.test.mjs` and `scripts/build-animation-manifests.mjs` derive dynamically from `catalog.json` and archive folders; keep human-facing gallery/doc totals in `index.html` and `README.md` updated when adding scenes.)*
4. **Start a local HTTP server before running Playwright verification:**
   `scripts/verify-animations.mjs` connects to a running server (default `--url http://127.0.0.1:8095`):
   ```sh
   python3 -m http.server 8095 --bind 127.0.0.1
   ```
5. **Run the right verification mode (and understand what each mode actually checks):**
   - **Targeted labeled filmstrip capture (`--mode pilot`):**
     ```sh
     node scripts/verify-animations.mjs --mode pilot --keys ink/<name> --out .local/filmstrips/check
     ```
     Captures **labeled** 7-frame filmstrips (light + dark when `keys.length <= 5`) and automated frame checks (`maxDelta` `20%–215%`, `minSilhouetteRatio >= 52%`, restored static delta `<= 0.5%`) — it **skips `npm test` and skips `verifyLiveIndex`**.
   - **Full live verification (`--mode live`):**
     ```sh
     node scripts/verify-animations.mjs --mode live --out .local/filmstrips/live
     ```
     Runs `npm test`, captures all stories in light + dark, AND runs `verifyLiveIndex` (desktop `1440 × 900` real hover, dark theme toggle, live `prefers-reduced-motion: reduce`, and mobile `390 × 844` overflow checks). Pass `--url http://127.0.0.1:<port>` if using a non-default port.
6. **Mandatory separate endpoint identity check (NOT covered by `verify-animations.mjs`):**
   `verify-animations.mjs` samples **static rest → rigged `8% / 25% / 48% / 72% / 96%` → restored static (`lab.seek(key, "rest")`)**, and its `PASS` threshold tolerates up to `0.5%` restored delta (`minSil >= 52%`). Furthermore, for **held stories (`holds: true`)**, that 7th strip frame (`settled`) is a **hard static reset**, *not* the animated `1.4×` pointer-leave reversal (verify `1.4×` reversal live). Always run a separate endpoint comparison via `window.__OPEN_ILLUS_LAB__.seek(...)` or the Story Inspector:
   - `lab.seek(key, 0)` vs. static rest = **`0.00%` pixel delta** (catches misaligned continuations, cuts, or masks at frame zero).
   - For one-shots (`holds: false`), `lab.seek(key, story.duration)` vs. static rest = **`0.00%` pixel delta** (guarantees zero visual pop before the static SVG swaps back in).
7. **Visual, live & blind-strip hygiene:**
   - Inspect light + dark filmstrips AND live playback on `index.html` / `animation/lab.html` at `1×`, `0.5×`, and `0.25×` in **Actual size** and **Compare polarity**. Test mid-flight hover leave, mid-reverse re-entry, and live `prefers-reduced-motion: reduce` toggle.
   - **Blind filmstrip preparation:** Because `verify-animations.mjs` bakes `key`, `title`, `says`, and `PASS/FAIL` metrics into the PNG header and frame labels, **crop/strip the header and all text labels** (or capture unlabeled panels) before passing strips to an independent blind evaluator.

### Craft Rejection Criteria (Reject Even When Automated Metrics Say `PASS`)
Automated metrics (`restΔ 0.00%`, `minSil 100%`, `npm test` green) are hygiene, **not** creative approval. Reject and revise if any of these appear:
- **Weightless cutout drift / foot slip:** Figures levitate, shoes skate across the ground, or legs shear via `skewX` instead of articulating at joints.
- **Temporal dead zones:** Motion slams to 90% of travel by `8%` or sits perceptually frozen across `70%–96%` because a long spring tail burns the final quarter of the clock.
- **Contact or mechanical detachment:** Hand drifts off grip, nib separates from its ink reveal, hanging balance pan drifts off the beam tip or tilts rigidly instead of staying plumb, or door separates from its jamb.
- **Polarity bleed or white seams:** Dark background (`#292620`) bleeds through a hollow face, sleeve, or foreground sheet, or a crack opens at a cut seam.
- **Restraint violation / decorative noise:** Secondary ticks out-travel the hero, three accents fire simultaneously without hierarchy, opacity flickers, an idle wobble lingers after settle, or a calm formal/editorial scene gets over-choreographed with theatrical bounce.
- **Rest pop, shimmer, or premature ink erasure:** A `holds: false` story visibly jumps or shimmers at static swap (fractional pivots, non-zero `basePivot`, or residual `0.02°` transforms at `96%`), erases resting static ink prematurely on the `8%` opening lift, or erases ink while returning to rest.
