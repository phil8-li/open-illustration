/** Two sheets are joined by two links that go over and under each other. */
export const ranges = { leftTilt: [-11, -5], rightTilt: [5, 11], sheetH: [530, 585], pull: [26, 36] };

export default ({ seed = 1207, leftTilt = -8, rightTilt = 8, sheetH = 560, pull = 32 } = {}) => ({
  version: 1, name: "add-link-micro", family: "micro-spot", seed, duration: 3300,
  parts: {
    left: { use: "sheet", at: [362, 600], size: [370, sheetH], tilt: leftTilt, depth: 1, heavy: "heavy" },
    right: { use: "sheet", at: [1088, 500], size: [370, sheetH], tilt: rightTilt, depth: 2, fold: "tr", foldSize: 0.27, foldInk: true },
    ringA: { use: "chainLink", at: [595, 590], size: [400, 230], tilt: 10, depth: 4, parent: "left", pivot: "left", gauge: 56 },
    ringB: { use: "chainLink", at: [808, 542], size: [400, 230], tilt: -16, depth: 3, front: 5, parent: "right", pivot: "right", gauge: 56, weave: { with: "ringA", over: 0 } },
  },
  overlaps: [["left", "ringA"], ["right", "ringB"], ["ringA", "ringB"]],
  motion: {
    left: {
      x: [[0, 0], [150, 0], [650, -pull], [950, -pull], [1550, 18], [1900, 18], [2850, 0], [3300, 0]],
      rotate: [[0, 0], [650, -1.5], [950, -1.5], [1600, 3.4], [1900, 3.4], [2850, 0], [3300, 0]],
    },
    right: {
      x: [[0, 0], [150, 0], [650, pull - 2], [950, pull - 2], [1500, -22], [1900, -22], [2850, 0], [3300, 0]],
      rotate: [[0, 0], [650, 1.5], [950, 1.5], [1550, -4], [1900, -4], [2850, 0], [3300, 0]],
    },
  },
  meta: {
    id: "A34", title: "Two pages, one link", description: "Two sheets are joined by two links of a chain.", references: ["add-note-micro", "first-project-micro", "chats"],
    means: "Two linked sheets pull their links tight, and the tight links swing the sheets closer together.",
    says: "The links take the pull, and the two sheets come closer.", rungWhy: "Links that go over and under each other already say that the sheets belong together.",
    beats: [[0, "Two sheets hang on two links"], [150, "The sheets pull the links tight"], [950, "The links draw the sheets together"], [1900, "The sheets swing back"]],
    guide: { intent: ["connect"], emotion: "focused", contexts: ["micro", "empty"], avoid: ["error", "loading"], keywords: ["add", "link", "connect", "attach", "chain", "url", "micro"], alt: "Two sheets of paper joined by two links" },
  },
});
