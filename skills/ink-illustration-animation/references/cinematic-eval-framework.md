# Cinematic Evaluation Framework & Kinematic Telemetry

This framework uses a **three-pillar evaluation model** so animation quality is measured reproducibly across all optical families (`micro-spot`, `compact`, `canvas`) without overfitting or judge anchor drift:

1. **Pillar 1 — Deterministic Kinematic Telemetry** ([`scripts/eval-motion-metrics.mjs`](https://github.com/phil8-li/open-illustration/blob/main/scripts/eval-motion-metrics.mjs)): objective frame-by-frame measurements across both `move` transforms and visible `bend()` path vertices.
2. **Pillar 2 — Single-Sheet 5-Dimension Blind Vision Rubric**: anonymized 9-frame contact sheets catching absolute floor defects (`D1–D5`).
3. **Pillar 3 — Randomized 50/50 Blind Pairwise A/B Preference**: blinded side-by-side comparison of candidate vs. baseline that eliminates single-sheet LLM-judge anchor compression (`±0.15`) and catches surgical visual regressions (seam tears, limb over-stretch, grid skew) before release.

See [Ink Illustration Animation](../SKILL.md) for the authoring workflow, [Evaluation and changelog](../../open-illustration/references/evolution-and-evaluation.md) for overall release governance, and [cinema.mjs](../../../animation/engine/cinema.mjs) / [cinema-fx.mjs](../../../animation/engine/cinema-fx.mjs) for the runtime primitives.

---

## 1. Pillar 2: Single-Sheet Five-Dimension Blind Vision Rubric

Score every scene from **1.0 to 5.0** across five weighted axes. Single-sheet scores catch absolute floor failures; note that independent runs of vision-model judges exhibit **`±0.15` anchor compression** near the top of the scale, so always pair single-sheet scoring with **Pillar 3 (Randomized 50/50 Pairwise A/B)** to measure true hill-climb progress.

```text
Composite = 0.25*D1 + 0.20*D2 + 0.20*D3 + 0.20*D4 + 0.15*D5
```

| Dimension | Weight | **1 — Failing** | **3 — Acceptable (Revise)** | **4 — Strong (Ship)** | **5 — Benchmark** |
| --- | ---: | --- | --- | --- | --- |
| **D1 Storytelling** | `25%` | Unreadable or ambiguous verb; decorative idle wiggle; broken narrative truth. | Domain is clear, but action is tentative, under-staged, or visually cluttered. | Single unmistakable verb in three clear acts (`cause → peak → motivated return`). | Immediate wordless pantomime with human intent, clear stakes, and memorable silhouette. |
| **D2 Cinematic Rhythm & *Ma*** | `20%` | Metronomic beats, aimless double-bob/ping-pong, buried peak, or dead 4-frame freeze. | Recognizable climax, but hold feels stiff or return rushes/replays Act II in reverse. | Committed single arc (or clean speaker turns with `>= 200 ms` silence), living *ma* (`280–650 ms`), distinct calm return. | Masterful timing contrast: sharp anticipation or snap next to unhurried living stillness and staggered quiet settle. |
| **D3 Body Realism** | `20%` | Sliding feet, detached joints, cutout tilt, cardboard wrist, or rubbery ink distortion. | Contacts mostly hold, but figure moves as a rigid block or lacks gaze/head/chest lead. | Grounded weight transfer, `eye → head → chest → arm` cascade, elbow/wrist articulation, natural cuff/hair follow-through. | Effortless anatomical weight and distributed spine line of action (`bend()`) with living micro-gaze and breath. |
| **D4 Object Physics** | `20%` | Gravity-defying float, popping shadows on stationary props, steel-stiff ribbons, or elastic cord stretch. | Main prop moves plausibly, but secondary paper/cord/shadow lags weakly or feels slightly weightless. | Honest mass, arcs, friction, gravity-plumb hanging drag, height-coupled contact shadows decaying before `88%`. | Tactile material specificity: wood, paper, brass, sand, and cord each obey distinct inertia, air drag, and contact physics. |
| **D5 Craft & Subtlety** | `15%` | Hairline non-fude FX, double-ink overlays, clip artifacts, tick collisions, or rest-seam pop. | Clean seam and constant line weight, with 1 minor polish flaw (thin FX or tight tick clearance). | Crisp monochrome fude parity in light and dark, clean occlusion, zero collisions, exact `0.00%` rest identity. | Invisible engineering: every frame stands alone as a finished fude-ink editorial drawing. |

### Calibration & Release Gate
- **Single-sheet floor:** aim for `Composite >= 4.00 / 5.00` (human review) or strictly monotonic lift across all 5 dimensions (vision-model judge), **no dimension below `3.0`**, and **zero hard-craft or rest-identity violations**.
- **Pairwise hill-climb gate (Pillar 3):** require a decisive blind preference win rate on randomized 50/50 A/B sheets (e.g., `>= 85–90%` across a full batch, with zero unaddressed regression losses).
- Reserve `5.0` for scenes with zero visible compromises; anchor `3.0` on technically valid loops that still feel timid, rigid, or mechanically timed.

---

## 2. Nine-Frame Capture & Pillar 3: Randomized 50/50 Blind Pairwise A/B

Standard 5- or 7-frame strips miss Act I anticipation and late-tail residuals. Blind reviews sample **9 normalized frames** across the loop:

| Frame | `F1` | `F2` | `F3` | `F4` | `F5` | `F6` | `F7` | `F8` | `F9` |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **Clock %** | `0%` | `12%` | `24%` | `36%` | `48%` | `60%` | `72%` | `86%` | `96%` |
| **Narrative check** | Exact rest | Act I load/gaze | Act I→II launch | Peak / extreme | Living *ma* hold | Hold / handoff | Act III return | Near-rest settle | Tail quietness |

### Isolation & Context Rules (Single-Sheet)
1. **Strip all identifying metadata:** remove file slug, catalog title, `says` / `means` copy, beat labels, and automated pass/fail badges. Label strips neutrally (`C01..C30`).
2. **Separate roles:** run a fresh-context blind evaluator on stripped sheets first to score `D1–D5` and describe the literal verb seen; run a brief-aware craft critic separately with source, rig, and telemetry access to diagnose root causes.
3. **Immutable static-artwork rule:** rest-frame (`F1`) accent ticks, static speech bubbles, and initial tilted poses belong to immutable static SVG masters (`0.00%` pixel diff at `0` and `duration`). Do not penalize their existence; evaluate whether motion stages cleanly around them without collision, detached drifting, or unmotivated popping shadows.
4. **Viewing-scale awareness:** when compact 9-frame contact sheets render every strip at `136 × 102 px`, `micro-spot` (`64 px`) and `compact` (`160 px`) read near real scale, whereas `canvas` (`520 px`) scenes are downscaled `3.8×` — inspect canvas fine eye/finger details at native `520 × 390 px` as well.

### Randomized 50/50 Blind Pairwise A/B Protocol (Pillar 3)
Use pairwise A/B whenever validating a revision or catalog hill-climb against a baseline:
1. **Stack two unlabeled 9-frame strips per scene (`X` on top, `Y` on bottom):** assign Candidate vs. Baseline to `X` / `Y` via a **fresh 50/50 randomized coin flip per pair** (never put Candidate consistently on top or bottom; never reveal round IDs, filenames, or pass numbers).
2. **Force preference per dimension (`D1–D5`) and overall winner:** ask a fresh-context evaluator to pick `X` or `Y` overall (zero ties on overall winner) and explain the decisive visual reason — pairwise contrast immediately exposes surgical craft regressions (seam tears, rubber arm stretch, grid skew, tick clipping, sub-floor poke) that single-sheet rubrics compress.
3. **Verify fixes at 4× close-up:** for every pairwise loss, inspect 4× crops of the offending frames (`24% / 36% / 48% / 60%`) before re-running a freshly flipped 50/50 pairwise round.

---

## 3. Pillar 1: Objective Kinematic Telemetry Specification

Run the deterministic Node evaluator on all 35 scenes (or a single scene during iteration):

```sh
node scripts/eval-motion-metrics.mjs --strict
node scripts/eval-motion-metrics.mjs --story team
node scripts/eval-motion-metrics.mjs --out .local/eval/metrics.json --strict
```

Unlike transform-only checks, `eval-motion-metrics.mjs` samples **both `ctx.moves` transforms and visible `bend()` DOM path vertices** across `100` frames per story (clip-aware on cut actors, excluding off-clip helper shifts and invisible occluder mask movers).

| Metric | Target / Gate | What It Catches |
| --- | --- | --- |
| `restExact` | **`true`** (`--strict` gate) | Any `d` or `transform` drift at `0` or `duration` after peak playback. |
| `hardCraftPass` | **`true`** (`--strict` gate) | Camera transforms, unhinged `scale`/`skew`, `smear(`, `spark`, `cameraBreath(`, `followChain` missing `zeta` or `zeta < 0.65`, `NaN`/`Infinity`. |
| `heroCssPx` / `readableAtDelivery` | **`>= 2.0 CSS px`** at delivery (`64 / 160 / 520 px`) | Under-staged timid motion invisible at real UI size (`stripCssPx` also reported at `136 px`). |
| `maHoldMs` / `deadPlateauWarning` | **`220–1400 ms`** low-velocity window inside `22–70%`, `<= 42%` of duration | Missing recognition hold (`< 120 ms`) OR dead static plateau (`> 42%` of duration or unreadable). Note: measures the wider low-speed envelope (`<= 22%` peak speed, `>= 45%` peak displacement) rather than the narrower scripted `280–650 ms` *ma* hold. |
| `timingContrast` | **`>= 6.0`** | Flat, metronomic velocity curves with no fast/slow rhythm contrast. |
| `overlapSpreadMs` / `distinctPeakBuckets` | **`>= 120 ms`** / **`>= 2–3` buckets** | Cutout lockstep where all actors peak on the same frame. |
| `peakCount` / `doubleBobWarning` | **`1`** (or `2` with distinct lead actors) | Aimless same-actor double-bob (`>= 30%` valley between same-actor peaks) or `>= 3` global peaks, while permitting distinct two-speaker turns (`chats`, `offline-micro`). |
| `tailRatio` | **`<= 0.08`** in `88–100%` | Late motion leaking into the quiet tail (measured across both `move` and `bend`). |
| `lateShadowResidual` | **`false`** at `92%` and `96%` | `mountContactShadow` left visible past `88%` (e.g., omitted `show` defaulting to `240 ms` end ramp). |
| `bendSizeRatio` | **`0.80–1.25`** diagnostic (non-hinged islands) | Advisory bounding-box diagonal check flagging hidden scale/zoom or limb over-stretch inside `bend()` (not gated by `hardCraftPass`; wide outstretched gestures such as `welcome` can legitimately widen bbox diagonal without scaling ink). |
| `markers.hairlineFxPreset` | **`false`** | Hairline `particles({ preset: "chime" | "gust" })` breaking monochrome fude stroke weight. |

### `kinematicIndex` (`0–100`)
- **`+40`** if `restExact && hardCraftPass` (else `0`)
- **`+15`** if `readableAtDelivery` (`heroCssPx >= 2.0`)
- **`+15`** if `maHoldMs >= 220` (`+8` if `>= 120`; **`-5`** penalty if `> 0.45 * duration`)
- **`+10`** if `timingContrast >= 6`
- **`+10`** if `distinctPeakBuckets >= 3` (`+6` if `2`; `+4` for single-actor `bend`)
- **`+5`** if `!doubleBobWarning`
- **`+5`** if `tailRatio <= 0.08 && !lateShadowResidual`

---

## 4. Hill-Climb Iteration Loop

1. **Baseline:** Run `node scripts/eval-motion-metrics.mjs --out ...` (Pillar 1) and capture anonymized 9-frame strips for single-sheet `D1–D5` scoring (Pillar 2).
2. **Root-Cause Attribution:** Map every low score (`< 4.0`) or pairwise loss to concrete physics, staging, or FX defects. If the same defect appears in **`>= 2` scenes**, log it as a skill/system gap rather than a one-off tweak.
3. **Targeted Fix:** Upgrade story choreography and rigs while preserving immutable static SVGs and engine size budgets. Inspect 4× close-ups of every cut seam, bent limb, and grid contact.
4. **Automated Gate:** Run `node scripts/build-animation-manifests.mjs` (if metadata changed), `npm test` (including `motion-craft.test.mjs`, `cinema.test.mjs`, `animation.test.mjs`), and `node scripts/eval-motion-metrics.mjs --strict`.
5. **Blind Re-Eval (Pillar 2 + Pillar 3) & Promote:** Verify monotonic single-sheet lift AND run a freshly flipped **50/50 randomized blind pairwise A/B** against baseline; fix any exposed surgical regression until blind preference is decisive with zero hard-craft violations. Codify recurring rules into the skills and bump the changelog.

---

## 5. Recurring Failure-Mode Diagnostic Table

| Observed Failure | Typical Cause | Concrete Fix |
| --- | --- | --- |
| **Popping / inverted contact shadow** | `mountContactShadow` placed under a floor-grounded object, or `show` omitted (still visible at `96%`) or tied to `Math.abs(travel)`. | Delete shadows under stationary objects; couple `show` strictly to lift/dip/load shift and decay to `0` by `0.88 * duration`. |
| **Hairline non-fude FX specks/rings** | `particles({ preset: "chime" })` (`~3.5u` ring) or `"gust"` (`~3.5u` line), or `inkStroke` at default `[2, 9, 2]` beside `16–21u` ink. | Replace with curved `inkStroke` ribbons at fude weight: `[3.5, 14–16, 14–16, 3.5]` (compact/micro) or `[2.5, 8–9, 8–9, 2.5]` (canvas), masked behind emitter occluder. |
| **Steel-stiff ribbons, chains, or paper** | `followChain` returns velocity-lag offset (`pos - base`), which produces only `1–2°` when multiplied by `0.15–0.45` on a slow `flow()`. | Pair hanging props with gravity-plumb counter-rotation (`-0.7 * parentRot`) and scale `followChain` inertia `3–4×` higher with explicit `zeta: 0.70–0.80`. |
| **Aimless double-bob / ping-pong** | Same actor lifts twice (e.g., `F2–F3` up, `F4–F5` dip, `F6–F7` up), splitting visual focus. | Commit to ONE narrative arc (`Act I load → Act II single extreme + living ma → Act III distinct return`), or reserve two peaks strictly for distinct speakers separated by `>= 200 ms` silence. |
| **Dead static plateau or invisible peak** | Peak falls between sampled frames or amplitude is `< 15u` on `1448 × 1086`, or pose freezes with zero secondary life for `> 42%` of duration. | Stage decisive silhouettes (`>= 60–110u` micro, `>= 55–130u` compact, `>= 28–80u` canvas) peaking around `36–48%` with `280–650 ms` living *ma* (micro-gaze/breath/settle). |
| **Double-ink over-tracing** | Drawing a new `inkStroke` directly on top of an already-visible static ink line. | Promote the master line to a `reveal` actor and animate it with `ctx.sweepReveal`, clearing existing ink smoothly during the approach/opposing beat. |
| **Mid-turn orphaned wipe dot** | Retracting reply/text lines individually mid-turn (`retractMs` inside the draw turn) leaves a momentary clipped dot fragment. | Fade or wipe existing lines out cleanly together during the opposing beat, then sweep them in sequentially left-to-right on the active beat. |
| **Static tick or clock-hand collision** | Moving folder, hand, or clock second hand passes over immutable ticks or parks atop static hour/minute hands. | Steer moving actors `>= 20u` clear of static ticks and static hands; never delete ticks or drift them into blank space; cap real contact pulses to `<= 5u` before `65%`. |
| **In-plane lever key instead of twist** | Rotating a key/dial in-plane via `move` makes it wiggle like a lever instead of turning axially in the lock. | Create an axial wrist-twist illusion inside a single `bend()` call using opposing vertical bow displacement across the bow/thumb edges while keeping the blade axis seated. |
| **Floating-easel / hovering-prop illusion** | Popping shadows under stationary legs paired with small hero lift makes the whole frame look detached. | Delete leg shadows completely and double the hero print/card lift so the stationary anchor contrasts unambiguously against the lifted subject. |
| **Inverted balance-pan shadow** | Shadow opacity rises when a suspended pan lifts away from the floor instead of when it dips closer. | Drive `show` from positive downward dip (`clamp01(panY / threshold)`), keeping `show === 0` whenever the pan is at or above rest. |
| **`bend()`-only telemetry blind spot** | Evaluating only `ctx.moves` reports `0` actors and fake low scores on pure-`bend()` scenes (`team`, `share`, `collaboration`). | Always sample visible `path[data-island]` vertex displacements alongside `ctx.moves` via `scripts/eval-motion-metrics.mjs`. |
| **Shackle / cut `attachPaths` seam tear** | Amplifying lift/pull pushes a cut actor past its rest-hidden `attachPaths` headroom or `slotClip` edge, exposing a white break or double stroke. | Cap travel within measured `attachPaths` / `slotClip` margin and inspect 4× crops at `24% / 36% / 48% / 60%` to verify continuous ink overlap and tick clearance. |
| **`bend()` arm rubber-stretch** | Excessive counterweight torso lean or prop travel stretches a single-piece bent limb beyond anatomical bone length. | Keep torso counterweight and hand travel within natural shoulder-to-wrist reach; verify limb proportion in 4× close-ups and never use `bend()` to elongate a rigid forearm. |
| **Additive vs. plumb balance-chain sway** | Adding `followChain` lag with the same sign as `beamRot` (or omitting `-beamRot` counter-rotation) swings suspended chains stiffly sideways instead of hanging plumb. | Counter-rotate suspended pans/chains strictly by `-beamRot`, add subtle `±3–5°` damped inertial lag (`zeta >= 0.70`), and center each pan shadow on the pan's true rigid-body bottom (`hookX - L * sin(sway)`). |
| **Sub-floor nose slump & stranded ground dashes** | Over-tilting a wheeled cart or barrow drives its front strut below the drawn floor line, while static tire dashes stay behind when the wheel rolls away. | Cap tilt so front struts settle flush on the floor plane; split tire ground dashes into a coupled actor tracking `x: wheelTravel` so no dash strands in mid-air. |
| **Diagonal vs. grid-flush note alignment** | Placing a sticky note or card at an unaligned resting angle onto a calendar or table grid looks sloppy during the *ma* hold. | Rotate the wrist/note cleanly flush with the destination grid axes during the placement *ma* hold, and confirm edge parallelism in 4× crops. |
