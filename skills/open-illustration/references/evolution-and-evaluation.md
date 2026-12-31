# Evolutionary Feedback Loop, Evaluation Rubric & Changelog Governance

A design system stays crisp as it scales across new domains only when real test-case critiques feed systematically back into its principles. This document defines the repeatable blind evaluation protocol, 5-axis scorecard, root-cause attribution workflow, and changelog governance for `skills/open-illustration/`.

---

## 1. The Closed-Loop Evolution Cycle

Run this cycle whenever commissioning new domains, validating a skill revision, or auditing a batch of illustrations:

```text
1. Select Domain Benchmarks or True Unseen Holdouts
        │
2. Pre-Ideation Collision Check (catalog.json + incremental archetype gate + register)
        │
3. Part A Static Build (GOLD anchors → 4 candidates → rejection gate → trace → register → topology)
        │
4. Fresh-Context Blind Static Test (unexposed evaluator sees stripped art ONLY)
        │
5. Part B Motion Build (three-act brief → island rig → seam, exit & film-strip checks)
        │
6. Dual Review: Objective Kinematic Telemetry (eval-motion-metrics.mjs) + Fresh-Context 9-Frame Blind Read + Brief-Aware Craft Critique
        │
7. 5-Axis Evaluation Scorecard (1–5 per axis + hard-invariant gate)
        │
8. Root-Cause Attribution: Asset Gap vs. Prompt Gap vs. Skill Gap
        │
   ┌────┴──────────────────────┐
   ▼                           ▼
Targeted Asset/Brief Fix    Update skills/open-illustration/ + Bump Changelog
```

---

## 2. Blind Caption-Free Test Protocol & Evaluator Separation

### Mandatory Role Separation (Zero Context Leakage)
Never conflate **blind comprehension testing** with **brief-aware craft critique**:
- **Independent Fresh-Context Blind Evaluator (Required for Recognition):** MUST be a separate human or fresh-context agent with **zero exposure** to the commission brief, prompt, slug, catalog title, `says` string, or prior critique discussion. Their sole job is testing caption-free verb and register legibility.
- **Brief-Aware Design & Animation Critic (Craft & Rig Audit):** Reviews the same visuals *with* full access to the brief, catalog collision context, topology, and physics specs to audit fude craft, face canon, polarity parity, contacts, materials, the three acts and the loop seam.

### Integration Examples vs. True Unseen Domain Holdouts
- **Integration Examples / Benchmarks:** Concepts whose concrete props or mechanics are already referenced inside this skill (such as `note-taking`, `document-writing`, and `legal-work`) serve as **integration benchmarks** for end-to-end pipeline verification — do **not** label them "unseen test cases."
- **True Unseen Domain Holdouts:** When validating future skill updates against overfitting, test on **newly selected domains never referenced in the skill** (e.g., logistics, medical triage, version branching, financial auditing, or curriculum planning) evaluated by a fresh-context blind reviewer.

### Step-by-Step Blind Procedure
1. **Present completely stripped visuals only:**
   - **Static (Part A):** Show the traced SVG (or clean PNG) at **primary delivery size** (`64 × 48` micro-spot, `160 × 120` & `224 × 168` compact, `520 × 390` canvas) on **Light** (`#262c28` on `#fdfbf6`) and **Dark** (`#f4ecde` on `#292620`) grounds. Remove filename, slug, catalog title, alt text, and brief.
   - **Motion (Part B):** Because `scripts/verify-animations.mjs` bakes `key`, `title`, `says`, and `PASS/FAIL` metrics into filmstrip headers and frame labels, capture **9-frame anonymized strips** (`0 / 12 / 24 / 36 / 48 / 60 / 72 / 86 / 96%`, coded neutrally `C01..C30`) with all headers and labels stripped before showing them to the blind evaluator. Pair blind vision reads with objective telemetry from `node scripts/eval-motion-metrics.mjs --strict` ([Cinematic evaluation framework](../../ink-illustration-animation/references/cinematic-eval-framework.md)).
   - **Immutable static-artwork note:** Rest-frame (`F1`) accent ticks, static speech bubbles, and initial tilted poses belong to immutable static SVG artwork (`0.00%` diff at `0` and `duration`) and must return unchanged. Do not penalize their presence; inspect whether motion stages cleanly around them without collision, detached drifting, or unmotivated popping shadows.
2. **Record the Blind Read (4 required lines):**
   - **Literal objects seen:** What physical objects/figures/tools register immediately?
   - **Inferred concrete verb:** What exact physical action is happening?
   - **Perceived tonal register:** Casual / Editorial / Technical / Formal?
   - **Immediate legibility issues:** Tangencies, ambiguous contacts, confusing motion direction, or visual clutter.
3. **Unblind & compare against the brief (scored by the brief-aware critic):**
   - **Pass:** Blind verb matches the intended user situation closely enough that a first-time user grasps the meaning without reading the headline.
   - **Soft fail (refine):** Correct domain, ambiguous verb (e.g., reads as "reading" instead of "writing," or "generic office" instead of "legal balance").
   - **Hard fail (redesign):** Misread into a different domain/action, relies on readable text/cliché icons, or collides visually with an existing catalog asset.
4. **Verify story, pairwise preference, and seam separately:** The blind evaluator should name `cause → action → return` from the strips. For before/after hill-climbing across a revision or catalog batch, run a **randomized 50/50 blind pairwise A/B** comparison (stacking unlabeled `X` vs. `Y` 9-frame strips with freshly randomized top/bottom order per pair, zero round IDs, and forced overall preference) — pairwise contrast eliminates single-sheet judge anchor compression (`±0.15`) and catches surgical visual regressions such as seam tears, limb over-stretch, or grid skew. The craft critic checks that `lab.seek(key, 0)` and `lab.seek(key, duration)` both equal the static picture (`0.00%`), that three turns in a row show no pop, that the exits in all three acts are smooth, and that contacts and dark-mode occlusion hold at `1×`, `0.5×` and `0.25×`. `verify-animations.mjs` does not check the seam: it samples `8 / 25 / 48 / 72 / 96%`, tolerates `0.5%` in the restored picture, and labels a loop as `once`.

---

## 3. Five-Axis Evaluation Scorecard & Release Gates

A master reaches this scorecard only after the [10-point rejection gate](../../../styles/ink-illustration/references/gold-ink-grammar.md#12-rejection-gate-illustration-or-icon). A high score never cancels a "yes" there. For deep motion-only hill-climbing across a catalog, pair Axis 4 with the 3-pillar evaluation protocol (kinematic telemetry, single-sheet 5D vision rubric, and randomized 50/50 blind pairwise A/B) in the [Cinematic evaluation framework](../../ink-illustration-animation/references/cinematic-eval-framework.md).

Score every new or revised asset (and every before/after skill benchmark) from **1 to 5** on each axis:

| Axis | **1 — Failing (Reject)** | **3 — Acceptable Baseline (Revise)** | **5 — Benchmark Craft (Ship)** |
| --- | --- | --- | --- |
| **1. Brand Consistency** | Icon geometry, engraving, one line weight, gray fills, white patches, logos or text, cartoon smiles, or the look of a reference brand. | Recognizable fude ink, but pressure is flat in places, tooth is missing or decorative, or a prop is over-described. | Sits between its two GOLD anchors as if the same hand drew it: continuous pressure, uneven edges, tooth inside loaded strokes, organic corners, unified face canon, both polarities. |
| **2. Composition Quality** | Accidental tangencies, a static upright object, a narrow column or flat strip, cluttered jokes, collapse at delivery size, or fused ink that needs fragile cuts. | Readable silhouette, but weak tilt, no dark anchor, or 1–2 tight channels at `160 × 120`. | Passes the suppression test; clear gesture and one imbalance; fills `58–80%` of the frame; one dark anchor and quiet white areas; crisp at the smallest token; parts separate cleanly. |
| **3. Visual Storytelling Clarity** | Fails the blind read; abstract without a headline; wrong register. | The viewer guesses the domain, but the verb is hesitant or props compete. | Instant blind recognition of the verb; one actor, one object, one relationship; exact register; still clear with the ticks hidden. |
| **4. Animation Subtlety & Effectiveness** | A sway or pulse without a story, Act III is Act II in reverse, a pop or snap at the seam, ink scaling, `skewX` shear, contact slip, dark-mode bleed, or idle motion at rest. | Three acts and a clean seam, but one act is thin, the return has a weak reason, followers compete, or beats are equal. | A complete short film: anticipation, one hero action with overlap, a motivated return; all 12 principles at the right amplitude; `0.00%` and C2 at the seam; locked contacts; constant brush weight; smooth exits. |
| **5. Reusability & Scalability** | Collides with existing catalog silhouette (e.g., another cuffed hand pinching a card or 4-legged desk), violates archetype mix cap, or breaks modular style conventions. | Fresh enough for one product screen, but prop vocabulary or rig structure is slightly brittle or narrow across adjacent domains. | Zero collision with existing catalog or Scout/Claude motifs; strengthens archetype & register diversity; cleanly packaged under `styles/<style>/` with scene-specific provenance and low-maintenance island rig. |

### Release & Promotion Gates
An illustration + animation ships **only** when ALL three gates pass:
1. **Score average & pairwise hill-climb gate:** Mean across the 5 axes **`≥ 4.0 / 5.0`** (or, for catalog-wide motion hill-climbs, strictly monotonic single-sheet lift across all 5 dimensions plus a decisive **randomized 50/50 blind pairwise A/B** win rate against baseline with zero unaddressed regression losses).
2. **Axis floor:** **No individual axis below `3`**.
3. **Zero hard-invariant violations:**
   - Zero readable text, logos, `⌘`, or UI chrome.
   - Zero light/dark polarity bleed or opaque white knockout patches.
   - Zero blind comprehension hard fails, and no "yes" in the rejection gate.
   - `seek(0)` and `seek(duration)` equal the static picture (`0.00%`), no pop between turns, never scaled ink, `validateRig` pass, `npm test` green, `node scripts/eval-motion-metrics.mjs --strict` green, and instant `prefers-reduced-motion: reduce` fallback.

---

## 4. Root-Cause Attribution Decision Tree

Never blindly patch the skill for a one-off bad image roll — and never keep patching one-off assets when the underlying skill rule is missing or contradictory. Classify every critique finding strictly into one bucket:

| Failure Pattern Observed | Attribution Bucket | Required Action |
| --- | --- | --- |
| Single generation roll produced a stray stroke, slightly thick hair mass, mistuned spring duration, or off-by-4px pivot; the brief and skill already forbade it. | **1. Asset / Execution Gap** | Make **one targeted edit** to the PNG/SVG or story module while preserving accepted regions; verify filmstrip & polarity; record revision delta in `provenance.json`. Do **not** bloat the skill. |
| Brief omitted collision clearance against a near-miss asset, attached no GOLD anchors, asked for fewer or even strokes instead of a simpler subject, forgot tonal register, or didn't request island separation. | **2. Prompt / Brief Gap** | Update the commission brief using the Part A Prompt Blueprint / the Part B five-sentence film brief, regenerate or re-rig, and re-run blind critique. |
| The same defect recurs across **`≥ 2` assets or domains**, two skill rules contradict each other, a rule contradicts a GOLD master, an invariant lacks an objective threshold, or a new domain register exposes an unaddressed trope/gap. | **3. Skill / System Gap** | Amend the relevant rule in `skills/open-illustration/` (`SKILL.md` + `references/*.md`), or in the grammar if it concerns the drawing, add a concrete Do/Reject example or numeric cap, run a Before vs. After test-case validation, and log a versioned entry in the Skill Changelog below. |

---

## 5. Provenance Hygiene & Skill Changelog Governance

### Provenance Hygiene (`styles/<style>/provenance.json`)
Legacy provenance repeated identical copy-pasted review text across all 20 assets. Every newly added or revised asset entry in `provenance.json` MUST include **scene-specific** review notes covering:
1. **Blind read summary:** Exact verb identified before seeing the title.
2. **Delivery size & polarity verification:** Actual sizes checked (`64×48` / `160×120` / `224×168` / `520×390`) on light (`#fdfbf6`) and dark (`#292620`) grounds.
3. **Collision clearance & archetype:** Archetype (`1–5`), tonal register, and nearest catalog IDs kept distinct.
4. **Revision / rig note:** What changed from any prior draft and whether the animation rig runs on whole islands or documented Rung-1 continuations.

### Skill Changelog Governance
Bump `skills/open-illustration/` semantically whenever a Skill/System Gap graduates into a rule update:
Rules about the drawing change only in the [GOLD Ink Grammar](../../../styles/ink-illustration/references/gold-ink-grammar.md). The skills link to it and keep no second copy.

- **PATCH (`x.y.Z`):** Clarifications, tighter numeric thresholds, or added collision/prop examples without changing invariants.
- **MINOR (`x.Y.0`):** New tonal register, optical family guidance, or animation helper convention validated on integration benchmarks or unseen holdout test cases.
- **MAJOR (`X.0.0`):** Breaking changes to canvas ratio, SVG `currentColor` contract, face canon, drawing authority, or motion model.

### Skill Changelog

| Version | Date | Triggering Evidence | Root Cause | Rule Added / Changed | Verification Basis |
| --- | --- | --- | --- | --- | --- |
| **1.0.0** | 2026-12-20 | Full audit of Sutter Health Scout, Claude.ai, and all 20 legacy ink masters + 25 animation stories, plus v1 peer review hardening. | Five structural skill gaps: no articulated reference lineage; 8/15 cuffed-hand & 5/5 4-legged-desk collapse + 3-way face drift; uncalibrated Disney theatricality vs. subtle stillness; boilerplate provenance; fragmented single-style skills. | Created unified `open-illustration` skill (Part A Design + Part B Animation + Evolutionary Feedback Loop) with Extract-vs-Do-Not-Copy matrix, unified quiet dot-eye profile face canon, 5-archetype targets + hard incremental gate (legacy grandfathered), 4-register tonal ladder, "Clarify, Never Decorate" gate, visible-action Restraint Tiers intersected with format durations, endpoint-verified filmstrip protocol, and fresh-context blind evaluation rubric. | Cross-checked against `src/ink-catalog.ts`, `scripts/{vectorize-ink,analyze-ink-topology,build-animation-manifests,verify-animations}.mjs`, `animation/engine/{player,physics,svg-rig}.mjs`, and `test/{artwork,animation}.test.mjs`; pending integration benchmark validation (`A21 note-taking`, `A22 document-writing`, `A23 legal-work`) and future holdout domain tests. |
| **1.1.0** | 2026-12-20 | Blind static critiques and Round 1 → Round 2 Playwright light/dark filmstrip audits across three cross-domain integration benchmarks (`note-taking`, `document-writing`, `legal-work`). | Four repeatable generation & motion-craft traps surfaced under empirical audit: realistic character-face/drapery drift beside oversized props; Chromium `.5` subpixel edge shimmer from non-zero `basePivot` / residual `96%` transforms; ~350 ms frozen `72%–96%` travel plateaus from early-peaking curves; and premature `8%` opening ink erasure in `holds: false` re-trace stories. Plus dynamic count derivation landed in tests & manifest builder. | Added Part A **Figure-Anchor & Simplification Rule** (bold figure anchor pairing, iconic head proportions, zero eyebrows/nose-bridge/clothing wrinkles); added Part B **Stationary `basePivot: [0, 0]` & Integer ViewBox Pivot Rule** + C2 `95–96%` terminal convergence; codified **3-Phase C1 Distributed Glide Cadence** (`~80–84%` at `72%`, `100%` at `95–96%`); added **Opening Ink-Intact Rule** for `holds: false` re-traces; updated registration notes for dynamic counts in `test/animation.test.mjs` and `scripts/build-animation-manifests.mjs` (keep `index.html`/`README.md` totals synced). | Verified across Round 2 Playwright filmstrips, `npm test`, GFM link/anchor checks, and `SKILL.md <= 140` lines budget. |
| **2.0.0** | 2026-12-26 | Pixel audit of the 30 scenes against the Scout references and the strongest ink masters. The first versions of A24–A27 looked like engravings, those of A28–A30 like UI icons, and A21–A23 had begun to drift. | Eleven rules in 1.1.0 worked against the approved masters (table below). The motion model allowed only one short gesture. | New owner for the drawing language: the GOLD Ink Grammar, with a 9-level hierarchy, anchor routing for every family and subject, negative tooth in all families, no engraving, and a 10-point rejection gate. New motion model: three-act films of 2.8–5.8 s that loop without a seam on hover and click. Restraint Tiers are gone; format sets the duration and register sets the amplitude. | Stroke widths, envelopes and ink share measured on the PNG masters; zero speed and acceleration at the seam checked numerically for each loop helper; the code sample of Part B run against the engine. **Not tested yet:** new scenes made from this text alone, by a fresh author and with a blind review. |
| **2.1.0** | 2026-12-28 | Round 0 → Pass 3 closed-loop hill-climb across all 30 Ink scenes using 9-frame anonymized Chrome 159 strips, per-pair 50/50 blind pairwise A/B, and kinematic telemetry (Round 0 baseline: single-sheet composite `3.14 / 5.00`, 29/30 below `4.0`; D1 `3.38`, D2 `3.08`, D3 `2.92`, D4 `2.78`, D5 `3.60`; kinematic index artificially `66` on `bend()`-only `team`, `share`, `collaboration`). | Six Round 0 systemic failure modes (`>= 2` scenes each: popping/inverted `mountContactShadow`, hairline `chime`/`gust` & thin `inkStroke`, `followChain` offset under-scaling without gravity-plumb, double-bob & dead static plateaus, double-ink overlays & mid-turn wipe dots, `ctx.moves`-only telemetry blind spot) plus five Pass-2→Pass-3 craft regressions exposed by pairwise A/B (`attachPaths` seam tear past `slotClip`, `bend()` arm rubber-stretch, additive chain sway sign, sub-floor nose slump & stranded ground dashes, diagonal vs. grid-flush note alignment). | Replaced legacy WAAPI/`ctx.track`/`ctx.drawExtra` docs with the zero-WAAPI cinema kernel (`move`, `drive`, `bend`, `flow`, `restUncut`, `cinema-fx.mjs`); codified the 6 cinema lenses, single-writer `bend()`, `68%`/`88%` quiet-ending gate, honest height/load shadows (`0` by `88%`), fude-weight `inkStroke` ribbons, `followChain` offset + strict `-beamRot` plumb counter-rotation (`zeta >= 0.65`), single-arc living *ma*, single-ink `sweepReveal`, static-tick clearance, 4× crop seam/limb-proportion checks, floor-flush tilts & grid-parallel placement, micro-spot `2800–4200 ms` range, and dry-run guards; shipped 3-pillar [cinematic-eval-framework.md](../../ink-illustration-animation/references/cinematic-eval-framework.md) and [`scripts/eval-motion-metrics.mjs`](https://github.com/phil8-li/open-illustration/blob/main/scripts/eval-motion-metrics.mjs). | **Telemetry (R0→P1→P3, `--strict`):** `avgKinematicIndex` `95.6 → 95.9 → 98.4 / 100`, `avgMaHoldMs` `706 → 756 → 893 ms`, `avgTailRatio` `0.021 → 0.017 → 0.004` (`5.2×` quieter), `doubleBobCount` `8 → 8 → 1`, `deadPlateauCount` `1 → 0`, `hairlineFxCount` `3 → 0`, `lateShadowCount` `1 → 0`, `30/30` `restExact` & `hardCraftPass`. **Single-sheet blind rubric (R0→P1→P2):** strictly monotonic across all 5 axes (`3.14 → 3.23 → 3.31`; D1 `3.38→3.46`, D2 `3.08→3.26`, D3 `2.92→3.08`, D4 `2.78→2.93`, D5 `3.60→3.92`). **Blind pairwise A/B (P3 vs. R0, 30/30 freshly judged, per-pair mixed 15 X / 15 Y across all 6 sheets, zero ties):** **`24/30` (`80.0%` blind preference; `13/15` on X, `11/15` on Y)** — `24–6` on D1/D2, `23–5–2` (`82.1%` decided) on D3, `24–5–1` (`82.8%` decided) on D4, `20–6–4` (`76.9%` decided) on D5, with `5/5` sweeps on States-Micro, Canvas, and People-B (R0 preferred on `loading`, `empty`, `loading-micro`, `welcome`, `first-project`, `legal-work`). |
| **2.2.0** | 2026-12-31 | Drafts of one-time actions outside the catalog, and pictures shown on sibling pages. | Smooth easing on separate tracks made actions slide, and equal frames did not make pictures look equally large. | Added [Weight, contact and depth](part-b-illustration-animation.md#weight-contact-and-depth-how-an-action-becomes-organic) to Part B and [Align a set by its ink](part-a-illustration-design.md#align-a-set-by-its-ink-not-by-its-frame) to Part A. | Link and structure tests. **Not tested yet:** new scenes made from these rules, by a fresh author and with a blind review. |
| **2.3.0** | 2026-12-31 | Expansion to `quiet-ink` sets, 40×40 list spots, and the vendor-independent image-model pipeline. | Agents lacked a single routing table distinguishing `quiet-ink` (`page`/`sheet`/`spot`, `loop: false`) from `ink-illustration` (4:3 looping), or program vs image-model routes. | Added "Pick the right route" table and links to [MAKE-YOUR-OWN-SET.md](https://github.com/phil8-li/open-illustration/blob/main/docs/MAKE-YOUR-OWN-SET.md), [SETS.md](https://github.com/phil8-li/open-illustration/blob/main/docs/SETS.md), [LIST-SPOTS.md](https://github.com/phil8-li/open-illustration/blob/main/docs/LIST-SPOTS.md), and [IMAGE-PIPELINE.md](https://github.com/phil8-li/open-illustration/blob/main/docs/IMAGE-PIPELINE.md); kept `src/ink-core.ts` and `guide.json` registration untouched for legacy ink scenes. | `npm test` (incl. `test/package.test.mjs` link checks and `test/guide.test.mjs`), `aeo-gen --check`, `aeo-audit`. **Not tested yet:** end-to-end timed fresh-agent trial from one sentence alone. |

### What 2.0.0 replaced

Do not bring these rules back.

| # | Rule in 1.1.0 | Why it failed | Rule now |
| --- | --- | --- | --- |
| 1 | `SKILL.md`: micro-spots are "one primitive object relationship" with zero texture | Read as geometric primitives, so it produced icons | [Miniature editorial brush illustration](../../../styles/ink-illustration/references/gold-ink-grammar.md#7-optical-families) |
| 2 | Part A §3: no dry brush in micro-spots | A19 and A20 have it | [Tooth in every family](../../../styles/ink-illustration/references/gold-ink-grammar.md#4-negative-dry-brush-tooth), as negative space |
| 3 | Part A §6: "3–8 bold strokes max" | A19 has more parts and reads at once | Budget competing ideas, not strokes |
| 4 | Part A §9: the prompt asked to omit texture and use few continuous strokes | Went straight into prompts | One [voice block](../../../styles/ink-illustration/references/gold-ink-grammar.md#13-prompt-blocks) for all families |
| 5 | Visual anchors were required only for figures | Objects had no visual reference | [Two GOLD anchors](../../../styles/ink-illustration/references/gold-ink-grammar.md#2-gold-anchors) for every family and subject |
| 6 | Technical register: "crisp architectural alignment", "zero whimsy" | Read as technical drafting | [Register changes behavior, not the medium](../../../styles/ink-illustration/references/gold-ink-grammar.md#11-register-changes-the-behavior-not-the-medium) |
| 7 | "Specify exact physical hardware" | Rewarded inventories of detail | One identifying feature, then stop |
| 8 | Tertiary marks included "surface accents" and "stitching/binding details" | Permitted engraving | Shorthand only, and [no engraving](../../../styles/ink-illustration/references/gold-ink-grammar.md#8-editorial-simplification-no-engraving) |
| 9 | Zero ticks by default | GOLD scenes use them well | [Physical punctuation](../../../styles/ink-illustration/references/gold-ink-grammar.md#10-ticks-are-physical-punctuation) |
| 10 | Solid ink 10–18% of an undefined area, 60–70% open ground | Led to thin, descriptive lines | [Measured envelope and ink share](../../../styles/ink-illustration/references/gold-ink-grammar.md#6-figure-ground-and-solid-ink), as a check and not a quota |
| 11 | Quotas and the living-prop limit outranked drawing quality | Physical behavior was avoided | Anti-repetition is level 7, and [expressiveness is not anthropomorphism](../../../styles/ink-illustration/references/gold-ink-grammar.md#9-physical-expressiveness-is-not-anthropomorphism) |
