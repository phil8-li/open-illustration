import { hoist, smooth } from "../../../../animation/engine/physics.mjs";

// Tier 2: the loose wheel touches the cart, but never snaps into place.
export default {
  key: "ink/load-error",
  style: "ink",
  name: "load-error",
  id: "A25",
  title: "A wheel came loose",
  src: "artwork/load-error-v1.svg",
  format: "compact",
  rung: 1,
  rungWhy: "The wheel, its hub and the cart are already separate contours.",
  means: "The cart cannot roll with one wheel off its axle.",
  says: "The loose wheel rolls toward the axle, nudges the cart and rolls back.",
  trigger: "hover",
  holds: false,
  duration: 1480,
  reducedMotion: "The bare axle and detached wheel remain visible at rest.",
  beats: [
    { at: 0, label: "The loose wheel rolls toward the exposed axle" },
    { at: 440, label: "The rim nudges the cart onto its mounted wheel" },
    { at: 840, label: "The cart settles and the wheel rolls clear" },
  ],
  rig: {
    basePivot: [0, 0],
    actors: [
      { name: "cart", islands: [0, 4, 5, 7], pivot: [328, 903] },
      { name: "wheel", islands: [1, 2, 3, 6, 8], pivot: [1115, 732] },
    ],
  },
  animate(stage, ctx) {
    const roll = hoist(54, { out: 600, hold: 240, back: 560, easeOut: "inOut", easeBack: "cinematic" });
    // The drawn hub sits 17 units left of the tire center. Lower it as it turns
    // to keep the ground contact at y=899. Radius 165 ties spin to distance.
    ctx.track("wheel", {
      x: t => -roll(t),
      y: t => roll(t) / 8,
      rotate: t => -roll(t) * 180 / (Math.PI * 165),
    });
    // The rim meets the rail at [925, 726] after 46 units, before it can reach
    // the axle. Let the cart yield just enough to stay in contact without overlap.
    ctx.track("cart", { rotate: t => -2 * smooth((roll(t) - 46) / 8) });
  },
};
