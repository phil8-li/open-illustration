/** Two sheets are joined by two links that go over and under each other. */
export default ({ seed = 1207 } = {}) => ({
  version: 1, name: "add-link-micro", family: "micro-spot", seed,
  parts: {
    left: { use: "sheet", at: [362, 600], size: [370, 560], tilt: -8, depth: 1, heavy: "heavy" },
    right: { use: "sheet", at: [1088, 500], size: [370, 560], tilt: 8, depth: 2, fold: "tr", foldSize: 0.27 },
    ringA: { use: "chainLink", at: [595, 590], size: [400, 230], tilt: 10, depth: 4, gauge: 56 },
    ringB: { use: "chainLink", at: [858, 535], size: [400, 230], tilt: -16, depth: 3, front: 5, gauge: 56, weave: { with: "ringA", over: 0 } },
  },
  overlaps: [["left", "ringA"], ["right", "ringB"], ["ringA", "ringB"]],
});
