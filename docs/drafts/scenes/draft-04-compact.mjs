/** An overstuffed storage box pushes its lid askew on a bursting pile of papers. */
export const ranges = { boxTilt: [-4, 1], lidTilt: [-25, -20], pressDeg: [9, 13], popDeg: [-8, -4] };

export default ({ seed = 1409, boxTilt = -2, lidTilt = -23, pressDeg = 11, popDeg = -6 } = {}) => {
  const k = (a, b, c, d) => [[0, 0], [320, 0], [1050, a, "inOut"], [1600, b, "out"], [2200, c, "inOut"], [2950, d, "out"], [4100, 0, "inOut"], [4800, 0]];
  const st = (name, d, width, tooth) => ({ name, d, width, ...(tooth ? { tooth } : {}) });
  return {
    version: 1, name: "draft-04-compact", family: "compact", seed, duration: 4800,
    parts: {
      boxBack: { use: "custom", at: [640, 742], tilt: boxTilt, pivot: [640, 897], depth: 1, fills: [], silhouette: "M-266 -144L-124 -252L370 -212L226 -108Z", strokes: [st("rim", "M-266 -144C-216 -184 -170 -220 -124 -252C-8 -248 166 -232 370 -212", [9, 12, 13, 11, 14, 12, 10]), st("inner", "M-124 -248C-120 -198 -118 -144 -116 -96", [8, 11, 10, 8])] },
      s1: { use: "sheet", at: [448, 526], size: [252, 332], tilt: -29, depth: 2, fold: "tl", foldInk: true, foldSize: 0.25, lines: 1 },
      s2: { use: "sheet", at: [604, 522], size: [268, 356], tilt: -7, depth: 3, lines: 1 },
      s3: { use: "sheet", at: [754, 496], size: [274, 350], tilt: 13, depth: 4, fold: "tr", foldSize: 0.22, lines: 2 },
      s4: { use: "card", at: [906, 498], size: [246, 292], tilt: 28, depth: 5 },
      boxFront: {
        use: "custom", at: [640, 742], tilt: boxTilt, parent: "boxBack", pivot: [640, 897], depth: 7, silhouette: "M-268 -146L226 -108L372 -214L352 74L212 198L-252 146Z",
        fills: ["M-98 -48C-46 -46 14 -38 56 -30C70 -28 76 -16 74 -4C72 10 62 20 48 18C2 12 -48 4 -98 -2C-112 -4 -118 -16 -116 -28C-114 -40 -108 -48 -98 -48Z"],
        strokes: [
          st("lip", "M-268 -146C-96 -140 68 -124 226 -108C276 -144 324 -180 372 -214", [10, 14, 16, 13, 15, 12, 9]),
          st("left", "M-268 -146C-276 -50 -268 50 -252 146", [12, 18, 16, 22, 18]), st("post", "M226 -108C234 -6 226 96 212 198", [12, 17, 19, 16, 14]),
          st("foot", "M-254 146C-94 170 64 188 214 198C264 158 312 116 352 74", [20, 29, 34, 28, 24, 20, 15], [0.28, 0.72]), st("backEdge", "M352 74C360 -22 368 -118 372 -214", [14, 19, 17, 13], [0.55]),
        ],
      },
      lid: {
        use: "custom", at: [666, 378], tilt: lidTilt, pivot: [418, 514], depth: 8, fills: [], silhouette: "M-282 -38L-134 -148L386 -106L382 -34L234 80L-278 40Z",
        strokes: [
          st("top", "M-282 -38C-234 -76 -184 -114 -134 -148C38 -140 212 -124 386 -106", [10, 13, 15, 13, 17, 14, 10]),
          st("ridge", "M-282 -38C-108 -26 66 -12 238 4C290 -32 338 -70 386 -106", [9, 12, 14, 12, 15, 11, 9]),
          st("skirt", "M-282 -38C-282 -12 -280 14 -278 40C-106 56 66 70 234 80C286 42 336 4 382 -34C384 -58 386 -82 386 -106", [13, 19, 26, 31, 25, 20, 14], [0.35, 0.72]),
          st("corner", "M238 4C236 30 235 56 234 80", [10, 14, 12, 10]),
        ],
      },
      marks: { use: "tickCluster", at: [1072, 316], size: [62, 0], tilt: 58, depth: 9, count: 3, reach: 70, spread: 36 },
    },
    overlaps: [["boxBack", "boxFront"], ["boxBack", "lid"], ["boxBack", "s1"], ["boxBack", "s2"], ["boxBack", "s3"], ["boxBack", "s4"], ["boxFront", "s1"], ["boxFront", "s2"], ["boxFront", "s3"], ["boxFront", "s4"], ["s1", "s2"], ["s1", "s3"], ["s2", "s3"], ["s2", "s4"], ["s3", "s4"], ["lid", "s1"], ["lid", "s2"], ["lid", "s3"], ["lid", "s4"]],
    motion: { boxBack: { rotate: k(0.9, -0.5, 0.5, -0.2) }, s1: { rotate: k(-3, 3.5, -1, 1) }, s2: { y: k(18, -22, 8, -6) }, s3: { y: k(24, -28, 10, -7), rotate: k(-3, 4, -1, 1) }, s4: { x: k(-10, 22, -4, 5), y: k(16, -20, 6, -5), rotate: k(-4, 6, -1.5, 1.5) }, lid: { rotate: k(pressDeg, popDeg, 4, -2.2), y: k(16, -22, 8, -6) } },
    meta: { id: "A37", title: "The storage is full", description: "An overstuffed storage box pushes its lid askew.", references: ["notifications", "sign-in", "artifacts"], means: "The lid presses down on a bursting storage box, springs back open on the packed papers, tries once more and settles askew.", says: "The lid tries to shut on the packed box, bounces back open, and settles askew.", rungWhy: "A lid that tries to close and springs back open tells the whole story of full storage.", beats: [[0, "The overstuffed box holds its lid askew"], [320, "The lid presses down on the packed papers"], [1050, "The crammed stack rebounds and pops the lid back up"], [1600, "The lid drops once more against the heap"], [2950, "The lid settles back askew on the pile"]], guide: { intent: ["limit"], emotion: "warm", contexts: ["error", "inline"], avoid: ["empty", "loading", "success"], keywords: ["storage", "full", "overflow", "box", "quota", "limit", "space"], alt: "An overstuffed storage box with papers pushing its lid askew" } },
  };
};
