# Part A — Illustration Design System Guide

This guide covers story, face canon, optical families, anti-repetition, animation-ready construction and the production pipeline for monochrome `currentColor` Open Illustration artwork.

**The [GOLD Ink Grammar](../../../styles/ink-illustration/references/gold-ink-grammar.md) owns the drawing language**: anchors, pressure, dry-brush tooth, organic form, simplification, ticks and the rejection gate. Read it, and open the GOLD masters that it assigns, before you use this guide. Its [hierarchy of authority](../../../styles/ink-illustration/references/gold-ink-grammar.md#1-hierarchy-of-authority) decides when two rules disagree.

---

## 1. Fixed Canvas, Monochrome Medium & Tracing Pipeline

- **Source master:** `1448 × 1086` px (`4:3` aspect ratio), pure black fude ink on pure white background (`#ffffff`), zero embedded paper grain, zero gray shading, zero gradients, zero cast shadows.
- **Delivery SVG:** Transparent, path-only single-layer SVG inheriting host color:
  ```xml
  <svg xmlns="http://www.w3.org/2000/svg" width="1448" height="1086" viewBox="0 0 1448 1086">
    <g id="ink" fill="currentColor">
      <path fill-rule="evenodd" d="..."/>
    </g>
  </svg>
  ```
- **Potrace parameters (`scripts/vectorize-ink.mjs`):** Potrace 2.1.8 (`threshold: 144`, `blackOnWhite: true`, `turdSize: 2`, `turnPolicy: TURNPOLICY_MINORITY`, `alphaMax: 1`, `optCurve: true`, `optTolerance: 0.15`) from flattened grayscale PNG.
  - **Command caveat:** Always pass explicit `<input.png> <output.svg>` arguments:
    ```sh
    npm run trace -- styles/ink-illustration/artwork/<name>-v1.png styles/ink-illustration/artwork/<name>-v1.svg
    ```
    Do **not** run legacy `--all`, which only scans `-v1.png` filenames and misses newer `-v2.png` masters.
- **Lossless island topology (`scripts/analyze-ink-topology.mjs`):** Decomposes the compound `evenodd` path into atomic ink islands (even-depth outer contours paired with direct odd-depth holes) preserving 100% of subpaths with `sharp` raster parity `diffRatio <= 0.002` at `724 × 543`.
- **HTML & accessibility delivery:** Reserve the `4:3` aspect frame before load to prevent layout shift; mark decorative illustrations `aria-hidden="true"` / `alt=""`.

---

## 2. Gesture-First Brush Pressure

Express depth and hierarchy only through the physical pressure of a fude brush pen in solid `currentColor` ink. Never use gray tints, opacity or monoline vectors.

**Pressure is continuous.** Primary, secondary and tertiary say how important a mark is. They do not permit three constant line widths.

| Importance | Role | How pressure shows it |
| --- | --- | --- |
| **Primary** | Dominant silhouettes, load-bearing edges, contacts | Full stroke history: landing, load, swell in the turn, release |
| **Secondary** | Interior structure that identifies a part, subordinate props, one or two garment folds, room architecture | Clearly lighter than the primary contours at `160 × 120`, still uneven |
| **Tertiary** | Unreadable shorthand for prose or a list. Nothing else | Short, tapered, never heavier than the sheet or hand that carries it. None in micro-spots, except one bold shorthand mark |

Tertiary marks never describe a surface. Stitching, binding ribs, page-edge lines, rims and "surface accents" are not tertiary marks. See [no engraving](../../../styles/ink-illustration/references/gold-ink-grammar.md#8-editorial-simplification-no-engraving).

- Widths for each family are in [Gesture and pressure](../../../styles/ink-illustration/references/gold-ink-grammar.md#3-gesture-and-pressure). At least two main gestures in every drawing show a clear change of pressure.
- Use solid black shapes such as hair, trousers, a strap or a bell mouth to anchor the eye. There is no fixed share of solid ink. Compare with the anchors, as [Figure, ground and solid ink](../../../styles/ink-illustration/references/gold-ink-grammar.md#6-figure-ground-and-solid-ink) says.

---

## 3. Directional Dry-Brush Tooth

Dry-brush tooth is **missing ink inside a thick stroke**, along the travel of the brush. It is encouraged in **every optical family, also in `64 × 48` micro-spots**, where `add-note-micro` and `first-project-micro` both have it. Sizes, counts and places are in [Negative dry-brush tooth](../../../styles/ink-illustration/references/gold-ink-grammar.md#4-negative-dry-brush-tooth).

- **Keep ink solid** at fingertips, nibs, contacts, facial profiles, eyes, hinges, pivots and suspension lines.
- **Banned everywhere:** distress filters, stipple, splatter, grain, hatching, crosshatching, contour shading, and thin black lines added to a white surface.

---

## 4. Unified Character-Face Canon

Legacy masters drifted across three conflicting face treatments (completely faceless blanks in `first-project`/`team`, single-dot-eye profiles in `*-canvas`, and full smiling cartoon faces in `memory`/`welcome`). All new and revised illustrations MUST follow one unified canon:

| Canon Tier | Specification | When to Use |
| --- | --- | --- |
| **Primary Canon — Quiet Editorial Profile / Minimal Dot-Eye** | Dignified, ungendered human figure in clean profile or gentle 3/4 view: continuous fude brow-nose-chin contour, **1 crisp solid dot eye** (profile) or **2 minimal dot eyes** (gentle 3/4), **no drawn smile line, no cheeks, no eyebrows, no cartoon grimace**. Communicate attentiveness and warmth strictly through **posture, line of action, gaze aimed directly at the work/contact point, and hand gesture**. | Default for all Compact and Canvas foreground human figures across casual, editorial, technical, and formal domains. |
| **Secondary Canon — Faceless Silhouette** | Smooth minimal ungendered head contour with **zero facial details** (never squeeze dots or features into sub-12 px heads). | Permitted *only* for: (a) distant background/subordinate figures in Canvas scenes, (b) back-view poses, or (c) figures whose rendered head height drops below `12 CSS px` at primary delivery size. Using this fallback for those listed exceptions alongside a foreground Primary dot-eye figure does **not** count as mixing conflicting styles. |
| **Prohibited** | Full cartoon expressions (dot-eyes + nose + curved smile), kawaii faces, sub-12 px facial details, Corporate Memphis / Alegria bloated limbs & tiny heads, gendered/demographic caricatures, or mixing arbitrary face styles across peer foreground figures. | Never permitted in any register. |

### Figure-Anchor & Simplification Rule (Preventing Realistic Drift)
When generating full-body human figures beside oversized craft props, generators naturally drift toward semi-realistic anatomy (eyebrows, sculpted nose bridges, ear shading, dense clothing folds) and thinner uniform outlines. Prevent brand-voice drift on every character commission:
- **Always pair with a canon-compliant simplified figure anchor:** Use `welcome-canvas` (and verified Primary dot-eye figures) as the face anchor. If pairing a compact contour anchor such as `first-project`, qualify it explicitly as **(silhouette/contour proportion only — override legacy face treatment with Primary dot-eye canon)**, and never use the smiling face of `welcome` as a face reference.
- **Add the GOLD anchor for the figure's line:** `welcome` (A04) gives the gesture, the dark trousers and the contour, never the face.
- **Forbid anatomical & drapery noise:** Explicitly prohibit eyebrows, detailed nose bridges, ear shading, and fine sweater/clothing wrinkles (render garments as clean broad silhouettes with at most 1–2 structural fold marks).
- **Hold iconic proportions & bold outer weight:** Maintain slightly enlarged iconic head proportions and bold, irregular outer contours with changing pressure so the figure balances oversized props cleanly at `160 × 120` and `224 × 168`.

---

## 5. Silhouette Economy, Figure-Ground & Light/Dark Polarity

### The 1+1+1+1 Narrative Equation
Every scene must reduce cleanly to:
- **1 dominant actor** (human, interacting pair, close-up hand, focal object, or instrument)
- **1 acted-upon object** (sheet, notebook, folio, doorway, inbox)
- **1 concrete physical verb** (capturing, drafting, calibrating, opening, gathering)
- **1 deliberate exaggeration** of scale, behavior or poise. **Every register has one.** In a formal scene it is a small imbalance, not a joke. Never two.

### Physical expressiveness ≠ anthropomorphism
A can may lean, a wheel may wobble, a sheet may bow, a bucket may tip. This is physics, it is wanted in every register, and it counts toward no quota. Only a face, limbs or human intent on a thing is anthropomorphism, and only that has the limit in [section 7](#7-cross-domain-scalability--anti-repetition-matrix).

### Enforcement Tests
1. **Suppression test:** Hide the tertiary marks, the tooth and the ticks. The silhouette alone must still tell the verb.
2. **Zero accidental tangencies:** Where two objects interact, draw a clear contact or overlap (`nib → line`, `shoes → floor`, `fingers → barrel`). Where they do *not* touch, leave an open channel of at least `18–24` source units in compact art, so that `≥ 2 CSS px` stay open at `160 × 120`, and at least `34` units in a micro-spot.
3. **Envelope and motion clearance:** The drawing fills about `58–80%` of the width and `58–80%` of the height of the frame. Keep `10–17%` of the main axis free in the direction in which something will move, and at least one large quiet white area.
4. **Ticks are physical punctuation:** No ticks, or one small uneven cluster of 1–3 brush marks next to a contact, release, arrival, vibration, break or change of direction. Never decoration, never a ring around the silhouette, never a rescue for an unclear verb. Leave them out where the mood is solemn. Details in [Ticks](../../../styles/ink-illustration/references/gold-ink-grammar.md#10-ticks-are-physical-punctuation).
5. **Unbranded, zero-text, zero-chrome rule:** No logos, no Command symbols (`⌘`), no letterforms or readable text, no UI windows or buttons, no boxed borders. Show prose or notes only as unreadable shorthand (uneven bars, dots, dashes), **not** as checkboxes, literal grids or recycled `O + △` boxes.
6. **Polarity check:** Inspect every asset side by side as `#262c28` ink on `#fdfbf6` and as `#f4ecde` ink on `#292620`. Hollow interiors stay transparent, solid shapes do not bloom on dark, and narrow channels stay open.

---

## 6. Three Optical Composition Families × Six Display Tokens

Authoring resolution is always `1448 × 1086`. Three composition families map to six display tokens (`src/ink-core.ts`). TypeScript (`illustrationSizeFor()`) enforces the **micro-spot vs. non-micro** boundary (defaulting non-micro scenes to `"spot"`), while **`compact` vs. `canvas` is checked in review**. **Functional UI icons (`16–24 px`) stay crisp geometric icons outside this system**; never use fude ink for navigation, and never use icon geometry for an illustration.

| Family | Display tokens (max px) | Primary review size | GOLD anchors | Composition |
| --- | --- | --- | --- | --- |
| **Micro-spot** | `micro-spot` (`64 × 48`) | **64 × 48** | `add-note-micro` + `first-project-micro`, always | A miniature editorial brush illustration: one physical relationship with one dominant object and at most one second actor, action mark or cropped hand. Chunky tilt, changing pressure, tooth inside thick strokes. Budget competing ideas, not strokes. No full figures or small labels. **Never** shrink a compact or canvas master. |
| **Compact** | `inline` (`112 × 84`), `compact` (`160 × 120`), `spot` (`224 × 168`, default), `hero` (`400 × 300`) | **160 × 120** and **224 × 168** | By subject, see the [anchor table](../../../styles/ink-illustration/references/gold-ink-grammar.md#2-gold-anchors) | One clear verb with 1 actor and 1–2 grouped props, unboxed. Default family for most concepts. |
| **Canvas** | `canvas` (`520 × 390`), responsive `hero` (`400 × 300`) | **520 × 390** and **400 × 300** | `welcome` + `welcome-canvas` or `notifications-canvas` | One dominant action in a varied room (reading alcove, drafting studio, shelving bay, conference threshold), **never** the legacy 4-legged desk by default. The background is grouped and lighter than the action. |

**Simplify the subject, never the quality of the hand.** The rules for each family are in [Optical families](../../../styles/ink-illustration/references/gold-ink-grammar.md#7-optical-families).

### Align a set by its ink, not by its frame
Pictures that appear on sibling pages are compared with each other. Equal frames are not enough.

- Put the lowest ink of every picture on one baseline and give all of them nearly the same ink height (within about `3%`). Let the width differ.
- Center each picture between the middle of its outline and its center of mass, so that a heavy side does not pull it off the axis.
- When one picture still looks small, a thin part is using up its height (a pole, a handle, a tail). Shorten that part and let the main object grow.
- Check all pages side by side with guide lines at the top of the ink, at the baseline and at the title.

---

## 7. Cross-Domain Scalability & Anti-Repetition Matrix

> Anti-repetition is level 7 of the [hierarchy of authority](../../../styles/ink-illustration/references/gold-ink-grammar.md#1-hierarchy-of-authority). It chooses between good ideas. It never makes a drawing more static, more technical or less like the GOLD masters.

As a catalog grows beyond one product into diverse domains (productivity, publishing, legal, healthcare, finance, engineering, education), naive prompting collapses into repeated visual tropes (as happened in the first Ink Illustration scenes: 8/15 non-canvas cuffed hands and 5/5 4-legged desks). Prevent collapse with four mandatory controls:

### Control 1 — Five Actor Archetypes, Portfolio Targets vs. Incremental Gates

To prevent visual collapse without retroactively breaking the existing catalog (whose 15 legacy non-canvas scenes sit at `8/15 = 53%` hands-only), separate **Long-Run Portfolio Targets** from the **Hard Incremental Commissioning Gate**:

- **Denominator:** All **non-canvas scenes** (`micro-spot` + `compact`) in the active style catalog.
- **Grandfathered legacy baseline:** Existing legacy masters (`A01–A20`) are grandfathered; do not fail existing catalog compliance retroactively.
- **Hard Incremental Commissioning Gate (post-v1.0.0 new commissions):**
  - At most **1 in 4 new non-canvas commissions (`≤ 25%` rolling incremental share)** may use **Archetype 4 (Hands-Only)**, and **never two consecutive commissions**.
  - While the overall catalog hands-only ratio remains above 25% due to grandfathered legacy assets, default new commissions to Archetypes 1, 2, 3, or 5 unless a close-up hand is provably irreplaceable for blind comprehension.

The five mutually exclusive primary archetypes sum to **100%** of the long-run non-canvas portfolio:

| Primary Archetype | Description | Long-Run Target Share | Best-Fit Domains & Guardrails |
| --- | --- | --- | --- |
| **1. Full-Body Editorial Figure + Craft Prop** | Standing, seated, or stepping human (Primary dot-eye profile canon) interacting with an oversized or grounded physical object. | **25–35%** | Drafting, onboarding, collaboration, review, navigation. Vary support planes (self-standing tall sheet, doorway, archive shelf, floor plinth) — **never** default to a 4-legged desk. |
| **2. Intimate Tactile Object Vignette** | Zero hands or human figures; physical tools and artifacts arranged in an active, mid-verb relationship (e.g., clip-top rollerball resting across a thick top-spiral steno pad with staggered sticky flags). | **20–30%** | Quick capture, note-taking, archiving, tagging, settings, personal organization. Keeps human warmth through tactile craft without hand-clutter. |
| **3. Sculptural / Symbolic Balance Instrument** | A weighted object caught in a moment of balance, tension or adjustment (e.g., a tilting balance with two unequal loads; a caliper closing on an object; two frames sliding together). Drawn from a few weighted shapes, like the lock in `sign-in`, never as a technical plate. | **15–20%** | Legal, compliance, security, finance, systems architecture, analytics. Good for formal domains where playful tropes undermine authority. |
| **4. Hands-Only / Close-Up Gesture** | Cropped wrist/hand executing a tactile micro-verb on an object. | **15–25%** *(Incremental gate: ≤1 in 4 new non-canvas; never consecutive)* | Tactile unlocks, selection, insertion, switching. Justify explicitly why Archetypes 1, 2, or 3 would not read cleaner. |
| **5. Interacting Pair / Cooperative Exchange** | Two figures in asymmetric posture exchanging, reviewing, or aligning one shared object. | **10–15%** | Teams, review workflows, shared spaces, handoffs, mentorship. Enforce asymmetric posture and staggered attention (never mirror twins). |

- **Opt-In Stylistic Modifier — *Living / Anthropomorphic Prop*:** Not a separate primary archetype; counts as a stylistic modifier applied onto Archetype 2 or 5 (e.g., legacy `artifacts` paperclip or `collaboration` paperclip + pencil). **Hard incremental cap: `≤ 10%` of post-v1.0.0 commissions**, strictly opt-in for playful consumer onboarding only, and **banned** in editorial, technical, enterprise, medical, financial, and legal registers. It covers only a face, limbs or human intent on a thing. Lean, wobble, sag, tip and recoil are physics and are free in every register.

### Control 2 — Tonal Register Calibration Ladder

**The register changes how the subject behaves, never the medium.** All four rows use the same irregular, pressure-sensitive brush:

| Tonal Register | Example Domains | Proportions & Scale Twist | Prop Vocabulary | Permitted Accents |
| --- | --- | --- | --- | --- |
| **Casual / Everyday** | Note-taking, personal lists, reminders, quick capture | Nimble, tilted 3/4 angles; lively mild scale accent permitted. | Top-spiral pocket steno pads, clip-top rollerballs, sticky flags, dog-eared index cards. | One tick cluster at a physical event, or one loose secondary part. |
| **Focused Editorial / Knowledge** | Document writing, editing, research, reading, synthesis | Calm upright verticals; one dignified oversized craft prop (e.g., tall self-standing manuscript sheet + split-nib fountain pen). | Unbound tall manuscripts, fountain pens, bookmarks, bound folios, drafting tools. | One tick cluster only at a real contact or arrival; zero cartoon smiles; poise through gaze and open ground. |
| **Technical / Analytical / Systems** | Automation, branching, data pipelines, code, architecture | Clear physical cause and effect in a disciplined layout. Precision of meaning, not of drafting: edges bow, repeats differ, one part leans or gives. | Indexed trays, mechanical detents, dials, modular cards, routed channels. | No jokes and no anthropomorphic behavior. Keep poise, gentle asymmetry, tactile scale contrast and tooth. One tick cluster at a real event. |
| **Formal / Governance / High-Trust** | Legal work, contracts, compliance, finance, healthcare | Counterbalanced weight with a small, visible imbalance; one dark, heavy base; calm verticals that are not ruled. | A tilting balance with open space under the beam, a closed heavy book, folded folios, archival binders. | Zero ticks in solemn scenes, zero anthropomorphic objects, zero smiles, zero gavel/wax-seal/padlock clichés. |

### Control 3 — Prop Diversity & Banned Rubber-Stamps
Never recycle overused props from legacy masters or reference brands:
- **Avoid legacy rubber-stamps:** `O + △` diagram boxes (used 4× in legacy), 4-legged rectangular desks (5×), elastic-banded notebooks (`share`, `sign-in`), stub pencil + triangular dog-ear (`add-note-micro`), scalloped star wax-seal envelopes (`team`), generic padlocks (`sign-in`), tabletop easels (`share`), and spiral grid checklists (`automations-canvas`).
- **Avoid reference-brand signatures:** Claude's black L-bracket over two offset sheets + quill, 4 Platonic solids on a palm, faceted globe, pull-down `</>` screen; Scout's arrow piercing a tangle, magnifying glass over scribble, square-peg cube, seated figure in enso.
- **Choose a specific prop, then draw one identifying feature of it:** a clip-top rollerball instead of a generic pencil stub, with only the clip to identify it; a split-nib fountain pen instead of a quill, with only the nib. **Stop there.** "Specific" never means an inventory of hardware. No spine ribs, turned columns, rims, spokes, page-edge fields or reflections ([list and examples](../../../styles/ink-illustration/references/gold-ink-grammar.md#8-editorial-simplification-no-engraving)).

### Control 4 — Mandatory Pre-Ideation Catalog Collision Check
Before generating or sketching any new illustration, complete this 4-step audit:
1. **Inventory check:** Read `styles/<style>/catalog.json` (and review existing visual silhouettes) to list every existing scene sharing the target domain, verb, or primary prop.
2. **Quota check:** Verify the proposed **Actor Archetype** stays within the caps above (especially the ≤25% hands-only cap). If the best physical story needs a hand, as `first-project-micro` does, record the reason and keep the hand.
3. **Near-miss silhouette audit:** Actively eliminate not just exact duplicates, but *near-miss silhouettes* (e.g., rejecting a drafting stand/easel because `A07 share` already owns an easel silhouette; rejecting a dog-eared note + stub pencil because `A20 add-note-micro` owns that silhouette).
4. **Clearance note:** Record a 1-line **Collision Clearance** statement in the commission brief naming the 2–3 closest existing catalog IDs and how the new silhouette stays visually distinct.

---

## 8. Animation-Ready Island Construction

Every static illustration is co-designed to animate directly from its traced SVG without being redrawn or carved with brittle polygon hacks:

1. **Design for whole-island rigging first (`rig.actors` over `rig.cuts`):**
   Legacy scenes fused overlapping parts into giant mega-islands, forcing 8 hand-measured polygon cuts per story (`first-project.mjs`). Whenever physical plausibility allows, leave clean air channels or natural graphic seam breaks (cuff edge, collar gap, pan suspension hook, floating flag tab, pen barrel clearance) so independently moving parts trace into **distinct topology islands**.
2. **Actor, anchor & contact map (written before generating):**
   - **Stationary anchors:** Floor plane, plinth/fulcrum pillar, notepad body, manuscript sheet, fixed center index needle.
   - **Moving actors & pivots:** Exact rotational/translational joints (`beam center fulcrum`, `moving beam endpoints for hanging pans`, `shoulder → elbow → wrist → pen nib`, `curled page hinge`).
   - **Locked contacts:** `planted shoes → ground`, `split nib → prose line end`, `pan hook → beam tip`.
3. **3–4 Pose-to-Pose sanity check:** Mentally test **Rest → Load → Extreme → Motivated Return → Rest**. If the extreme pose clips the `4:3` border, creates an accidental tangency, or breaks limb anatomy, fix the static composition *before* tracing.
4. **Hidden continuations note:** Document any geometry occluded at rest (e.g., lower wall of a lifted flag, prose line already present under the pen tip, so that the loop can end on exactly the ink of the static picture) in a short construction note rather than painting artifacts into the static PNG.

---

## 9. Prompt Blueprint & Asset Registration

### Domain-Agnostic Generation Prompt Blueprint
Fill every slot. Never rely on vague adjectives like "clean" or "nice":
1. **GOLD anchors:** Attach the full-size PNG of at least two masters from the [anchor table](../../../styles/ink-illustration/references/gold-ink-grammar.md#2-gold-anchors) and name the role of each (contour, pressure, tooth, gesture, density). A micro-spot always gets `add-note-micro` and `first-project-micro`.
2. **Situation & concrete verb:** What happens, and why it reads without a caption.
3. **Gesture:** The dominant direction or curve, the physical imbalance, and the one exaggeration.
4. **Register, archetype & collision clearance:** Casual, editorial, technical or formal; archetype 1–5; the nearest catalog and reference silhouettes to avoid.
5. **Family & display size:** `micro-spot` (`64×48`), `compact` (`160×120` / `224×168`) or `canvas` (`520×390`); `1448 × 1086` pure black ink on pure white.
6. **Composition:** 1 actor + 1 object + 1 relationship; envelope `58–80%` of the frame; clearance in the direction of motion; zero accidental tangencies.
7. **Brush voice:** Paste the voice block from [Prompt blocks](../../../styles/ink-illustration/references/gold-ink-grammar.md#13-prompt-blocks) unchanged, **the same for all three families**. For a micro-spot, add its micro line. Simplify by leaving out labels, prose lines and small parts, never by asking for even strokes, primitive shapes or texture-free ink.
8. **Identifying feature of each prop:** One per prop, and what to leave out.
9. **Character canon (if a human is present):** Quiet profile with a minimal dot eye, gaze on the work contact, no drawn smile. Face from `welcome-canvas`, line and gesture from `welcome`. Slightly enlarged head, bold irregular contours. No eyebrows, nose-bridge shading, ear detail or fine clothing wrinkles.
10. **Animation-ready separation:** Open channels or natural seams between stationary anchors and moving parts (list the actors and contacts). Level 8 of the hierarchy: it may move a part, not flatten the drawing.
11. **Negatives:** Paste the negative block from the grammar. Add `⌘`, UI chrome, white knockout patches, `O + △` boxes and reference-brand clichés.
12. **Edit invariants (revisions only):** Exact approved regions that must stay while you fix one defect.

### Rejection gate before tracing
Make about four candidates and run the [10-point gate](../../../styles/ink-illustration/references/gold-ink-grammar.md#12-rejection-gate-illustration-or-icon) with the anchors next to each. **One "yes" rejects the master.** Do not trace it and do not repair it with texture or edited strokes. Draw it again.

### Trace, Register & Verify Sequence
Follow this exact order (topology generation enumerates `catalog.json`):

1. Save the clean PNG master that passed the gate beside its SVG under `styles/<style>/artwork/<name>-v<N>.png`.
2. Trace explicitly (do **not** use legacy `--all`):
   ```sh
   npm run trace -- styles/<style>/artwork/<name>-v<N>.png styles/<style>/artwork/<name>-v<N>.svg
   ```
3. Inspect the traced SVG at **actual delivery size** in **Light** (`#262c28` on `#fdfbf6`) and **Dark** (`#f4ecde` on `#292620`) polarity (`index.html` → **Actual size** + **Compare polarity**).
4. **Register metadata BEFORE analyzing topology:** Update `styles/<style>/catalog.json`, `styles/<style>/provenance.json` (with SHA-256 digests and **scene-specific** review notes covering blind read, polarity, and scale — never copy-pasted boilerplate), and, for an ink scene, `illustrationCatalog` in `src/ink-core.ts` (plus `microSpotIllustrations` if adding a micro-spot). Do not build yet: `npm run build` stops with `TS2741` until the guide has the scene.
5. **Generate lossless topology:** Run `node scripts/analyze-ink-topology.mjs` (reads every entry in `catalog.json`, writes `animation/topology/<name>.json` and `.local/rig-maps/<name>-map.png`).
6. **Author story & keep specimen/doc counts in sync when expanding the catalog:**
   - Author `styles/<style>/animation/stories/<name>.mjs` and rebuild manifests via `node scripts/build-animation-manifests.mjs` (or pass `--allow-partial` during intermediate Part A checkpoints before Part B stories exist).
   - For an ink scene, add `intent`, `emotion`, `contexts`, `avoid`, `keywords` and `alt` to `styles/ink-illustration/guide.json`, then run `npm run guide`, `npm run build`, `npm run variants` and `npm run assets:verify` in this order.
   - **Dynamic inventory verification:** `test/animation.test.mjs` and `scripts/build-animation-manifests.mjs` derive expected total and per-style counts dynamically from `catalog.json` and archive folders — no hardcoded count edits are needed in tests. Keep human-facing gallery/documentation totals in `index.html` and `README.md` updated when adding new scenes, then verify `npm test` passes cleanly.
