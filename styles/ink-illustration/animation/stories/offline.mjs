import { loopBeat } from "../../../../animation/engine/physics.mjs";

export default {
  key: "ink/offline",
  style: "ink",
  name: "offline",
  id: "A26",
  title: "The line came loose",
  src: "artwork/offline-v2.svg",
  format: "compact",
  rung: 1,
  rungWhy: "Pending full Pixar/Disney cinema loop rewrite on v2 organic ink topology.",
  means: "A string has slipped off one of two tin-can telephones and rests slack between them.",
  says: "A string has slipped off one of two tin-can telephones and rests slack between them.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: 4000,
  reducedMotion: "Static organic fude-ink artwork remains clear with motion off.",
  beats: [
    { at: 0, label: "Rest keyframe" },
    { at: 1500, label: "Mid beat" },
    { at: 4000, label: "Seamless loop return" },
  ],
  rig: {
    basePivot: [724, 543],
    actors: [],
  },
  animate(stage, ctx) {
    ctx.track("base", {
      rotate: (ms) => loopBeat(ms, { at: 0, out: 1200, hold: 300, back: 1200, amp: 3 }),
    }, 4000);
  },
};
