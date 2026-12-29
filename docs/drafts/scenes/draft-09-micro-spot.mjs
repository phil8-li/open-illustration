/** A tilted twin-bell alarm clock ticks forward to its reminder time and chimes. */
export const ranges = { tilt: [-14, -8], setDeg: [28, 42], hopY: [-28, -18] };

export default ({ seed = 1207, tilt = -11, setDeg = 36, hopY = -24 } = {}) => ({
  version: 1, name: "draft-09-micro-spot", family: "micro-spot", seed, duration: 3300,
  parts: {
    clock: {
      use: "custom", at: [655, 605], tilt, depth: 1, anchors: { foot: [204, 322] }, pivot: "foot",
      strokes: [
        { name: "body", d: "M10 -272C172 -278 304 -160 294 -16C284 142 160 278 -14 268C-184 258 -310 156 -302 14C-294 -134 -160 -264 10 -272Z", width: [14, 19, 17, 25, 31, 36, 29, 22, 17, 14], tooth: [0.35, 0.64] },
        { name: "stem-l", d: "M-204 -186L-250 -256", width: [21, 24, 20] },
        { name: "bell-l", d: "M-340 -174C-440 -282 -254 -444 -160 -338C-218 -282 -284 -222 -340 -174Z", width: [15, 23, 30, 26, 19, 23, 15], tooth: [0.32] },
        { name: "stem-r", d: "M216 -198L252 -246", width: [20, 23, 19] },
        { name: "bell-r", d: "M172 -321C267 -420 420 -267 328 -171C276 -220 222 -274 172 -321Z", width: [15, 22, 28, 24, 18, 22, 15], tooth: [0.36] },
        { name: "foot-l", d: "M-162 232C-178 266 -194 294 -208 318", width: [26, 32, 28, 18] },
        { name: "foot-r", d: "M160 224C178 262 192 294 204 322", width: [27, 33, 29, 19] },
      ],
      silhouette: "M10 -272C172 -278 304 -160 294 -16C284 142 160 278 -14 268C-184 258 -310 156 -302 14C-294 -134 -160 -264 10 -272Z",
    },
    hammer: { use: "custom", at: [655, 605], tilt, parent: "clock", depth: 2, anchors: { base: [10, -272] }, pivot: "base", silhouette: false, strokes: [{ name: "post", d: "M10 -272C8 -304 12 -334 12 -358", width: [15, 19, 15] }], fills: ["M-34 -366C-30 -392 52 -394 58 -368C58 -348 -30 -344 -34 -366Z"] },
    hour: { use: "custom", at: [655, 605], tilt, parent: "clock", depth: 3, silhouette: false, strokes: [{ name: "hand", d: "M0 6C-40 -12 -80 -28 -118 -46", width: [23, 27, 23, 15] }], fills: ["M-24 5C-23 -19 23 -18 25 6C24 30 -22 31 -24 5Z"] },
    minute: { use: "custom", at: [655, 605], tilt, parent: "clock", depth: 4, anchors: { hub: [0, 6] }, pivot: "hub", silhouette: false, strokes: [{ name: "hand", d: "M0 6C48 -42 96 -90 140 -138", width: [21, 23, 19, 13] }] },
    marks: { use: "tickCluster", at: [970, 298], size: [86, 0], tilt: 60, depth: 5, count: 3, reach: 102, spread: 30 },
  },
  overlaps: [["hammer", "clock"], ["hour", "clock"], ["minute", "clock"], ["hour", "minute"]],
  motion: {
    clock: { y: [[0, 0], [820, 0], [1120, hopY, "out"], [1420, -6, "inOut"], [1740, hopY * 0.72, "out"], [2100, 0, "inOut"], [3300, 0]], rotate: [[0, 0], [820, 0], [1120, -4.5, "out"], [1420, 3.2, "inOut"], [1740, -3.8, "out"], [2100, 0, "inOut"], [3300, 0]] },
    hammer: { rotate: [[0, 0], [840, 0], [1080, -22], [1340, 20], [1600, -18], [1860, 12], [2120, 0], [3300, 0]] },
    minute: { rotate: [[0, 0], [160, 0], [420, -8], [840, setDeg, "out"], [2100, setDeg], [2860, 0, "inOut"], [3300, 0]] },
  },
  meta: {
    id: "A99", title: "Set a reminder", description: "A tilted alarm clock ticks to its mark and rings.", references: ["add-note-micro", "first-project-micro", "notifications"],
    means: "The minute hand ticks forward to set the alarm, then the clock hops and chimes before settling back.",
    says: "The hand sets the time and the little clock chimes.", rungWhy: "Ticking the hand into place and hopping into a chime tells both setting and reminding.",
    beats: [[0, "The tilted alarm clock stands ready"], [160, "The minute hand winds forward"], [840, "The clock hops and rings its bells"], [2100, "The hand and clock settle back"]],
    guide: { intent: ["remind"], emotion: "warm", contexts: ["micro", "card", "empty-panel", "onboarding"], avoid: ["error", "loading"], keywords: ["reminder", "alarm", "clock", "schedule", "notify", "timer", "micro"], alt: "A tilted twin-bell alarm clock ringing with chime marks" },
  },
});
