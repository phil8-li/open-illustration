/** A torn page drifts away from a jagged stub on a spiral notepad. */
export const ranges = { padTilt: [-12, -6], pageTilt: [18, 28], pageW: [225, 255], drift: [62, 86] };

export default ({ seed = 1207, padTilt = -9, pageTilt = 23, pageW = 240, drift = 74 } = {}) => {
  const hole = (i) => { const x = -232 + i * 116; return `M${x - 16} -244C${x - 15} -260 ${x + 15} -260 ${x + 16} -242C${x + 14} -226 ${x - 14} -226 ${x - 16} -244Z`; };
  const ring = (i) => { const x = -232 + i * 116; return { name: `ring-${i}`, d: `M${x - 16} -246C${x - 38} -362 ${x + 48} -368 ${x + 30} -244`, width: [10, 14, 15, 13, 10] }; };
  return {
    version: 1, name: "missing-page", family: "compact", seed, duration: 4600,
    parts: {
      pad: {
        use: "custom", at: [614, 604], tilt: padTilt, pivot: [560, 916], depth: 1,
        strokes: [
          { name: "pad", d: "M-292 -290C-100 -296 110 -297 290 -292C306 -290 310 -278 310 -266C312 -80 316 130 314 290C313 304 302 310 288 310C90 316 -120 314 -288 312C-304 311 -310 300 -310 288C-312 100 -312 -90 -312 -272C-312 -284 -304 -290 -292 -290Z", width: [13, 16, 14, 18, 24, 28, 22, 16, 14], tooth: [0.42, 0.62] },
          { name: "stub", d: "M-254 -174L-220 -142L-180 -172L-136 -136L-90 -166L-46 -132L0 -164L44 -138L90 -168L138 -134L184 -164L228 -142L258 -170", width: [12, 16, 15, 18, 16, 14, 17, 13] },
          ...[0, 1, 2, 3, 4].map(ring),
        ],
        fills: [0, 1, 2, 3, 4].map(hole),
        silhouette: "M-292 -290L290 -292L314 290L-310 288Z",
      },
      page: { use: "sheet", at: [1096, 404], size: [pageW, 305], tilt: pageTilt, depth: 3, bow: 0.04, lines: 2, fold: "bl", foldInk: true, foldSize: 0.24 },
      marks: { use: "tickCluster", at: [1036, 684], size: [60, 0], tilt: 132, depth: 4, count: 2, reach: 44, spread: 28 },
    },
    motion: {
      pad: { rotate: [[0, 0], [200, 0], [750, 1.4], [1950, -3.2], [2550, -3.2], [3950, 0], [4600, 0]] },
      page: {
        x: [[0, 0], [200, 0], [750, -16], [1950, drift], [2550, drift], [3950, 0], [4600, 0]],
        y: [[0, 0], [200, 0], [750, 14], [1950, -52], [2550, -52], [3950, 0], [4600, 0]],
        rotate: [[0, 0], [200, 0], [750, -3.5], [2000, 13], [2550, 13], [3950, 0], [4600, 0]],
      },
    },
    meta: {
      id: "A32", title: "This page is missing", description: "A torn sheet drifts away from a spiral notepad stub.", references: ["artifacts", "notifications", "sign-in"],
      means: "A torn page pulls away from the jagged stub of a spiral notepad to show the break, pauses, and settles back.",
      says: "The torn sheet drifts clear of the notepad stub, then settles.", rungWhy: "One beat pulling away from the jagged tear tells the whole story of a missing page.",
      beats: [[0, "The torn page hovers beside the notepad stub"], [200, "The page dips slightly toward the stub"], [750, "It drifts up and away across the tear"], [1950, "It pauses to show the break"], [2550, "It settles quietly back to rest"]],
      guide: { intent: ["recover"], emotion: "calm", contexts: ["error", "recovery", "inline"], avoid: ["empty", "loading", "success"], keywords: ["missing", "page", "broken", "gone", "torn", "notepad", "lost"], alt: "A spiral notepad with a jagged stub where a page was torn away" },
    },
  };
};
