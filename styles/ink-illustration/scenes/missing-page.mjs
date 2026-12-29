/** A hand holds up a bowed document page whose bottom-right corner is a missing jigsaw cutout. */
export const ranges = { tilt: [-12, -7], pageY: [574, 600], handScale: [0.88, 0.98], liftY: [-66, -50] };

export default ({ seed = 1207, tilt = -10, pageY = 582, handScale = 0.96, liftY = -58 } = {}) => ({
  version: 1, name: "missing-page", family: "compact", seed, duration: 4600,
  parts: {
    page: {
      use: "custom", at: [922, pageY], tilt, pivot: [564, pageY + 24], depth: 1,
      anchors: { hold: [-258, -58] },
      strokes: [
        { name: "top", d: "M-276 -312C-78 -330 116 -328 266 -304C288 -299 292 -280 290 -254C286 -136 282 -40 286 46", width: [11, 14, 16, 15, 18, 20, 17, 14], tooth: [0.55] },
        { name: "cutout", d: "M286 46C222 44 178 52 142 64C128 16 48 16 42 76C40 106 62 130 90 140C62 154 50 188 52 228C54 260 56 292 52 316", width: [13, 16, 19, 21, 19, 16, 20, 22, 18], tooth: [0.42, 0.78] },
        { name: "base", d: "M52 316C-60 330 -174 336 -262 320C-286 314 -290 292 -288 262C-284 92 -290 -108 -276 -312", width: [21, 24, 26, 23, 19, 16, 14, 12], tooth: [0.22, 0.56] },
        { name: "line-1", d: "M-178 -154C-52 -166 76 -162 190 -148", width: [10, 14, 15, 13, 9, 7], fray: true },
        { name: "line-2", d: "M-174 -66C-64 -76 42 -72 162 -60", width: [10, 13, 14, 12, 9, 7], fray: true },
        { name: "line-3", d: "M-172 20C-104 14 -44 16 14 24", width: [10, 13, 14, 11, 8], fray: true },
        { name: "line-4", d: "M-170 106C-114 102 -62 104 -16 110", width: [10, 12, 13, 10, 7], fray: true },
      ],
      fills: ["M-182 -244C-118 -250 -48 -250 16 -242C22 -240 24 -220 18 -216C-48 -210 -120 -212 -180 -216C-188 -218 -188 -242 -182 -244Z"],
      silhouette: "M-276 -312L266 -304L286 46L142 64C128 16 48 16 42 76C40 106 62 130 90 140C62 154 50 188 52 316L-262 320Z",
    },
    hand: { use: "hand", grip: "pinch-side", tilt: 92 + tilt, scale: handScale, depth: 3 },
    marks: { use: "tickCluster", at: [1106, pageY + 148], size: [74, 0], tilt: 136, parent: "page", depth: 4, count: 3, reach: 54, spread: 34 },
  },
  contacts: [{ hold: "hand.grip", on: "page.hold", turn: true }],
  motion: {
    page: { y: [[0, 0], [180, 0], [600, 14], [1500, liftY, "out"], [2420, liftY], [3580, 0], [4600, 0]], rotate: [[0, 0], [180, 0], [600, 3.2], [1500, -11.5, "out"], [2420, -11.5], [3580, 0], [4600, 0]] },
    marks: { x: [[0, 0], [600, 0], [1500, 22, "out"], [2420, 22], [3500, 0], [4600, 0]], y: [[0, 0], [600, 0], [1500, 18, "out"], [2420, 18], [3500, 0], [4600, 0]] },
  },
  meta: {
    id: "A32", title: "This page is missing", description: "A hand holds up a document page with a jigsaw piece missing from its corner.", references: ["artifacts", "notifications", "share"],
    means: "A hand dips slightly, then lifts and tilts a bowed document page decisively to show an empty jigsaw cutout as three accent marks flare in the gap, pauses, and settles.",
    says: "The hand tilts the broken page up to show the missing corner piece, pauses, and settles.", rungWhy: "A document page with a jigsaw cutout missing tells 404 without a signpost or caption.",
    beats: [[0, "The hand holds a document page missing a puzzle piece"], [180, "The hand dips cleanly before lifting"], [600, "It lifts and tilts the page to inspect the empty cutout as ticks flare"], [1500, "It pauses to show the missing piece"], [2420, "It lowers smoothly and rests"]],
    guide: { intent: ["recover"], emotion: "calm", contexts: ["error", "recovery", "inline"], avoid: ["empty", "loading", "success"], keywords: ["missing", "page", "broken", "gone", "puzzle", "piece", "404", "lost"], alt: "A hand holding a tilted document page with a jigsaw piece missing from its corner" },
  },
});
