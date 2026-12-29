/** Two sheets are joined by two links that go over and under each other. */
export const ranges = { leftTilt: [-11, -5], rightTilt: [5, 11], sheetH: [530, 585], cinch: [18, 28] };

export default ({ seed = 1207, leftTilt = -8, rightTilt = 8, sheetH = 556, cinch = 22 } = {}) => ({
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
      x: [[0, 0], [160, 0], [540, -12], [1180, cinch, "out"], [1780, cinch], [2580, 0], [3300, 0]],
      y: [[0, 0], [540, 0], [1180, -8, "out"], [1780, -8], [2580, 0], [3300, 0]],
      rotate: [[0, 0], [160, 0], [540, -2.2], [1220, 5.8, "out"], [1780, 5.8], [2580, 0], [3300, 0]],
    },
    right: {
      x: [[0, 0], [160, 0], [540, 12], [1160, -(cinch + 2), "out"], [1780, -(cinch + 2)], [2580, 0], [3300, 0]],
      y: [[0, 0], [540, 0], [1160, -8, "out"], [1780, -8], [2580, 0], [3300, 0]],
      rotate: [[0, 0], [160, 0], [540, 2.2], [1200, -6.2, "out"], [1780, -6.2], [2580, 0], [3300, 0]],
    },
    marks: {
      y: [[0, 0], [580, 0], [1200, -28, "out"], [1780, -28], [2560, 0], [3300, 0]],
      rotate: [[0, 0], [580, 0], [1200, 8, "out"], [1780, 8], [2560, 0], [3300, 0]],
    },
  },
  meta: {
    id: "A34", title: "Two pages, one link", description: "Two sheets are joined by two links of a chain.", references: ["add-note-micro", "first-project-micro", "chats"],
    means: "Two linked sheets gather slightly against their interlocked chain, swing snugly closer together as accent ticks pop above the link, pause, and settle calmly.",
    says: "The interlocked links pull tight, swing both sheets closer, and settle.", rungWhy: "Links that stay interlocked through a single clean cinch tell connection unmistakably.",
    beats: [[0, "Two sheets hang on two weaving links"], [160, "The sheets gather slightly against the links"], [540, "The tight links swing both sheets snugly closer as ticks pop"], [1780, "The sheets settle calmly back to rest"]],
    guide: { intent: ["connect"], emotion: "focused", contexts: ["micro", "empty"], avoid: ["error", "loading"], keywords: ["add", "link", "connect", "attach", "chain", "url", "micro"], alt: "Two sheets of paper joined by two weaving links" },
  },
});
