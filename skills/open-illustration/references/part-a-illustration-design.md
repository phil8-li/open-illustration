# Part A — Illustration Design System Guide

This guide defines the enforceable visual grammar, cross-domain anti-repetition system, animation-ready construction rules, and production pipeline for monochrome `currentColor` Open Illustration artwork.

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
    npm run trace -- styles/command-space-ink/artwork/<name>-v1.png styles/command-space-ink/artwork/<name>-v1.svg
    ```
    Do **not** run legacy `--all`, which only scans `-v1.png` filenames and misses newer `-v2.png` masters.
- **Lossless island topology (`scripts/analyze-ink-topology.mjs`):** Decomposes the compound `evenodd` path into atomic ink islands (even-depth outer contours paired with direct odd-depth holes) preserving 100% of subpaths with `sharp` raster parity `diffRatio <= 0.002` at `724 × 543`.
- **HTML & accessibility delivery:** Reserve the `4:3` aspect frame before load to prevent layout shift; mark decorative illustrations `aria-hidden="true"` / `alt=""`.

---

## 2. Fude Brush-Pen 3-Tier Pressure Hierarchy

Express depth, hierarchy, and tactile humanity solely through physical fude brush-pen pressure variation — **never** gray tints, translucent opacity washes, or thin uniform monoline vectors.

> **Critical rule:** The percentages below (`100%`, `60–80%`, `35–55%`) measure **optical stroke width / brush pressure weight** in solid `100%` `currentColor` ink — **never** alpha opacity or gray fill value.

| Tier | Optical Stroke Weight | Target Role in Scene | Dynamic Range Note |
| --- | --- | --- | --- |
| **Primary** | **100%** (baseline bold brush contour) | Dominant outer silhouettes, load-bearing edges, contact-defining contours (characters, hands, primary prop perimeters, weighted plinths). | In `compact`/`canvas` artwork, natural pressure swells + restrained solid-ink anchors span roughly `1:6` to `1:10` from finest Tertiary hairlines to solid masses (**hairline-to-solid span**, not a required stroke ratio for `micro-spot`). |
| **Secondary** | **60–80%** | Interior structural construction, subordinate props, garment folds, book spines, drafting frames, room architecture in Canvas scenes. | Must visibly step down from Primary contours so the main actor separates instantly at `160 × 120`. |
| **Tertiary** | **35–55%** | Subordinate abstract marks: ragged-right prose strokes, shorthand bullet dots/dashes, quiet surface accents, hairline stitching/binding details. | **Never** let internal document lines or labels outweigh the sheet, pen, or hand holding them. Strictly forbidden in `64 × 48` micro-spots. |

### Solid-Ink Anchor Budget
- Use restrained solid-ink masses (hair, trousers, shoes, dark cloth folds, weighted plinths, bell mouths, pen caps, ribbon undersides) to ground the eye against generous hollow interiors.
- Keep solid masses lean (**~10–18% of figure/object silhouette area**) and break broad fills with 1–2 subtle directional dry-brush streaks so light-on-dark polarity never blooms into heavy chalk blobs.

---

## 3. Selective Directional Dry-Brush Discipline

Dry-brush texture signals an attentive physical hand when earned and ruins legibility when sprayed randomly.

- **Where dry-brush belongs:** Along long sweeping outer strokes, decisive pressure turns, weighted crossbeams, and the trailing edge of broad filled masses — always aligned with physical brush travel.
- **Where ink MUST stay continuous:** Fingertips, pen/tool nibs, object-to-surface contacts, facial profiles, eye dots, hinge seams, balance suspension wires/pivots, and tight identifying curves.
- **Hard bans:** Zero uniform distress filters, zero stipple/splatter noise, zero ornamental crosshatching, and **zero fine dry-brush texture on `64 × 48` micro-spots** (which collapses into pixel static).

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
- **Always pair with a canon-compliant simplified figure anchor:** Use `welcome-canvas` (and verified Primary dot-eye figures) as the primary figure+face style anchor. If pairing a compact contour anchor such as `first-project`, qualify it explicitly as **(silhouette/contour proportion only — override legacy face treatment with Primary dot-eye canon)**, and never pass legacy smiling `welcome` as a face reference.
- **Forbid anatomical & drapery noise:** Explicitly prohibit eyebrows, detailed nose bridges, ear shading, and fine sweater/clothing wrinkles (render garments as clean broad silhouettes with at most 1–2 structural fold marks).
- **Hold iconic proportions & bold outer weight:** Maintain slightly enlarged iconic head proportions and bold, irregular Primary fude outer contours so the figure balances oversized props cleanly at `160 × 120` and `224 × 168`.

---

## 5. Silhouette Economy, Figure-Ground & Light/Dark Polarity

### The 1+1+1+1 Narrative Equation
Every scene must reduce cleanly to:
- **1 dominant actor** (human, interacting pair, close-up hand, focal tactile object, or symbolic instrument)
- **1 acted-upon object** (sheet, notebook, legal folio, doorway, inbox, scale)
- **1 concrete physical verb / relationship** (capturing, drafting, calibrating, opening, gathering)
- **At most 1 deliberate exaggeration** of scale or physical poise (e.g., a self-standing oversized manuscript sheet, a sculptural weighted balance). **Zero competing visual jokes.**

### Enforcement Tests
1. **Suppression test:** Mentally hide all Tertiary lines, document strokes, dry-brush breaks, and emphasis marks. The silhouette alone must still communicate the concrete verb.
2. **Zero accidental tangencies:** Where two objects physically interact, draw an unmistakable contact or overlap (`nib → line`, `shoes → floor`, `fingers → barrel`). Where they do *not* touch, enforce an open negative-space air channel (at least `~18–24` source units in Compact artwork so `≥2 CSS px` stays open at `160 × 120`).
3. **Negative-space & margin discipline:**
   - **Open ground:** Target **~60–70%** open breathing room across the `4:3` frame for Compact and Micro-spot scenes.
   - **Outer margin:** Protect **10–15%** optical margin on the dominant axis so silhouettes float unboxed without hitting frame edges.
   - **Motion clearance:** Reserve extra open air in the exact direction moving actors will travel (lift arc, pen stroke sweep, beam tilt).
4. **Emphasis ticks are OPT-IN, never default:** Legacy assets stamped radiating ticks onto 16 of 20 scenes, diluting their signal. **Default to zero ticks.** Allow at most **one** quiet cluster of 2–3 detached marks *only* when signaling an invisible physical event (acoustic ring, mechanical click, sudden spark in a casual register). Never add ticks in formal/legal/editorial registers, and never use ticks to rescue an unclear verb.
5. **Unbranded, zero-text, zero-chrome rule:** Zero logos, zero Command symbols (`⌘`), zero letterforms or readable text, zero UI chrome/windows/buttons, zero boxed borders. Represent prose/notes strictly with unreadable poetic shorthand (ragged-right Tertiary bars, uneven bullet dots/dashes — **not** checkboxes, literal grids, or recycled `O + △` boxes).
6. **Polarity invariance verification:** Inspect every asset side-by-side on:
   - **Light ground:** `#262c28` ink on `#fdfbf6` surface
   - **Dark ground:** `#f4ecde` ink on `#292620` surface
   Verify transparent hollow interiors (zero white paint/knockouts), balanced solid-mass visual weight (no dark-mode blooming), and intact negative-space channels (e.g., open triangular suspension windows, gaps between fingers, spiral wire loops).

---

## 6. Three Optical Composition Families × Six Display Tokens

Authoring resolution is always `1448 × 1086`, with optical density matched to three composition families mapped across six display tokens (`src/ink-core.ts`). TypeScript (`illustrationSizeFor()`) enforces the **micro-spot vs. non-micro** boundary (defaulting non-micro scenes to `"spot"`), while **`compact` vs. `canvas` sizing fidelity is enforced via author/review QA**. **Functional UI icons (`16–24 px`) stay crisp geometric icons outside this system** (e.g., Open Icon Library); never use fude ink for navigation chrome.

| Family | Display Tokens (max px) | Primary Review Size | Stroke & Primitive Budget | Composition Rules |
| --- | --- | --- | --- | --- |
| **Micro-spot** | `micro-spot` (`64 × 48`) | **64 × 48** | ~29–45 source-unit contours (~1.3–2.0 CSS px at 64 px). **3–8 bold graphic strokes/shapes max.** Zero Tertiary lines, zero fine dry-brush texture, zero hatching. | One primitive object relationship (e.g., pen tip making one mark, page entering tab). No full figures, no small labels. **Never** shrink a Compact or Canvas master into `64 × 48`. |
| **Compact** | `inline` (`112 × 84`), `compact` (`160 × 120`), `spot` (`224 × 168`, default), `hero` (`400 × 300`) | **160 × 120** and **224 × 168** | Full 3-tier fude pressure hierarchy (`100% / 60–80% / 35–55%`), selective directional dry-brush on long strokes and broad fills. | One clear physical verb with 1 actor + 1–2 tightly grouped props. 60–70% open ground, unboxed silhouette. Default family for most domain concepts. |
| **Canvas** | `canvas` (`520 × 390`), responsive `hero` (`400 × 300`) | **520 × 390** and **400 × 300** | Primary `100%` on dominant action; Secondary `60–80%` on grouped architectural/room context; Tertiary `35–55%` on subordinate surfaces. | One dominant action anchored inside a varied spatial environment (reading alcove, drafting studio, shelving bay, conference threshold — **never** default to the legacy 4-legged desk template). |

---

## 7. Cross-Domain Scalability & Anti-Repetition Matrix

As a catalog grows beyond one product into diverse domains (productivity, publishing, legal, healthcare, finance, engineering, education), naive prompting collapses into repeated visual tropes (as happened in legacy Command Space: 8/15 non-canvas cuffed hands and 5/5 4-legged desks). Prevent collapse with four mandatory controls:

### Control 1 — Five Actor Archetypes, Portfolio Targets vs. Incremental Gates

To prevent visual collapse without retroactively breaking the existing Command Space catalog (whose 15 legacy non-canvas scenes sit at `8/15 = 53%` hands-only), separate **Long-Run Portfolio Targets** from the **Hard Incremental Commissioning Gate**:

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
| **3. Sculptural / Symbolic Balance Instrument** | Weighted architectural, mechanical, or geometric instrument expressing precision, equilibrium, routing, or governance (e.g., hand-inked legal balance scale + ribbed law volume; compass/caliper; interlocking frames). | **15–20%** | Legal, compliance, security, finance, systems architecture, analytics. Ideal for formal/solemn domains where playful tropes undermine authority. |
| **4. Hands-Only / Close-Up Gesture** | Cropped wrist/hand executing a tactile micro-verb on an object. | **15–25%** *(Incremental gate: ≤1 in 4 new non-canvas; never consecutive)* | Tactile unlocks, selection, insertion, switching. Justify explicitly why Archetypes 1, 2, or 3 would not read cleaner. |
| **5. Interacting Pair / Cooperative Exchange** | Two figures in asymmetric posture exchanging, reviewing, or aligning one shared object. | **10–15%** | Teams, review workflows, shared spaces, handoffs, mentorship. Enforce asymmetric posture and staggered attention (never mirror twins). |

- **Opt-In Stylistic Modifier — *Living / Anthropomorphic Prop*:** Not a separate primary archetype; counts as a stylistic modifier applied onto Archetype 2 or 5 (e.g., legacy `artifacts` paperclip or `collaboration` paperclip + pencil). **Hard incremental cap: `≤ 10%` of post-v1.0.0 commissions**, strictly opt-in for playful consumer onboarding only, and **banned** in editorial, technical, enterprise, medical, financial, and legal registers.

### Control 2 — Tonal Register Calibration Ladder

Match visual gravity to the subject domain while preserving identical monochrome fude-ink craft:

| Tonal Register | Example Domains | Proportions & Scale Twist | Prop Vocabulary | Permitted Accents |
| --- | --- | --- | --- | --- |
| **Casual / Everyday** | Note-taking, personal lists, reminders, quick capture | Nimble, tilted 3/4 angles; lively mild scale accent permitted. | Top-spiral pocket steno pads, clip-top rollerballs, sticky flags, dog-eared index cards. | Optional 1 quiet accent (lagged flag or 2–3 ticks *only* for kinetic cue). |
| **Focused Editorial / Knowledge** | Document writing, editing, research, reading, synthesis | Calm upright verticals; one dignified oversized craft prop (e.g., tall self-standing manuscript sheet + split-nib fountain pen). | Unbound tall manuscripts, fountain pens, bookmarks, bound folios, drafting tools. | Zero ticks; zero cartoon smiles; poise through gaze and clean margins. |
| **Technical / Analytical / Systems** | Automation, branching, data pipelines, code, architecture | Crisp architectural alignment paired with tactile fude contours; clear spatial causality. | Indexed trays, mechanical detents, dials, modular cards, routed channels. | Zero whimsy; emphasis strictly via silhouette hierarchy and alignment. |
| **Formal / Governance / High-Trust** | Legal work, contracts, compliance, finance, healthcare | Grounded symmetrical or counterbalanced massing; solid plinth anchors; dignified vertical rhythm. | Balance scales with open suspension windows, closed spine-ribbed law volumes, folded clause folios, archival binders. | **Strict zero:** zero ticks, zero living objects, zero smiles, zero gavel/wax-seal/padlock clichés. |

### Control 3 — Prop Diversity & Banned Rubber-Stamps
Never recycle overused props from legacy masters or reference brands:
- **Avoid legacy rubber-stamps:** `O + △` diagram boxes (used 4× in legacy), 4-legged rectangular desks (5×), elastic-banded notebooks (`share`, `sign-in`), stub pencil + triangular dog-ear (`add-note-micro`), scalloped star wax-seal envelopes (`team`), generic padlocks (`sign-in`), tabletop easels (`share`), and spiral grid checklists (`automations-canvas`).
- **Avoid reference-brand signatures:** Claude's black L-bracket over two offset sheets + quill, 4 Platonic solids on a palm, faceted globe, pull-down `</>` screen; Scout's arrow piercing a tangle, magnifying glass over scribble, square-peg cube, seated figure in enso.
- **Upgrade to domain-specific tactile props:** Specify exact physical hardware that creates unmistakable silhouettes (e.g., a **clip-top rollerball** instead of a generic stub pencil; a **split-nib fountain pen** touching a ragged-right prose line instead of a generic quill; **closed spine-ribbed law volumes** and **open triangular scale suspension windows** instead of a gavel or padlock).

### Control 4 — Mandatory Pre-Ideation Catalog Collision Check
Before generating or sketching any new illustration, complete this 4-step audit:
1. **Inventory check:** Read `styles/<style>/catalog.json` (and review existing visual silhouettes) to list every existing scene sharing the target domain, verb, or primary prop.
2. **Quota check:** Verify the proposed **Actor Archetype** stays within the Catalog Mix Caps above (especially the ≤25% hands-only cap).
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
3. **3–4 Pose-to-Pose sanity check:** Mentally test **Rest (0%) → Cue/Load → Action Extreme → Calm Closure**. If the extreme pose clips the `4:3` border, creates an accidental tangency, or breaks limb anatomy, fix the static composition *before* tracing.
4. **Hidden continuations note:** Document any geometry occluded at rest (e.g., lower wall of a lifted flag, prose line already present under the pen tip so a `holds: false` trace never erases static ink on return) in a short construction note rather than painting artifacts into the static PNG.

---

## 9. Prompt Blueprint & Asset Registration

### Domain-Agnostic Generation Prompt Blueprint
Fill every slot explicitly; never rely on vague adjectives like "clean" or "nice":
1. **Situation & Concrete Verb:** Exact user action shown and why it reads without a caption.
2. **Tonal Register, Archetype & Collision Clearance:** Named register (Casual / Editorial / Technical / Formal), Actor Archetype (1–5), and explicit avoidance of nearest catalog/reference silhouettes.
3. **Optical Family & Display Size:** `micro-spot` (`64×48`), `compact` (`160×120` / `224×168`), or `canvas` (`520×390`); `1448 × 1086` (`4:3`) pure black ink on pure white.
4. **Composition & Silhouette:** 1 actor + 1 object + 1 relationship + at most 1 scale/poise twist; 60–70% open ground, 10–15% outer margin, directional motion clearance, zero accidental tangencies.
5. **Fude Brush Voice (branched by family):**
   - *For `compact` / `canvas`:* Three stroke-thickness pressure tiers in 100% solid black ink (Primary `100%` silhouette, Secondary `60–80%` structure, Tertiary `35–55%` subordinate detail — **stroke weight only, zero gray opacity**); lean solid-ink anchors (10–18% area); selective directional dry-brush on long outer sweeps/broad fills while keeping contacts, fingertips, facial contours, hinges, and suspension lines continuous.
   - *For `micro-spot` (`64 × 48`):* **Omit Tertiary strokes and fine dry-brush texture completely** — specify 3–8 bold continuous fude contours (~29–45 source units) with one primitive object relationship.
6. **Character Canon & Figure Anchor (if human present):** Quiet editorial profile / minimal dot-eye canon, gaze locked on the work contact, zero drawn smile line. Pair with `welcome-canvas` (or verified Primary dot-eye figures) as the primary figure+face anchor (any compact contour anchor such as `first-project` must be qualified for silhouette/contour proportion only, overriding legacy face treatment with Primary dot-eye canon — never use legacy smiling `welcome` for faces); require slightly enlarged iconic head proportions with bold irregular Primary outer contours, and explicitly forbid eyebrows, nose-bridge shading, ear detail, and fine clothing/sweater wrinkles.
7. **Animation-Ready Separation:** Clean seam breaks / open channels between stationary anchors and moving parts (list exact actors and contact landmarks).
8. **Hard Negative Constraints:** Zero logos, zero `⌘`, zero readable text/letterforms, zero UI chrome/frames, zero gray fills/gradients/shadows/paper texture, zero white knockout patches, zero emphasis ticks (unless explicitly justified), zero `O + △` boxes, zero reference-brand clichés.
9. **Edit Invariants (revisions only):** Exact approved regions that must remain pixel-faithful while fixing one targeted defect.

### Trace, Register & Verify Sequence
Follow this exact order (topology generation enumerates `catalog.json`):

1. Save accepted clean PNG master beside its SVG under `styles/<style>/artwork/<name>-v<N>.png`.
2. Trace explicitly (do **not** use legacy `--all`):
   ```sh
   npm run trace -- styles/<style>/artwork/<name>-v<N>.png styles/<style>/artwork/<name>-v<N>.svg
   ```
3. Inspect the traced SVG at **actual delivery size** in **Light** (`#262c28` on `#fdfbf6`) and **Dark** (`#f4ecde` on `#292620`) polarity (`index.html` → **Actual size** + **Compare polarity**).
4. **Register metadata BEFORE analyzing topology:** Update `styles/<style>/catalog.json`, `styles/<style>/provenance.json` (with SHA-256 digests and **scene-specific** review notes covering blind read, polarity, and scale — never copy-pasted boilerplate), and, for an ink scene, `illustrationCatalog` in `src/ink-core.ts` (plus `microSpotIllustrations` if adding a micro-spot). Do not build yet: `npm run build` stops with `TS2741` until the guide has the scene.
5. **Generate lossless topology:** Run `node scripts/analyze-ink-topology.mjs` (reads every entry in `catalog.json`, writes `animation/topology/<name>.json` and `.local/rig-maps/<name>-map.png`).
6. **Author story & keep specimen/doc counts in sync when expanding the catalog:**
   - Author `styles/<style>/animation/stories/<name>.mjs` and rebuild manifests via `node scripts/build-animation-manifests.mjs` (or pass `--allow-partial` during intermediate Part A checkpoints before Part B stories exist).
   - For an ink scene, add `intent`, `emotion`, `contexts`, `avoid`, `keywords` and `alt` to `styles/command-space-ink/guide.json`, then run `npm run guide`, `npm run build`, `npm run variants` and `npm run assets:verify` in this order.
   - **Dynamic inventory verification:** `test/animation.test.mjs` and `scripts/build-animation-manifests.mjs` derive expected total and per-style counts dynamically from `catalog.json` and archive folders — no hardcoded count edits are needed in tests. Keep human-facing gallery/documentation totals in `index.html` and `README.md` updated when adding new scenes, then verify `npm test` passes cleanly.
