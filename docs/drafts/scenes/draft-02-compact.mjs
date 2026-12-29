/** A blank desk calendar curls softly in the breeze beside a warm steaming mug. */
export const ranges = { calTilt: [-10, -4], mugTilt: [2, 8], pageLift: [-7, -3], steamRise: [-58, -38] };

export default ({ seed = 1207, calTilt = -7, mugTilt = 5, pageLift = -5, steamRise = -48 } = {}) => {
  const s = (name, d, width, tooth) => ({ name, d, width, ...(tooth ? { tooth } : {}) });
  const ring = (x, r, h) => s(`ring-${x}`, `M${x - r} -266C${x - r - 10} ${-266 - h} ${x + r + 12} ${-270 - h} ${x + r} -264`, [11, 16, 20, 16, 11]);
  return {
    version: 1, name: "draft-02-compact", family: "compact", seed, duration: 5000,
    parts: {
      cal: { use: "custom", at: [552, 575], tilt: calTilt, pivot: [522, 885], depth: 1, fills: [], silhouette: "M-256 -286L256 -290L254 272L-244 286Z", strokes: [
        s("easel", "M-254 -236C-294 -78 -338 78 -374 234C-378 254 -366 268 -346 270C-308 274 -272 280 -238 286", [10, 14, 17, 15, 20, 16, 11], [0.36]),
        s("header", "M-252 -254C-84 -264 88 -266 252 -258", [48, 56, 60, 56, 58, 48], [0.28, 0.68]),
        s("back-edge", "M130 284C178 282 220 278 252 272C258 240 258 202 254 162", [10, 15, 20, 16, 11]), ring(-128, 36, 116), ring(124, 38, 122),
      ] },
      page: { use: "custom", at: [552, 575], tilt: calTilt, parent: "cal", pivot: [544, 355], depth: 2, fills: [], silhouette: "M-254 -248L254 -250L254 162L134 284L-244 272Z", strokes: [
        s("outline", "M-254 -248C-258 -68 -252 114 -244 272C-242 284 -232 290 -216 290C-88 296 36 290 134 284C182 250 222 210 254 162C256 28 256 -112 254 -250", [12, 16, 15, 22, 31, 26, 19, 15, 11], [0.42, 0.56]),
        s("curl", "M136 282C146 232 160 194 178 172C202 170 228 166 254 162", [9, 13, 15, 12, 9]),
      ] },
      mug: { use: "custom", at: [1032, 725], tilt: mugTilt, pivot: [1028, 888], depth: 4, fills: ["M-118 -102C-58 -120 60 -120 118 -100C102 -70 -102 -68 -118 -102Z"], silhouette: "M-134 -116C-126 -164 126 -166 134 -114C138 -18 128 72 106 132C84 160 -86 158 -106 132C-128 72 -138 -20 -134 -116Z", strokes: [
        s("body", "M-134 -116C-138 -20 -128 72 -106 132C-86 158 84 160 106 132C128 72 138 -18 134 -114", [11, 16, 23, 32, 28, 19, 12], [0.44, 0.58]),
        s("rim", "M-134 -116C-126 -164 126 -166 134 -114C128 -66 -126 -64 -134 -116Z", [9, 13, 15, 12, 16, 13, 9]),
        s("handle", "M132 -66C202 -74 220 -16 212 30C204 78 168 98 112 90", [11, 17, 22, 19, 14, 11], [0.46]),
      ] },
      steam1: { use: "custom", at: [992, 444], depth: 5, strokes: [s("wisp1", "M-10 86C-40 30 30 -18 -8 -88", [7, 12, 16, 11, 6])], fills: [] },
      steam2: { use: "custom", at: [1088, 388], depth: 6, strokes: [s("wisp2", "M8 96C-28 34 36 -20 -6 -98", [7, 13, 17, 12, 6])], fills: [] },
    },
    overlaps: [["cal", "page"]],
    motion: {
      cal: { rotate: [[0, 0], [350, 0], [1500, -1.1], [2750, -1.1], [4150, 0, "out"], [5000, 0]] },
      page: { rotate: [[0, 0], [300, 0], [1600, pageLift], [2850, pageLift, "soft"], [4250, 0, "out"], [5000, 0]] },
      steam1: { y: [[0, 0], [200, 0], [1850, steamRise, "inOut"], [3100, steamRise * 0.7, "soft"], [4350, 0, "out"], [5000, 0]], rotate: [[0, 0], [1850, -5], [3100, 3], [4350, 0], [5000, 0]] },
      steam2: { y: [[0, 0], [550, 0], [2250, steamRise * 1.15, "inOut"], [3250, steamRise * 0.8, "soft"], [4400, 0, "out"], [5000, 0]], rotate: [[0, 0], [2250, 6], [3250, -3], [4400, 0], [5000, 0]] },
    },
    meta: {
      id: "A99", title: "The day is wide open", description: "A blank desk calendar sits open beside a steaming mug.", references: ["notifications", "artifacts", "sign-in"],
      means: "A blank desk calendar page lifts softly in a breeze while warm steam drifts above a mug, then both settle.", says: "The blank calendar page lifts in a gentle breeze beside a steaming mug.", rungWhy: "A slow breeze on an empty page and lazy steam tell the calm of a free day.",
      beats: [[0, "The blank calendar stands open beside a mug"], [300, "A soft breeze lifts the empty page"], [1850, "Warm steam rises from the mug"], [3250, "Both settle quietly back"]],
      guide: { intent: ["empty"], emotion: "calm", contexts: ["empty", "inline"], avoid: ["error", "loading"], keywords: ["calendar", "today", "empty", "free", "clear", "schedule", "mug"], alt: "A blank desk calendar with a curled corner beside a steaming mug" },
    },
  };};
