/** A hand sweeps a flashlight over a small pile of notes, and one sheet lifts into the light. */
export const ranges = { tilt: [27, 34], torchLen: [330, 390], findTilt: [8, 16], sweepDeg: [-14, -9] };

export default ({ seed = 1207, tilt = 31, torchLen = 360, findTilt = 12, sweepDeg = -11 } = {}) => ({
  version: 1, name: "search", family: "compact", seed, duration: 5200,
  parts: {
    low: { use: "sheet", at: [965, 892], size: [210, 326], tilt: 76, depth: 1 },
    mid: { use: "sheet", at: [1084, 868], size: [222, 356], tilt: 104, depth: 2 },
    find: { use: "sheet", at: [1106, 654], size: [232, 296], tilt: findTilt, depth: 3, lines: 3, fold: "tr", foldSize: 0.26 },
    torch: { use: "flashlight", at: [646, 460], size: [torchLen, 86], tilt, depth: 5, front: 0, pivot: [356, 464], lens: 172, beam: { reach: 385, high: 0.78, low: 0.74, spread: 16 } },
    hand: { use: "hand", grip: "wrap-edge", tilt, scale: 1.15, depth: 6 },
  },
  contacts: [{ hold: "hand.grip", on: "torch.grip", turn: true }],
  overlaps: [["low", "mid"], ["low", "find"], ["mid", "find"]],
  motion: {
    torch: {
      x: [[0, 0], [260, 0], [1080, -16], [1480, -16], [2220, 12, "out"], [2680, 0], [5200, 0]],
      y: [[0, 0], [260, 0], [1080, 10], [1480, 10], [2220, -6, "out"], [2680, 0], [5200, 0]],
      rotate: [[0, 0], [260, 0], [1080, sweepDeg], [1480, sweepDeg], [2220, 4.2, "out"], [2680, 0], [5200, 0]],
    },
    mid: {
      y: [[0, 0], [2360, 0], [2960, 10, "out"], [3520, 10], [4520, 0], [5200, 0]],
      rotate: [[0, 0], [2360, 0], [2960, 2.8, "out"], [3520, 2.8], [4520, 0], [5200, 0]],
    },
    find: {
      x: [[0, 0], [2360, 0], [2980, 28, "out"], [3560, 28], [4560, 0], [5200, 0]],
      y: [[0, 0], [2280, 0], [2960, -118, "out"], [3560, -118], [4580, 0], [5200, 0]],
      rotate: [[0, 0], [2280, 0], [2540, 3.5], [3020, -9.5, "out"], [3560, -9.5], [4560, 0], [5200, 0]],
    },
  },
  meta: {
    id: "A31", title: "Shine a light on it", description: "A flashlight finds a page in a small pile of notes.", references: ["sign-in", "notifications", "chats"],
    means: "A hand pivots a flashlight away, sweeps the light briskly back onto a pile of notes, and the found page lifts clear into the light as the pile shifts beneath it.",
    says: "The light scans away, snaps back onto the pile, and one page rises into the spotlight.", rungWhy: "Sweeping the light and lifting one page clear of the pile tells discovery in one beat.",
    beats: [[0, "The light rests on the pile"], [260, "The wrist pivots the flashlight up and away"], [1480, "The beam snaps back onto the pile"], [2280, "The found page lifts clear into the light as the lower sheet shifts"], [3560, "The page settles back onto the pile"]],
    guide: { intent: ["search"], emotion: "focused", contexts: ["empty", "inline"], avoid: ["error", "loading", "success"], keywords: ["search", "find", "look", "flashlight", "light", "discover", "query"], alt: "A hand shines a flashlight on a small pile of notes" },
  },
});
