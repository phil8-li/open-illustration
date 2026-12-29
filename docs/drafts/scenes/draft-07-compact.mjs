/** Two versions of a page fan apart as a hand holds one up to compare their mismatched layouts. */
export const ranges = { tiltA: [-13, -9], tiltB: [9, 13], lift: [-28, -18], pull: [24, 36] };
export default ({ seed = 1207, tiltA = -11, tiltB = 11, lift = -22, pull = 30 } = {}) => ({
  version: 1, name: "draft-07-compact", family: "compact", seed, duration: 4800,
  parts: {
    pageA: { use: "sheet", at: [466, 616], size: [392, 500], tilt: tiltA, depth: 1, fold: "tr", foldSize: 0.2, bow: 0.022 },
    markA: {
      use: "custom", at: [466, 616], tilt: tiltA, parent: "pageA", depth: 2,
      strokes: [
        { name: "head", d: "M-124 -150C-68 -156 -12 -154 36 -146", width: [16, 23, 27, 23, 16], tooth: [0.55] },
        { name: "line1", d: "M-120 58C-48 53 20 56 76 62", width: [12, 18, 21, 17, 12] },
        { name: "line2", d: "M-116 122C-62 118 -14 121 32 126", width: [11, 16, 19, 15, 11] },
      ],
      fills: ["M-56 -42C-54 -67 -31 -80 -8 -77C16 -73 26 -53 23 -31C20 -8 -2 4 -24 1C-46 -2 -58 -19 -56 -42Z"],
    },
    pageB: { use: "sheet", at: [838, 588], size: [406, 512], tilt: tiltB, depth: 4, fold: "tr", foldSize: 0.22, bow: 0.024, anchors: { hold: [-30, -256] } },
    markB: {
      use: "custom", at: [838, 588], tilt: tiltB, parent: "pageB", depth: 5,
      strokes: [
        { name: "head", d: "M-128 -152C-70 -158 -14 -155 34 -147", width: [16, 23, 26, 22, 15], tooth: [0.48] },
        { name: "line1", d: "M-126 -60C-44 -65 44 -62 116 -55", width: [12, 18, 21, 17, 12] },
        { name: "line2", d: "M-122 4C-56 0 14 2 74 8", width: [11, 16, 19, 15, 11] },
      ],
      fills: ["M-2 68C5 62 15 63 21 70C36 89 52 116 63 137C66 144 60 151 51 151C22 153 -13 152 -42 149C-51 148 -54 141 -50 134C-36 111 -18 86 -2 68Z"],
    },
    hand: { use: "hand", grip: "hold-edge", tilt: tiltB - 7, scale: 0.9, depth: 7 },
    marks: { use: "tickCluster", at: [626, 250], size: [58, 0], tilt: -14, depth: 8, count: 2, reach: 44, spread: 26 },
  },
  contacts: [{ hold: "hand.grip", on: "pageB.hold", turn: true }],
  overlaps: [["pageA", "pageB"], ["pageA", "markA"], ["pageB", "markB"], ["pageB", "hand"]],
  motion: {
    pageA: { rotate: [[0, 0], [250, 0], [1050, 2.2], [1350, 2.2], [2250, -2.8], [2950, -2.8], [4150, 0, "out"], [4800, 0]] },
    pageB: { x: [[0, 0], [250, 0], [1050, -28], [1350, -28], [2250, pull], [2950, pull], [4150, 0, "out"], [4800, 0]], y: [[0, 0], [250, 0], [1050, 10], [1350, 10], [2250, lift], [2950, lift], [4150, 0, "out"], [4800, 0]], rotate: [[0, 0], [250, 0], [1050, -4.8], [1350, -4.8], [2250, 5], [2950, 5], [4150, 0, "out"], [4800, 0]] },
  },
  meta: {
    id: "A36", title: "These two versions do not match", description: "Two versions of a page fan apart to show a mismatch.", references: ["artifacts", "notifications", "sign-in"], means: "A hand moves a second version of a page toward the first to line them up, sees their layouts disagree, pulls it back to show the clash, and settles.", says: "The hand tries to match the two versions, then pulls them apart.", rungWhy: "Lining up two copies and pulling them apart shows a mismatch in one gesture.",
    beats: [[0, "Two versions of a page fan apart"], [250, "The hand brings the front page closer to check"], [1350, "Their layouts do not line up"], [2250, "The hand pulls the page back"], [2950, "Both pages settle quietly back"]],
    guide: { intent: ["compare"], emotion: "focused", contexts: ["error", "inline"], avoid: ["loading", "success"], keywords: ["version", "page", "mismatch", "conflict", "diff", "compare", "compact"], alt: "A hand holds two versions of a page whose layouts do not match" } },
});
