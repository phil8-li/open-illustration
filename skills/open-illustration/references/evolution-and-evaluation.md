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
3. Part A Static Build (1448×1086 master → Potrace trace → register → topology → polarity/scale)
        │
4. Fresh-Context Blind Static Test (unexposed evaluator sees stripped art ONLY)
        │
5. Part B Motion Build (motion brief → Restraint Tier → island rig → endpoint & filmstrip checks)
        │
6. Dual Review: Fresh-Context Blind Motion Read (stripped strips) + Brief-Aware Craft Critique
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
- **Brief-Aware Design & Animation Critic (Craft & Rig Audit):** Reviews the same visuals *with* full access to the brief, catalog collision context, topology, and physics specs to audit fude craft, face canon, polarity parity, contacts, springs, and restraint-tier discipline.

### Integration Examples vs. True Unseen Domain Holdouts
- **Integration Examples / Benchmarks:** Concepts whose concrete props or mechanics are already referenced inside this skill (such as `note-taking`, `document-writing`, and `legal-work`) serve as **integration benchmarks** for end-to-end pipeline verification — do **not** label them "unseen test cases."
- **True Unseen Domain Holdouts:** When validating future skill updates against overfitting, test on **newly selected domains never referenced in the skill** (e.g., logistics, medical triage, version branching, financial auditing, or curriculum planning) evaluated by a fresh-context blind reviewer.

### Step-by-Step Blind Procedure
1. **Present completely stripped visuals only:**
   - **Static (Part A):** Show the traced SVG (or clean PNG) at **primary delivery size** (`64 × 48` micro-spot, `160 × 120` & `224 × 168` compact, `520 × 390` canvas) on **Light** (`#262c28` on `#fdfbf6`) and **Dark** (`#f4ecde` on `#292620`) grounds. Remove filename, slug, catalog title, alt text, and brief.
   - **Motion (Part B):** Because `scripts/verify-animations.mjs` bakes `key`, `title`, `says`, and `PASS/FAIL` metrics into filmstrip headers and frame labels, **crop/strip the header and all text labels** (or capture unlabeled frame panels) before showing filmstrips to the blind evaluator.
2. **Record the Blind Read (4 required lines):**
   - **Literal objects seen:** What physical objects/figures/tools register immediately?
   - **Inferred concrete verb:** What exact physical action is happening?
   - **Perceived tonal register:** Casual / Editorial / Technical / Formal?
   - **Immediate legibility issues:** Tangencies, ambiguous contacts, confusing motion direction, or visual clutter.
3. **Unblind & compare against the brief (scored by the brief-aware critic):**
   - **Pass:** Blind verb matches the intended user situation closely enough that a first-time user grasps the meaning without reading the headline.
   - **Soft fail (refine):** Correct domain, ambiguous verb (e.g., reads as "reading" instead of "writing," or "generic office" instead of "legal balance").
   - **Hard fail (redesign):** Misread into a different domain/action, relies on readable text/cliché icons, or collides visually with an existing catalog asset.
4. **Verify motion causality & endpoints separately:** Confirm the fresh-context blind motion read captures `cause → primary action → settle`, while the brief-aware craft critic audits rigged `lab.seek(key, 0)` / one-shot `lab.seek(key, duration)` `0.00%` endpoint fidelity (remembering `verify-animations.mjs` tolerates `<= 0.5%` restored delta, `>= 52%` silhouette, and resets held stories statically on frame 7 rather than showing `1.4×` reversal), contact locks, dark-mode occlusion, and live `1×`/`0.5×`/`0.25×` playback.

---

## 3. Five-Axis Evaluation Scorecard & Release Gates

Score every new or revised asset (and every before/after skill benchmark) from **1 to 5** on each axis:

| Axis | **1 — Failing (Reject)** | **3 — Acceptable Baseline (Revise)** | **5 — Benchmark Craft (Ship)** |
| --- | --- | --- | --- |
| **1. Brand Consistency** | Gray opacity fills, white knockout patches, logos/text/UI chrome, cartoon smiles, mixed face canons, or surface mimicry of Scout neon / Claude terracotta & L-bracket. | Pure monochrome `currentColor` fude ink with recognizable voice, but minor pressure-tier flatness, slight dark-mode mass bloom, or uneven dry-brush placement. | Unmistakable monochrome fude-ink authority: crisp `100 / 60–80 / 35–55%` weight tiers, directional dry-brush preserving continuous contacts, unified face canon, flawless light/dark polarity parity, zero reference mimicry. |
| **2. Composition Quality** | Accidental tangencies, cramped margins, cluttered multi-joke silhouette, collapses at delivery size, or mega-fused ink needing fragile 8-cut surgery. | Readable silhouette with decent margins, but 1–2 tight negative channels at `160 × 120` or awkward joint overlaps that complicate rigging. | Passes suppression test effortlessly; ~60–70% open breathing room + 10–15% margin; zero tangencies; crisp at smallest delivery token; clean island-ready separation and directional motion clearance. |
| **3. Visual Storytelling Clarity** | Fails blind caption-free read; opaque abstraction without headline; wrong tonal register (e.g., whimsical cartoon props in a legal workflow). | Blind viewer guesses the general domain, but the exact physical verb is slightly hesitant or secondary props compete mildly for attention. | Instant blind caption-free verb recognition; tight 1-actor / 1-object / 1-relationship equation; exact tonal register match from casual to formal; zero ticks needed to rescue clarity. |
| **4. Animation Subtlety & Effectiveness** | Idle loops, cartoon bounce, `skewX` leg shear, ink scaling, contact slip, frozen `70–96%` tail, dark-mode bleed, rest pop, or over-choreographed noise. | Passes `npm test` and `0.00%` rest with decent physics, but slightly busy secondary accents, suboptimal Restraint Tier, or mildly mechanical pacing. | Passes "Clarify, Never Decorate" completely; exact Restraint Tier (`1/2/3`); tactile material-calibrated springs; C1 progress-coupled arcs; locked mechanical contacts (plumb pans, nib-locked reveal); poised stillness at arrival. |
| **5. Reusability & Scalability** | Collides with existing catalog silhouette (e.g., another cuffed hand pinching a card or 4-legged desk), violates archetype mix cap, or breaks modular style conventions. | Fresh enough for one product screen, but prop vocabulary or rig structure is slightly brittle or narrow across adjacent domains. | Zero collision with existing catalog or Scout/Claude motifs; strengthens archetype & register diversity; cleanly packaged under `styles/<style>/` with scene-specific provenance and low-maintenance island rig. |

### Release & Promotion Gates
An illustration + animation ships **only** when ALL three gates pass:
1. **Score average:** Mean across the 5 axes **`≥ 4.0 / 5.0`**.
2. **Axis floor:** **No individual axis below `3`**.
3. **Zero hard-invariant violations:**
   - Zero readable text, logos, `⌘`, or UI chrome.
   - Zero light/dark polarity bleed or opaque white knockout patches.
   - Zero blind comprehension hard fails.
   - Exact `0.00%` rest identity (`seek(0)`), zero pop on restoration, `validateRig` pass, `npm test` green, and instant `prefers-reduced-motion: reduce` fallback.

---

## 4. Root-Cause Attribution Decision Tree

Never blindly patch the skill for a one-off bad image roll — and never keep patching one-off assets when the underlying skill rule is missing or contradictory. Classify every critique finding strictly into one bucket:

| Failure Pattern Observed | Attribution Bucket | Required Action |
| --- | --- | --- |
| Single generation roll produced a stray stroke, slightly thick hair mass, mistuned spring duration, or off-by-4px pivot; the brief and skill already forbade it. | **1. Asset / Execution Gap** | Make **one targeted edit** to the PNG/SVG or story module while preserving accepted regions; verify filmstrip & polarity; record revision delta in `provenance.json`. Do **not** bloat the skill. |
| Brief omitted collision clearance against a near-miss asset, failed to specify stroke-weight vs. gray opacity, forgot tonal register, or didn't request island separation. | **2. Prompt / Brief Gap** | Update the commission brief using the Part A Prompt Blueprint / Part B 5-line Motion Brief, regenerate or re-rig, and re-run blind critique. |
| The same defect recurs across **`≥ 2` assets or domains**, two skill rules contradict each other (e.g., "apply all 12 principles" vs. subtle restraint), an invariant lacks an objective threshold, or a new domain register exposes an unaddressed trope/gap. | **3. Skill / System Gap** | Amend the relevant rule in `skills/open-illustration/` (`SKILL.md` + `references/*.md`), add a concrete Do/Reject example or numeric cap, run a Before vs. After test-case validation, and log a versioned entry in the Skill Changelog below. |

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
- **PATCH (`1.0.x`):** Clarifications, tighter numeric thresholds, or added collision/prop examples without changing invariants.
- **MINOR (`1.x.0`):** New tonal register, optical family guidance, or animation helper convention validated on integration benchmarks or unseen holdout test cases.
- **MAJOR (`x.0.0`):** Breaking changes to canvas ratio, SVG `currentColor` contract, face canon, or engine invariants.

### Skill Changelog

| Version | Date | Triggering Evidence | Root Cause | Rule Added / Changed | Verification Basis |
| --- | --- | --- | --- | --- | --- |
| **1.0.0** | 2026-12-20 | Full audit of Sutter Health Scout, Claude.ai, and all 20 legacy Command Space Ink masters + 25 animation stories, plus v1 peer review hardening. | Five structural skill gaps: no articulated reference lineage; 8/15 cuffed-hand & 5/5 4-legged-desk collapse + 3-way face drift; uncalibrated Disney theatricality vs. subtle stillness; boilerplate provenance; fragmented Command-Space-only skills. | Created unified `open-illustration` skill (Part A Design + Part B Animation + Evolutionary Feedback Loop) with Extract-vs-Do-Not-Copy matrix, unified quiet dot-eye profile face canon, 5-archetype targets + hard incremental gate (legacy grandfathered), 4-register tonal ladder, "Clarify, Never Decorate" gate, visible-action Restraint Tiers intersected with format durations, endpoint-verified filmstrip protocol, and fresh-context blind evaluation rubric. | Cross-checked against `src/ink-catalog.ts`, `scripts/{vectorize-ink,analyze-ink-topology,build-animation-manifests,verify-animations}.mjs`, `animation/engine/{player,physics,svg-rig}.mjs`, and `test/{artwork,animation}.test.mjs`; pending integration benchmark validation (`A21 note-taking`, `A22 document-writing`, `A23 legal-work`) and future holdout domain tests. |
| **1.1.0** | 2026-12-20 | Blind static critiques and Round 1 → Round 2 Playwright light/dark filmstrip audits across three cross-domain integration benchmarks (`note-taking`, `document-writing`, `legal-work`). | Four repeatable generation & motion-craft traps surfaced under empirical audit: realistic character-face/drapery drift beside oversized props; Chromium `.5` subpixel edge shimmer from non-zero `basePivot` / residual `96%` transforms; ~350 ms frozen `72%–96%` travel plateaus from early-peaking curves; and premature `8%` opening ink erasure in `holds: false` re-trace stories. Plus dynamic count derivation landed in tests & manifest builder. | Added Part A **Figure-Anchor & Simplification Rule** (bold figure anchor pairing, iconic head proportions, zero eyebrows/nose-bridge/clothing wrinkles); added Part B **Stationary `basePivot: [0, 0]` & Integer ViewBox Pivot Rule** + C2 `95–96%` terminal convergence; codified **3-Phase C1 Distributed Glide Cadence** (`~80–84%` at `72%`, `100%` at `95–96%`); added **Opening Ink-Intact Rule** for `holds: false` re-traces; updated registration notes for dynamic counts in `test/animation.test.mjs` and `scripts/build-animation-manifests.mjs` (keep `index.html`/`README.md` totals synced). | Verified across Round 2 Playwright filmstrips, `npm test`, GFM link/anchor checks, and `SKILL.md <= 140` lines budget. |
