/** A chunky paperclip clasps the upper-left edge of a tilted file. */
export const ranges = { sheetTilt: [7, 13], clipTilt: [32, 38], sheetW: [530, 565], slide: [24, 34] };

export default ({ seed = 1207, sheetTilt = 10, clipTilt = 35, sheetW = 550, slide = 28 } = {}) => ({
  version: 1, name: "draft-10-micro-spot", family: "micro-spot", seed, duration: 3300,
  parts: {
    clipBack: {
      use: "custom", at: [590, 456], tilt: clipTilt, pivot: [590, 456], depth: 1,
      strokes: [{ name: "arch", d: "M150 -104C20 -108 -145 -112 -268 -100C-364 -90 -370 92 -264 104C-236 106 -208 106 -184 106", width: [20, 23, 27, 33, 29, 27, 26], tooth: [0.44] }],
    },
    file: { use: "sheet", at: [856, 592], size: [sheetW, 615], tilt: sheetTilt, depth: 2, fold: "tr", foldSize: 0.25, foldInk: true, bow: 0.018, heavy: "heavy" },
    clipFront: {
      use: "custom", at: [590, 456], tilt: clipTilt, parent: "clipBack", pivot: [590, 456], depth: 3,
      strokes: [{ name: "clasp", d: "M-230 106C-100 106 85 108 196 102C282 96 286 -4 192 -8C85 -12 -70 -8 -178 -14C-198 -16 -212 -22 -218 -30", width: [26, 26, 28, 32, 26, 22, 20], tooth: [0.24, 0.72] }],
    },
    marks: { use: "tickCluster", at: [548, 250], size: [76, 0], tilt: -11, depth: 4, count: 2, reach: 74, spread: 24 },
  },
  overlaps: [["clipBack", "file"], ["clipFront", "file"], ["clipBack", "clipFront"]],
  motion: {
    clipBack: {
      x: [[0, 0], [150, 0], [650, -34], [1350, Math.round(slide * 0.82)], [1850, Math.round(slide * 0.82)], [2800, 0], [3300, 0]],
      y: [[0, 0], [150, 0], [650, -24], [1350, Math.round(slide * 0.57)], [1850, Math.round(slide * 0.57)], [2800, 0], [3300, 0]],
      rotate: [[0, 0], [150, 0], [650, -2.6], [1350, 2.4], [1850, 2.4], [2800, 0], [3300, 0]],
    },
    file: {
      x: [[0, 0], [150, 0], [650, -6], [1400, 10], [1850, 10], [2800, 0], [3300, 0]],
      rotate: [[0, 0], [150, 0], [650, -1.6], [1400, 3.2], [1850, 3.2], [2800, 0], [3300, 0]],
    },
  },
  meta: {
    id: "D10", title: "Attach a file", description: "A chunky paperclip clasps a tilted document.", references: ["add-note-micro", "first-project-micro", "add-link-micro"],
    means: "A paperclip backs slightly off the edge of a file, slides firmly onto the page, and settles with a gentle rock.",
    says: "The paperclip slides on and clasps the file.", rungWhy: "Sliding a chunky paperclip over a file edge says attach at a glance.",
    beats: [[0, "The paperclip rests on the file"], [150, "It draws slightly back"], [650, "It slides firmly onto the page"], [1350, "It holds the clasp"], [1850, "Both settle back to rest"]],
    guide: { intent: ["attach"], emotion: "warm", contexts: ["micro", "card", "empty"], avoid: ["error", "loading"], keywords: ["attach", "file", "paperclip", "clip", "document", "upload", "micro"], alt: "A chunky paperclip clasped onto the edge of a tilted sheet of paper" },
  },
});
