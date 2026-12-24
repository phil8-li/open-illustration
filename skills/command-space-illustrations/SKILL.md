---
name: command-space-illustrations
description: Create, review, and revise Command Space Ink illustrations with caption-independent visual clarity, optical scale discipline, brand independence, and animation-ready construction.
license: MIT
---

# Command Space Illustrations

A Command Space Ink illustration is a caption-independent physical story, expressed through an iconic silhouette, pressure-varied brushwork, purposeful negative space, and one playful change of scale or behavior. It must remain recognizable at its intended display size, in light or dark theme, without branding or motion—and its actors, contacts, joints, and hidden geometry must be constructed so the same drawing can move convincingly without being redesigned.

Read the unified **[Open Illustration Design System skill](../open-illustration/SKILL.md)** (and its [Part A design guide](../open-illustration/references/part-a-illustration-design.md), [reference lineage](../open-illustration/references/reference-principles.md), and [blind evaluation rubric](../open-illustration/references/evolution-and-evaluation.md)) for the domain-agnostic design system, unified character-face canon, and cross-domain anti-repetition matrix. Also read the [Command Space Ink style guide](../../styles/command-space-ink/README.md), its [catalog](../../styles/command-space-ink/catalog.json), and the companion [illustration animation skill](../command-space-illustration-animation/SKILL.md). Keep the [historical filled-vector family](../../styles/command-space-filled/README.md) as a distinct archived style.

---

## 1. Choose the story and scale

Start with the product surface and the person's situation. Name the concrete verb, the intended next action, the composition family, the application display token, and existing reference anchors before generating anything.

- **One unmistakable action:** The drawing must explain one physical action without its caption.
- **Brand independence:** Command Space Ink communicates through recognizable objects, physical relationships, and human gestures—not logos. Do not draw the Command symbol (`⌘`), wordmarks, branded badges, letterforms, or readable text anywhere in the illustration. Preserve established character relationships (such as the helpful paperclip holding a drafted sheet, the bookmarked folder, and two people exchanging an invitation) without placing any logo on the props. Simple abstract strokes suggesting document lines or diagrams are permitted only when subordinate to the action and unreadable as text.
- **Reuse before commissioning:** Reuse an approved master when the action is already covered. Commission a new scene only when the story genuinely differs. Routine status indicators, inline errors, search controls, verification codes, and transient notifications generally need functional UI text or glyphs; use illustration only for dedicated empty states, onboarding, or explanatory surfaces.

### Composition families and application display tokens

All 20 reviewed masters share a `1448 × 1086` (4:3) source resolution, but they belong to **three optical composition families** delivered across **six application size tokens** (`src/ink-core.ts`):

| Composition family | App size tokens (max px) | Primary review size | Story & visual construction |
| --- | --- | --- | --- |
| **Micro-spot** | `micro-spot` (`64 × 48`) | **64 × 48** | One primitive object relationship (e.g., pencil on a note, hand placing a page in a folder). Optically bold contours (~29–45 source units so strokes read at ~1.3–2 CSS px at 64 px), no full figures, no fine texture or hatching, no small labels. Never shrink a compact or canvas scene into a micro-spot. |
| **Compact** | `inline` (`112 × 84`), `compact` (`160 × 120`), `spot` (`224 × 168`, default), `hero` (`400 × 300`) | **160 × 120** and **224 × 168** | One clear physical action with one figure, two cooperating actors, or cropped hands and a minimal explanatory prop set. Pressure-varied contours with selective dry brush. |
| **Canvas** | `canvas` (`520 × 390`), responsive `hero` (`400 × 300`) | **520 × 390** and **400 × 300** | One dominant action anchored inside a richer room or workspace context. Secondary context props are grouped and visually subordinate so the primary action reads immediately. |

---

## 2. Visual design grammar

Replace vague style adjectives with enforceable construction rules:

### A. Silhouette hierarchy
- Identify **one actor**, **one acted-upon object**, and **one physical relationship** before adding any interior detail.
- Use **one deliberate exaggeration** in scale or behavior (an oversized folder, a pencil propping a door, a living paperclip) to give the drawing personality. Avoid competing visual jokes.
- **Suppression test:** Mentally hide document lines, interior panel rules, dry-brush breaks, and emphasis ticks. The primary silhouette and action must still read immediately.

### B. Figure-ground contrast and anti-tangency
- Anchor the drawing with restrained solid ink masses (hair, trousers, shoes, bell mouths, pencil graphite tips) balanced against generous open, unfilled interiors.
- Separate foreground from background via overlap, contour hierarchy, and negative space—never gray fills, drop shadows, gradients, or paper textures.
- **Zero accidental tangencies:** Where two objects meet, draw an unmistakable physical contact or overlap. Where they do not touch, protect a clear channel of negative space that remains open at the smallest delivery size.

### C. Relative line-weight hierarchy
Keep local fude brush pressure variation within three clear optical stroke-weight tiers (always solid 100% `currentColor` ink — never gray fills or reduced opacity):
- **Primary (100%):** Dominant silhouettes, load-bearing edges, and contact-defining contours (hands, character outlines, primary prop perimeters).
- **Secondary (60–80%):** Interior construction, subordinate props, architectural panels, and secondary folds.
- **Tertiary (35–55%):** Abstract document strokes, label contents, and restrained internal accents. Never let document lines or label boxes outweigh the folder, card, or hand holding them.

> For human figures, follow the unified **quiet editorial profile / minimal dot-eye face canon** (zero drawn cartoon smiles) and pre-ideation anti-repetition quotas defined in [Open Illustration Part A](../open-illustration/references/part-a-illustration-design.md).

### D. Dry-brush discipline
- Concentrate dry-brush breaks along long outer strokes, directional turns, and broad filled masses so gaps follow brush travel and pressure.
- Keep critical contact surfaces, fingertips, facial profiles, hinge seams, and small identifying curves continuous.
- Never scatter uniform distress noise, random grain, or ornamental crosshatching. Keep micro-spots free of fine texture.

### E. Margins, negative space, and emphasis marks
- Distinguish **outer margin** (~10–15% optical breathing room on the dominant axis), **internal negative space** (open channels between limbs and props), and **motion clearance** (extra air in the direction a hand, door, card, or bell will travel).
- Use radiating emphasis ticks only when opt-in justified (default to zero ticks; never in formal registers): prefer at most one quiet primary cluster of 2–3 detached marks clarifying an invisible focal force or acoustic cue, and never use ticks to rescue an unclear action.

### F. Light and dark polarity
- Deliver a single transparent, path-only ink layer using `fill="currentColor"` (`fill-rule="evenodd"`).
- Treat uninked interiors as transparent negative space, never white paint. Never rely on white knockout patches, baked paper grounds, or CSS color inversion.
- Review both light (`#262c28` on `#fdfbf6`) and dark (`#f4ecde` on `#292620`) surfaces: verify that inverted solid masses (hair, trousers) do not overpower line work and narrow negative channels do not visually close.

---

## 3. Animation-ready illustration construction

Interactive stories animate every reviewed scene directly from its static vector paths (`styles/command-space-ink/animation/`). Plan motion construction **before** finalizing the drawing so animation does not require expensive downstream repairs:

1. **Actor & contact plan:** Before drawing, list what stays stationary (ground plane, inbox tray, folder pocket, door jamb), what moves independently (limbs, head, lid, sheet, bell, clapper, ticks), and every physical contact (`feet → floor`, `hand → grip`, `lid → spine`, `sheet → pocket`).
2. **Three-to-four pose check (Pose-to-Pose):** Verify the composition works across **Rest** (the static drawing), **Anticipation** (grounded weight load or preparation without reversing the primary meaning), **Action extreme** (peak reach/opening/lift with clear silhouette), and **Settle** (relaxed arrival). If the extreme pose causes impossible limb extension, tangencies, or frame clipping, adjust the static composition first.
3. **Clear line of action & limb separation:** Give characters an expressive asymmetric line of action. Keep arms, hands, hair, and props cleanly separated or clearly overlapped so limbs can rotate on natural anatomical joints without colliding into one ambiguous black mass.
4. **Seam-safe joints & hidden geometry:** Place natural separation opportunities at cuffs, collars, waistlines, ankles, and prop rims. Plan what lies behind foreground occluders (a page's lower wall inside a tray, a door panel behind a figure, an arm behind a torso) in a short construction note rather than painting it into the static PNG.
5. **Disney 12-principles alignment:** Preserve solid volume and constant brush weight; plan posture compression through bendable joints rather than rubbery scaling; separate loose secondary elements (ribbons, hair, ticks) cleanly from primary silhouettes. See [command-space-illustration-animation](../command-space-illustration-animation/SKILL.md) for the full motion contract.

---

## 4. Generate or edit

- Distinguish **style anchors** (`first-project-micro`, `sign-in`, `welcome-canvas`), **story anchors** (`artifacts` paperclip, `recents` bookmark, `team` invitation), and **edit targets** explicitly.
- For a new scene, preserve the ink grammar and invent a fresh composition. For an edit, modify only the requested defect while preserving accepted contours, gesture, proportions, perspective, and focal hierarchy.
- Use raster generation intermediates (`1448 × 1086` black ink on pure white) when generating new scenes, then trace to transparent path-only SVG for app delivery (no embedded bitmaps or paper grounds). Keep raw prompts and private scratch records out of tracked files.

### Prompt structure
- **Situation & verb:** Concrete action shown and the user's next step.
- **Scale & anchors:** Composition family (`micro-spot` / `compact` / `canvas`), intended display px, and named reference images with their roles.
- **Drawing voice:** Bold pressure-varied fude brush contours (Primary 100% / Secondary 70% / Tertiary 45% stroke weight — omit Tertiary lines and fine dry-brush for `micro-spot`), selective directional dry-brush gaps (`compact`/`canvas`), open interiors, restrained solid ink anchors, and one playful scale or behavioral twist.
- **Animation-ready composition:** 4:3 frame with 10–15% optical margin plus motion clearance, unmistakable contacts, clean negative-space channels between moving parts, and natural cuff/collar/rim seams.
- **Hard constraints:** Zero logos, zero `⌘`, zero baked text, zero UI chrome, borders, gray paper texture, or cast shadows.
- **Edit invariants (for revisions):** Exact elements that must remain unchanged.

---

## 5. Review and acceptance checklist

Describe the drawing **before** reading its title, then verify every item at actual delivery size on light and dark grounds:

### Story & brand independence
- [ ] A fresh viewer identifies the concrete action without the caption or motion.
- [ ] One deliberate exaggeration of scale or behavior carries personality; no competing visual jokes.
- [ ] Zero `⌘`, logos, wordmarks, readable text, or UI chrome appear anywhere.

### Visual clarity & construction
- [ ] Dominant silhouettes read cleanly with internal details suppressed.
- [ ] Primary contours visibly outweigh subordinate document lines, labels, and panel rules.
- [ ] Solid ink masses anchor the scene without closing up open interiors.
- [ ] Dry-brush breaks reinforce brush direction; fingertips, contacts, and joints stay continuous.
- [ ] No accidental tangencies; clear air separates non-touching limbs and props.

### Scale, polarity & motion readiness
- [ ] Passes at actual delivery size (`64 × 48` micro, `160 × 120` & `224 × 168` compact, `520 × 390` canvas) and matches the PNG master cleanly after tracing.
- [ ] Light and dark polarity both preserve hierarchy and open negative channels.
- [ ] Moving actors, pivots, contacts, hidden continuations, and clearance envelopes are clear and feasible without redesigning the static drawing.

Make one targeted revision per material defect while preserving accepted regions. For ambiguous stories or major skill changes, run an independent read-only review without supplying the expected caption.

---

## 6. Trace, register, and deliver

1. Save the accepted clean PNG master with a new version beside its SVG in `styles/command-space-ink/artwork/`.
2. Install dependencies with `npm ci` and trace the master with explicit `<master.png> <drawing.svg>` paths (do not use legacy `--all`): `npm run trace -- <master.png> <drawing.svg>`.
3. Verify transparent `currentColor` ink contours on light and dark grounds at actual delivery size (use the [specimen sheet](https://phil8-li.github.io/open-illustration/) in **Actual size** and **Compare polarity** modes). Reserve the 4:3 frame before load and mark decorative illustrations `aria-hidden="true"` / `alt=""`. Note that `illustrationSizeFor()` in `src/ink-core.ts` enforces micro-spot vs. non-micro in TypeScript (defaulting non-micro to `spot`), while compact vs. canvas sizing is enforced via author QA.
4. Update `styles/command-space-ink/catalog.json`, `styles/command-space-ink/provenance.json` (with SHA-256 digests and scene-specific review notes), and `illustrationCatalog` in `src/ink-core.ts` (with `microSpotIllustrations` when adding a micro-spot) **before** analyzing topology (the analyzer enumerates `catalog.json`). `npm run build` works only after the guide has the scene: when its story exists, add `intent`, `emotion`, `contexts`, `avoid`, `keywords` and `alt` to `styles/command-space-ink/guide.json`, then run `npm run guide`, `npm run build`, `npm run variants` and `npm run assets:verify`. "Add an ink scene" in the repository's [CONTRIBUTING.md](https://github.com/phil8-li/open-illustration/blob/main/CONTRIBUTING.md#add-an-ink-scene) has the full order.
5. Because animation topology depends on the exact traced SVG subpaths, any redraw or re-trace requires regenerating topology (`node scripts/analyze-ink-topology.mjs`), verifying actor/island correspondence, rebuilding manifests (`node scripts/build-animation-manifests.mjs`), keeping human-facing gallery/doc totals in `index.html` and `README.md` updated (`test/animation.test.mjs` and `scripts/build-animation-manifests.mjs` derive expected counts dynamically from `catalog.json` + archive folders), and re-checking filmstrips (`scripts/verify-animations.mjs`) alongside `npm test`.
