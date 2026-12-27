# Part B — Illustration Animation Guide

Every scene is a short film: a **Pixar/Disney 12-principles mini-movie of 2.8–5.8 seconds that loops without a seam**. It starts on the static illustration, tells one complete physical story in three acts, and lands on the same static illustration, ready to begin again.

The static drawing is the source of truth. The [GOLD Ink Grammar](../../../styles/ink-illustration/references/gold-ink-grammar.md) owns how it looks, and motion never changes its brush weight, tooth, proportions or transparent ground. The [engine contract](../../../animation/engine/README.md) owns the API.

---

## 1. When a scene moves, and why

**At rest nothing moves.** No idle breathing, no autoplay. The film starts when a pointer rests on the scene or a person clicks or taps it. It repeats while that lasts, then comes to rest.

The optional entrance is a separate, one-time ink draw-on: 300 / 380 / 460 ms for micro-spot / compact / canvas. Up to three clipped passes trace the original contours in place; the plain fill takes over at 88%. Never transform, shade, fade or bounce the picture into view.

### Clarify, never decorate
A longer film is not a licence for more noise. Each moving part passes three questions:
1. **Cause:** Does it show what happens, or what something causes?
2. **Removal:** Would the story be weaker without it?
3. **Attention:** Does it leave the hero in charge at this moment?

A part that fails stays still, in `base`. Give each beat one lead. A follower moves at most a fifth as far; the next lead waits at least 150 ms after the first stops.

### Never
- **Never move the camera.** No zoom, pan, tilt, parallax or transform of a layer or the stage. Use gaze, contact and stillness to direct attention. No smears or sparks.
- **Never scale or squash ink.** The paths are filled brush shapes, so `scale(1.08)` changes the line weight. Apart from a blink, only a flat plane on a real hinge may foreshorten (aim for `0.84–1.0`, allow at most `1.03` for hinge fit).
- **Never play the action backwards to get home.** See [the return](#the-return-is-a-new-action).
- **Never change the fact of the picture.** The film ends on the static picture, so that picture must still be true. In a scene about a lost wheel, the wheel is still off at the end.
- **Never start against the story.** Do not push a card deeper into the tray before it is lifted.
- **Never flicker opacity,** and never run three accents at once.

---

## 2. Three acts

| Act | Share of the clock | What happens |
| --- | --- | --- |
| **I. Living beat and anticipation** | from 0 to about `20–30%` | The still picture comes alive: a breath, a glance, a grip that tightens, a weight that shifts. One small beat tells the viewer where to look and what is about to happen. |
| **II. Hero action** | to about `65%` | The one verb of the scene, large and clear, on an arc. It has a load, a drive, an extreme and a short hold in which the viewer understands. Other parts follow in a chain, each with its own delay and material. |
| **III. Follow-through and return** | to `100%` | Return calmly from `65–88%` without crossing rest. From `88–100%` let the last small motion settle to zero. No new beats or rebound. |

Write the film as five sentences before you write code: premise, Act I, Act II, Act III, and *why it ends where it began*. If the last sentence is "it goes back", the story is not finished.

### Duration

| Format | Duration | Scope |
| --- | --- | --- |
| `micro-spot` | `2800–3500 ms` | One hero, one follower, one or two beats in Act II. Few parts, large moves. |
| `compact` | `3600–5600 ms` | One hero chain, up to two followers. Two or three beats in Act II. |
| `canvas` | `4800–5800 ms` | One leading actor, one who answers, one or two parts of the room that react. The rest of the room is still. |

Choose the time that the action needs in the real world, inside these limits. Sand needs less than a person who reads and nods. Do not stretch a short action to fill the time: add a beat with a meaning, or choose a shorter duration. The tests accept `400–8000 ms`; these limits are tighter on purpose.

### The return is a new action
Act III has its own path, its own timing and its own order of parts. A film that runs its own Act II backwards looks like a rewound tape.

| Reason to come home | Example |
| --- | --- |
| The work is done, and the tool goes back to its place | A pencil finishes the mark and rests at its end |
| A second look | A hand lowers the card to compare it with the tray |
| Somebody answers | The listener nods, and the speaker lifts the finger to the first line |
| Weight and material | A lifted sheet sinks on the air to the pose that it had |
| A natural cycle | One grain falls, the heap settles, the next grain gathers |

**Rewind test:** play Act II backwards next to Act III. If they look alike, change the path (`returnBow`), the order in which the parts start, and the time that they take.

### Moving a person

Plant the soles. Transfer weight through the knees and hips, spreading the lean along the spine. Let the eyes find the target, then start the head, chest and arm about 100 ms apart. Allow at least 320 ms for a head turn, 450 ms for the torso and 500 ms for a reach. Keep the shoulder seated, open the elbow and let the wrist follow 60–100 ms later. The hand comes back first. Let hair and cloth lag just a little; specify `zeta: 0.68` in `followChain` and never go below 0.65.

### Amplitude
- **By display size.** The hero must move at least about 2 CSS px at the primary review size: about 45 source units at `64 px`, 18 at `160 px`, 6 at `520 px`. Smaller moves are only for breath and followers.
- **By register.** Casual scenes can use wider arcs, but followers stay small. Editorial and technical scenes use fewer followers and longer holds. Formal scenes use small angles, heavy springs and no comic timing. All of them have three acts.

---

## 3. The seamless loop contract

```text
frame(0) === frame(duration) === the static illustration      0.00% pixel difference
position, speed and acceleration of every track match there   C2, all zero
```

The player goes from the last frame to the first on the same stage, without a rest between them. Any difference shows as a pop, any speed as a snap.

A looping story exports `loop: true`, `holds: false` and `trigger: "hover+click"`. For each story:

1. **Every track is at rest at both ends:** `x`, `y` and `rotate` are `0`, opacity is `1`. A whole turn of 360° counts as `0`. `test/animation.test.mjs` checks this for `ctx.track`.
2. **Every track starts and lands with zero speed and zero acceleration.** The test does *not* check this. `loopBeat` and `loopArc` leave their start with a jump in speed when `easeOut` keeps its default `"soft"`. Pass `easeOut: "cinematic"` for a beat that starts at or near `0`. The other loop helpers are C2 at both ends by default.
3. **Stagger the landings.** The hero lands first, then the followers, then the breath. The last `80–120 ms` belong to the exact static picture. Add at most a similar pause at the start: the seam reads as a breath and not as a freeze.
4. **Everything outside `ctx.track` returns too.** Masks, clips, `ctx.tween`, `ctx.sweepReveal` and `ctx.drawExtra` have no automatic check. Their value at `duration` is their value at `0`.
5. **Ink of the static picture is there at both ends.** It may disappear in between only through a visible act, such as an eraser or a turned page, and it must be drawn again before the end. New ink (`rig.extras`) must be gone, for a reason, before the end.
6. **Nothing runs past `duration`.** A `delay` plus its duration that is longer makes the whole run longer, and all other parts wait at the seam. A `jointLag` child lands `lag` ms after its driver, so end the driver earlier.

### Loop primitives (`animation/engine/physics.mjs`)

All of them are exactly `0` at both ends of their time window. Times are in ms on the story clock.

| Helper | Returns | Use | Defaults to know |
| --- | --- | --- | --- |
| `loopEnvelope(ms, start, end, rampIn, rampOut)` | value `0 → 1 → 0` | Fade any other motion in and out, so that it fits a loop | `rampIn 180`, `rampOut 220`. Keep their sum under `end - start` to reach `1` |
| `loopBeat(ms, { at, out, hold, back, amp, easeOut, easeBack })` | value | One pose: go there, hold, come home | `out 400`, `hold 200`, `back 450`, `easeOut "soft"` (jump at its start), `easeBack "cinematic"` |
| `multiBeat([{ at, out, hold, back, amp }, …])` | **track** | Several beats on one joint: a breath in Act I, the drive in Act II, a hold before the return | Uses `"cinematic"` both ways, so C2. Beats that overlap add up |
| `loopArc(dx, dy, { bow, returnBow, at, out, hold, back, easeOut, easeBack })` | **tracks** `{ x, y }` | A hand, card or tool that travels out on one curve and home on another | `bow -18`. Without `returnBow`, home is half as far out on the other side. `easeOut "soft"` |
| `loopPendulum(ms, { peak, period, decay, at, dur })` | value | Bells, pans, ribbons and cords after an impulse | `peak` is the widest real swing, `decay 0.45` is what is left after each `period`. Use one or two visible swings |
| `loopWave(ms, { amp, cycles, phase, at, dur, fadeIn, fadeOut })` | value | Breath, slack cord, paper on moving air | Keep it under the hero. A wave alone is not a story |

A helper that returns a value needs a function around it: `y: (ms) => loopWave(ms, { amp: 3 })`. `multiBeat` and `loopArc` return tracks and go in directly. Add tracks with `sum(a, b)`.

**One-way helpers** (`settle`, `poisedArc`, `easedArc`, `paperSettle`, `followThrough`, `tickBreath`) stop away from rest. In a loop, use them in pairs that cancel out, `sum(settle(8, { at: 900 }), settle(-8, { at: 2600 }))`, or not at all. Each one must finish before the end.

### Example

```js
import { move } from "../../../../animation/engine/cinema.mjs";
import { jointLag, loopArc, loopPendulum, multiBeat } from "../../../../animation/engine/physics.mjs";

const DURATION = 4800; // compact. Act I 0-1100, Act II 1100-3100, Act III 3100-4800

// In the story: loop: true, holds: false, trigger: "hover+click", duration: DURATION
animate(stage, ctx) {
  // Act II: up on a wide arc, a hold to read. Act III: lower, slower, on the other side.
  const lift = loopArc(46, -84, { at: 1100, out: 900, hold: 1100, back: 1220, bow: -12, returnBow: 6, easeOut: "cinematic" });
  const wrist = multiBeat([
    { at: 120, out: 380, hold: 120, back: 420, amp: -3 },    // Act I: the grip takes the weight
    { at: 1180, out: 800, hold: 1120, back: 1200, amp: 7 },   // Act II and III
  ]);
  move(ctx, "hand", { x: lift.x, y: lift.y, rotate: wrist });
  // The card is a child of the hand in the rig, so it only adds its own delayed turn.
  move(ctx, "card", { rotate: jointLag(wrist, { lag: 90, gain: -0.18 }) });
  // The chime stops before the hand lifts.
  move(ctx, "bell", { rotate: (ms) => loopPendulum(ms, { at: 60, dur: 860, peak: 5, period: 560 }) });
}
```

---

## 4. The 12 principles in constant-weight ink

Every scene answers all twelve. In a formal scene the answer may be small, but it is a decision. Per-act notes and more examples are in [Disney 12 principles for ink](../../ink-illustration-animation/references/disney-12-principles.md).

| # | Principle | Do | Reject |
| --- | --- | --- | --- |
| **1** | **Squash & Stretch** | Compress and extend the **pose** through joints: knees, hips, elbows, wrists. Foreshorten a flat part only on its hinge. | Any scaling of ink; `skewX` in place of a knee |
| **2** | **Anticipation** | Act I: load a supporting joint, tighten a grip, look first. | A move against the goal of the hero |
| **3** | **Staging** | One hero at a time, one path for the eye, still anchors. | The whole frame in motion; two shows at once |
| **4** | **Straight Ahead & Pose to Pose** | Fix the poses first (rest, load, extreme, recognition, home). Then let cloth, paper and cords follow the forces. | One curve for all parts; joints that stop between beats |
| **5** | **Follow-Through & Overlap** | Nest joints with `parent` and delay each one `55–140 ms`. Loose parts land last. | Hand, cuff and prop with one common peak |
| **6** | **Slow In & Slow Out** | Spacing from mass and load. Zero speed at the seam. | Linear slides; 90% of the travel in the first 8% |
| **7** | **Arcs** | Hands, tools and cards on curves tied to their progress (`loopArc`, `spatialArc`). Another arc on the way home. | Straight lines; the same path back |
| **8** | **Secondary Action** | One or two causal responses for each beat: a tray gives, a ribbon trails, a head nods. | Followers that travel farther than the hero |
| **9** | **Timing** | Wood is slow, paper is light, a latch is fast. Contrast a quick beat with a long hold. | Equal beats like a metronome; dead time without a meaning |
| **10** | **Exaggeration** | Push the pose, the angle or the pause until it reads at delivery size. | More bounce or bigger ticks |
| **11** | **Solid Drawing** | Lock contacts, keep occlusion right, keep the ink weight constant in every frame. | Sliding feet, loose nibs, white cracks, ink through a hollow shape |
| **12** | **Appeal** | A small human reason: a hesitation, a second look, relief. Uneven timing between two actors. | Mirrored actors, trembling holds, frantic energy |

---

## 5. Hover, click and rest (`animation/engine/player.mjs`)

One clock (`IllustrationRun.renderAt(ms)`) drives transforms, reveals, masks and tweens, so nothing drifts apart. For a story with `loop: true`:

| What happens | Result |
| --- | --- |
| The pointer rests on the scene for `50 ms` | The film plays and repeats until the pointer leaves. Touch does not trigger hover |
| First click or tap | The film goes on until the next click, also after the pointer left |
| Next click | The film comes to rest |
| The pointer leaves without a click | The film comes to rest |
| The pointer returns during the way to rest | The film goes on from there |
| Reduced motion, off screen, `stopSlot()` | The run ends at once, and the static picture is there. A hidden tab pauses it |

**The way to rest never cuts.** It depends on the clock, so design for all three cases:
- **First `750 ms`:** plays backwards at `1.4×`. Keep Act I gentle here, because this is the only part that a viewer can see in reverse.
- **Last `900 ms`:** plays on to the end at normal speed.
- **In between:** plays on at `2.2×` or faster, and is at rest within `1.2 s`. Act II and III must still read when they are fast.

A click on a link, button or field inside the host does not count. The full contract is in the [motion documentation](https://github.com/phil8-li/open-illustration/blob/main/docs/MOTION.md#click-and-loop).

**Rest identity:** at rest the untouched static SVG is in the page, without a wrapper or a transform. `prefers-reduced-motion: reduce` loads and plays nothing, so the static picture must tell the story alone.

**Older modes:** the player also supports `holds: true` (stop at a pose, go back at `1.4×`) and one-shots, with the shorter times in the engine contract. New and revised scenes loop.

---

## 6. Materials and kinematics (`animation/engine/physics.mjs`)

| Preset | `freq` (Hz) | `zeta` (ζ) | Damping Class | Physical Material / Editorial Use |
| --- | ---: | ---: | --- | --- |
| `SPRINGS.wood` | `1.00` | `0.93` | Near-critical / highly damped | Heavy doors, architectural plinths, grounded furniture (zero rebound) |
| `SPRINGS.poised` | `1.05` | `0.92` | Near-critical / highly damped | Calm editorial lifts, card/folder presentation holds, measured poise |
| `SPRINGS.paperCalm` | `1.35` | `0.86` | Near-critical / highly damped | Lightweight sheets, manuscript corners, sticky flags (one soft air settle) |
| `SPRINGS.soft` | `1.45` | `0.86` | Near-critical / highly damped | Canvas figures, dignified body lean, balanced weight shift |
| `SPRINGS.critical` | `1.50` | `1.00` | **Critically damped** *(strict)* | Mathematically zero overshoot; formal lock-in or strict equilibrium |
| `SPRINGS.wrist` | `1.55` | `0.88` | Near-critical / highly damped | Delayed wrist/cuff articulation, lifted pen nib settle |
| `SPRINGS.gentle` | `1.80` | `0.78` | Lightly underdamped | Standard hinged covers, poised tool travel with subtle cushion |
| `SPRINGS.home` | `1.90` | `0.92` | Near-critical / highly damped | Clean return to exact rest with zero rebound |
| `SPRINGS.tactile` | `2.25` | `0.72` | Underdamped tactile | Crisp hand-prop manipulation, nimble pen/page adjustment |
| `SPRINGS.brisk` | `2.90` | `0.64` | Crisp underdamped | Keys, locks, mechanical detents, agile short clicks |
| `SPRINGS.bell` | `3.00` | `0.44` | Resonant underdamped | Hanging bells, clappers, brass balance oscillation (cap to 1–2 diminishing cycles) |

Only `ζ = 1.0` is **critically damped**. Call `ζ = 0.86–0.96` near-critical or highly damped. Use `physicalSpring({ mass, stiffness, damping })` to derive a spring from a real mass. In a loop, take the *character* of the material from this table and give it to the times of `loopBeat` and to `period` and `decay` of `loopPendulum`.

- **Arcs follow progress, not the clock.** `spatialArc`, `loopArc`, `poisedArc` and `easedArc` compute the bow as `16 * q² * (1 - q)²` of the eased progress `q`, so there is no sideways drift near an end.
- **Sustained strokes keep moving.** For writing, sliding or wiping, ramp in, cruise, and ramp out. Avoid a curve that is 98% done at 70% of its window and then seems frozen.
- **Lifts and flights:** `hoist` for a supported lift, `ballisticArc` for something in the air. `strideBob` only for figures whose feet are hidden.
- **Contacts:** `pinPoint` locks a planted foot or a grip, `linkTracks` bridges two moving points, `hingeAffine` pins a cover to its spine, `twoBoneIK` bends knees and elbows. Point math: `rotatePt`, `xformPt`, `invXformPt`, `lerpPt`, `shortestAngleDeg`.
- **Hanging parts:** parent a pan or a tag to the *moving* end of its beam and rotate it by `-beamRot`, so that it stays plumb.
- **Ink from a tool:** drive the nib and the reveal from one progress function, so that ink appears only under the tip.

---

## 7. Occlusion and seam-safe rigs (`animation/engine/svg-rig.mjs`)

1. **Read the topology first:** `styles/<style>/animation/topology/<name>.json` and the SVG. Never guess an island number or a coordinate.
2. **Integer pivots, still base:** set `rig.basePivot: [0, 0]` when `base` does not move, and round every pivot to whole units. Half units give a different raster and break the seam.
3. **Whole islands first (`rig.actors`).** Use `rig.cuts` (`fromIsland`, `polygon`, `baseExcludePolygon`, `includeIslands`, `slotClip`, `attachPaths`) only where ink crosses a joint.
4. **Rungs:** rung 1 moves existing ink, plus continuations that are hidden at rest (`attachPaths`, `rig.continuations`). Rung 2 adds visible `rig.extras` only if the existing art cannot tell the verb. Rung 3 is for drawing itself. State the reason in `rungWhy`.
5. **Theme-neutral masks:** never paint white shapes over art. Use `mountOccluder`, `mountSelfArtMask`, `mountDynamicClip` and `createUserSpaceMask` (`userSpaceOnUse`, `#ffffff` shows, `#000000` hides). `extractIslandHole` separates an inner hole and refuses to guess.
6. **Validate:** every story passes `validateRig(story, topology)`.

---

## 8. Build, verify, reject

1. **Brief:** the five sentences of the film, the still anchors, the material of each actor, the duration.
2. **Register the scene and generate its topology** ([order of steps](part-a-illustration-design.md#trace-register--verify-sequence)).
3. **Build and test:**
   ```sh
   node scripts/build-animation-manifests.mjs
   npm test
   ```
4. **Film strips** need a local server:
   ```sh
   python3 -m http.server 8095 --bind 127.0.0.1 &
   node scripts/verify-animations.mjs --mode pilot --keys ink/<name> --out .local/filmstrips/check
   node scripts/verify-animations.mjs --mode live --out .local/filmstrips/live
   ```
   `pilot` captures labeled strips and skips `npm test`. `live` also runs the tests and checks real hover, theme, reduced motion and mobile.
5. **Seven frames are too few for a film of five seconds.** The strip samples `8 / 25 / 48 / 72 / 96%` only. In `animation/lab.html`, also step through every beat and every `250 ms` with `window.__OPEN_ILLUS_LAB__.seek(key, ms)`.
6. **Check the seam yourself.** The script compares only the restored static picture, and tolerates `0.5%`. Compare `seek(key, 0)` and `seek(key, duration)` with the static picture: both `0.00%`. Then watch three turns in a row at `1×` and at `0.25×`.
7. **Check the exits:** leave at about `400 ms`, in the middle of Act II, and in the last second. Come back during the way to rest. Click, leave, click again. Switch on reduced motion.
8. **Blind review:** crop the title and the labels from the strips first.

### Reject, even if every metric passes
- **Seam:** a pop, a snap, a freeze, or a shimmer when the loop starts again.
- **Rewind:** Act III is Act II backwards.
- **No film:** a sway, a pulse or a float without cause, hero and return.
- **Contact:** a foot slides, a hand leaves its grip, a nib leaves its line, a pan is not plumb.
- **Ink:** the line weight changes, a crack opens, the ground shows through a hollow shape in dark mode.
- **Timing:** most of the travel in the first moments, a long dead tail, equal beats.
- **Noise:** followers beat the hero, three accents at once, ticks that travel farther than the action.
- **Truth:** the film ends on a picture that its own story has made false.
