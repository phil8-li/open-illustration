---
name: ink-illustration-animation
description: Author, rig, review, and refine Pixar/Disney 12-principles mini-movies for Open Illustration (the Ink Illustration style): three acts, several seconds, seamless loops on hover and click, constant brush weight. Use when creating or upgrading illustration motion, designing choreography, fixing loop seams, occlusion, foot-slip or floatiness, or reviewing animation film strips.
license: MIT
---

# Ink Illustration Animation

Animate the **meaning and physical weight** of the illustration, not its bounding box. Each scene is a short film in three acts. It starts on the static drawing, tells one physical story, and lands on the same drawing, ready to begin again.

Read before you write a story:
- [Part B — Illustration Animation Guide](../open-illustration/references/part-b-illustration-animation.md) of [Open Illustration](../open-illustration/SKILL.md) 2.0.0: acts, durations, loop contract, loop primitives, hover and click
- [Engine contract](../../animation/engine/README.md), with the shape of a story
- [Disney 12 principles for ink](references/disney-12-principles.md)
- [Rigging, physics and film-strip review](references/rigging-and-physics.md)
- [GOLD Ink Grammar](../../styles/ink-illustration/references/gold-ink-grammar.md): the drawing that motion must not damage

Source: [physics.mjs](../../animation/engine/physics.mjs), [svg-rig.mjs](../../animation/engine/svg-rig.mjs), [player.mjs](../../animation/engine/player.mjs).

---

## 1. Invariants

1. **Still at rest.** The untouched static SVG is in the page, without a wrapper or transform. Only a pointer or click starts the story. The optional entrance is separate: a clipped ink draw-on in place (300 / 380 / 460 ms for micro-spot / compact / canvas), without a transform, shadow, fade or bounce.
2. **Seamless loop.** `frame(0) === frame(duration) === the static illustration`, `0.00%` difference, with zero speed and acceleration there. No pop, no snap.
3. **No rewind.** The way home is a new action with its own reason, path, order and timing.
4. **Fixed camera, constant brush weight.** Never zoom, pan, tilt, drift a layer or scale a figure. Poses compress through joints. Apart from a blink, only a flat plane on a real hinge may foreshorten (aim for `0.84–1.0`, at most `1.03` for a hinge fit).
5. **Real contacts.** Planted shoes do not slide, hands stay on grips, nibs stay on their line, lids turn on their hinge, thrown things obey gravity.
6. **The story leads.** Preparation in supporting joints is welcome. A visible move against the goal is not.
7. **The last picture is true.** A film about a loose wheel does not repair the wheel.
8. **Theme-neutral seams.** Luminance masks and hidden continuations, never white patches.
9. **One clock.** Transforms, masks, reveals and tweens all come from the run, so `seek(ms)`, speed changes, loops and exits stay together.
10. **Reduced motion plays nothing.** The static drawing must tell the story alone.

---

## 2. Workflow

### Step 1: Write the film in five sentences
Premise, Act I, Act II, Act III, and why it ends where it began. Then list the still anchors, the material of each actor, and the duration:

| Format | Duration | Act I ends | Act II ends |
| --- | --- | --- | --- |
| Micro-spot | `2800–3500 ms` | about `20–30%` | about `65%` |
| Compact | `3600–5600 ms` | about `20–30%` | about `65%` |
| Canvas | `4800–5800 ms` | about `20–25%` | about `60–65%` |

Example, `notifications`: *A small bell brings a hand to an update.* **I.** The bell gives one chime, and the fingers close on the card. **II.** The hand lifts the card in a low arc, and the card stops where it can be read. **III.** The hand lowers the card on a lower, slower curve to compare it with the tray, and the sleeve settles last. **It ends where it began** because the update stays in the tray until somebody takes it.

### Step 2: Fix the key poses
| Pose | Content |
| --- | --- |
| Rest, `0` | The exact static drawing |
| Load, end of Act I | Weight, grip or gaze is ready |
| Extreme, middle of Act II | The clearest silhouette of the verb. It moves at least about 2 CSS px at the review size |
| Recognition, end of Act II | A hold in which the viewer understands |
| Return, Act III | The new action that brings the parts home |
| Rest, `duration` | The exact static drawing again |

### Step 3: Answer all 12 principles
Go through [the list](references/disney-12-principles.md) and write one line for each. Name one lead per beat. Other actors hold or move at most a fifth as far. Leave about 150 ms before the next actor takes over. Cut smears, sparks and any move without a cause.

For a person, lead with the eyes, then head, chest and arm about 100 ms apart. Keep the planted foot still. Let knees and hips take weight and distribute a lean along the spine. Keep the shoulder in its socket; let the elbow unfold and the wrist follow 60–100 ms later. Give a reach at least 500 ms.

### Step 4: Build the rig
Read the SVG and `topology/<name>.json`. Never guess an island or a coordinate. Use whole islands (`rig.actors`) before cuts, integer pivots, `basePivot: [0, 0]` for a still base, and hidden continuations for uncovered edges. Details are in [Rigging](references/rigging-and-physics.md#3-theme-neutral-rigging--occlusion-animationenginesvg-rigmjs).

### Step 5: Write the tracks
Export `loop: true`, `holds: false`, `trigger: "hover+click"`. Use `move` for rigid parts, `bend` for joints, and `flow` for timed poses. Set `followChain` damping explicitly (`zeta: 0.68` by default, never below 0.65). Finish the action by about 65%. Return calmly from 65–88%, then let only the last small motion settle from 88–100%. No overshoot or final flourish. Keep the last `80–120 ms` for the exact static drawing. Match `says` and `beats` to the action, starting at `at: 0`.

### Step 6: Verify
```sh
node scripts/build-animation-manifests.mjs
npm test
python3 -m http.server 8095 --bind 127.0.0.1 &
node scripts/verify-animations.mjs --mode pilot --keys ink/<name> --out .local/filmstrips/check
node scripts/verify-animations.mjs --mode live --out .local/filmstrips/live
```
Then do what the scripts do not do: check the seam, the exits and the film between the seven frames, as in the [review checklist](references/rigging-and-physics.md#4-film-strip--visual-craft-review).

### Step 7: Reject what is only technically right
A `PASS` is hygiene, not approval. Revise if:
- the scene only sways, pulses or floats, without a cause, a hero and a return
- Act III is Act II backwards
- the loop pops, snaps or freezes when it starts again
- a figure moves like a cutout, without weight in knees and feet
- a follower or a tick travels farther than the hero
- all parts start and stop together, or beats have equal length
- a contact slips, a crack opens, or the ground shows through a hollow shape
