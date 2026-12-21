# Reference Lineage & Distilled Transferable Principles

Open Illustration is an independent, monochrome editorial illustration and motion design system. Rather than imitating any single brand's surface aesthetic, it distills durable structural craft from three complementary lineages:

1. **Sutter Health Scout** (Code and Theory, lead illustrator Jinie Choi) — raw dry-ink brush authority staged inside disciplined UI chrome.
2. **Claude.ai** (Anthropic) — poetic two-element physical metaphors, human agency, multi-register scaling, and quiet, clarifying motion.
3. **Command Space Ink / Open Illustration** — our production monochrome `currentColor` fude-ink SVG pipeline, lossless island topology, optical size-token enforcement, and authoritative single-clock physics/rigging engine.

---

## 1. Distilled Principles by Lineage

### A. Sutter Health Scout (Code and Theory)
- **Emotional duality via architectural contrast:** Stage tactile, hand-inked artwork inside crisp, geometric UI chrome (clean typography, generous margins, zero decorative clutter). The disciplined frame provides authority ("sophisticated expert"); the human brush mark lowers defensiveness ("approachable human").
- **Wide stroke-weight modulation & dry-brush tooth:** Pair fine, agile linear marks against heavy calligraphic sweeps and solid-ink anchors (~1:6 to 1:10 dynamic range). Achieve tonal variety strictly through stroke weight, open directional hatching, carved negative highlights, and deliberate bristle-split breaks — never gray gradients or soft shadows.
- **Silhouette economy & unboxed figure-ground:** Float irregular, self-contained organic silhouettes directly on uncluttered surfaces with generous open margins. Negative space acts *inside* the artwork as highlight channels and intentional separation, not just around it.
- **Strict UI-icon vs. illustration boundary:** Keep functional navigation chrome (`16–24 px` buttons, tabs, chevrons) razor-clean and geometric; never apply wobbly hand-drawn strokes to utility icons. Reserve expressive fude brushwork exclusively for editorial illustrations so it keeps focal authority.
- **Calligraphic, anxiety-lowering motion:** Prefer natural pen-direction reveals, two-speed kinetic hierarchy (heavy anchors settle with high mass; light marks carry restrained life), calm ease-out deceleration, and generous stillness over rubbery cartoon bounce or frantic loops.

### B. Claude.ai (Anthropic)
- **2-element physical equation:** Distill abstract knowledge work (synthesis, coding, governance, writing, planning) into **one human verb acting on one tactile physical or geometric object**, replacing brittle miniature UI screenshots and generic sci-fi clichés.
- **Human agency & non-demographic presence:** Position the human as active framer, writer, or calibrator — never a passive bystander to "magic" machinery. Render figures with restrained, non-demographic contours so universal warmth reads without skin-tone matrices or cartoon mascots.
- **Organic-vs-architectural contrast & deliberate micro-imperfection:** Contrast expressive hand-drawn organic gestures against structured geometric/cut-form objects whose edges feel subtly hand-crafted rather than sterile CAD primitives.
- **Generous negative-space budgeting (~60–70% open ground):** Give compact editorial marks abundant breathing room so they harmonize with typography and scale cleanly across viewports.
- **Combinatorial multi-register ladder:** Scale one unified visual voice across vastly different domains — from casual personal notes to enterprise systems and formal/legal analysis — by adjusting visual density, posture, and prop formality rather than inventing incompatible sub-styles.
- **Dignified stillness as the motion baseline:** Treat motion as a rare editorial instrument reserved for causal clarification, spatial continuity, or active state transitions. Eliminate idle wobble, ambient pulsing, hover-zoom spam, and jitter; degrade cleanly under `prefers-reduced-motion: reduce`.

### C. Open Illustration / Command Space Ink (Production Foundation)
- **Transparent path-only `currentColor` SVG (`1448 × 1086`, 4:3):** Author black ink on pure white masters and trace via Potrace 2.1.8 (`threshold: 144`, `turdSize: 2`, `optTolerance: 0.15`) to a single `<g id="ink" fill="currentColor"><path fill-rule="evenodd" d="..."/></g>` with lossless subpath island topology (`diffRatio <= 0.002`).
- **Light & dark polarity invariance:** Uninked interiors are transparent negative space (never opaque white paint or CSS inversion), verified side-by-side on light (`#262c28` on `#fdfbf6`) and dark (`#f4ecde` on `#292620`) grounds.
- **Optical size families & TypeScript micro guard:** Three composition families (`micro-spot`, `compact`, `canvas`) mapped to six display tokens (`src/ink-catalog.ts`). TypeScript (`illustrationSizeFor()`) enforces the **micro-spot vs. non-micro** boundary (defaulting non-micro to `"spot"`), while `compact` vs. `canvas` fidelity is enforced by author/review QA.
- **Authoritative single-clock physics & theme-neutral rigging:** `IllustrationRun.renderAt(ms)` (`animation/engine/player.mjs`) keeps WAAPI transforms, progressive `sweepReveal` clips, `drawExtra` paths, and custom SVG mask tweens frame-locked across forward play, `1.4×` reverse, speed changes, and deterministic `seek(ms)`. Exact `0.00%` rest identity, progress-coupled C1 arcs (`physics.mjs`), material-calibrated `SPRINGS`, and `userSpaceOnUse` luminance `<mask>` occluders (`svg-rig.mjs`).

---

## 2. Extract vs. Do NOT Copy Matrix

| Source | **EXTRACT (Structural Craft)** | **DO NOT COPY (Surface Signatures & Pitfalls)** |
| --- | --- | --- |
| **Sutter Health Scout** | • Architectural contrast: tactile ink inside Swiss-clean UI chrome.<br>• 1:6–1:10 stroke-weight dynamic range & directional dry-brush tooth.<br>• Unboxed floating silhouettes with active interior negative space.<br>• Strict separation between crisp `16–24 px` UI icons and editorial ink.<br>• Calligraphic reveals, two-speed mass hierarchy, calm deceleration. | • Neon yellow, coral red, mint, or cyan ink splashes and pastel card tints.<br>• Multi-band rainbow wave backdrops or cursive script wordmarks.<br>• Therapy, clinical, or mental-health iconography (brains, heartbeats, feelings trackers, streak mandalas).<br>• Shrinking dense hero scribbles into `36–44 px` thumbnails.<br>• Raw high-node auto-traced grunge/splatter speckle.<br>• Specific Scout motifs (arrow piercing tangle, square-peg/cube over hole, seated figure in enso, magnifying glass over scribble, stepped arrows, lightbulb-scribble). |
| **Claude.ai (Anthropic)** | • 2-element physical equation (one human verb + one physical object).<br>• Human agency and non-demographic figure restraint.<br>• Organic-vs-architectural compositional contrast.<br>• 60–70% matte breathing room and combinatorial prop grammar.<br>• Multi-register tonal ladder from casual to formal/analytical.<br>• Dignified stillness baseline; strict causal motion; reduced-motion grace. | • Terracotta/clay (`#D97757`), dusty-rose, sage, or warm ivory (`#FAF9F5`) brand hexes.<br>• Uniform-weight wobbly dip-pen monoline hand anatomy.<br>• Radiating starburst/asterisk brand mark or serif-plus-grotesque wordmarks.<br>• 19th-century archival engraving + torn-paper collage style.<br>• Whimsical culinary spinner copy ("Simmering…", "Clauding…").<br>• Specific Claude motifs (hand+quill over two offset sheets anchored by black **L-bracket**, continuous profile-to-palm balancing 4 Platonic solids, hands cradling faceted globe/circuit graph, pull-down `</>` projector screen, `{ }` skyline). |
| **Command Space Ink (Legacy Pitfalls)** | • `1448 × 1086` fude-ink Potrace pipeline & `currentColor` `evenodd` topology.<br>• 3-tier optical pressure weights (`100% / 60–80% / 35–55%`).<br>• 3 optical families × 6 display tokens (`illustrationSizeFor()` enforces micro vs. non-micro in TypeScript; compact vs. canvas enforced in QA).<br>• Single StoryClock, `0.00%` rest identity, C1 arcs, `SPRINGS`, `userSpaceOnUse` luminance occluders, and filmstrip verification. | • Cuffed-hand monotony (8 of 15 legacy non-canvas scenes collapsed into a floating cuffed wrist pinching a rectangle).<br>• Canvas desk monotony (all 5 legacy canvas scenes repeated a 4-legged rectangular desk with open notebooks).<br>• Three-way facial canon drift (blank vs. single-dot profile vs. cartoon smiley faces).<br>• Rubber-stamped `O + △` placeholder boxes (4 scenes) and automatic emphasis ticks (16 of 20 scenes).<br>• Copy-pasted boilerplate review notes in `provenance.json`.<br>• Legacy `skewX` lower-body shear (`first-project.mjs`) or 586-line 8-cut theatrical rigs on calm scenes.<br>• Generic "AI slop" (purple/neon gradients, glowing brains, sparkles, faux UI mini-screenshots, Corporate Memphis/Alegria limbs). |

---

## 3. Resolved Design & Motion Tensions

Six structural tensions arise when combining these three lineages. Open Illustration resolves each with an explicit rule:

1. **Replacing chromatic layer separation in pure monochrome `currentColor`:**
   Scout uses bright spot ink (coral/yellow) and Claude uses white cut-paper over terracotta to separate overlapping objects. Because Open Illustration renders a **single `currentColor` ink layer**, overlapping silhouettes will fuse into flat blobs unless engineered with: (a) deliberate negative-space air channels (≥18–24 source units at compact scale), (b) unmistakable stroke-weight contrast (Primary 100% foreground contour vs. Secondary 60–80% background form), and (c) selective solid-ink anchors balanced against open hollow interiors. **Never** use gray opacity washes or opaque white knockout patches.

2. **Preventing dark-mode halation on solid ink masses:**
   Heavy black ink fills look grounded on light paper (`#fdfbf6`) but visually bloom when `currentColor` switches to warm cream (`#f4ecde`) on dark charcoal (`#292620`). Keep solid-ink anchor masses lean (~10–18% of figure area), carve directional dry-brush streaks inside broad fills, and verify every narrow interior channel in dark polarity before approval.

3. **Balancing genuine dry-brush tooth against crisp SVG paths and small-scale clarity:**
   Use sculpted directional brush breaks along long outer sweeps and broad masses — traced cleanly at Potrace `threshold: 144`, `turdSize: 2`, `optTolerance: 0.15` — while keeping contacts, fingertips, facial contours, hinges, and all `64 × 48` micro-spots completely crisp and texture-free.

4. **Resolving poetic abstraction vs. caption-free comprehension:**
   Scout's abstract emotion squiggles and Claude's headline-dependent Platonic blocks rely heavily on accompanying copy. Open Illustration anchors on **concrete physical verbs with recognizable objects** so a blind viewer identifies the intended user action without a caption or motion.

5. **Harmonizing Disney 12-principles physicality with Anthropic subtle stillness:**
   Applying all 12 theatrical principles blindly produces over-animated, noisy editorial UI; omitting physical rigor produces stiff, floating cutouts. Open Illustration reconciles them via the **"Clarify, Never Decorate" Gate** and **Three Motion Restraint Tiers** (`Whisper` / `Editorial Focal Beat` / `Character Choreography`) documented in [Part B — Illustration Animation](part-b-illustration-animation.md): use exact physical weight, arcs, and contacts *on the few actors that earn motion*, and intentionally omit theatrical flourishes when poised stillness tells the story better.

6. **Eliminating brittle polygon surgery via animation-ready static construction:**
   Static illustrations drawn with tightly fused overlapping ink force hundreds of lines of hand-measured polygon cuts during rigging. Co-design actor separation, clean cuff/collar/rim/fulcrum seams, and directional motion clearance during Part A so Part B claims **whole topology islands** (`rig.actors`) whenever possible.
