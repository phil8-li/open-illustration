# Reference Lineage & Distilled Transferable Principles

Open Illustration is an independent, monochrome editorial illustration and motion design system. Rather than imitating any single brand's surface aesthetic, it distills durable structural craft from three complementary lineages:

1. **Sutter Health Scout** (Code and Theory, lead illustrator Jinie Choi) — raw dry-ink brush authority staged inside disciplined UI chrome.
2. **Claude.ai** (Anthropic) — poetic two-element physical metaphors, human agency, multi-register scaling, and motion that clarifies.
3. **Open Illustration (the Ink Illustration style)** — our production monochrome `currentColor` fude-ink SVG pipeline, lossless island topology, optical size-token enforcement, and authoritative single-clock physics/rigging engine.

This file explains where principles come from. How a drawing must look is decided by the [GOLD Ink Grammar](../../../styles/ink-illustration/references/gold-ink-grammar.md), whose GOLD masters outrank every reference below.

---

## 1. Distilled Principles by Lineage

### A. Sutter Health Scout (Code and Theory)
- **Emotional duality via architectural contrast:** Stage tactile, hand-inked artwork inside crisp, geometric UI chrome (clean typography, generous margins, zero decorative clutter). The disciplined frame provides authority ("sophisticated expert"); the human brush mark lowers defensiveness ("approachable human").
- **Gesture before object:** The outline keeps the movement that made it. A stroke lands lightly, loads, swells in a turn and runs dry, and its two edges do not run parallel. Tone comes from pressure, solid black shapes and white bristle slits *inside* loaded strokes, never from hatching, gradients or shadows.
- **Small marks keep the full hand:** Scout's smallest marks simplify the subject, not the drawing. Three strokes can still have acceleration, pressure, imbalance and an ending. This is the model for our micro-spots.
- **Recognizable without geometry:** An arrow or a circle reads at once although its arms are unequal and its curve is uneven.
- **Silhouette economy & unboxed figure-ground:** Float irregular, self-contained organic silhouettes directly on uncluttered surfaces with generous open margins. Negative space acts *inside* the artwork as highlight channels and intentional separation, not just around it.
- **Strict UI-icon vs. illustration boundary:** Keep functional navigation chrome (`16–24 px` buttons, tabs, chevrons) razor-clean and geometric; never apply wobbly hand-drawn strokes to utility icons. Reserve expressive fude brushwork exclusively for editorial illustrations so it keeps focal authority.
- **Calligraphic, anxiety-lowering motion:** Prefer reveals in the direction of the pen, heavy anchors that settle slowly beside light marks that move freely, and calm deceleration, over rubbery bounce or frantic loops.

### B. Claude.ai (Anthropic)
- **2-element physical equation:** Distill abstract knowledge work (synthesis, coding, governance, writing, planning) into **one human verb acting on one tactile physical or geometric object**, replacing brittle miniature UI screenshots and generic sci-fi clichés.
- **Human agency & non-demographic presence:** Position the human as active framer, writer, or calibrator — never a passive bystander to "magic" machinery. Render figures with restrained, non-demographic contours so universal warmth reads without skin-tone matrices or cartoon mascots.
- **Organic-vs-architectural contrast & deliberate micro-imperfection:** Contrast expressive hand-drawn organic gestures against structured geometric/cut-form objects whose edges feel subtly hand-crafted rather than sterile CAD primitives.
- **Generous negative space:** Give compact editorial marks quiet white areas so they harmonize with typography and scale cleanly across viewports.
- **Combinatorial multi-register ladder:** Scale one unified visual voice across vastly different domains — from casual personal notes to enterprise systems and formal/legal analysis — by adjusting visual density, posture, and prop formality rather than inventing incompatible sub-styles.
- **Stillness at rest:** Nothing moves until a person asks for it with a pointer or a click. No idle wobble, ambient pulsing, hover zoom or jitter. Motion shows cause and state, and `prefers-reduced-motion: reduce` shows the static picture.

### C. Open Illustration (Production Foundation)
- **Transparent path-only `currentColor` SVG (`1448 × 1086`, 4:3):** Author black ink on pure white masters and trace via Potrace 2.1.8 (`threshold: 144`, `turdSize: 2`, `optTolerance: 0.15`) to a single `<g id="ink" fill="currentColor"><path fill-rule="evenodd" d="..."/></g>` with lossless subpath island topology (`diffRatio <= 0.002`).
- **Light & dark polarity invariance:** Uninked interiors are transparent negative space (never opaque white paint or CSS inversion), verified side-by-side on light (`#262c28` on `#fdfbf6`) and dark (`#f4ecde` on `#292620`) grounds.
- **Optical size families & TypeScript micro guard:** Three composition families (`micro-spot`, `compact`, `canvas`) mapped to six display tokens (`src/ink-core.ts`). TypeScript (`illustrationSizeFor()`) enforces the **micro-spot vs. non-micro** boundary (defaulting non-micro to `"spot"`), while `compact` vs. `canvas` fidelity is enforced by author/review QA.
- **Authoritative single-clock physics & theme-neutral rigging:** `IllustrationRun.renderAt(ms)` (`animation/engine/player.mjs`) drives zero-WAAPI cinema transforms (`move`, `drive`), path-vertex bends (`bend()`), progressive `sweepReveal` clips, `cinema-fx` ink accents, and luminance mask tweens frame-locked across loops, exits, speed changes, and deterministic `seek(ms)`. Loops whose first and last frame are the static picture (`0.00%` difference), progress-coupled C1 arcs (`physics.mjs`), material-calibrated `SPRINGS`, and `userSpaceOnUse` luminance `<mask>` occluders (`svg-rig.mjs`).

### D. Cinematic Acting & Pacing Lineage
When authoring or critiquing Part B films, six animation craft lenses resolve acting, weight, and timing decisions alongside the Disney 12 principles:
- **Frank Thomas & Ollie Johnston** (*The Illusion of Life*): decisive staging silhouettes, single-arc focus, progress-coupled arcs, and clear timing contrast over aimless double-bobs.
- **Richard Williams** (*The Animator's Survival Kit*): grounded weight transfer through planted feet, expressive breakdowns, and physical rolling kinematics (`dx = r·dθ`).
- **Ed Hooks** (*Acting for Animators*): *"the mind is the pilot"* — gaze and thought precede physical motion, giving even utilitarian UI states genuine empathy rather than mechanical jitter.
- **Walt Stanchfield** (*Drawn to Life*): continuous line of action distributed organically along hips, spine, chest, and neck via `bend()` instead of rigid cardboard rotation.
- **Studio Ghibli / Hayao Miyazaki**: living *ma* (poised recognition holds kept alive by breath, micro-gaze, or paper/cloth settle) and honest gravity/air drag on hanging fabric, paper, and cords.
- **Sylvain Chomet** (*The Triplets of Belleville*, *The Illusionist*): wordless monochrome pantomime where posture, pause, and silhouette weight carry a complete story without captions or facial mugging.

---

## 2. Extract vs. Do NOT Copy Matrix

| Source | **EXTRACT (Structural Craft)** | **DO NOT COPY (Surface Signatures & Pitfalls)** |
| --- | --- | --- |
| **Sutter Health Scout** | • Architectural contrast: tactile ink inside Swiss-clean UI chrome.<br>• Continuous pressure, asynchronous stroke edges & negative dry-brush tooth.<br>• Unboxed floating silhouettes with active interior negative space.<br>• Strict separation between crisp `16–24 px` UI icons and editorial ink.<br>• Calligraphic reveals, heavy and light parts at different speeds, calm deceleration. | • Neon yellow, coral red, mint, or cyan ink splashes and pastel card tints.<br>• Multi-band rainbow wave backdrops or cursive script wordmarks.<br>• Therapy, clinical, or mental-health iconography (brains, heartbeats, feelings trackers, streak mandalas).<br>• Shrinking dense hero scribbles into `36–44 px` thumbnails.<br>• Raw high-node auto-traced grunge/splatter speckle.<br>• Specific Scout motifs (arrow piercing tangle, square-peg/cube over hole, seated figure in enso, magnifying glass over scribble, stepped arrows, lightbulb-scribble). |
| **Claude.ai (Anthropic)** | • 2-element physical equation (one human verb + one physical object).<br>• Human agency and non-demographic figure restraint.<br>• Organic-vs-architectural compositional contrast.<br>• Generous quiet ground and combinatorial prop grammar.<br>• Multi-register tonal ladder from casual to formal/analytical.<br>• Stillness at rest; strict causal motion; reduced-motion grace. | • Terracotta, clay, dusty-rose, sage or warm ivory brand colors.<br>• Uniform-weight wobbly dip-pen monoline hand anatomy.<br>• Radiating starburst/asterisk brand mark or serif-plus-grotesque wordmarks.<br>• 19th-century archival engraving + torn-paper collage style.<br>• Whimsical culinary spinner copy ("Simmering…", "Clauding…").<br>• Specific Claude motifs (hand+quill over two offset sheets anchored by black **L-bracket**, continuous profile-to-palm balancing 4 Platonic solids, hands cradling faceted globe/circuit graph, pull-down `</>` projector screen, `{ }` skyline). |
| **Ink Illustration (Legacy Pitfalls)** | • `1448 × 1086` fude-ink Potrace pipeline & `currentColor` `evenodd` topology.<br>• The GOLD masters A01, A04, A09, A10, A11, A19 and A20 as visual authority.<br>• 3 optical families × 6 display tokens (`illustrationSizeFor()` enforces micro vs. non-micro in TypeScript; compact vs. canvas enforced in QA).<br>• Single story clock, seamless loops, C1 arcs, `SPRINGS`, `userSpaceOnUse` luminance occluders, and filmstrip verification. | • Cuffed-hand monotony (8 of 15 legacy non-canvas scenes collapsed into a floating cuffed wrist pinching a rectangle).<br>• Canvas desk monotony (all 5 legacy canvas scenes repeated a 4-legged rectangular desk with open notebooks).<br>• Three-way facial canon drift (blank vs. single-dot profile vs. cartoon smiley faces).<br>• Rubber-stamped `O + △` placeholder boxes (4 scenes) and ticks added by habit instead of at a physical event.<br>• Technical engraving (turned posts, rims, ribs, spokes) and geometric icons in place of brush drawings.<br>• Copy-pasted boilerplate review notes in `provenance.json`.<br>• Legacy `skewX` lower-body shear (`first-project.mjs`) or 8-cut rigs where whole islands would do.<br>• Sways and pulses without a story, and returns that play the action backwards.<br>• Generic "AI slop" (purple/neon gradients, glowing brains, sparkles, faux UI mini-screenshots, Corporate Memphis/Alegria limbs). |
| **Cinema Pantomime & Weight** | • Single committed narrative arc with living *ma* (`280–650 ms`), gaze-led acting (*mind is the pilot*), distributed spine `bend()`, grounded weight, gravity-plumb drag, and monochrome fude-weight FX. | • Cartoon squash-stretch scaling, comic slapstick bounces, aimless double-bobs, popping floor shadows under stationary props, hairline digital FX rings, or camera zoom/pan drama. |

---

## 3. Resolved Design & Motion Tensions

Six structural tensions arise when combining these three lineages. Open Illustration resolves each with an explicit rule:

1. **Replacing chromatic layer separation in pure monochrome `currentColor`:**
   Scout uses bright spot ink (coral/yellow) and Claude uses white cut-paper over terracotta to separate overlapping objects. Because Open Illustration renders a **single `currentColor` ink layer**, overlapping silhouettes will fuse into flat blobs unless engineered with: (a) deliberate negative-space air channels (≥18–24 source units at compact scale), (b) clear pressure contrast between a loaded foreground contour and a lighter background form, and (c) selective solid-ink anchors balanced against open hollow interiors. **Never** use gray opacity washes or opaque white knockout patches.

2. **Preventing dark-mode halation on solid ink masses:**
   Heavy black ink looks grounded on light paper (`#fdfbf6`) but can bloom when `currentColor` becomes cream (`#f4ecde`) on charcoal (`#292620`). Do not answer with thinner lines or a fixed share of black. Carry directional tooth through broad fills, keep narrow channels open, and compare with the GOLD masters in dark polarity.

3. **Balancing genuine dry-brush tooth against crisp SVG paths and small-scale clarity:**
   Tooth is negative space inside a thick stroke, so it traces as clean holes at Potrace `threshold: 144`, `turdSize: 2`, `optTolerance: 0.15` and merges softly into the edge at small sizes. Use it in all families, also in `64 × 48` micro-spots. Keep contacts, fingertips, facial contours and hinges solid.

4. **Resolving poetic abstraction vs. caption-free comprehension:**
   Scout's abstract emotion squiggles and Claude's headline-dependent Platonic blocks rely heavily on accompanying copy. Open Illustration anchors on **concrete physical verbs with recognizable objects** so a blind viewer identifies the intended user action without a caption or motion.

5. **Harmonizing Disney physicality with editorial stillness:**
   Stillness and performance do not mix, they alternate. At rest the picture is completely still. When a person points at it or clicks it, it plays a full three-act film with all 12 principles, and lands on the same still picture. The register sets the amplitude, and the "Clarify, never decorate" questions decide which parts move. See [Part B](part-b-illustration-animation.md).

6. **Eliminating brittle polygon surgery via animation-ready static construction:**
   Static illustrations drawn with tightly fused overlapping ink force hundreds of lines of hand-measured polygon cuts during rigging. Co-design actor separation, clean cuff/collar/rim/fulcrum seams, and directional motion clearance during Part A so Part B claims **whole topology islands** (`rig.actors`) whenever possible.
