# The 12 Principles in Editorial Ink

These rules bring full Pixar/Disney character animation to a fude-ink drawing without changing its line, reinforced by six cinema craft lenses ([lineage](../../open-illustration/references/reference-principles.md#d-cinematic-acting--pacing-lineage): Thomas & Johnston, Richard Williams, Ed Hooks, Walt Stanchfield, Miyazaki, Sylvain Chomet). Each film has three acts: **I** living beat and anticipation, **II** hero action + living *ma*, **III** follow-through and return. It lasts `2.8–5.8` seconds and loops on the static drawing. Every scene answers all twelve principles; the register decides how large the answer is.

The optional entrance is not Act I. It draws the ink in place in `300 / 380 / 460 ms` (`micro-spot / compact / canvas`). No transforms, bounce, fade or shadow. The loop contract and durations are in [Part B](../../open-illustration/references/part-b-illustration-animation.md); scoring and telemetry are in the [Cinematic evaluation framework](cinematic-eval-framework.md).

---

## 1. Squash & Stretch: *the pose compresses, the ink does not*

The ink is a filled shape. `scaleX(1.06) scaleY(0.92)` changes its line weight and its dry-brush gaps.

- **Do:** Compress through joints. Knees soften and the pelvis drops in Act I. The spine and the arm extend at the extreme of Act II. The shoulders release in Act III.
- **Do, for hinged planes only:** Let a door, cover or lid foreshorten with `scaleX` `0.84–1.03` or `hingeAffine`.
- **Do, for a reach (Stanchfield line of action & Williams weight):** Keep the soles still and let the knees take the weight. Shift the hips up to `24–28` units (`hipX`) and drop them up to `14–18` units (`hipY`) on canvas/compact figures. Distribute a lean of up to `10–13°` along the spine via `bend()`. Turn the head `10–12°` at the neck. Keep the shoulder seated as the elbow opens, and inspect `bend()` limb proportion and cut `attachPaths` clip headroom at 4× crop so bold amplitudes never rubber-stretch an arm or tear a seam.
- **Do, for cropped hands and axial turns:** Break the welded-cardboard look with `carried(WRIST, ...)` + cuff lag + localized finger/knuckle curl inside **one** `bend()` call per path node. For a key or dial turning in a lock, create an **axial wrist-twist illusion** via opposing vertical `bend()` displacement across the bow edges instead of rocking the key in-plane like a lever.
- **Do, for objects:** Let paper bow, a cord go slack under gravity, and a rigid thing lean and rock on its edge.
- **Reject:** Any scaling of ink, rubber pencils, in-plane lever wiggling for axial twists, and `skewX` in place of a bent knee.

## 2. Anticipation: *Act I says what is about to happen*

- **Do:** Give it real time, about a fifth to a quarter of the film. A glance finds the target, fingers close on a grip, a heel lifts, a bell chimes.
- **Do:** Start gently. If the pointer leaves in the first 750 ms, this part plays in reverse.
- **Reject:** A move against the goal: a card pushed deeper before it is lifted, a lid closed before it is opened.

## 3. Staging: *one hero, one arc, clear silhouette*

- **Do (single-arc focus):** Commit to ONE primary narrative arc per film (`Act I load → Act II decisive extreme + living ma → Act III return`). Reserve two peaks strictly for distinct speaker turns (`chats`, `chats-canvas`, `offline-micro`) separated by `>= 200 ms` of stillness.
- **Do:** Lead the eye along one path: `bell → hand → card`, `speaker → page → listener`. When the second actor answers, the first one becomes still.
- **Do (clock & static-tick clearance):** Keep strong still anchors (floors, trays, door frames, easel legs) locked. Verify moving clock hands never park atop static minute/hour hands, and steer moving folders, hands, and props `>= 20u` clear of immutable static ticks — never delete ticks or drift them into blank space.
- **Reject:** Aimless double-bobs (same actor lifting twice with an unmotivated dip), camera zoom/pan/tilt/layer drift (including hidden zoom via `bend()`), two shows at once, or actors clipping across static ticks.

## 4. Straight Ahead & Pose to Pose: *poses first, forces second*

- **Do:** Fix rest, load, extreme, recognition and return. Check each one as a drawing. Then let paper, cords, hair and sleeves follow the forces between them.
- **Reject:** One curve for all parts, or joints that stop completely between two beats.

## 5. Follow-Through & Overlapping Action: *parts never peak together*

- **Do:** Build chains with `parent`: `pelvis → torso → shoulder → forearm → hand → prop`. Let the gaze lead (*Ed Hooks: the mind is the pilot*), then the head, chest and arm about `100 ms` apart. Let the wrist trail the elbow by `60–100 ms`. Bring the hand back first.
- **Do (`followChain` offset + gravity-plumb):** `followChain` returns velocity-lag offset from its driver (`pos - base`), not an absolute angle. For hanging ribbons, chains, and suspended pans, counter-rotate strictly by `-beamRot` (or `-0.7 * parentRot(ms)` for pinned ribbons) plus subtle `±3–5°` damped `followChain` inertial lag (never additive sway sign; explicit `zeta: 0.70–0.80` for cloth/silk/chains, `0.68` default, never `< 0.65`), and center any pan shadow beneath the pan's true rigid-body bottom. All parts land `80–120 ms` before the end.
- **Reject:** Hand, sleeve and card moving as one rigid block, hanging silk scaled down to `1–2°` like welded steel, or a follower still moving at the seam.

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
- **Do:** Keep ticks still unless a real contact calls for a single pulse of at most five units (`<= 5u`) before 65%. A follower travels at most a fifth as far as the lead.
- **Reject:** Smears, sparks, waves without a source and flickering ink.

## 9. Timing: *rhythm with living ma*

Give a head turn at least `320 ms`, a torso turn `450 ms` and a reach `500 ms`. Finish the main action by about `65%`. Return monotonically from `68%` (`<= 2u` / `0.4°` overshoot or growth) and settle near rest from `88–100%` (`<= 5u` / `0.8°`) with no new accent.

| Material | Character | In a loop |
| --- | --- | --- |
| Wood, doors, furniture | Slow, no rebound | `flow` / `loopBeat` with a long `out` (`900–1300 ms`) and a longer `back` |
| A hand that lifts with care | Measured | `out` `700–1000 ms`, a living *ma* hold of `320–650 ms` |
| Paper, cards | Light, one soft settle | Short `out`, long `back`, delayed corner/air drape |
| Latch, key, click | Fast, small | `out` `90–180 ms`, then a hold |
| Bell, pan, ribbon, cord | Swings and fades | `loopPendulum` or gravity-plumb + `followChain`, 1–2 visible swings |

- **Do (living *ma* vs. dead plateau):** Put a quick beat next to an earned **living *ma*** hold (`280–650 ms` around `44–64%`) kept alive by subtle micro-gaze, a warm nod, breath, or paper/ribbon settle.
- **Reject:** Dead static plateaus (`> 42%` of duration with zero visible change), equal metronomic beats, a long dead tail, and calling a spring with `ζ < 1.0` "critically damped".

## 10. Exaggeration: *clearer, not louder*

- **Do:** Push the opening angle, the reach, the lean or the pause until the verb reads unambiguously at delivery size (`>= 2.0 CSS px`). On `1448 × 1086`, aim for decisive hero extremes: **`micro-spot` `60–110u` (or `>= 12°`)**, **`compact` `55–130u` (or `8–14°`)**, **`canvas` `28–80u` (or `9–14°` distributed lean)**.
- **Reject:** Timid `5–15u` twitches that disappear at `64–160 px`, extra bounce, overshoot, or bigger ticks.

## 11. Solid Drawing: *the same drawing in every frame*

- **Do:** Lock contacts with `pinPoint`, `linkTracks`, `hingeAffine` and `twoBoneIK`; couple rolling wheels truthfully (`dx = r·dθ`) and move tire ground dashes with the wheel. Keep ground tilts flush on the floor plane (zero sub-floor poke) and align placed notes/cards parallel to destination grid axes during *ma* holds. Keep each dry-brush fleck with its part; verify `bend()` limbs and `attachPaths` seam headroom at 4× crop. Close uncovered edges with hidden continuations and hollow shapes with luminance masks.
- **Do (honest contact shadows):** Use `mountContactShadow` strictly when a prop lifts off or dips toward a supporting plane (or shifts foot load), decaying `show` to `0` by `88%`. Delete shadows under stationary props.
- **Do (single-ink reveals & fude-weight FX):** Redraw existing strokes via `reveal` + `ctx.sweepReveal` (never layering a duplicate `inkStroke` on top of static ink). Match `inkStroke` accent widths to the scene's fude brush weight instead of hairline `chime`/`gust` particles.
- **Do (inextensible cords):** When a hanging cord droops downward under gravity, pull its tip inward so total arc length stays realistic instead of stretching like rubber.
- **Do:** Stop at any frame. It must still look like an Ink illustration.
- **Reject:** Sliding feet, loose hands, popping shadows on stationary objects, double-ink over-tracing, hairline non-fude specks, elastic cords, white cracks, or lines that show through an arm.

## 12. Appeal: *a small reason to care*

- **Do:** Add one human detail: a hesitation, a second look, a careful last touch, relief in the shoulders. An object can hesitate too, through weight and balance, without a face.
- **Do:** Leave at least 150 ms between one lead stopping and another answering. Avoid mirrored timing.
- **Reject:** Trembling holds, frantic energy, and charm that has nothing to do with the action.
