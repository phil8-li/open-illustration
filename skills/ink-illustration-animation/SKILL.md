---
name: ink-illustration-animation
description: Author, rig, review, and refine physically grounded, Disney 12-principles animations for Open Illustration (the Ink Illustration style). Use when creating or upgrading illustration motion, designing organic choreography sequences, fixing seams/occlusion/foot-slip/floatiness, or reviewing animation filmstrips.
license: MIT
---

# Ink Illustration Animation

Animate the **meaning and physical weight** of the illustration—not its bounding box.

The static editorial drawing is the source of truth. Preserve its brush-pen weight, silhouette, dry-brush texture, proportions, negative space, and light/dark themeability. A technically passing filmstrip (`restΔ 0.00%`, `minSil 100%`) is necessary engineering hygiene, **not** proof of great animation: real craft comes from convincing weight transfer, clear causal staging, natural arcs, overlapping joint timing, and calm intentional stillness.

Read before authoring:
- [Unified Open Illustration Design System skill](../open-illustration/SKILL.md) & [Part B — Illustration Animation Guide](../open-illustration/references/part-b-illustration-animation.md) (*"Clarify, Never Decorate"* gate and 3 Motion Restraint Tiers)
- [Engine contract](../../animation/engine/README.md)
- [Physics & kinematics primitives](../../animation/engine/physics.mjs)
- [SVG rig & occlusion builder](../../animation/engine/svg-rig.mjs)
- [Authoritative-clock playback engine](../../animation/engine/player.mjs)
- [Disney 12 principles for editorial ink](references/disney-12-principles.md)
- [Rigging, occlusion, physics, and filmstrip review](references/rigging-and-physics.md)

---

## 1. Non-negotiable invariants

1. **Pristine static fallback:** The unmodified static SVG renders at rest with zero extra DOM or transforms, and is restored cleanly when playback settles.
2. **Exact frame-zero and pre-rest identity:** `seek(0)` must reproduce the static drawing (`0.00%` delta), and one-shot stories (`holds: false`) must arrive smoothly at rest *before* DOM swap so there is zero pop on restoration.
3. **Constant brush-pen ink weight:** Potrace ink is a filled contour path, never an ordinary SVG stroke. Never uniformly scale ink actors (`scale(1.08)` thickens lines and breaks the family voice). Compress and extend poses through **articulated joints**, not rubbery scaling. Reserve minimal directional projection (`scaleX` 0.84–1.0 or verified `hingeAffine`) strictly for authentic 3D hinge foreshortening of doors, book pages, or folder lids.
4. **Meaning leads on frame one:** The first perceptible narrative movement goes the story's way. Grounded preparation in supporting joints (softening knees, loading weight onto a foot, closing fingers around a grip) is encouraged; visibly reversing the objective (closing a folder lid before opening it, pushing a card deeper into a tray before lifting it) is rejected.
5. **Real physical contacts & ground support:** Planted shoes stay locked in both X and Y while bearing weight; hands stay coupled to grips; doors and folder lids pivot around their actual hinge lines; airborne objects follow gravity without suspended plateaus.
6. **Theme-neutral seams & occlusion:** Never paint white knockout patches over artwork. Use `userSpaceOnUse` luminance `<mask>` occluders (`mountOccluder`, `mountSelfArtMask`) and stationary `slotClip` lips with rest-hidden `attachPaths` / `continuations` so both light and dark modes stay completely seam-free.
7. **One authoritative story clock:** Every transform, reveal clip, dynamic mask, and procedural update evaluates from the run's single clock (`player.mjs`) so forward play, `1.4×` reverse, mid-flight resume, speed scaling (`0.25×`–`1×`), and `seek(ms)` stay frame-locked even under main-thread stalls.
8. **Hover is a state, reduced motion is silent:** Open/lifted/active states hold calmly (`holds: true`) and reverse cleanly on leave; one-shot actions (`holds: false`) hold a supported iconic breath (~220–320 ms) and settle cleanly to rest. When `prefers-reduced-motion: reduce` is active (or toggled live), all playback stops and the static SVG stays clear.

---

## 2. Authoring workflow (Pose-to-Pose + Physical Follow-Through)

Never start by slapping springs on whole islands. Follow this six-step sequence:

### Step 1 — Write the motion brief before code
Before inspecting polygons, answer five questions in plain words:
1. **Verb & causal chain:** What happens first, and what does it physically cause next? (e.g., *bell chimes → hand responds → card lifts → cuff settles*).
2. **Stationary reference:** What stays anchored so the eye immediately reads motion? (floor line, inbox tray, folder pocket, door jamb, back sheets).
3. **Material & mass classes:** Classify every moving part—heavy wood/architecture (`SPRINGS.wood`), poised editorial lift (`SPRINGS.poised`), calm paper (`SPRINGS.paperCalm`), wrist/hand articulation (`SPRINGS.wrist`), brisk mechanical detent (`SPRINGS.brisk`), or resonant hanging pendulum (`SPRINGS.bell`).
4. **State model:** `holds: true` (open/lifted/unlocked/presented), `holds: false` (complete one-shot exchange/celebration returning to rest), or `loop: true` (a small scene that repeats while a pointer or a click keeps it; see [Loops](../../animation/engine/README.md#loops)).
5. **Format duration budget:**
   - Micro-spot (`64 × 48`): `900–1300 ms`
   - Compact: `1100–1800 ms`
   - Canvas (`520 × 390`): `1400–2200 ms`
   - Any format with `loop: true`: up to `8000 ms`, with every track back at rest in the last frame

### Step 2 — Plan the four Disney key poses
Sketch or tabulate the key poses before writing tracks:
- **Pose 0 — Rest (`0%`):** Exact static artwork.
- **Pose 1 — Anticipation / Cue (`0–15%`):** Grounded weight shift, grip preload, or causal trigger (bell chime, pencil approach) that motivates the action without reversing the hero's direction.
- **Pose 2 — Primary Drive & Action Extreme (`15–65%`):** Asymmetric acceleration through a curved spatial arc (`poisedArc`, `easedArc`, `pathTrack`) with staggered joint initiation (pelvis → torso → shoulder → forearm → hand → prop).
- **Pose 3 — Follow-Through, Secondary & Calm Closure (`55–95%`):** Dependent materials finish their damped decay (silk ribbon, wrist cuff, head acknowledgment, restrained source ticks), weight eases into a relaxed poised stance, and motion arrives at **intentional stillness**—never endless idle wobble.

### Step 3 — Apply relevant Disney 12 principles calibrated to restraint tier
Select the lowest Motion Restraint Tier (`Tier 1 Whisper` / `Tier 2 Editorial Focal Beat` / `Tier 3 Character Choreography`) that clearly communicates the verb ([restraint tier matrix](../open-illustration/references/part-b-illustration-animation.md#2-three-motion-restraint-tiers-reconciled-with-disney-12-principles)), then deliberately apply the relevant principles from [references/disney-12-principles.md](references/disney-12-principles.md):

| Principle | Editorial Ink Rule |
| --- | --- |
| **1. Squash & Stretch** | Compress and extend the **posture and silhouette via articulated joints** (knee bend, hip drop, elbow fold, toe roll)—never scale ink strokes. |
| **2. Anticipation** | Prepare in supporting joints or a causal cue; never visibly reverse the primary objective. |
| **3. Staging** | One focal action and clear eye path; keep stationary anchors; subordinate secondary props and ticks. |
| **4. Pose-to-Pose + Straight Ahead** | Author Rest → Cue → Extreme → Closure poses first; simulate secondary drag, ribbons, and wrist lag continuously on top. |
| **5. Follow-Through & Overlapping Action** | Nest skeletal chains (`parent: "<actor>"`) and stagger peaks by 55–140 ms so connected parts never start, peak, and stop in lockstep. |
| **6. Slow In & Slow Out** | Match spacing to inertia and load; carry velocity through mid-poses instead of stopping and restarting between beats. |
| **7. Arcs** | Move human limbs, hands, cards, and tools along progress-coupled spatial arcs (`poisedArc` / `spatialArc`) or measured rotational pivots—never straight-line rails or linear-time bow hooks. |
| **8. Secondary Action** | Subordinate reinforcement (head nod, tray relief cushion, pencil friction settle, quiet radial ticks at steady opacity) that never exceeds primary travel. |
| **9. Timing** | Differentiate heavy wood, human effort, crisp paper, and silk ribbon. Reserve `ζ = 1.0` for true critical damping; call `ζ = 0.86–0.94` *near-critical / highly damped*. |
| **10. Exaggeration** | Push pose clarity and opening/reveal distance far enough to read at actual delivery size (`64 × 48` or `160 × 120`) without sacrificing contact or anatomy. |
| **11. Solid Drawing** | Preserve volume, perspective, contacts, hidden continuations, and opaque hollow-interior occlusion across every intermediate frame. |
| **12. Appeal** | Favor asymmetric timing, expressive lines of action, warm character restraint, and confident stillness at arrival. |

### Step 4 — Build a seam-safe, validated rig
Inspect the actual SVG and `topology/<name>.json` first—never guess island IDs or coordinates.
- Group whole islands into `rig.actors` and carve touching components via `rig.cuts` (`polygon`, `baseExcludePolygon`, `includeIslands`, `slotClip`, `attachPaths`).
- Separate **Rung 1 structural continuations** (`attachPaths` / `rig.continuations`—hidden at frame 0 to restore occluded edges) from **Rung 2 narrative additions** (`rig.extras`—newly visible marks only when existing geometry cannot tell the story).
- Use shared helpers in `animation/engine/svg-rig.mjs` (`mountOccluder`, `mountSelfArtMask`, `mountDynamicClip`, `extractIslandHole`) and `animation/engine/physics.mjs` (`spatialArc`, `poisedArc`, `easedArc`, `hoist`, `frictionCushion`, `paperSettle`, `tickBreath`, `xformPt`, `invXformPt`, `linkTracks`, `hingeAffine`, `twoBoneIK`, `pinPoint`) instead of copy-pasting boilerplate into stories.

### Step 5 — Verify quantitatively and visually
1. Rebuild manifest and run tests (`test/animation.test.mjs` and `scripts/build-animation-manifests.mjs` derive expected counts dynamically from `catalog.json` + archive folders; keep `index.html`/`README.md` totals synced when adding scenes):
   ```sh
   node scripts/build-animation-manifests.mjs
   npm test
   ```
2. Start a local server (default `http://127.0.0.1:8095`, or pass `--url`), then capture labeled 7-frame filmstrips (`--mode pilot`, skips `npm test` and live checks) and run full live Playwright verification (`--mode live`, runs `npm test` + `verifyLiveIndex`):
   ```sh
   python3 -m http.server 8095 --bind 127.0.0.1 &
   node scripts/verify-animations.mjs --mode pilot --keys ink/<name> --out .local/filmstrips/check
   node scripts/verify-animations.mjs --mode live --out .local/filmstrips/live
   ```
   - **Separate endpoint check required:** `verify-animations.mjs` samples static rest → rigged `8/25/48/72/96%` → restored static (`seek("rest")`, a hard reset on held stories rather than `1.4×` reversal; `PASS` tolerates `<= 0.5%` restored delta and `>= 52%` silhouette). Separately compare `lab.seek(key, 0)` (and `lab.seek(key, duration)` for `holds: false` one-shots) directly against static rest for exact `0.00%` identity.
   - **Blind review hygiene:** Crop/strip filmstrip headers and text labels before giving strips to an independent blind evaluator.
3. Inspect the actual filmstrips AND live playback at `1×`, `0.5×`, and `0.25×` in **Actual size** and **Compare polarity** modes on `index.html`.

### Step 6 — Reject motion that fails craft review
Do **not** accept a story merely because automated metrics say `PASS`. Reject and revise if:
- Characters levitate like rigid cutouts instead of transferring weight through feet/knees.
- Two consecutive filmstrip frames (e.g., 72% and 96%) are perceptually frozen because a spring tail burns 30% of the clock.
- A secondary tick or spark travels farther than the primary hero.
- A hand drifts off its grip, a shoe skates across the floor, a nib separates from its ink line, or a dark background bleeds through a hollow sleeve/face.
- Unmotivated sinusoidal wobble continues after the physical event is over.
