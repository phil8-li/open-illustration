import { loopBeat } from "../../../../animation/engine/physics.mjs";

export default {
  key: "ink/load-error-micro",
  style: "ink",
  name: "load-error-micro",
  id: "A29",
  title: "One wheel off",
  src: "artwork/load-error-micro-v2.svg",
  format: "micro-spot",
  rung: 1,
  rungWhy: "Pending full Pixar/Disney cinema loop rewrite on v2 organic ink topology.",
  means: "A small tilted cart rests on one wheel beside an exposed axle and a loose wheel.",
  says: "A small tilted cart rests on one wheel beside an exposed axle and a loose wheel.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: 3000,
  reducedMotion: "Static organic fude-ink artwork remains clear with motion off.",
  beats: [
    { at: 0, label: "Rest keyframe" },
    { at: 1500, label: "Mid beat" },
    { at: 3000, label: "Seamless loop return" },
  ],
  rig: {
    basePivot: [724, 543],
    actors: [],
  },
  animate(stage, ctx) {
    ctx.track("base", {
      rotate: (ms) => loopBeat(ms, { at: 0, out: 1200, hold: 300, back: 1200, amp: 3 }),
    }, 3000);
  },
};
