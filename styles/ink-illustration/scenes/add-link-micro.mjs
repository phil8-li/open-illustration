/** Two sheets are joined by two links that go over and under each other. */
export const ranges = { leftTilt: [-11, -5], rightTilt: [5, 11], sheetH: [530, 585], pull: [40, 50] };

export default ({ seed = 1207, leftTilt = -8, rightTilt = 8, sheetH = 556, pull = 46 } = {}) => ({
  version: 1, name: "add-link-micro", family: "micro-spot", seed, duration: 3300,
  parts: {
    left: { use: "sheet", at: [370, 608], size: [364, sheetH], tilt: leftTilt, depth: 1, heavy: "heavy", lines: 2 },
    right: { use: "sheet", at: [1078, 514], size: [364, sheetH], tilt: rightTilt, depth: 2, fold: "tr", foldSize: 0.3 },
    ringA: { use: "chainLink", at: [596, 594], size: [400, 232], tilt: 10, depth: 4, parent: "left", pivot: "left", gauge: 56 },
    ringB: { use: "chainLink", at: [812, 550], size: [400, 232], tilt: -15, depth: 3, front: 5, parent: "right", pivot: "right", gauge: 56, weave: { with: "ringA", over: 0 } },
    marks: { use: "tickCluster", at: [706, 336], size: [86, 0], tilt: -6, depth: 6, count: 2, reach: 66, spread: 28 },
  },
  overlaps: [["left", "ringA"], ["right", "ringB"], ["ringA", "ringB"]],
  motion: {
    left: {
      x: [[0, 0], [150, 0], [660, -pull, "inOut"], [960, -pull], [1560, 14, "out"], [1920, 14], [2850, 0, "inOut"], [3300, 0]],
      rotate: [[0, 0], [150, 0], [660, -5.2, "inOut"], [960, -5.2], [1600, 3.8, "out"], [1920, 3.8], [2850, 0, "inOut"], [3300, 0]],
    },
    right: {
      x: [[0, 0], [150, 0], [660, pull - 2, "inOut"], [960, pull - 2], [1520, -16, "out"], [1920, -16], [2850, 0, "inOut"], [3300, 0]],
      rotate: [[0, 0], [150, 0], [660, 5.2, "inOut"], [960, 5.2], [1560, -4.2, "out"], [1920, -4.2], [2850, 0, "inOut"], [3300, 0]],
    },
    marks: {
      y: [[0, 0], [960, 0], [1540, -32, "out"], [1920, -32], [2780, 0, "inOut"], [3300, 0]],
      rotate: [[0, 0], [960, 0], [1540, 10, "out"], [1920, 10], [2780, 0, "inOut"], [3300, 0]],
    },
  },
  meta: {
    id: "A34", title: "Two pages, one link", description: "Two sheets are joined by two links of a chain.", references: ["add-note-micro", "first-project-micro", "chats"],
    means: "Two linked sheets tug their chain links briskly taut, snap snugly closer together as accent ticks pop above the link, and settle back.",
    says: "The sheets pull the links taut, snap closer, and settle.", rungWhy: "Chunky links weaving over and under each other carry the tug and snap cleanly.",
    beats: [[0, "Two sheets hang on two weaving links"], [150, "The sheets tug outward until the links pull taut"], [960, "The tight links draw the sheets snugly together"], [1920, "The sheets relax back to rest"]],
    guide: { intent: ["connect"], emotion: "focused", contexts: ["micro", "empty"], avoid: ["error", "loading"], keywords: ["add", "link", "connect", "attach", "chain", "url", "micro"], alt: "Two sheets of paper joined by two weaving links" },
  },
});
