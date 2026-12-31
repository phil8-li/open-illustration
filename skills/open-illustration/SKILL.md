---
name: open-illustration
description: Create, review, animate, and evolve domain-agnostic monochrome currentColor editorial illustrations for Open Illustration across Part A (GOLD-anchored fude-ink drawing, face canon, anti-repetition, rejection gate, tracing) and Part B (Pixar/Disney 12-principles mini-movies of several seconds that loop without a seam on hover and click, seam-safe rigging, film-strip verification). Use when commissioning, revising, critiquing, or animating editorial ink illustrations across any product domain (casual, knowledge work, technical, legal/formal). Do not use for 16-24 px geometric UI navigation icons, raster photography, decorative ambient background motion, or routine inline status/error chrome.
license: MIT
metadata:
  version: "2.3.0"
---

# Open Illustration Design System

An Open Illustration asset is a **physical story that needs no caption**. It is drawn with a fude brush pen in one `currentColor` ink. On hover or click it becomes a **short looping film** that starts and ends on exactly that drawing.

The system takes structure, not surface, from Sutter Health Scout (expressive dry ink in calm UI), from Claude.ai (one human verb on one object) and from this project's own engine. Never copy the colors, logos or motifs of a reference brand.

---

## When to use, and when not

- **Use it for** new editorial illustrations in any domain (empty states, onboarding, explainers, workflows, legal and enterprise concepts), for revised masters and traces, for stories under `styles/*/animation/stories/`, and for reviews.
- **Do not use it for** functional `16–24 px` icons and navigation, routine inline errors and loaders, verification codes, photos, full-color marketing backdrops, or ambient decoration that never stops.

### Read only what your step needs

| Reference | Read it when |
| --- | --- |
| **[GOLD Ink Grammar](../../styles/ink-illustration/references/gold-ink-grammar.md)** | **Before you draw or judge anything.** It owns anchors, pressure, tooth, form, simplification, ticks and the rejection gate. |
| [Part A — Illustration Design Guide](references/part-a-illustration-design.md) | You plan a story, check collisions, write a prompt, draw a face, trace or register. |
| [Part B — Illustration Animation Guide](references/part-b-illustration-animation.md) | You write, rig or review a film. |
| [Reference lineage and what not to copy](references/reference-principles.md) | You are near a reference brand, or two principles pull in different directions. |
| [Evaluation and changelog](references/evolution-and-evaluation.md) | You run a blind test, score a batch, or change this skill. |
| [Cinematic evaluation framework](../ink-illustration-animation/references/cinematic-eval-framework.md) | You run 9-frame blind vision scoring or kinematic telemetry on animated scenes. |

Contracts and quickstarts: [style guide](../../styles/ink-illustration/README.md), [engine contract](../../animation/engine/README.md), [ink-illustration](../ink-illustration/SKILL.md), [ink-illustration-animation](../ink-illustration-animation/SKILL.md), [make your own set](https://github.com/phil8-li/open-illustration/blob/main/docs/MAKE-YOUR-OWN-SET.md), [sets & recipe](https://github.com/phil8-li/open-illustration/blob/main/docs/SETS.md), [list spots](https://github.com/phil8-li/open-illustration/blob/main/docs/LIST-SPOTS.md), [image pipeline](https://github.com/phil8-li/open-illustration/blob/main/docs/IMAGE-PIPELINE.md), and the [scene compiler guide](https://github.com/phil8-li/open-illustration/blob/main/CONTRIBUTING.md#add-an-ink-scene) / [micro-spot placement rules](https://github.com/phil8-li/open-illustration/blob/main/docs/MICRO-SPOTS.md).

### Pick the right route

| Task | Set | Route | Key command / contract |
| --- | --- | --- | --- |
| New calm `page` (220×165) or `sheet` (176×132) from code | `styles/quiet-ink/` | Program | `scenes/<name>.mjs` (no imports), `compile()`, `1448×1086` viewBox, `loop: false` `motion.json`, `npm run set:check -- quiet-ink --strict` |
| New calm `spot` (40×40, still, `list-spot` token) | `styles/quiet-ink/` | Program or image | `1086×1086` viewBox, `≤ 5` strokes, no slits, `styles/quiet-ink/index.mjs` placement rules |
| New picture from PNGs (image model, scan, hand drawing) | `styles/quiet-ink/` (or custom) | Image pipeline | `npm run brief -- "<sentence>" --kind <k>` → `npm run pipeline:image` (preview hash + `--tool-kind` + optional authored `--motion`) |
| Legacy 4:3 looping scene (`64×48`, `224×168`, `520×390`) | `styles/ink-illustration/` | Compiler / trace | `npm run scenes:build <name>` (or `npm run trace`), `src/ink-core.ts`, `guide.json` |
| Brand-new custom set | `styles/<set>/` | Either | Copy `styles/quiet-ink/recipe.json` (single owner); follow [MAKE-YOUR-OWN-SET.md](https://github.com/phil8-li/open-illustration/blob/main/docs/MAKE-YOUR-OWN-SET.md) |

---

## Part A — Illustration Design

### 0. Visual authority: open the GOLD masters first

When rules disagree, the earlier level decides ([details](../../styles/ink-illustration/references/gold-ink-grammar.md#1-hierarchy-of-authority)): **1** GOLD visual masters → **2** physical story → **3** fude brush voice → **4** gesture and pressure → **5** optical scale → **6** tonal register → **7** anti-repetition → **8** animation-ready construction → **9** tracing and delivery.

Before you generate, **open the full-size PNG of at least two GOLD anchors and attach them**, each with a role. Names, summaries and thumbnails do not count.

| Subject | Anchors |
| --- | --- |
| **Every micro-spot** | A20 `add-note-micro` + A19 `first-project-micro` |
| Compact: paper, soft object | A01 `artifacts` + A09 `sign-in` |
| Compact: mechanism, tool, instrument | A09 `sign-in` + A10 `notifications` |
| Compact: container | A10 `notifications` + A09 `sign-in` |
| Compact: round form, curve, cord | A11 `chats` + A01 `artifacts` |
| Compact: hand and grip | A10 `notifications` + A11 `chats` |
| Compact: figure, door, architecture | A04 `welcome` + A01 `artifacts` (face from A14) |
| Canvas | A04 `welcome` + A14 `welcome-canvas` or A16 `notifications-canvas` |

A17, A18 and A21–A30 are not style anchors. Use them only as subject or edit targets.

### 1. Medium and brush voice
- **Voice:** bold irregular brush-pen contours, changing pressure, selective directional dry-brush gaps inside loaded ink, simple connected hands, generous open interiors, and one expressive change in scale, poise or behavior.
- **Pressure is continuous.** Each long stroke lands, loads, swells and releases, and its two edges are not parallel. Primary, secondary and tertiary name importance, not three line widths. Tertiary marks are shorthand for prose, never surface detail.
- **Tooth is missing ink inside a thick stroke,** in every family, also in micro-spots. Never add thin lines, grain or distress. Keep contacts, fingertips, eyes and hinges solid.
- **No engraving.** Silhouette, one or two identifying parts, and the action. No concentric rims, ribs, spokes, turned posts, page-edge fields, reflections, crosshatching or contour shading.
- **Physical expressiveness ≠ anthropomorphism.** Lean, wobble, sag and tip are free in every register. Only a face, limbs or intent on a thing is limited.
- **Canvas and delivery:** `1448 × 1086` (`4:3`) black on `#ffffff`, traced to one transparent `<g id="ink" fill="currentColor"><path fill-rule="evenodd" d="..."/></g>`. No bitmaps, grays, opacity, gradients, shadows, paper grain or white knockout patches.

### 2. Character-face canon
- **Primary:** dignified, ungendered figure in profile or gentle 3/4 view, **1 dot eye** (profile) or **2** (3/4), one brow-nose-chin contour, **no drawn smile**. Warmth comes from posture, gesture, and a gaze on the work contact.
- **Anchors:** face from `welcome-canvas`; line, gesture and dark trousers from `welcome`, never its smile. Slightly enlarged head, bold uneven contours. No eyebrows, nose-bridge or ear shading, or fine clothing wrinkles.
- **Faceless:** only for distant canvas figures, back views, or heads under `12 CSS px`.
- **Banned:** cartoon smiles, kawaii, Corporate Memphis proportions, mixed face styles among foreground figures.

### 3. Composition and optical families
- **1+1+1+1:** one actor, one object, one physical verb, one exaggeration of scale, behavior or poise. It reads with tertiary marks, tooth and ticks hidden.
- **Frame:** the drawing fills about `58–80%` of the width and height, tilts `5–15°`, has one solid black shape for the eye, and leaves `10–17%` free in the direction of motion. No accidental tangencies.
- **Ticks are physical punctuation:** none, or one uneven cluster of 1–3 marks at a real contact, release, arrival or break. Never decoration or rescue; none in solemn scenes.
- **No branding, text or UI chrome:** no logos, `⌘`, letters, frames, or recycled `O + △` boxes.
- **Polarity:** check `#262c28` on `#fdfbf6` and `#f4ecde` on `#292620`.
- **3 families × 6 tokens (`src/ink-core.ts`):** `illustrationSizeFor()` separates micro-spot from the rest; compact vs. canvas is checked in review.
  - **Micro-spot** (`micro-spot` `64 × 48`): a **miniature editorial brush illustration, never an icon**. One dominant object and at most one second actor, mark or cropped hand. Simplify the subject, never the hand: chunky tilt, pressure changes, local tooth in thick strokes. Budget competing ideas, not strokes. No full figures or small labels. Never downscale a larger master.
  - **Compact** (`inline` `112×84`, `compact` `160×120`, `spot` `224×168` default, `hero` `400×300`): review at `160×120` and `224×168`.
  - **Canvas** (`canvas` `520×390`, responsive `hero`): one dominant action in a varied room, never a 4-legged desk by default.

### 4. Register and anti-repetition
Run the **collision check** against `styles/<style>/catalog.json` and [Part A §7](references/part-a-illustration-design.md#7-cross-domain-scalability--anti-repetition-matrix):
1. **Register** (casual, editorial, technical, formal) changes how the subject behaves, never the brush. "Technical" does not mean drafting, and "formal" does not mean symmetric.
2. **Archetypes** (long-run share of non-canvas scenes): figure + prop `25–35%`, object vignette `20–30%`, instrument `15–20%`, hands only `15–25%`, pair `10–15%`. At most 1 in 4 new scenes is hands only, never two in a row. Anthropomorphic props: `≤ 10%`, casual only.
3. **Near misses:** avoid the silhouettes of existing scenes and the motifs of reference brands.
4. **Quotas choose between good ideas.** They never justify a static object or a weaker drawing.
5. **Plan the islands:** leave seams at cuffs, rims and joints so that moving parts trace apart. Do not flatten the drawing for the rig.

### 5. Rejection gate before tracing
Put the master next to its anchors, at full size and at delivery size, on light and dark. **One "yes" rejects it. Draw again; never repair with texture:**

1. A few constant-width lines, circles and rectangles could reproduce it.
2. The silhouette is mirrored or copied.
3. All contours have one weight.
4. Thin lines, rims or engraving explain the surface.
5. There is no gesture, pressure event, poise or scale relationship.
6. The character disappears without the ticks.
7. The character depends only on texture.
8. It is closer to a diagram, an engraving, a UI icon or a coloring book than to its anchors.
9. It looks foreign between its anchors at delivery size, in either polarity.
10. A fresh viewer sees objects and no action.

### 6. Trace, register and topology, in this order
1. Trace with explicit paths, never `--all`: `npm run trace -- styles/<style>/artwork/<name>-v<N>.png styles/<style>/artwork/<name>-v<N>.svg`
2. Register in `styles/<style>/catalog.json`, `styles/<style>/provenance.json` (SHA-256 and review notes for this scene), and, for an ink scene, `illustrationCatalog` in `src/ink-core.ts`. Do not build yet.
3. Run `node scripts/analyze-ink-topology.mjs <name>`. It writes `animation/topology/<name>.json` and a map in `.local/rig-maps/`.
4. Write the story (Part B) and run `node scripts/build-animation-manifests.mjs`. For an ink scene, add `intent`, `emotion`, `contexts`, `avoid`, `keywords` and `alt` to `styles/ink-illustration/guide.json`, then run `npm run guide`, `npm run build`, `npm run variants` and `npm run assets:verify` in this order. [CONTRIBUTING.md](https://github.com/phil8-li/open-illustration/blob/main/CONTRIBUTING.md#add-an-ink-scene) has the full list.

---

## Part B — Illustration Animation

Every scene is a **Pixar/Disney 12-principles mini-movie in three acts that loops without a seam**. At rest nothing moves. The film plays while a pointer or a click keeps it.

| Act | Until about | Content |
| --- | --- | --- |
| **I. Living beat and anticipation** | `20–30%` | A breath, a glance, a grip that tightens: where to look, and what is about to happen |
| **II. Hero action** | `60–70%` | One large verb on an arc, a readable extreme, followers in a chain with their own delay and material |
| **III. Follow-through and return** | `100%` | Loose parts settle, and a *reason* brings the actor home on another path |

**Duration:** `micro-spot` `2800–4200 ms`, `compact` `3600–5600 ms`, `canvas` `4800–5800 ms`. Choose the time that the action needs.

### Loop contract
- `frame(0) === frame(duration) === the static illustration`: `0.00%` pixel difference, and zero speed and acceleration there (C2). No pop, no snap, no reversed tape.
- The story exports `loop: true`, `holds: false`, `trigger: "hover+click"`. Drive scenes on the **zero-WAAPI cinema kernel** (`move`, `drive`, `bend`, `flow`, `restUncut` in `animation/engine/cinema.mjs`, plus `ctx.tween` and `ctx.sweepReveal`; never `ctx.track`, `ctx.waapi`, or `ctx.drawExtra`). Everything outside `move` returns cleanly too.
- **Quiet endings & single-writer `bend()`:** combine all modes for a `data-island` path into **one** `bend()` call. Return monotonically from `68%` (`<= 2u` / `0.4°` overshoot or growth) and settle near rest from `88%` (`<= 5u` / `0.8°`). Build loop helpers from `animation/engine/physics.mjs` (`easeOut: "cinematic"` near `0`, [table](references/part-b-illustration-animation.md#loop-primitives-animationenginephysicsmjs)).
- **Hover** plays until the pointer leaves. A **click or tap** keeps the film until the next click. The way to rest never cuts and takes at most `1.2 s`. Reduced motion plays nothing.

### Craft invariants
- **Clarify, never decorate:** commit to one clear narrative arc (no aimless double-bobs) with living *ma* (`280–650 ms`), not a dead static plateau. Each moving part shows a cause, would be missed, and leaves the hero in charge.
- **All 12 principles** are answered in every scene, at the amplitude of its register ([table](references/part-b-illustration-animation.md#4-the-12-principles-in-constant-weight-ink)).
- **Constant brush weight:** never scale ink. Squash and stretch happen in joints (`bend()`); `scaleX` `0.84–1.03` or `hingeAffine` only on a real hinge.
- **Honest FX & contact shadows:** match `inkStroke` widths to fude brush weight (never hairline `chime`/`gust`); use `mountContactShadow` only for real height/load shifts with `show === 0` by `88%`; use `ctx.sweepReveal` rather than double-ink overlays; never delete or pop immutable static ticks — stage trajectories cleanly clear of them.
- **Organic action:** solve the body from the contact, line up before going in, let the load resist before it gives way, and turn flat props in space ([rules](references/part-b-illustration-animation.md#weight-contact-and-depth-how-an-action-becomes-organic)).
- **Contacts, rigs, and truth:** locked feet, grips and nibs; whole islands first; integer pivots; `basePivot: [0, 0]` for a still base; luminance masks, never white patches; `validateRig` passes; the film ends on a still-true picture.

### Verify
Run `node scripts/build-animation-manifests.mjs`, `npm test`, and `node scripts/eval-motion-metrics.mjs --strict`, then inspect 9-frame anonymized strips (`0/12/24/36/48/60/72/86/96%`) and `scripts/verify-animations.mjs`. Step through every beat, compare `seek(key, 0)` and `seek(key, duration)` with the static picture, watch three turns, and leave in each act ([full list](references/part-b-illustration-animation.md#8-build-verify-reject)).

---

## Feedback loop

1. **Blind test & telemetry:** run kinematic telemetry, score stripped art and anonymized 9-frame strips without brief/slug/title, and validate revisions with randomized 50/50 blind pairwise A/B ([framework](../ink-illustration-animation/references/cinematic-eval-framework.md)). A separate critic with the brief audits craft.
2. **Score** five axes from 1 to 5. Ship at an average of `≥ 4.0`, no axis below `3`, and no broken invariant.
3. **Fix the right layer:** the asset, the brief, or, after the same defect in two scenes, this skill and its changelog ([protocol](references/evolution-and-evaluation.md)).
