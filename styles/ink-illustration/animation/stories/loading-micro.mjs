import { hoist, smoother } from "../../../../animation/engine/physics.mjs";
import { mountDynamicClip } from "../../../../animation/engine/svg-rig.mjs";

// Tier 1 micro: one sand drop glides down into the mound and a fresh drop enters from the waist.
export default {
  key: "ink/loading-micro",
  style: "ink",
  name: "loading-micro",
  id: "A28",
  title: "A moment to wait",
  src: "artwork/loading-micro-v1.svg",
  format: "micro-spot",
  rung: 1,
  rungWhy: "The frame, sand drop, and lower mound are already three separate islands.",
  means: "Work is still in progress.",
  says: "A drop of sand falls onto the small mound, settles it, and reappears at the waist.",
  trigger: "hover",
  holds: false,
  duration: 1080,
  reducedMotion: "The sand drop stays suspended above the mound.",
  beats: [
    { at: 0, label: "The sand drop glides downward toward the mound" },
    { at: 260, label: "The lower mound takes the weight and settles" },
    { at: 620, label: "The next drop enters cleanly from the waist" },
  ],
  rig: {
    basePivot: [0, 0],
    actors: [
      { name: "drop", islands: [2], pivot: [724, 643] },
      { name: "mound", islands: [1], pivot: [724, 839] },
    ],
  },
  animate(stage, ctx) {
    mountDynamicClip(stage, "drop", { polygon: [[695, 596], [755, 596], [755, 815], [695, 815]] });
    const drop = ctx.actor("drop");
    ctx.tween({
      duration: 1080,
      onUpdate(u) {
        const t = 1080 * u;
        const y = t < 620 ? 120 * smoother(t / 480) : -84 * (1 - smoother((t - 620) / 400));
        drop.setAttribute("transform", `translate(0 ${y})`);
      },
    });
    ctx.track("mound", {
      rotate: hoist(-2.0, { at: 260, out: 240, hold: 180, back: 340, easeOut: "inOut", easeBack: "cinematic" }),
    });
  },
};
