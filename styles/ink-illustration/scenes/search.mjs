/** A hand sweeps a flashlight over a small pile of notes, and one sheet lifts into the light. */
export default ({ seed = 1207 } = {}) => ({
  version: 1, name: "search", family: "compact", seed,
  parts: {
    low: { use: "sheet", at: [985, 880], size: [210, 330], tilt: 76, depth: 1 },
    mid: { use: "sheet", at: [1060, 850], size: [215, 320], tilt: 104, depth: 2 },
    find: { use: "sheet", at: [1120, 675], size: [230, 300], tilt: 12, depth: 3, lines: 3, fold: "tr", foldSize: 0.26 },
    torch: { use: "flashlight", at: [610, 455], size: [360, 84], tilt: 31, depth: 5, front: 4, lens: 170, beam: { reach: 430, high: 0.8, low: 0.74, spread: 17 } },
    hand: { use: "hand", grip: "wrap-edge", tilt: 31, depth: 6 },
  },
  contacts: [{ hold: "hand.grip", on: "torch.grip" }],
  overlaps: [["low", "mid"], ["low", "find"], ["mid", "find"]],
});
