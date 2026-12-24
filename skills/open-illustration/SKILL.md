---
name: open-illustration
description: Create, review, animate, and evolve domain-agnostic monochrome currentColor editorial illustrations for Open Illustration across Part A (Visual Design System, Anti-Repetition Matrix, Fude-Ink Grammar, Tracing) and Part B (Subtle Clarifying Motion, Restraint-Calibrated Disney Physics, Seam-Safe Rigging, Filmstrip Verification). Use when commissioning, revising, critiquing, or animating editorial ink illustrations across any product domain (casual, knowledge work, technical, legal/formal). Do not use for 16-24 px geometric UI navigation icons, raster photography, decorative ambient background motion, or routine inline status/error chrome.
license: MIT
---

# Open Illustration Design System

An Open Illustration asset is a **caption-independent physical story** rendered in pure monochrome `currentColor` fude brush-pen ink, paired with **subtle, physically grounded motion** that clarifies cause and state before settling into composed stillness.

This unified skill combines durable structural craft from **Sutter Health Scout** (dry-brush editorial warmth inside disciplined UI chrome), **Claude.ai** (2-element physical verbs, human agency, multi-register scaling, dignified stillness), and **Open Illustration's production engine** (Potrace `evenodd` island topology, optical token enforcement, single-clock physics, and theme-neutral occlusion) — **without copying any reference brand's surface colors, monoline strokes, logos, or specific motifs**.

---

## When to Use / When Not to Use

- **Use this skill when:** Designing new editorial illustrations in any domain (empty states, onboarding, feature explainers, workflows, legal/enterprise concepts); revising static masters or tracing SVGs; rigging and animating stories under `styles/*/animation/stories/`; running blind critiques or evolving system principles.
- **Do NOT use this skill for:** Functional `16–24 px` UI icons, chevrons, or navigation chrome (keep those razor-clean geometric icons); routine inline validation errors, loaders, or verification codes; raster photo manipulation; full-color marketing backdrops; or perpetual ambient decorative animations.

### Progressive Disclosure Map (Read Only What Your Step Needs)

| Reference | Read When |
| --- | --- |
| [Reference Lineage & Extract vs. Do NOT Copy](references/reference-principles.md) | Calibrating aesthetic boundaries, avoiding Scout/Claude/legacy mimicry, or resolving design/motion tensions. |
| [Part A — Illustration Design Guide](references/part-a-illustration-design.md) | Ideating metaphors, running collision checks, drafting prompts, enforcing face canon/brush pressure, or tracing & registering assets. |
| [Part B — Illustration Animation Guide](references/part-b-illustration-animation.md) | Selecting Restraint Tiers, authoring `animation/stories/*.mjs`, applying `SPRINGS`/C1 arcs/IK/occlusion masks, or judging filmstrips. |
| [Evolutionary Feedback Loop & Evaluation Rubric](references/evolution-and-evaluation.md) | Running blind caption-free tests, scoring on the 5-axis rubric, attributing root causes, or updating the skill changelog. |

Style & engine contracts: [Command Space Ink style guide](../../styles/command-space-ink/README.md), [Animation engine contract](../../animation/engine/README.md), and style-specific quickstarts ([command-space-illustrations](../command-space-illustrations/SKILL.md), [command-space-illustration-animation](../command-space-illustration-animation/SKILL.md)).

---

## Part A — Illustration Design

Create static masters that read caption-free at actual delivery size, invert cleanly across light and dark polarity, resist trope repetition across domains, and trace into animation-ready SVG islands.

### 1. Fixed Medium, Pressure Hierarchy & Dry-Brush Discipline
- **Canvas & SVG delivery:** Author `1448 × 1086` (`4:3`) pure black fude ink on `#ffffff`, traced via Potrace 2.1.8 (`threshold: 144`, `turdSize: 2`, `optTolerance: 0.15`) to transparent path-only `<g id="ink" fill="currentColor"><path fill-rule="evenodd" d="..."/></g>`. Zero embedded bitmaps, gray fills, opacity tints, gradients, drop shadows, paper grain, or white knockout patches.
- **3-tier fude brush pressure (stroke weight ONLY — never gray opacity):**
  - **Primary (`100%`):** Dominant outer silhouettes, load-bearing edges, contact contours (in `compact`/`canvas`, hairline-to-solid span runs roughly `1:6` to `1:10` from finest Tertiary marks to solid anchors — not a required stroke ratio inside `micro-spot`).
  - **Secondary (`60–80%`):** Interior construction, subordinate props, garment folds, architectural context.
  - **Tertiary (`35–55%`):** Subordinate unreadable document lines, shorthand dashes/dots, light accents (strictly banned in `64 × 48` micro-spots).
- **Lean solid-ink anchors & directional dry-brush:** Limit solid ink masses (hair, plinths, trousers, dark folds) to ~10–18% of figure area so dark mode never blooms. Place dry-brush breaks along long outer sweeps and broad masses following brush direction; keep fingertips, nib contacts, facial profiles, hinges, and suspension lines **continuous**. Zero random distress speckle or crosshatching.

### 2. Unified Character-Face Canon
Resolve legacy 3-way drift by enforcing **one** canon across all scenes:
- **Primary Canon (Default):** Dignified, ungendered human figure in clean profile or gentle 3/4 view with **1 crisp solid dot eye** (profile) or **2 minimal dot eyes** (3/4), continuous brow-nose-chin contour, and **zero drawn smile line or cartoon expression**. Convey warmth strictly through posture, line of action, hand gesture, and **gaze locked onto the work contact**.
- **Figure-Anchor & Simplification Rule:** Always pair character commissions with a Primary dot-eye figure anchor (`welcome-canvas` or verified dot-eye figures; if pairing a compact contour anchor like `first-project`, restrict it to silhouette/contour proportion only and override legacy face treatment with Primary dot-eye canon — never use legacy smiling `welcome` as a face anchor); maintain slightly enlarged iconic head proportions + bold irregular Primary outer contours; explicitly **forbid eyebrows, nose-bridge/ear shading, and fine clothing wrinkles**.
- **Secondary Canon (Faceless):** Allowed *only* for distant Canvas background figures, back-view poses, or rendered head heights `< 12 CSS px` (**zero sub-12 px facial details**). Using this fallback for those exceptions beside a foreground Primary figure does **not** count as mixing styles.
- **Banned:** Full cartoon smiles, kawaii faces, sub-12 px facial dots, Corporate Memphis/Alegria proportions, or mixing arbitrary face styles across peer foreground figures.

### 3. Silhouette Economy, Figure-Ground & Optical Families
- **1+1+1+1 equation:** One actor, one acted-upon object, one concrete physical verb, and at most one deliberate scale/poise twist. Must pass the **suppression test** (reads with Tertiary strokes and dry-brush breaks hidden).
- **Zero branding, text, or chrome:** Zero logos, `⌘`, readable letterforms, UI frames, or recycled `O + △` placeholder boxes.
- **Whitespace, tangencies & ticks:** Target ~60–70% open ground, 10–15% outer margin, directional motion clearance, and zero accidental tangencies (unmistakable contact OR ≥18–24 source-unit air channel). **Emphasis ticks are opt-in (default zero)** — max 1 quiet cluster of 2–3 marks only for invisible kinetic cues in casual scenes; never in formal/editorial domains.
- **Polarity check:** Inspect side-by-side on light (`#262c28` on `#fdfbf6`) and dark (`#f4ecde` on `#292620`) grounds.
- **3 optical families × 6 tokens (`src/ink-core.ts`):** `illustrationSizeFor()` enforces **micro-spot vs. non-micro** in TypeScript (defaulting non-micro to `"spot"`), while **`compact` vs. `canvas` sizing is enforced by author/review QA**:
  - **Micro-spot** (`micro-spot` `64 × 48`): 3–8 bold strokes (~29–45 source units), one primitive object relationship, zero figures/texture/Tertiary lines. Never downscale Compact/Canvas masters.
  - **Compact** (`inline` `112×84`, `compact` `160×120`, `spot` `224×168` default, `hero` `400×300`): Primary review at `160×120` & `224×168`.
  - **Canvas** (`canvas` `520×390`, responsive `hero` `400×300`): Dominant action inside varied room context (never default to a 4-legged desk).

### 4. Cross-Domain Anti-Repetition & Animation-Ready Construction
Before sketching, run the **Pre-Ideation Collision Check** against `styles/<style>/catalog.json` and [Part A §7](references/part-a-illustration-design.md#7-cross-domain-scalability--anti-repetition-matrix):
1. **Respect the 5 Actor Archetype targets & incremental gate (denominator = non-canvas scenes; legacy A01–A20 grandfathered):** Long-run targets sum to 100% — Full-Body Figure + Craft Prop (`25–35%`), Intimate Tactile Object Vignette (`20–30%`), Sculptural/Symbolic Instrument (`15–20%`), Hands-Only Gesture (`15–25%`), Interacting Pair (`10–15%`). **Hard incremental gate (post-v1.0.0):** at most **1 in 4 new non-canvas commissions (`≤ 25%`)** may be Hands-Only, and never two consecutive commissions. *Living/anthropomorphic prop* is an opt-in stylistic **modifier** (`≤ 10%` of new commissions, casual-only, **banned** in editorial/technical/formal domains).
2. **Calibrate Tonal Register:** Match *Casual*, *Focused Editorial*, *Technical/Systems*, or *Formal/Legal* gravity (formal/legal = zero ticks, zero smiles, zero living props, zero gavel/wax-seal/padlock clichés).
3. **Eliminate near-miss silhouettes & brand clichés:** Avoid colliding with existing assets (e.g., A07 easel, A20 stub pencil + dog-ear, A18 spiral grid, 4-legged desks, elastic-banded notebooks) or reference motifs (Claude's L-bracket + quill or 4 Platonic solids; Scout's arrow-tangle or enso).
4. **Co-design for whole-island rigging:** Leave clean air channels or natural cuff/collar/rim/fulcrum seam breaks so moving parts trace into separate topology islands (`rig.actors`) rather than brittle polygon cuts. Write the actor/contact map and test **Rest → Cue/Load → Extreme → Settle** before tracing.

### 5. Trace, Register & Topology Order
Follow this exact order (`analyze-ink-topology.mjs` enumerates `catalog.json`):
1. Trace explicitly (never legacy `--all`):
   ```sh
   npm run trace -- styles/<style>/artwork/<name>-v<N>.png styles/<style>/artwork/<name>-v<N>.svg
   ```
2. Register in `styles/<style>/catalog.json`, `styles/<style>/provenance.json` (SHA-256 digests + **scene-specific** review notes — zero boilerplate), and, for an ink scene, `illustrationCatalog` in `src/ink-core.ts`. Do not run `npm run build` yet: it needs step 4.
3. Run `node scripts/analyze-ink-topology.mjs <name>` to emit `animation/topology/<name>.json` and `.local/rig-maps/<name>-map.png`.
4. For an ink scene, write the story (Part B), run `node scripts/build-animation-manifests.mjs`, and add `intent`, `emotion`, `contexts`, `avoid`, `keywords` and `alt` to `styles/command-space-ink/guide.json`. Then run `npm run guide`, `npm run build`, `npm run variants` and `npm run assets:verify` in this order. Without the guide entry the build stops with `TS2741` in `src/ink-guide-data.ts`. The repository's [CONTRIBUTING.md](https://github.com/phil8-li/open-illustration/blob/main/CONTRIBUTING.md#add-an-ink-scene) has the full list.
5. `test/animation.test.mjs` and `scripts/build-animation-manifests.mjs` derive expected counts dynamically from `catalog.json` + archive folders; keep human-facing totals in `index.html` and `README.md` in sync (pass `--allow-partial` only for intermediate Part A builds before Part B stories exist).

---

## Part B — Illustration Animation

Default to **dignified stillness**. Motion exists solely to clarify physical cause, state transition, or reading flow — then settle cleanly to rest without ever distorting fude ink weight.

### 1. The "Clarify, Never Decorate" Gate & Three Motion Restraint Tiers
Every animated actor must prove: (1) it expresses physical causality or state change, (2) removing it weakens the verb, and (3) it settles into calm stillness. **Zero idle loops, zero uniform/squash ink scaling, zero meaning-reversing anticipation, zero opacity flicker.**

Choose the **lowest** Restraint Tier that tells the story clearly ([full Disney 12-principles reconciliation](references/part-b-illustration-animation.md#2-three-motion-restraint-tiers-reconciled-with-disney-12-principles)). **Budget *visible actions*, not raw rig nodes** (an unaccented articulated editorial chain such as `torso → shoulder → forearm → hand/pen` sweeping one line counts as 1 primary visible action in Tier 2), and intersect **Tier ∩ Format** durations (`micro-spot` `900–1300 ms`, `compact`/`filled`/`study` `1100–1800 ms`, `canvas` `1400–2200 ms`):

| Restraint Tier | Visible Action Budget | Tier ∩ Format Duration | When to Use |
| --- | --- | --- | --- |
| **Tier 1 — Whisper / Micro-Poise** | `1` primary action (+ ≤`1` quiet micro-settle) | `micro-spot`: `900–1300 ms`<br>`compact`: `1100–1300 ms` | `micro-spot` (`64×48`), sparse object marks, solemn minimal beats. Omit multi-beat anticipation, nods, and tick clusters. |
| **Tier 2 — Editorial Focal Beat** *(Default)* | `1` causal chain (+ ≤`1` restrained follower/settle; unaccented articulated chains allowed) | `compact`: `1100–1650 ms`<br>`canvas`: `1400–1800 ms` | Most `compact` scenes, tactile object vignettes, formal/legal instruments, poised editorial craft. Stagger `55–120 ms`; poised springs. |
| **Tier 3 — Character Choreography** | `1` multi-beat performance + `1–2` coordinated physical responses | `compact`: **`1400–1800 ms`**<br>`canvas`: `1400–2200 ms` | Expressive full-body `compact` figures & `canvas` rooms. Articulated joint Squash & Stretch (knees/hips/elbows — **never** `skewX` leg shear or ink scaling), locked feet, `55–140 ms` overlap. |

### 2. Non-Negotiable Engine, Physics & Rigging Invariants
1. **Authoritative single StoryClock (`animation/engine/player.mjs`):** `IllustrationRun.renderAt(ms)` synchronously drives paused WAAPI keyframes (`ctx.track`/`ctx.waapi`), `ctx.sweepReveal`, `ctx.drawExtra`, and `ctx.tween`. Zero desync across forward play, `1.4×` reverse (`LEAVE_RATE`), mid-reverse `resumeForward()`, speed changes (`0.25×`–`1×`), and `seek(ms)`.
2. **Exact `0.00%` rest identity, opening ink-intact & anti-shimmer convergence:** Untouched static SVG sits at rest (`slot._oiStaticNode`); `seek(0)` delta must be `0.00%`. For one-shots (`holds: false`), feather terminal velocity with C2 `smoother` to exact `translate(0px, 0px) rotate(0deg)` before `95–96%` (eliminating GPU swap shimmer; `sampleKeyframes` also clamps the final `24 ms`), keep resting strokes **`100%` intact during opening wrist lift** (reset/re-ink *only* at nib touchdown from one shared progress curve), and **never erase static ink** on return. Held poses (`holds: true`) pause on arrival and schedule click-release (`700 ms`) strictly on `onHeld`. Hover waits `50 ms` (`INTENT_MS`), ignores touch, cancels pending async builds on early leave, and stops immediately under live `prefers-reduced-motion: reduce`.
3. **Material-calibrated `SPRINGS` & strict damping terminology (`animation/engine/physics.mjs`):**
   - Match mass: `wood` (`1.00, 0.93`), `poised` (`1.05, 0.92`), `paperCalm` (`1.35, 0.86`), `soft` (`1.45, 0.86`), `critical` (`1.50, 1.00`), `wrist` (`1.55, 0.88`), `gentle` (`1.80, 0.78`), `home` (`1.90, 0.92`), `tactile` (`2.25, 0.72`), `brisk` (`2.90, 0.64`), `bell` (`3.00, 0.44`), or `physicalSpring()`.
   - Reserve **"critically damped"** strictly for `ζ === 1.0` (`SPRINGS.critical`). Call `ζ = 0.86–0.96` **near-critical / highly damped**.
4. **Progress-coupled C1 arcs, distributed glide cadence & locked contacts:** Use `spatialArc` / `poisedArc` / `easedArc` / `arc` (`16 * q^2 * (1 - q)^2`, zero endpoint velocity hooks), `hoist`, `ballisticArc`, `paperSettle`, `tickBreath` (steady opacity `1`), and 2D solvers (`pinPoint`, `linkTracks`, `hingeAffine`, `twoBoneIK`). Avoid `72%–96%` travel plateaus by pacing sustained writing/glide beats with a synchronized 3-phase C1 cruise profile (`~80–84%` complete at `72%` of that sustained travel window — or `72%` of total duration for full-timeline `holds: true` sweeps — arriving smoothly at `95–96%`). Always pivot hanging assemblies at moving endpoints (e.g., counter-rotated `-beamRot` scale pans) and couple ink reveals to the exact moving **nib tip**.
5. **Theme-neutral occlusion, integer pivots & seam-safe rigging (`animation/engine/svg-rig.mjs`):** Inspect `topology/<name>.json` first. Set **`rig.basePivot: [0, 0]`** whenever `base` stays stationary and **snap all rig pivots to exact integers** (prevents `.5` subpixel edge shimmer). Prefer whole-island `rig.actors`; reserve `rig.cuts` + Rung-1 rest-hidden continuations (`attachPaths` / `rig.continuations` behind stationary `slotClip` lips) for genuine joint crossings, and Rung-2 `rig.extras` only when existing art cannot tell the verb. Use `mountOccluder` / `mountSelfArtMask` (`userSpaceOnUse` luminance `<mask>` with `#ffffff` reveal / `#000000` conceal) and `extractIslandHole` — **never** opaque white knockout fills. Must pass `validateRig`.

### 3. Build, Test & Craft Filmstrip Verification
```sh
node scripts/build-animation-manifests.mjs
npm test
# Requires running local server (default http://127.0.0.1:8095, or pass --url):
python3 -m http.server 8095 --bind 127.0.0.1 &
node scripts/verify-animations.mjs --mode pilot --keys ink/<name> --out .local/filmstrips/check
node scripts/verify-animations.mjs --mode live --out .local/filmstrips/live
```
- **Know what each mode verifies:** `--mode pilot` captures **labeled** 7-frame strips (light + dark for `<= 5` keys) and skips `npm test` + `verifyLiveIndex`; only `--mode live` runs `npm test` + real hover/theme/reduced-motion/responsive checks. Automated `PASS` tolerates `<= 0.5%` restored delta and `>= 52%` silhouette.
- **Separate endpoint check required:** `verify-animations.mjs` samples static rest → rigged `8/25/48/72/96%` → restored static (`lab.seek(key, "rest")` — a hard reset on held stories, *not* `1.4×` reverse). Separately verify `lab.seek(key, 0)` (and `lab.seek(key, duration)` for `holds: false` one-shots) matches static rest at `0.00%` delta with zero pop.
- **Inspect & strip for blind review:** Check filmstrips AND live `index.html` / `animation/lab.html` at `1×`, `0.5×`, `0.25×` in **Actual size** and **Compare polarity**. **Crop/strip filmstrip headers & labels** before blind motion review. **Reject even passing metrics** for: cutout levitation/foot-slip/`skewX` shear, frozen `70–96%` tails or `8%` slams, nib/grip/pan detachment, dark-mode hollow bleed, ticks out-traveling the hero, post-settle idle wobble, or rest-swap pop.

---

## Evolutionary Feedback Loop

Every new domain batch or system change closes the loop through [references/evolution-and-evaluation.md](references/evolution-and-evaluation.md):

1. **Fresh-Context Blind Test vs. Craft Critique:** Verb/register recognition MUST be tested by an **independent fresh-context evaluator unexposed to the brief, prompt, slug, or title**, viewing completely stripped static artwork and headerless/label-stripped filmstrips. Separate brief-aware craft critics audit contacts, springs, polarity, and lineage. Treat domains already cited in this skill (`note-taking`, `document-writing`, `legal-work`) as **integration examples**, not unseen holdouts.
2. **5-Axis Evaluation Scorecard (1–5):** Score **Brand Consistency**, **Composition Quality**, **Visual Storytelling Clarity**, **Animation Subtlety & Effectiveness**, and **Reusability & Scalability**.
   - **Ship Gate:** Average **`≥ 4.0`**, **zero axis `< 3`**, and **zero hard-invariant failures** (no text/logos, no polarity bleed, no blind misread, `restΔ 0.00%`, `npm test` green).
3. **Root-Cause Attribution:** Route defects to the exact responsible layer:
   - *Asset / Execution Gap* (isolated roll/pivot/spring mistake) → Targeted fix + provenance note.
   - *Prompt / Brief Gap* (missing collision check, register, or island plan) → Tighten brief & regenerate.
   - *Skill / System Gap* (recurring across `≥ 2` scenes, rule conflict, or new domain register gap) → Update `skills/open-illustration/` + bump the versioned changelog in `references/evolution-and-evaluation.md`.
