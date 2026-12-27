# The 12 Principles in Editorial Ink

These rules bring full Pixar/Disney character animation to a fude-ink drawing without changing its line. Each film has three acts: **I** living beat and anticipation, **II** hero action, **III** follow-through and return. It lasts 2.8–5.8 seconds and loops on the static drawing. Every scene answers all twelve principles. The register decides how large the answer is.

The optional entrance is not Act I. It draws the ink in place in 300 / 380 / 460 ms (micro-spot / compact / canvas). No transforms, bounce, fade or shadow. The loop contract and the durations are in [Part B](../../open-illustration/references/part-b-illustration-animation.md).

---

## 1. Squash & Stretch: *the pose compresses, the ink does not*

The ink is a filled shape. `scaleX(1.06) scaleY(0.92)` changes its line weight and its dry-brush gaps.

- **Do:** Compress through joints. Knees soften and the pelvis drops in Act I. The spine and the arm extend at the extreme of Act II. The shoulders release in Act III.
- **Do, for hinged planes only:** Let a door, cover or lid foreshorten with `scaleX` `0.84–1.0` or `hingeAffine`.
- **Do, for a reach:** Keep the soles still and let the knees take the weight. Shift the hips by at most 16 units and drop them by at most 14. Distribute a lean of up to 8° along the spine. Turn the head up to 10° at the neck. Keep the shoulder seated as the elbow opens.
- **Do, for objects:** Let paper bow, a cord go slack, and a rigid thing lean and rock on its edge.
- **Reject:** Any scaling of ink, rubber pencils, and `skewX` in place of a bent knee.

## 2. Anticipation: *Act I says what is about to happen*

- **Do:** Give it real time, about a fifth to a quarter of the film. A glance finds the target, fingers close on a grip, a heel lifts, a bell chimes.
- **Do:** Start gently. If the pointer leaves in the first 750 ms, this part plays in reverse.
- **Reject:** A move against the goal: a card pushed deeper before it is lifted, a lid closed before it is opened.

## 3. Staging: *one hero at a time*

- **Do:** Lead the eye along one path: `bell → hand → card`, `speaker → page → listener`. When the second actor answers, the first one becomes still.
- **Do:** Keep strong still anchors such as a floor, a tray or a door frame, so that movement reads at `64 × 48`.
- **Reject:** Any camera zoom, pan, tilt or layer drift, including a zoom disguised as a bend. Never run two shows at once.

## 4. Straight Ahead & Pose to Pose: *poses first, forces second*

- **Do:** Fix rest, load, extreme, recognition and return. Check each one as a drawing. Then let paper, cords, hair and sleeves follow the forces between them.
- **Reject:** One curve for all parts, or joints that stop completely between two beats.

## 5. Follow-Through & Overlapping Action: *parts never peak together*

- **Do:** Build chains with `parent`: `pelvis → torso → shoulder → forearm → hand → prop`. Let the gaze lead, then the head, chest and arm about 100 ms apart. Let the wrist trail the elbow by 60–100 ms. Bring the hand back first.
- **Do:** Let the loosest part land last in Act III. Set `followChain` damping to `zeta: 0.68` for cloth, hair or paper and never below 0.65. All parts are home `80–120 ms` before the end.
- **Reject:** Hand, sleeve and card as one block, or a follower that is still moving when the loop starts again.

## 6. Slow In & Slow Out: *spacing shows mass*

- **Do:** Heavy things start late and stop late. Paper starts at once and floats in. A latch snaps.
- **Do:** Leave and reach the seam with zero speed and zero acceleration (`"cinematic"` easing).
- **Reject:** The same ease on every part, linear slides, or most of the travel in the first 8% of a beat.

## 7. Arcs: *another way home*

- **Do:** Move hands, tools and cards on curves that follow their progress (`loopArc`, `spatialArc`). Turn hinged things on their measured pivot.
- **Do:** Bring them home on a different curve: lower, wider, or on the other side (`returnBow`).
- **Reject:** Straight lines for human hands, the same path in both directions, or a bow that follows the clock and drifts at the end.

## 8. Secondary Action: *a consequence, not a decoration*

- **Do:** Show what the hero causes. A tray gives 2–3 units when the card leaves it, a ribbon swings after the cover, a head nods when the page makes sense.
- **Do:** Keep ticks still unless a real contact calls for a single pulse of at most six units before 65%. A follower travels at most a fifth as far as the lead.
- **Reject:** Smears, sparks, waves without a source and flickering ink.

## 9. Timing: *rhythm with contrast*

Give a head turn at least 320 ms, a torso turn 450 ms and a reach 500 ms. Finish the action by about 65%. Come home calmly from 65–88% without crossing rest. From 88–100%, settle the remaining small motion without a new accent.

| Material | Character | In a loop |
| --- | --- | --- |
| Wood, doors, furniture | Slow, no rebound | `loopBeat` with a long `out` (900–1300 ms) and a longer `back` |
| A hand that lifts with care | Measured | `out` 700–1000 ms, a hold of 300–600 ms |
| Paper, cards | Light, one soft settle | Short `out`, long `back`, a delayed corner |
| Latch, key, click | Fast, small | `out` 90–180 ms, then a hold |
| Bell, pan, ribbon, cord | Swings and fades | `loopPendulum`, one or two visible swings |

- **Do:** Put a quick beat next to a long hold. A hold of 280–400 ms after the discovery lets the viewer understand.
- **Reject:** Equal beats, a long tail in which nothing seems to happen, and the words "critically damped" for a spring with `ζ < 1.0`.

## 10. Exaggeration: *clearer, not louder*

- **Do:** Push the opening angle, the reach, the lean or the pause until the verb reads at delivery size. The hero moves at least about 2 CSS px there: 45 units at `64 px`, 18 at `160 px`, 6 at `520 px`.
- **Reject:** More bounce, more overshoot, or bigger ticks.

## 11. Solid Drawing: *the same drawing in every frame*

- **Do:** Lock contacts with `pinPoint`, `linkTracks`, `hingeAffine` and `twoBoneIK`. Keep each dry-brush fleck with its part. Close uncovered edges with hidden continuations and hollow shapes with masks.
- **Do:** Stop at any frame. It must still look like an Ink illustration.
- **Reject:** Sliding feet, loose hands, white cracks, or lines that show through an arm.

## 12. Appeal: *a small reason to care*

- **Do:** Add one human detail: a hesitation, a second look, a careful last touch, relief in the shoulders. An object can hesitate too, through weight and balance, without a face.
- **Do:** Leave at least 150 ms between one lead stopping and another answering. Avoid mirrored timing.
- **Reject:** Trembling holds, frantic energy, and charm that has nothing to do with the action.
