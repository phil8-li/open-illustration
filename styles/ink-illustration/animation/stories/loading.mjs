import { hoist, smoother } from "../../../../animation/engine/physics.mjs";
import { mountDynamicClip } from "../../../../animation/engine/svg-rig.mjs";

// Tier 1: one thread of sand falls through the neck. Only its landing moves the heap.
export default {
  key: "ink/loading",
  style: "ink",
  name: "loading",
  id: "A24",
  title: "Give it a moment",
  src: "artwork/loading-v1.svg",
  format: "compact",
  rung: 1,
  rungWhy: "The thread and heap are separate marks inside the stationary glass.",
  means: "The timer is still running.",
  says: "Sand falls onto the mound, settles and starts to trickle again.",
  trigger: "hover",
  holds: false,
  duration: 1240,
  reducedMotion: "The still timer shows sand in mid-fall.",
  beats: [
    { at: 0, label: "The thread falls from the neck of the glass" },
    { at: 240, label: "The first grains reach the mound" },
    { at: 800, label: "The trickle resumes as the mound settles" },
  ],
  rig: {
    basePivot: [0, 0],
    actors: [
      { name: "stream", islands: [5], pivot: [725, 606] },
      { name: "heap", islands: [2], pivot: [724, 827] },
    ],
  },
  animate(stage, ctx) {
    // The ink spans y=558..659. Reposition it only while completely behind the heap
    // or above the neck, so the second thread also moves down, never backwards.
    mountDynamicClip(stage, "stream", { polygon: [[710, 556], [742, 556], [742, 696], [710, 696]] });
    const stream = ctx.actor("stream");
    ctx.tween({ duration: 1240, onUpdate(u) {
      const t = 1240 * u;
      const y = t < 800 ? 144 * smoother(t / 600) : -108 * (1 - smoother((t - 800) / 370));
      stream.setAttribute("transform", `translate(0 ${y})`);
    } });
    ctx.track("heap", { rotate: hoist(-1.5, { at: 240, out: 330, hold: 240, back: 360, easeOut: "inOut", easeBack: "cinematic" }) });
  },
};
