# Open Illustration Animation Engine Contract

Every animated illustration is one self-contained ES module (`export default { ... }`) stored beside its style under `animation/stories/<name>.mjs`:
- Ink (20): `styles/command-space-ink/animation/stories/<name>.mjs`
- Filled (4): `styles/command-space-filled/animation/stories/<name>.mjs`
- Interface study (1): `styles/interface-studies/animation/stories/<name>.mjs`

## Required story export schema

```js
import { SPRINGS, settle, lunge, swing, go, keys, wave, calmTurn, pathTrack, tickPulse, sum } from "../../../../animation/engine/physics.mjs";

export default {
  key: "ink/notifications",           // "<style>/<name>"
  style: "ink",                       // "ink" | "filled" | "study"
  name: "notifications",              // catalog key
  id: "A10",                          // catalog id (or "F01".."F04", "S01")
  title: "Pick up an update",
  src: "artwork/notifications-v2.svg",// path relative to styles/<family>/
  format: "compact",                  // "micro-spot" | "compact" | "canvas" | "filled" | "study"
  rung: 1,                            // 1 (Act with what is there) | 2 (Add marks) | 3 (Draw)
  rungWhy: "Why this rung was chosen (and why higher rungs did not suffice if > 1).",
  means: "Hand bell beside an inbox tray: the bell rings, then the hand lifts the update card.",
  says: "Bell swings with delayed clapper ring while the hand smoothly lifts the Command update card out of the tray.",
  trigger: "hover",                   // "hover" (50 ms intent) + click replay
  holds: true,                        // true when climax represents an open/lifted/active state; false for one-shot return to rest
  duration: 1450,                     // ms (micro: 900-1300, compact/filled/study: 1100-1800, canvas: 1400-2200)
  reducedMotion: "Static SVG fallback with no transforms; story stays legible with motion off.",
  beats: [
    { at: 0, label: "Bell rings from crown; sound ticks radiate" },
    { at: 180, label: "Hand lifts update card smoothly out of inbox slot" },
  ],
  rig: {
    // For style: "ink"
    actors: [
      { name: "bell", islands: [1, 12, 13, 14], pivot: [240, 480] },
      { name: "bell-ticks", islands: [9, 10], pivot: [145, 655] },
    ],
    cuts: [
      {
        name: "card-and-hand",
        fromIsland: 0,
        polygon: [[505, 650], [1010, 718], [1448, 718], [1448, 0], [340, 0]],
        baseExcludePolygon: [[505, 650], [1010, 718], [1448, 718], [1448, 0], [340, 0]],
        slotClip: [[0, 0], [1448, 0], [1448, 718], [1010, 718], [505, 650], [0, 650]],
        includeIslands: [2, 5, 6, 8],
        pivot: [760, 560],
        layer: "front", // "back" | "front"
      },
    ],
    extras: [], // optional rung-2 source-anchored ink marks only when parts alone cannot tell the story
  },
  animate(stage, ctx) {
    // Use ctx.track(actorName, { x, y, rotate, opacity }, duration)
    // Use ctx.sweepReveal(revealName, { axis, from, to, duration, delay, ease, retractFirst })
    // Use ctx.drawExtra(extraName, { duration, delay, ease })
  },
};
```

## Craft & Physics Rules (Organic, Living 2D Ink Motion — Hill-Climbed `icon-animation-skill` L-01..L-62)

1. **Truly organic, lifelike, cinematic storytelling (`L-28`, `L-37`, `L-52`, `L-57`, `L-59`, `L-61`, `L-62`).** NEVER stiff paper-cutout sliding on straight rails, and NEVER slam to a frozen dead statue at 25% of the clock! Every animation feels hand-animated with authentic physical weight, curved arcs (`arc()`), real walking/reaching biomechanics (`walkStride()`), paper & ribbon air-drag settle (`paperDrag()`, `swing()`), and delayed follow-through (`followThrough()`).
2. **Hierarchical skeletal chains (`parent: "<actor>"` in `svg-rig.mjs`).** Nest real physical joints so parts move in natural coupled chains with zero kinematic shear: `torso` -> `head` (lags 80–120 ms with warm nod) + `arm` -> `hand-and-prop` (wrist leads/settles organically); `bell` -> `clapper` (out-of-phase resonant ring-down); `folder-cover` -> `ribbon-bookmark` (delayed silk pendulum); `envelope` -> `invitation-card`!
3. **Curved arcs & full-duration multi-beat life.** Human hands, lifted pages, offered letters, keys, and tools travel along curved `arc()` paths rather than straight lines. Spread causal beats across 0% -> 20% -> 45% -> 70% -> 92% of the clock so secondary follow-through (settling paper flutter, swinging ribbon, ringing bell, nodding head, twinkling sparks) stays gracefully alive across the whole timeline before resting cleanly at climax!
4. **Every element obeys anatomy and real-world mechanics (`L-34`, `L-39`, `L-40`, `L-56`).** Doors pivot wide on hinges with subtle 3D foreshortening (`scaleX`); walking figures bob gently on a natural stride (`walkStride`); bells ring with multi-cycle damped oscillation (`SPRINGS.bell`) driven by their clapper; cards/pages/bookmarks slide deep behind a stationary `slotClip` lip (using rest-hidden `attachPaths` so 100+ unit slides have zero gap and 0.00% rest delta); keys insert -> turn with tactile torque -> trigger subtle lock recoil -> pop the shackle skyward with realistic spring settle; clock hands sweep 90°–140°; pencils draw their actual ink stroke end-to-end (`L-34`).
5. **First move goes the meaning's way (`L-43`) & constant brush-pen weight (`L-33`).** Zero visible backward wind-up. Never uniform-scale ink strokes (gentle `scaleX` 0.84–1.0 strictly for 3D door/cover hinge foreshortening).
6. **Seam-free cuts with `attachPaths` + `slotClip`.** Carve at natural seams, include every enclosed fleck island, and tuck rest-hidden `attachPaths` behind stationary `slotClip` lips so big, joyful motion NEVER tears open a white crack while keeping frame-0 rest delta at `0.00%`.
7. **Generous, unmistakably readable dose (`L-37`, `L-57`, `L-61`).** Target `maxDeltaPct` of 60%–165% on Ink and 45%–130% on Filled/Study (Micro/Compact Ink: ~85–165 viewBox units, ~14°–35°; Canvas Ink: ~70–130 units, ~10°–24°; Filled: ~35–70 units, ~12°–26°; Study: ~115–150 units).
8. **Hover is a state (`L-14`, `L-39`, `L-45`, `L-61`).** Open/lifted/placed/unlocked/active states hold cleanly (`holds: true`, reversing at `1.4×` on leave). One-shot stories (`holds: false`) hold a clear ~250–350 ms iconic breath before settling smoothly to exact identity `(0, 0, 0)` at `duration`.
