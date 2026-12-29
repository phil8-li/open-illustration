/** Two sheets are joined by two links that go over and under each other. */
export default ({ seed = 1207 } = {}) => ({
  version: 1, name: "add-link-micro", family: "micro-spot", seed, duration: 3300,
  parts: {
    left: { use: "sheet", at: [362, 600], size: [370, 560], tilt: -8, depth: 1, heavy: "heavy" },
    right: { use: "sheet", at: [1088, 500], size: [370, 560], tilt: 8, depth: 2, fold: "tr", foldSize: 0.27 },
    ringA: { use: "chainLink", at: [595, 590], size: [400, 230], tilt: 10, depth: 4, parent: "left", pivot: "left", gauge: 56 },
    ringB: { use: "chainLink", at: [858, 535], size: [400, 230], tilt: -16, depth: 3, front: 5, parent: "right", pivot: "right", gauge: 56, weave: { with: "ringA", over: 0 } },
  },
  overlaps: [["left", "ringA"], ["right", "ringB"], ["ringA", "ringB"]],
  motion: {
    left: {
      x: [[0, 0], [150, 0], [650, -34], [1350, 42], [1800, 42], [2850, 0], [3300, 0]],
      rotate: [[0, 0], [650, -2.5], [1400, 5], [1800, 5], [2850, 0], [3300, 0]],
    },
    right: {
      x: [[0, 0], [150, 0], [650, 30], [1300, -50], [1800, -50], [2850, 0], [3300, 0]],
      rotate: [[0, 0], [650, 2], [1350, -6], [1800, -6], [2850, 0], [3300, 0]],
    },
  },
});
