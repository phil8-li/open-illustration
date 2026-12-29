/** A hand sweeps a flashlight over a small pile of notes, and one sheet lifts into the light. */
export const ranges = { tilt: [27, 34], torchLen: [330, 390], findTilt: [8, 16], sweepDeg: [-18, -12] };

export default ({ seed = 1207, tilt = 31, torchLen = 360, findTilt = 12, sweepDeg = -15 } = {}) => ({
  version: 1, name: "search", family: "compact", seed, duration: 5200,
  parts: {
    low: { use: "sheet", at: [985, 880], size: [210, 330], tilt: 76, depth: 1 },
    mid: { use: "sheet", at: [1096, 850], size: [220, 360], tilt: 104, depth: 2 },
    find: { use: "sheet", at: [1120, 670], size: [230, 300], tilt: findTilt, depth: 3, lines: 3, fold: "tr", foldSize: 0.26 },
    torch: { use: "flashlight", at: [610, 455], size: [torchLen, 84], tilt, depth: 5, front: 0, pivot: [160, 640], lens: 170, beam: { reach: 430, high: 0.8, low: 0.74, spread: 17 } },
    hand: { use: "hand", grip: "wrap-edge", tilt, depth: 6 },
  },
  contacts: [{ hold: "hand.grip", on: "torch.grip", turn: true }],
  overlaps: [["low", "mid"], ["low", "find"], ["mid", "find"]],
  motion: {
    torch: { rotate: [[0, 0], [300, 0], [1150, sweepDeg], [1500, sweepDeg], [2350, 3.2], [2800, 0], [5200, 0]] },
    find: {
      x: [[0, 0], [2450, 0], [3100, 20], [3500, 20], [4550, 0], [5200, 0]],
      y: [[0, 0], [2350, 0], [3100, -78], [3500, -78], [4600, 0], [5200, 0]],
      rotate: [[0, 0], [2350, 0], [2650, 2], [3150, -5], [3500, -5], [4550, 0], [5200, 0]],
    },
  },
  meta: {
    id: "A31", title: "Shine a light on it", description: "A flashlight finds a page in a small pile of notes.", references: ["sign-in", "notifications", "chats"],
    means: "A hand turns a flashlight away, sweeps the light back over a pile of notes, and the page that it finds rises into the light.",
    says: "The light looks elsewhere first, comes back to the pile, and one page answers it.", rungWhy: "Turning the light and lifting one page is enough to say that something was found.",
    beats: [[0, "The light rests on the pile"], [300, "The hand turns the light up and away"], [1500, "The light comes back down"], [2350, "It finds the pile and one page rises"], [3500, "The page settles in the light"]],
    guide: { intent: ["search"], emotion: "focused", contexts: ["empty", "inline"], avoid: ["error", "loading", "success"], keywords: ["search", "find", "look", "flashlight", "light", "discover", "query"], alt: "A hand shines a flashlight on a small pile of notes" },
  },
});
