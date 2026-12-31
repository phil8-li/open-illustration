---
name: ink-illustration
description: Create, review, and revise scenes in the Ink Illustration style as GOLD-anchored fude brush drawings, with caption-independent clarity, optical scale discipline, brand independence, a hard icon-versus-illustration rejection gate, and animation-ready construction.
license: MIT
---

# Ink Illustration

An Ink Illustration scene is a physical story that needs no caption, drawn with a fude brush pen. It stays recognizable at its display size, in light and dark, without branding and without motion. Its parts are placed so that the same drawing can become a looping film.

This is the short working guide for the style. The owners of the rules are:

- **[GOLD Ink Grammar](../../styles/ink-illustration/references/gold-ink-grammar.md): required reading before you draw or revise a master.** It owns anchors, brush pressure, dry-brush tooth, organic form, simplification, ticks and the rejection gate.
- [Open Illustration skill](../open-illustration/SKILL.md) 2.2.0 and its [Part A guide](../open-illustration/references/part-a-illustration-design.md): face canon, registers, anti-repetition, prompt blueprint. The [evaluation protocol](../open-illustration/references/evolution-and-evaluation.md) covers blind tests and scores.
- [Style guide](../../styles/ink-illustration/README.md) and [catalog](../../styles/ink-illustration/catalog.json): the scenes that exist.
- [Animation skill](../ink-illustration-animation/SKILL.md): what happens after the trace.

Keep this drawing voice in every prompt:

> Bold irregular brush-pen contours, changing pressure, selective directional dry-brush gaps inside loaded ink, simple connected hands, generous open interiors, and one expressive change in scale, poise or behavior.

Never turn a miniature illustration into an icon. Never turn a mechanical subject into a technical drawing. Never use a formal register as a reason to remove the hand.

---

## 1. Choose the story and scale

Start with the product surface and the person's situation. Name the verb, the next action, the family and the display token.

- **One unmistakable action** that reads without its caption.
- **No branding:** no Command symbol (`⌘`), wordmarks, badges, letters or readable text. Uneven strokes may stand for lines of prose if they stay subordinate.
- **Reuse first.** Commission a new scene only when the story differs. Routine status, inline errors, search fields, zero-match search results, menus, table rows, dialogs, settings, and verification codes need text or glyphs, not illustration (an unused, empty search *page* before any query is entered is allowed). See [MICRO-SPOTS.md](https://github.com/phil8-li/open-illustration/blob/main/docs/MICRO-SPOTS.md).

All 35 masters are `1448 × 1086` (4:3). They belong to three composition families with six app size tokens (`src/ink-core.ts`):

| Family | App size tokens (max px) | Primary review size | Construction |
| --- | --- | --- | --- |
| **Micro-spot** | `micro-spot` (`64 × 48`) | **64 × 48** | A miniature editorial brush illustration, never an icon. One dominant object and at most one second actor, mark or cropped hand. Chunky tilt, changing pressure, local tooth in thick strokes. No full figures or small labels. Never shrink a larger scene. |
| **Compact** | `inline` (`112 × 84`), `compact` (`160 × 120`), `spot` (`224 × 168`, default), `hero` (`400 × 300`) | **160 × 120** and **224 × 168** | One clear action with one figure, two actors or cropped hands, and one or two props. |
| **Canvas** | `canvas` (`520 × 390`), responsive `hero` (`400 × 300`) | **520 × 390** and **400 × 300** | One dominant action in a room. Context is grouped and lighter than the action. |

---

## 2. Open the anchors

Open the **full-size PNG** of at least two GOLD masters, attach them to the generation, and give each a role. The [anchor table](../../styles/ink-illustration/references/gold-ink-grammar.md#2-gold-anchors) has a row for every subject. The two most used:

- **Micro-spot:** always `add-note-micro` (A20) and `first-project-micro` (A19).
- **Objects, tools and containers:** `sign-in` (A09) with `notifications` (A10) or `artifacts` (A01).

Keep three kinds of reference apart: **style anchors** (GOLD, for the hand), **story anchors** (an existing relationship that must survive, such as the paperclip that holds a sheet), and **edit targets** (the drawing that you revise). A17, A18 and A21–A30 are never style anchors.

---

## 3. Draw

1. **Gesture first.** Choose the main diagonal or curve and one physical imbalance: a lean, a sag, a lifted lid, a pull. Then place the object on it.
2. **Pressure is continuous.** A long stroke lands, loads, swells in the turn and releases. Its two edges are not parallel. "Primary" and "tertiary" name importance, not line widths.
3. **Tooth is missing ink inside a thick stroke,** along the brush. Use it in every family. Keep contacts, fingertips, eyes and hinges solid.
4. **One solid black shape** anchors the eye. Large interiors stay open and transparent.
5. **One identifying feature for each prop.** No rims, ribs, spokes, turned posts, reflections, hatching or page-edge fields.
6. **Lean and wobble are physics, not anthropomorphism.** Use them in every register. A face, limbs or intent on a thing is an exception with a limit.
7. **Ticks are punctuation:** none, or one uneven cluster of 1–3 marks at a real event. They never rescue an unclear action.
8. **Contact or clear air.** No accidental tangencies.
9. **Faces** follow the [face canon](../open-illustration/references/part-a-illustration-design.md#4-unified-character-face-canon): a minimal dot eye and no drawn smile, also when the line comes from `welcome`.

For an edit, change only the defect. Keep accepted contours, gesture, proportions and hierarchy.

Write prompts with the [blueprint](../open-illustration/references/part-a-illustration-design.md#9-prompt-blueprint--asset-registration) and paste the [voice and negative blocks](../../styles/ink-illustration/references/gold-ink-grammar.md#13-prompt-blocks) unchanged. Keep raw prompts and private notes out of tracked files.

---

## 4. Plan the film before you finish the drawing

- **Actors and contacts:** list what stays still, what moves, and every contact (`feet → floor`, `hand → grip`, `lid → rim`).
- **Three acts:** can this pose start with a small living beat, reach one large extreme, and come back **for a reason**? The static picture is the first and the last frame, so choose a moment that can be both.
- **Clearance:** leave `10–17%` of the main axis free where something will travel. Check that the extreme neither clips nor creates a tangency.
- **Seams:** leave natural breaks at cuffs, collars, rims and joints, and note what lies hidden behind foreground parts. Do not paint it into the PNG.
- This planning may move a part. It must not make the drawing flatter or more regular.

---

## 5. Gate and checklist

Make about four candidates. Describe each one **before** you read its title, then run the [10-point rejection gate](../../styles/ink-illustration/references/gold-ink-grammar.md#12-rejection-gate-illustration-or-icon) with the anchors next to it. One "yes" means a new drawing, not a repair with texture.

- [ ] A fresh viewer names the action, not a list of objects.
- [ ] At delivery size it belongs between its two anchors, on light (`#262c28` on `#fdfbf6`) and dark (`#f4ecde` on `#292620`).
- [ ] At least two main strokes visibly change pressure. No closed form has one weight.
- [ ] Tooth sits inside thick strokes. The drawing is still warm without it.
- [ ] The main object leans or gives, and one thing is exaggerated.
- [ ] No line explains a surface, a rim or a mechanism.
- [ ] The character survives with the ticks hidden.
- [ ] No `⌘`, logos, text, UI chrome, gray fills or white patches.
- [ ] Moving parts, pivots, contacts and clearance work without a redraw.

---

## 6. Compile (or trace), register, and deliver

For **new** scenes, write a short zero-import program in `styles/ink-illustration/scenes/<name>.mjs` (using the 20 built-in parts or `use: "custom"`), preview live with `npm run scenes:dev <name>`, and run `npm run scenes:build <name>`. The compiler checks geometry, motion, and style, writes the SVG/PNG masters, `motion.json`, offline SVG module, Lottie JSON, story, and topology, and registers `catalog.json`, `provenance.json`, `src/ink-core.ts`, and `guide.json` automatically — see [CONTRIBUTING.md](https://github.com/phil8-li/open-illustration/blob/main/CONTRIBUTING.md#add-an-ink-scene) for the full part table and commands.

For **legacy traced redraws** (A01–A30):

1. Save the accepted PNG master under a new version beside its SVG in `styles/ink-illustration/artwork/`. Never overwrite a published master.
2. Run `npm ci`, then trace with explicit paths (not `--all`): `npm run trace -- <master.png> <drawing.svg>`. Compare the trace with the PNG.
3. Check the SVG at actual size on light and dark, for example on the [specimen sheet](https://phil8-li.github.io/open-illustration/) with **Actual size** and **Compare polarity**. Reserve the 4:3 frame before load, and mark decorative illustrations `aria-hidden="true"` / `alt=""`.
4. Update `styles/ink-illustration/catalog.json`, `styles/ink-illustration/provenance.json` (with SHA-256 digests and review notes for this scene), and `illustrationCatalog` in `src/ink-core.ts` (with `microSpotIllustrations` for a micro-spot) **before** analyzing topology.
5. Run `node scripts/analyze-ink-topology.mjs <name>`, write the story with the [animation skill](../ink-illustration-animation/SKILL.md), and run `node scripts/build-animation-manifests.mjs`. After a redraw the island numbers can change, so correct the rig.
6. Add `intent`, `emotion`, `contexts`, `avoid`, `keywords` and `alt` to `styles/ink-illustration/guide.json`. Then run `npm run guide`, `npm run build`, `npm run variants`, `npm run assets:verify` and `npm test`. "Add an ink scene" in the repository's [CONTRIBUTING.md](https://github.com/phil8-li/open-illustration/blob/main/CONTRIBUTING.md#add-an-ink-scene) has the full order.
