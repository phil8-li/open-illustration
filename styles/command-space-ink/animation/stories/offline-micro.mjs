import { hoist } from "../../../../animation/engine/physics.mjs";

// Tier 1 micro: both snapped halves lean subtly toward the break, fall short, and settle back to rest.
export default {
  key: "ink/offline-micro",
  style: "ink",
  name: "offline-micro",
  id: "A30",
  title: "A loose line",
  src: "artwork/offline-micro-v1.svg",
  format: "micro-spot",
  rung: 1,
  rungWhy: "Each tin can and its broken cord half form an independent island pair.",
  means: "The connection between the two ends is broken.",
  says: "Both cans lean gently toward the snapped gap, fall short, and settle back.",
  trigger: "hover",
  holds: false,
  duration: 1120,
  reducedMotion: "The two cans keep a clear gap between the broken cord ends.",
  beats: [
    { at: 0, label: "The left can leans gently toward the break" },
    { at: 45, label: "The right can answers, still short of the gap" },
    { at: 600, label: "Both cans settle calmly back to rest" },
  ],
  rig: {
    basePivot: [0, 0],
    actors: [
      { name: "left", islands: [0, 2], pivot: [377, 681] },
      { name: "right", islands: [1, 3], pivot: [1258, 740] },
    ],
  },
  animate(stage, ctx) {
    ctx.track("left", {
      x: hoist(12, { at: 0, out: 410, hold: 180, back: 450, easeOut: "inOut", easeBack: "cinematic" }),
      rotate: hoist(-2.4, { at: 0, out: 410, hold: 180, back: 450, easeOut: "inOut", easeBack: "cinematic" }),
    });
    ctx.track("right", {
      x: hoist(-12, { at: 45, out: 390, hold: 180, back: 450, easeOut: "inOut", easeBack: "cinematic" }),
      rotate: hoist(2.2, { at: 45, out: 390, hold: 180, back: 450, easeOut: "inOut", easeBack: "cinematic" }),
    });
  },
};
