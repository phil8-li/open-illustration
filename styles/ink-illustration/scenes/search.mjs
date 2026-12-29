/** A hand sweeps a flashlight over a small pile of notes, and one sheet lifts into the light. */
export default ({ seed = 1207 } = {}) => ({
  version: 1, name: "search", family: "compact", seed,
  parts: {
    torch: { part: "flashlight", at: [610, 455], angle: 31, depth: 4, length: 360, w: 84, lens: 170, beam: { reach: 430, spread: 16, rays: 3 }, front: 3 },
    hand: { part: "hand", grip: "wrap-edge", angle: 31, depth: 6 },
    low: { part: "sheet", at: [985, 880], angle: 76, depth: 0, w: 210, h: 330 },
    mid: { part: "sheet", at: [1060, 850], angle: 104, depth: 1, w: 215, h: 320 },
    find: { part: "sheet", at: [1110, 690], angle: 12, depth: 2, w: 230, h: 300, lines: 3, fold: "tr" },
  },
  contacts: [{ kind: "hold", a: "hand.grip", b: "torch.grip" }],
});
