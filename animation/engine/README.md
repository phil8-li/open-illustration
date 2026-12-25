# Open Illustration Animation Engine Contract

Every animated illustration is one self-contained ES module (`export default { ... }`) stored beside its style under `animation/stories/<name>.mjs`:
- Ink (23): `styles/command-space-ink/animation/stories/<name>.mjs`
- Filled (4): `styles/command-space-filled/animation/stories/<name>.mjs`
- Interface study (1): `styles/interface-studies/animation/stories/<name>.mjs`

For the full Disney 12-principles choreography guide, rigging patterns, and filmstrip review rubric, read [`skills/command-space-illustration-animation/SKILL.md`](../../skills/command-space-illustration-animation/SKILL.md).

## Modules

| File | Loads | Holds |
| --- | --- | --- |
| `player.mjs` | with the page | `IllustrationMotionPlayer`, `IllustrationRun`, the clock and every start and stop rule |
| `timeline.mjs` | with the page | easing curves and keyframe sampling |
| `cache.mjs` | with the page | the bounded cache for files and stories |
| `svg-rig.mjs` | when a pointer enters | builds the stage and lays it over the host's picture (`stage.layOver`; a stage without it takes the picture's place in the layout). `buildStage(story, { baseUrl, picture })` takes the path of an ink scene from `picture` if that is the unchanged master, else it loads the file |
| `physics.mjs` | with the rig or a story | springs, arcs and joint solvers; re-exports `timeline.mjs`, so stories need one import |

The player never removes, moves or renames the host's picture. A story changes only the stage that it receives, never the slot or the picture. What a host can expect is in [docs/MOTION.md](https://github.com/phil8-li/open-illustration/blob/main/docs/MOTION.md).

## Required story export schema

```js
import { SPRINGS, poisedArc, settle, lunge, swing, go, keys, paperSettle, tickBreath, sum } from "../../../../animation/engine/physics.mjs";

export default {
  key: "ink/notifications",           // "<style>/<name>"
  style: "ink",                       // "ink" | "filled" | "study"
  name: "notifications",              // catalog key
  id: "A10",                          // catalog id (or "F01".."F04", "S01")
  title: "Pick up an update",
  src: "artwork/notifications-v3.svg",// path relative to styles/<family>/
  format: "compact",                  // "micro-spot" | "compact" | "canvas" | "filled" | "study"
  rung: 1,                            // 1 (Act + hidden structural continuations) | 2 (Add visible marks) | 3 (Draw)
  rungWhy: "Why this rung was chosen (and why Rung 1 did not suffice if > 1).",
  means: "Hand bell beside an inbox tray: one calm chime cues the hand to lift the update card.",
  says: "Bell gives one refined chime while the hand lifts the update card along a smooth curved arc into a poised reading hold.",
  trigger: "hover",                   // "hover" (50 ms intent) + click replay
  holds: true,                        // true when climax represents an open/lifted/active state; false for one-shot return to rest
  duration: 1240,                     // ms (micro: 900-1300, compact/filled/study: 1100-1800, canvas: 1400-2200)
  reducedMotion: "Static SVG fallback with no transforms; story stays legible with motion off.",
  beats: [
    { at: 0, label: "Bell gives one grounded chime from its crown; quiet ticks breathe beside the rim" },
    { at: 150, label: "Hand lifts the update card cleanly out of the inbox slot along a progress-coupled curved arc" },
  ],
  rig: {
    actors: [
      { name: "bell", islands: [1, 13, 14, 15, 24, 28], pivot: [316, 558] },
    ],
    cuts: [
      {
        name: "card-and-hand",
        fromIsland: 0,
        polygon: [[524, 0], [1448, 0], [1448, 520], [524, 670]],
        baseExcludePolygon: [[524, 0], [1448, 0], [1448, 520], [524, 670]],
        slotClip: [[0, 0], [1448, 0], [1448, 775], [0, 619]],
        includeIslands: [2, 3, 4, 8],
        attachPaths: [{ d: "M 521 654 L 468 954", strokeWidth: 15 }],
        pivot: [790, 510],
        layer: "front", // "back" | "front"
      },
    ],
    continuations: [], // optional rest-hidden Rung-1 structural geometry restoring occluded edges
    extras: [],        // optional Rung-2 visible ink marks only when existing parts alone cannot tell the story
  },
  animate(stage, ctx) {
    // Use ctx.track(actorName, { x, y, rotate, opacity }, duration)
    // Use ctx.sweepReveal(revealName, { axis, from, to, duration, delay, ease, retractFirst })
    // Use ctx.drawExtra(extraName, { duration, delay, ease })
    // Use ctx.tween({ duration, delay, onUpdate }) — driven by the same authoritative clock as WAAPI!
  },
};
```

## Craft & Physics Rules (Disney 12 Principles for Editorial Ink)

1. **Authoritative single story clock (`player.mjs`).** Transforms, reveals, dynamic masks, and custom attribute updates all evaluate from one run-level timeline. Forward playback, `1.4×` reversal, mid-reverse re-entry (`resumeForward()`), live speed changes, and deterministic `seek(ms)` never desynchronize.
2. **Posture compression, constant brush-pen weight.** Never uniformly scale ink contours. Achieve Disney *Squash & Stretch* through articulated joint bending (knees, hips, shoulders, wrists). Reserve restrained directional projection (`scaleX` 0.84–1.0 or verified `hingeAffine`) strictly for 3D hinge foreshortening of doors, covers, and folded pages.
3. **Meaning-first anticipation & causal staging.** Grounded loading in supporting joints (weight shift, knee soften, grip settle, bell cue) is encouraged; visibly reversing the primary objective (dipping a card into a tray before lifting, closing a lid before opening) is prohibited.
4. **Progress-coupled curved arcs (`spatialArc`, `poisedArc`, `easedArc`).** Human hands, lifted cards, folders, and tools travel along curved arcs whose perpendicular bow is parameterized by the same eased progress as longitudinal travel—zero endpoint velocity hooks or late sideways drift.
5. **Hierarchical skeletal chains & overlapping action (`parent: "<actor>"`).** Nest physical joints (`torso → head / arm → forearm → hand`, `folder → ribbon`, `bell → clapper`) and stagger peaks by 55–140 ms so connected parts trail and settle organically, arriving at **intentional stillness** rather than endless idle wobble.
6. **Material-accurate damping & contacts.** Match springs to real material weight: `SPRINGS.wood` (`ζ = 0.93`, near-critical), `SPRINGS.poised` (`ζ = 0.92`), `SPRINGS.paperCalm` (`ζ = 0.86`), `SPRINGS.wrist` (`ζ = 0.88`), `SPRINGS.critical` (`ζ = 1.0`, true critical damping), `SPRINGS.brisk` (`ζ = 0.64`), `SPRINGS.bell` (`ζ = 0.44`). Reserve *critically damped* strictly for `ζ = 1.0`.
7. **Theme-neutral occlusion & seam-free cuts.** Use `mountOccluder` / `mountSelfArtMask` (`userSpaceOnUse` luminance masks) plus rest-hidden `attachPaths` / `continuations` behind stationary `slotClip` lips so no gap shows in a light or a dark theme. The first frame must equal the picture at rest.
8. **Hover state, interruption, and reduced motion.** Held states (`holds: true`) pause cleanly at arrival, reverse at `1.4×` on leave, and smoothly resume forward on re-entry; pending hover builds cancel on early leave. One-shot stories (`holds: false`) hold a supported climax breath (~220–320 ms) and arrive smoothly at exact identity before static restoration. Reduced motion (`prefers-reduced-motion: reduce`) disables and cancels all playback immediately.
