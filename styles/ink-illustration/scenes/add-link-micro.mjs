/** Two sheets are joined by two links that go over and under each other. */
export default ({ seed = 1207 } = {}) => ({
  version: 1, name: "add-link-micro", family: "micro-spot", seed,
  parts: {
    left: { part: "sheet", at: [425, 590], angle: -9, depth: 1, w: 400, h: 560, heavy: "heavy" },
    right: { part: "sheet", at: [1030, 520], angle: 8, depth: 1, w: 400, h: 560, fold: "tr" },
    near: { part: "chainLink", at: [645, 575], angle: 12, depth: 2, length: 330, w: 190, gauge: 60 },
    far: { part: "chainLink", at: [825, 540], angle: -14, depth: 3, length: 330, w: 190, gauge: 60 },
  },
});
