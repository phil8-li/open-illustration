/** A hand holds up a bowed document page whose bottom-right corner is a missing jigsaw cutout. */
export const ranges = { tilt: [-14, -7], pageY: [548, 596], handScale: [0.9, 1.02], liftY: [-62, -44] };

export default ({ seed = 1207, tilt = -10, pageY = 572, handScale = 0.96, liftY = -54 } = {}) => ({
  version: 1, name: "missing-page", family: "compact", seed, duration: 4600,
  parts: {
    page: {
      use: "custom", at: [898, pageY], tilt, pivot: [630, pageY - 40], depth: 1,
      anchors: { hold: [-258, -58] },
      strokes: [
        { name: "top", d: "M-276 -312C-78 -330 116 -328 266 -304C288 -299 292 -280 290 -254C286 -136 282 -40 286 46", width: [8, 12, 16, 14, 19, 23, 18, 13], tooth: [0.55] },
        { name: "cutout", d: "M286 46C222 44 178 52 142 64C128 16 48 16 42 76C40 106 62 130 90 140C62 154 50 188 52 228C54 260 56 292 52 316", width: [11, 16, 20, 24, 21, 16, 22, 26, 20], tooth: [0.42, 0.78] },
        { name: "base", d: "M52 316C-60 330 -174 336 -262 320C-286 314 -290 292 -288 262C-284 92 -290 -108 -276 -312", width: [24, 30, 32, 28, 22, 16, 13, 9], tooth: [0.22, 0.56] },
        { name: "line-1", d: "M-178 -154C-52 -166 76 -162 190 -148", width: [8, 15, 16, 13, 8, 5], fray: true },
        { name: "line-2", d: "M-174 -66C-64 -76 42 -72 162 -60", width: [8, 14, 15, 12, 8, 5], fray: true },
        { name: "line-3", d: "M-172 20C-104 14 -44 16 14 24", width: [8, 14, 15, 11, 6], fray: true },
        { name: "line-4", d: "M-170 106C-114 102 -62 104 -16 110", width: [8, 13, 14, 10, 5], fray: true },
      ],
      fills: ["M-182 -244C-118 -250 -48 -250 16 -242C22 -240 24 -220 18 -216C-48 -210 -120 -212 -180 -216C-188 -218 -188 -242 -182 -244Z"],
      silhouette: "M-276 -312L266 -304L286 46L142 64C128 16 48 16 42 76C40 106 62 130 90 140C62 154 50 188 52 316L-262 320Z",
    },
    hand: { use: "hand", grip: "pinch-side", tilt: 92 + tilt, scale: handScale, depth: 3 },
    marks: { use: "tickCluster", at: [1082, pageY + 148], size: [74, 0], tilt: 136, depth: 4, count: 3, reach: 54, spread: 34 },
  },
  contacts: [{ hold: "hand.grip", on: "page.hold", turn: true }],
  motion: {
    page: { y: [[0, 0], [200, 0], [660, 18], [1620, liftY, "out"], [2380, liftY], [3850, 0], [4600, 0]], rotate: [[0, 0], [200, 0], [660, 2.8], [1660, -8.5, "out"], [2380, -8.5], [3850, 0], [4600, 0]] },
    marks: { x: [[0, 0], [660, 0], [1620, 32, "out"], [2380, 32], [3750, 0], [4600, 0]], y: [[0, 0], [660, 0], [1620, 26, "out"], [2380, 26], [3750, 0], [4600, 0]], rotate: [[0, 0], [660, 0], [1660, 12, "out"], [2380, 12], [3750, 0], [4600, 0]] },
  },
  meta: {
    id: "A32", title: "This page is missing", description: "A hand holds up a document page with a jigsaw piece missing from its corner.", references: ["artifacts", "notifications", "share"],
    means: "A hand lifts and tilts a bowed document page to reveal an empty jigsaw-puzzle cutout in its corner as three accent marks pop in the gap, pauses, and settles.",
    says: "The hand tilts the broken page up to show the missing corner piece, pauses, and settles.", rungWhy: "A document page with a jigsaw cutout missing tells 404 without a signpost or caption.",
    beats: [[0, "The hand holds a document page missing a puzzle piece"], [200, "The hand dips slightly before lifting"], [660, "It lifts and tilts the page to reveal the empty cutout as ticks pop"], [1620, "It pauses to show the missing piece"], [2380, "It settles quietly back to rest"]],
    guide: { intent: ["recover"], emotion: "calm", contexts: ["error", "recovery", "inline"], avoid: ["empty", "loading", "success"], keywords: ["missing", "page", "broken", "gone", "puzzle", "piece", "404", "lost"], alt: "A hand holding a tilted document page with a jigsaw piece missing from its corner" },
  },
});
