import { hoist } from "../../../../animation/engine/physics.mjs";

// Tier 1 micro: the loose wheel rolls toward the exposed axle, pauses short, and rolls back while the cart rocks.
export default {
  key: "ink/load-error-micro",
  style: "ink",
  name: "load-error-micro",
  id: "A29",
  title: "One wheel off",
  src: "artwork/load-error-micro-v1.svg",
  format: "micro-spot",
  rung: 1,
  rungWhy: "The tilted cart and detached wheel are separate islands with clean ground contacts.",
  means: "Something failed to load and needs a retry.",
  says: "The detached wheel rolls toward the axle stub, pauses short, and rolls back as the cart settles.",
  trigger: "hover",
  holds: false,
  duration: 1120,
  reducedMotion: "The tilted cart and detached wheel remain clear at rest.",
  beats: [
    { at: 0, label: "The loose wheel rolls toward the exposed axle" },
    { at: 320, label: "The tilted cart rocks gently on its mounted wheel" },
    { at: 620, label: "The wheel rolls back and the cart settles to rest" },
  ],
  rig: {
    basePivot: [0, 0],
    actors: [
      { name: "cart", islands: [0, 3], pivot: [314, 900] },
      { name: "wheel", islands: [1, 2], pivot: [1183, 745] },
    ],
  },
  animate(stage, ctx) {
    const roll = hoist(152, { at: 0, out: 430, hold: 190, back: 440, easeOut: "inOut", easeBack: "cinematic" });
    ctx.track("wheel", {
      x: (t) => -roll(t),
      rotate: (t) => (-roll(t) * 180) / (Math.PI * 156),
    });
    ctx.track("cart", {
      rotate: hoist(-2.6, { at: 320, out: 220, hold: 140, back: 360, easeOut: "inOut", easeBack: "cinematic" }),
    });
  },
};
