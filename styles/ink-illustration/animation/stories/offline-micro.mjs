import { loopBeat } from "../../../../animation/engine/physics.mjs";

export default {
  key: "ink/offline-micro",
  style: "ink",
  name: "offline-micro",
  id: "A30",
  title: "A loose line",
  src: "artwork/offline-micro-v2.svg",
  format: "micro-spot",
  rung: 1,
  rungWhy: "Pending full Pixar/Disney cinema loop rewrite on v2 organic ink topology.",
  means: "Two small tin cans face across a snapped line with open space in the middle.",
  says: "Two small tin cans face across a snapped line with open space in the middle.",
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
