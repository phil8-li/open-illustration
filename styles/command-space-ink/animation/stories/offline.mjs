import { hoist, smoother } from "../../../../animation/engine/physics.mjs";

// Tier 2: the slipped twine lifts toward the right eyelet, falls short, and settles on the table.
export default {
  key: "ink/offline",
  style: "ink",
  name: "offline",
  id: "A26",
  title: "The line came loose",
  src: "artwork/offline-v1.svg",
  format: "compact",
  rung: 1,
  rungWhy: "The slack tail cuts cleanly from the left can at its lowest resting point.",
  means: "The two cans are no longer linked.",
  says: "The knotted string lifts toward the opposite eyelet, falls short, and settles back.",
  trigger: "hover",
  holds: false,
  duration: 1560,
  reducedMotion: "The slipped knot remains clearly apart from the right eyelet at rest.",
  beats: [
    { at: 0, label: "The loose end lifts off the surface toward the right can" },
    { at: 560, label: "The knot pauses short of the eyelet" },
    { at: 760, label: "The slack line falls back and settles with one quiet cushion" },
  ],
  rig: {
    basePivot: [0, 0],
    cuts: [
      {
        name: "loose-end",
        fromIsland: 0,
        polygon: [[665, 690], [960, 690], [960, 830], [665, 830]],
        baseExcludePolygon: [[665, 690], [960, 690], [960, 830], [665, 830]],
        pivot: [665, 807],
        layer: "front",
      },
    ],
  },
  animate(stage, ctx) {
    const reach = hoist(-14, { at: 0, out: 560, hold: 200, back: 400, easeOut: "inOut", easeBack: "inOut" });
    // One subtle upward cushion after touchdown so the line settles on the surface without dipping beneath it.
    const settle = (ms) => {
      if (ms <= 1160 || ms >= 1480) return 0;
      const u = (ms - 1160) / 320;
      return -2.2 * Math.sin(Math.PI * smoother(u));
    };
    ctx.track("loose-end", {
      rotate: (ms) => reach(ms) + settle(ms),
    });
  },
};
