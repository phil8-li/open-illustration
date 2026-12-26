# GOLD Ink Grammar

This file owns the drawing language of Ink Illustration: brush pressure, dry-brush tooth, organic form, simplification, anchors and the rejection gate. The skills link here and do not repeat its numbers. If another file disagrees with this one about how a drawing looks, this one is right.

> **Drawing voice:** bold irregular brush-pen contours, changing pressure, selective directional dry-brush gaps inside loaded ink, simple connected hands, generous open interiors, and one expressive change in scale, poise or behavior.

An Ink illustration is an editorial brush drawing of a physical event. It is never a geometric icon, a technical engraving, a product diagram or an outline from a stock library.

---

## 1. Hierarchy of authority

When two rules disagree, the one with the lower number decides.

1. **GOLD visual masters**: the reviewed PNG files in section 2.
2. **Physical story**: a viewer names the action without the caption.
3. **Fude brush voice**: the sentence above.
4. **Gesture and pressure**: stroke history, silhouette, figure and ground.
5. **Optical scale**: micro-spot, compact, canvas.
6. **Tonal register**: casual, editorial, technical, formal.
7. **Anti-repetition**: archetypes, quotas, collision check.
8. **Animation-ready construction**: islands, seams, pivots.
9. **Tracing and delivery**: Potrace settings, file layout.

- A lower level never changes the drawing without saying so. A rig is no reason to replace a drawn wheel with a circle. A quota is no reason to draw a static object where an action is needed.
- If a number in this file disagrees with a GOLD master, follow the master and record the exception in `provenance.json`.
- This order settles questions about the drawing. The product contracts always hold: no text, no logos, one transparent `currentColor` layer, light and dark both legible.

---

## 2. GOLD anchors

### Inspect the masters first

Before you generate or revise a master, open the full-size PNG of **at least two GOLD anchors** and pass them to the generator as images. Names, text summaries, thumbnails and unreviewed drafts do not replace them. Give each anchor a role: contour, pressure, tooth, gesture, scale relationship, figure-ground or optical density.

Anchors transfer the drawing grammar. Do not copy their composition, props or faces.

| Subject | Primary anchor | Second anchor | Take from them |
| --- | --- | --- | --- |
| **Every micro-spot** | [A20 add-note-micro](../artwork/add-note-micro-v2.png) | [A19 first-project-micro](../artwork/first-project-micro-v2.png) | Chunky tilt, real contact, pressure, tooth at 64 × 48 |
| Compact: paper, soft or organic object | [A01 artifacts](../artwork/artifacts-v2.png) | [A09 sign-in](../artwork/sign-in-v2.png) | A yielding sheet, an object that acts |
| Compact: mechanism, tool, instrument | [A09 sign-in](../artwork/sign-in-v2.png) | [A10 notifications](../artwork/notifications-v2.png) | Hardware from a few weighted shapes |
| Compact: container, tray, vessel | [A10 notifications](../artwork/notifications-v2.png) | [A09 sign-in](../artwork/sign-in-v2.png) | A heavy lower edge, an open white inside |
| Compact: round form, curve, cord | [A11 chats](../artwork/chats-v2.png) | [A01 artifacts](../artwork/artifacts-v2.png) | Uneven ellipses, unequal repeats |
| Compact: hand and grip | [A10 notifications](../artwork/notifications-v2.png) | [A11 chats](../artwork/chats-v2.png) | Connected fingers, a cuff cut off by loose strokes |
| Compact: figure, pair, door, architecture | [A04 welcome](../artwork/welcome-v2.png) | [A01 artifacts](../artwork/artifacts-v2.png) | Diagonals, dark trousers, firm lines that are not ruled |
| Canvas: any room | [A04 welcome](../artwork/welcome-v2.png) | [A14 welcome-canvas](../artwork/welcome-canvas-v2.png) or [A16 notifications-canvas](../artwork/notifications-canvas-v2.png) | Brush voice from A04, room density from A14 or A16 |

- Status scenes such as loading, error, offline and empty have no row of their own. Choose the row of the object that you draw.
- For a round or mechanical micro-spot, add A11 or A09 as a third anchor for form only. A19 and A20 still decide the weight.
- **Faces:** A04 has a drawn smile. Take the face from A14 and follow the [face canon](../../../skills/open-illustration/references/part-a-illustration-design.md#4-unified-character-face-canon).
- **A09 has the most page-edge lines that this style allows.** Do not add more.

### Status of the catalog

| Status | Scenes | Use as a style anchor |
| --- | --- | --- |
| **GOLD** | A01, A04, A09, A10, A11, A19, A20 | Yes |
| **Pass** | A02, A03, A05–A08, A12–A16 | Only for the role that the table above names |
| **Watch** | A17, A18, A21, A22: thinner, more regular lines | No |
| **Drift** | A23: symmetric instrument, turned post, ribbed book | No |
| **Not promoted** | A24–A30, redrawn as `v2`. Their first versions failed as engraving and as icons | No, only as subject or edit target |

A scene becomes GOLD only after a review against two existing anchors at master size and at delivery size, in both polarities. A new drawing never becomes an anchor because it is new.

---

## 3. Gesture and pressure

**Start with the gesture, not with the object.** Choose the main direction of the movement first, then hang the object on it. The outline must show the movement that made it.

### A stroke has a history

A long contour lands lightly, takes load, travels, swells in a turn, drags and lifts. An example, not a waveform to repeat:

```text
compact   9 → 15 → 22 → 17 → 31 → 26 → 18 → 10
micro    14 → 20 → 28 → 22 → 40 → 32 → 24 → 15
```

**The two edges of a stroke move independently.** Under load, one edge moves out more than the other, the center shifts, and a turn gets a shoulder. A dry edge breaks up before the opposite edge does. Noise on a constant-width centerline does not give this. Draw the whole ink shape.

### Calibration in source units (1448 × 1086)

| Position in the stroke | Micro-spot | Compact | Canvas |
| --- | ---: | ---: | ---: |
| Landing or release | 12–18 | 5–12 | 3–5 |
| Interior line that identifies a part | 14–22 | 8–15 | 3–7 |
| Ordinary loaded contour | 17–32 | 13–22 | 7–15 |
| Pressure swell | 28–42 | 22–36 | 15–25 |
| Heavy turn or contact | 40–60 | 34–50 | 25–45 |
| Solid deposit | 55–125 | 45–110 | 45–110 |

These are positions on one continuum, not brush presets. **One long contour passes through several of them**, and at least two main gestures of a drawing show a clear change of pressure.

The ranges come from the masters. This is the measured width of the brush gesture, with the dry-brush gaps closed:

| Master | 10% | Median | 90% | 98% |
| --- | ---: | ---: | ---: | ---: |
| A20 | 16 | 24 | 32 | 38 |
| A19 | 14 | 17 | 23 | 29 |
| A01, A04, A09, A10, A11 | 7–13 | 11–17 | 23–43 | 30–75 |
| A14, A16 (canvas) | 3 | 5–7 | 13–17 | 26–34 |

"Primary", "secondary" and "tertiary" name visual importance. They are not three line widths. Express all of them in solid ink, never with gray or opacity.

**Reject:** one width around a closed form, identical round ends, parallel offset edges, and random trembling in place of pressure. The hand is confident and imperfect, not nervous.

---

## 4. Negative dry-brush tooth

Tooth is **missing ink inside a thick stroke**. White, tapered slits follow the travel of the brush. It is never a set of thin black lines added to a white surface.

| Dry brush | Engraving |
| --- | --- |
| Takes a little ink away | Adds lines |
| Lives inside one loaded gesture | Covers the surface of an object |
| Follows the brush | Follows the modeled volume |
| Local and irregular | Repeated and evenly spaced |

Tooth belongs in **every optical family, also in micro-spots**. A19 and A20 both have it.

| Target | Micro-spot | Compact |
| --- | ---: | ---: |
| Width of a narrow slit | 3–7 | 2–5 |
| Widest occasional slit | 8–12 | 6–9 |
| Length of a streak | 30–110 | 25–95 |
| Slits side by side | 1–3 | 1–4 |
| Places in the drawing | 1–3 | 2–5 |
| Angle to the stroke | under 12° | under 12° |

In a canvas scene, keep tooth to the foreground and to broad dark masses.

- **Good places:** the long lower edge of the page in A20, the front edge of the folder in A19, the dark strap in A09, the trousers in A04, the back of the bubble in A11, the lower edge of the tray in A10.
- **Keep solid:** nib contacts, fingertips, eyes, hinges, pivots, thin axles, cord ends, the neck of an hourglass, and small openings that must stay readable.
- At 64 × 48 much of the tooth merges into the edge. That is correct. Keep it in the master.
- **Suppression test:** with all tooth filled in, the drawing is still warm and still reads.
- **Never:** distress filters, stipple, splatter, grain, or tooth spread evenly over the drawing.

---

## 5. Organic form and poise

**Every drawing has one physical imbalance:** a leaning object, a yielding sheet, a lifted lid, a sagging line, an uneven wheel, a pulling hand. Exaggerate one thing in scale, behavior or poise. In a serious register the exaggeration is small, but it is there.

| Feature | Target |
| --- | --- |
| Tilt of the main object | 5–15° |
| Diagonal of a second prop | 20–55° |
| Angle between related edges that "should" be parallel | 1–4° off |
| Bow of a long edge | 1–3% of its length |
| Difference between paired shapes | 4–12% |
| Corner radius, compact | 8–35 units, each corner different |
| Corner radius, micro-spot | 14–50 units, each corner different |

- **A corner is a brush that changes direction.** The line comes in, loads, broadens and leaves with another pressure. Keep a sharp point where it means something.
- **Round things are not circle primitives.** Each bubble in A11 has a wide and a narrow side, and its three dots are not copies.
- **Related forms are drawn twice,** never copied, mirrored or offset.
- **Firm is not ruled.** Long edges of a door or a table may be nearly straight, but they keep a bow and a change of weight.

---

## 6. Figure, ground and solid ink

- The drawing usually fills **58–80% of the width and 58–80% of the height** of the frame. The seven GOLD masters fill 60–80% by 67–78%. A narrow column or a flat strip looks like a symbol.
- Keep 10–17% of the main axis free in the direction in which something will move, and at least one large, quiet white area.
- **At least one solid black shape carries the eye:** a strap, trousers, a bell mouth, a nib, a keyhole.
- There is no fixed share of solid ink. As a check, ink covers 12–22% of the bounding box in the GOLD masters. Outside that range, compare with the anchors side by side before you change anything.
- Inside a hollow form, the white stays white. White is transparent ground, never paint.
- Where two things touch, show a clear contact or overlap. Where they do not, leave a gap of at least 18–24 units in a compact drawing, and 34 units (1.5 px) in a micro-spot.
- In dark polarity, look at the solid shapes again. Tooth keeps them from looking like flat cream patches.

---

## 7. Optical families

**Simplify the subject, never the quality of the hand.**

### Micro-spot, 64 × 48

A micro-spot is a **miniature editorial brush illustration**. It is not an icon, a pictogram or a smaller compact scene.

- One familiar physical relationship: one dominant object, and at most one second actor, one action mark or one cropped hand.
- Chunky, tilted, uneven silhouettes, with changing pressure and one to three places of tooth in thick strokes.
- Budget competing ideas, not strokes. A19 has more than eight drawn parts and still reads at once.
- A cropped hand is allowed and often gives the warmth. A full figure is not.
- No small labels, prose lines, hairlines or surface texture. One bold shorthand mark, as on the folder of A19, is the limit.
- Never downscale a compact or canvas master.

"A leaning little hourglass, with a broad heavy lip and an uneven heap of sand" is a drawing. "Line, two mirrored curves, line, triangle" is an icon, also when it is tilted.

### Compact, 112 × 84 to 400 × 300

One actor, one object, one physical verb, and one or two props. Review at 160 × 120 and 224 × 168.

### Canvas, 520 × 390

One dominant action in a room. The foreground keeps the compact brush voice. The background may be thin (3–7 units), but it is still drawn by hand, grouped, and quieter than the action.

---

## 8. Editorial simplification: no engraving

Identify an object by its **silhouette, one or two parts that it cannot do without, and its role in the action**. Do not explain how it is made, how it reflects light or how its inside works. "Specific prop" means one identifying feature, not an inventory.

Banned, unless the physical verb needs it:

- concentric rims and nested ellipses
- parallel lines that show the thickness of a material
- tin-can ribs, cylinder bands and grooves
- wheel spokes, ornamental hubs, bearings and rail cages
- lathe-turned posts, carved plinths and decorative collars
- glass reflections, highlights, chrome and modeled shading
- dense, evenly spaced page edges
- hatching, crosshatching, contour shading, woodcut and etching
- product-diagram perspective and exploded views

**Test for each interior line:** remove it at delivery size. If nobody misses it, leave it out.

| Object | Draw | Leave out |
| --- | --- | --- |
| Hourglass | Pinched body, two uneven caps, sand | Turned posts, rim rings, reflections |
| Cart | One broad tub, one handle, chunky wheels | Spokes, rails, wheel rings |
| Tin can | Tilted body, one dark mouth, a loose cord | Ribs, double rims |
| Bucket or pot | One heavy lower sweep, a large open mouth | Nested ellipses, modeled sides |
| Balance scale | A tilted beam, two hanging pans, one dark base | Turned column, stacked plinth, chain links |

---

## 9. Physical expressiveness is not anthropomorphism

A can may lean. A wheel may wobble. A sheet may bow. A bucket may tip toward the viewer. An hourglass may balance on its edge. These are physics, and every register may use them without a quota.

Anthropomorphism gives a thing **a face, limbs or human intent**, as the paperclip of A01 has. Only that is an opt-in with a limit, and only that is banned in technical and formal scenes. Never use the limit as a reason to draw a static object.

---

## 10. Ticks are physical punctuation

Use **no ticks or one small cluster of 1–3 brush marks**, where a contact, a release, an arrival, a vibration, a break or a change of direction needs punctuation. Two events in one scene, such as the bell and the lifted card of A10, may have one cluster each.

- Put the cluster next to the event, and let it point away from it.
- Vary length, width, gap and angle inside the cluster.
- Never ring the whole silhouette, never decorate, and never rescue an unclear action. Cover the ticks: the drawing must still have its character.
- In technical and editorial scenes, use them only for a real event. In solemn scenes leave them out.

---

## 11. Register changes the behavior, not the medium

| Register | The subject | The brush |
| --- | --- | --- |
| Casual | Lively tilt, clear scale play | The same |
| Editorial | Calm, one dignified oversize prop | The same |
| Technical | Clear cause and effect, ordered layout | The same |
| Formal | Weight and balance, small asymmetry, no jokes | The same |

A legal scale can be dignified without being engraved. A technical object can be precise in meaning without looking like a CAD drawing. A quiet status scene can be simple without becoming an icon.

---

## 12. Rejection gate: illustration or icon

Run this before tracing, with the assigned anchors next to the drawing, at master size and at delivery size, on light and on dark. **One "yes" rejects the master.** Draw it again. Texture overlays, vector noise and edited strokes do not repair it.

1. Could a few constant-width lines, circles, rectangles and round caps reproduce it?
2. Is the main silhouette mirrored or copied, without real differences between the parts?
3. Do all main contours have one weight?
4. Do repeated thin lines, technical rims or engraving explain the surface?
5. Is there no gesture, no pressure event, no poise and no scale relationship?
6. Does its character disappear when you hide the ticks?
7. Does its character depend only on texture?
8. Is it closer to a product diagram, a stock engraving, a UI icon or a coloring book than to its anchors?
9. Does it look foreign between its two anchors at delivery size, on light or on dark?
10. Does a fresh viewer see a list of objects and not an action?

### Choosing between candidates

Make about four candidates: strongest gesture, strongest pressure, strongest simplification, and the best balance. Score those that pass the gate from 1 to 5:

| Axis | Weight |
| --- | ---: |
| Pressure and contour | 25% |
| Gesture and behavior | 20% |
| Silhouette and open ground | 15% |
| Tooth and solid ink | 15% |
| Resemblance to the GOLD family | 15% |
| Recognition at delivery size | 10% |

Trace a candidate only with a weighted score of 4.3 or more, and at least 4 for pressure and for family resemblance. The winner is the one that looks as if the same illustrator drew it, not the most polished one. Then compare the trace with its PNG.

---

## 13. Prompt blocks

Add the story, the composition and the anchor roles. Keep these two blocks as they are.

**Voice, all families**

```text
Hand-drawn editorial brush-pen illustration in solid black ink on pure white.
Bold irregular fude contours whose pressure changes along every long stroke:
light landing, loaded swell in the turns, dry release. The two edges of a
stroke are not parallel. A few white bristle slits inside the thickest strokes,
along the direction of the brush. Uneven rounded corners, a confident tilt,
large open white interiors, one solid black shape that anchors the eye.
Match the line quality of the attached reference drawings, not their subject.
```

For a micro-spot, add: `A tiny editorial illustration, not an icon. One chunky object in one physical action, readable at 64 × 48 pixels.`

**Negatives, all families**

```text
No icon, pictogram, monoline or geometric symbol. No mirrored halves, no
perfect circles, no uniform line width, no identical round caps. No engraving,
woodcut, etching, hatching, crosshatching, stippling or contour shading. No
concentric rims, ribs, spokes, turned posts, glass reflections or highlights.
No gray, gradient, shadow, paper texture or frame. No text, letters or logos.
```
