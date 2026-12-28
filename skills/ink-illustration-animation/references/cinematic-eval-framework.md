# Cinematic Evaluation Framework & Kinematic Telemetry

This framework pairs **anonymized 9-frame blind vision critique** with **objective kinematic telemetry** ([`scripts/eval-motion-metrics.mjs`](https://github.com/phil8-li/open-illustration/blob/main/scripts/eval-motion-metrics.mjs)) so animation quality is measured reproducibly across all optical families (`micro-spot`, `compact`, `canvas`) without overfitting to a single story.

See [Ink Illustration Animation](../SKILL.md) for the authoring workflow, [Evaluation and changelog](../../open-illustration/references/evolution-and-evaluation.md) for overall release governance, and [cinema.mjs](../../../animation/engine/cinema.mjs) / [cinema-fx.mjs](../../../animation/engine/cinema-fx.mjs) for the runtime primitives.

---

## 1. Five-Dimension Blind Vision Rubric

Score every scene from **1.0 to 5.0** across five weighted axes.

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
- **Ship threshold:** `Composite >= 4.00 / 5.00`, **no dimension below `3.0`**, and **zero hard-craft or rest-identity violations**.
- Reserve `5.0` for scenes with zero visible compromises; anchor `3.0` on technically valid loops that still feel timid, rigid, or mechanically timed.

---

## 2. Nine-Frame Anonymized Blind Capture Protocol

Standard 5- or 7-frame strips miss Act I anticipation and late-tail residuals. Blind reviews sample **9 normalized frames** across the loop:

| Frame | `F1` | `F2` | `F3` | `F4` | `F5` | `F6` | `F7` | `F8` | `F9` |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **Clock %** | `0%` | `12%` | `24%` | `36%` | `48%` | `60%` | `72%` | `86%` | `96%` |
| **Narrative check** | Exact rest | Act I load/gaze | Act I→II launch | Peak / extreme | Living *ma* hold | Hold / handoff | Act III return | Near-rest settle | Tail quietness |

### Isolation & Context Rules
1. **Strip all identifying metadata:** remove file slug, catalog title, `says` / `means` copy, beat labels, and automated pass/fail badges. Label strips neutrally (`C01..C30`).
2. **Separate roles:** run a fresh-context blind evaluator on stripped sheets first to score `D1–D5` and describe the literal verb seen; run a brief-aware craft critic separately with source, rig, and telemetry access to diagnose root causes.
3. **Immutable static-artwork rule:** rest-frame (`F1`) accent ticks, static speech bubbles, and initial tilted poses belong to immutable static SVG masters (`0.00%` pixel diff at `0` and `duration`). Do not penalize their existence; evaluate whether motion stages cleanly around them without collision, detached drifting, or unmotivated popping shadows.
4. **Viewing-scale awareness:** when compact 9-frame contact sheets render every strip at `136 × 102 px`, `micro-spot` (`64 px`) and `compact` (`160 px`) read near real scale, whereas `canvas` (`520 px`) scenes are downscaled `3.8×` — inspect canvas fine eye/finger details at native `520 × 390 px` as well.

---

## 3. Objective Kinematic Telemetry Specification

Run the deterministic Node evaluator on all 30 scenes (or a single scene during iteration):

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
| `maHoldMs` / `deadPlateauWarning` | **`220–1400 ms`** inside `22–70%`, `<= 42%` of duration | Missing recognition hold (`< 120 ms`) OR dead static plateau (`> 42%` of duration or unreadable). |
| `timingContrast` | **`>= 6.0`** | Flat, metronomic velocity curves with no fast/slow rhythm contrast. |
| `overlapSpreadMs` / `distinctPeakBuckets` | **`>= 120 ms`** / **`>= 2–3` buckets** | Cutout lockstep where all actors peak on the same frame. |
| `peakCount` / `doubleBobWarning` | **`1`** (or `2` with distinct lead actors) | Aimless same-actor double-bob (`>= 30%` valley between same-actor peaks) or `>= 3` global peaks, while permitting distinct two-speaker turns (`chats`, `offline-micro`). |
| `tailRatio` | **`<= 0.08`** in `88–100%` | Late motion leaking into the quiet tail (measured across both `move` and `bend`). |
| `lateShadowResidual` | **`false`** at `92%` and `96%` | `mountContactShadow` left visible past `88%` (e.g., omitted `show` defaulting to `240 ms` end ramp). |
| `bendSizeRatio` | **`0.80–1.25`** (non-hinged islands) | Hidden scale/zoom disguised inside `bend()` vertex displacements. |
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

1. **Baseline:** Run `node scripts/eval-motion-metrics.mjs --out ...` and capture anonymized 9-frame strips; collect fresh-context blind `D1–D5` scores.
2. **Root-Cause Attribution:** Map every low score (`< 4.0`) to concrete physics, staging, or FX defects. If the same defect appears in **`>= 2` scenes**, log it as a skill/system gap rather than a one-off tweak.
3. **Targeted Fix:** Upgrade story choreography and rigs while preserving immutable static SVGs and engine size budgets.
4. **Automated Gate:** Run `node scripts/build-animation-manifests.mjs` (if metadata changed), `npm test` (including `motion-craft.test.mjs`, `cinema.test.mjs`, `animation.test.mjs`), and `node scripts/eval-motion-metrics.mjs --strict`.
5. **Blind Re-Eval & Promote:** Re-score freshly anonymized 9-frame strips; ship when `Composite >= 4.00`, no axis `< 3.0`, and zero hard-craft violations. Codify recurring rules into the skills and bump the changelog.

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
