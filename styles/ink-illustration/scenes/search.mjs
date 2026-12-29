/** A hand sweeps a flashlight over a small pile of notes, and one sheet lifts into the light. */
export const ranges = { tilt: [27, 34], torchLen: [330, 390], findTilt: [8, 16], sweepDeg: [-14, -9] };

export default ({ seed = 1207, tilt = 31, torchLen = 360, findTilt = 12, sweepDeg = -11 } = {}) => ({
  version: 1, name: "search", family: "compact", seed, duration: 5200,
  parts: {
    low: { use: "sheet", at: [972, 912], size: [194, 306], tilt: 76, depth: 1 },
    mid: { use: "sheet", at: [1086, 876], size: [222, 356], tilt: 104, depth: 2 },
    find: { use: "sheet", at: [1106, 668], size: [232, 310], tilt: findTilt, depth: 3, lines: 3, fold: "tr", foldSize: 0.28 },
    torch: { use: "flashlight", at: [642, 460], size: [torchLen, 86], tilt, depth: 5, front: 0, pivot: [352, 464], lens: 172, beam: { reach: 332, high: 0.72, low: 0.7, spread: 16 } },
    hand: { use: "hand", grip: "wrap-edge", tilt, scale: 1.15, depth: 6 },
  },
  contacts: [{ hold: "hand.grip", on: "torch.grip", turn: true }],
  overlaps: [["low", "mid"], ["low", "find"], ["mid", "find"]],
  motion: {
    torch: {
      x: [[0, 0], [260, 0], [1050, -14], [1420, -14], [2180, 12, "out"], [3040, 16], [3620, 16], [4560, 0], [5200, 0]],
      y: [[0, 0], [260, 0], [1050, 10], [1420, 10], [2180, -4, "out"], [3040, -14], [3620, -14], [4560, 0], [5200, 0]],
      rotate: [[0, 0], [260, 0], [1050, sweepDeg], [1420, sweepDeg], [2180, 2.8, "out"], [3040, -3.4], [3620, -3.4], [4560, 0], [5200, 0]],
    },
    mid: {
      y: [[0, 0], [2180, 0], [2960, 4, "out"], [3620, 4], [4560, 0], [5200, 0]],
      rotate: [[0, 0], [2180, 0], [2960, 1.2, "out"], [3620, 1.2], [4560, 0], [5200, 0]],
    },
    find: {
      x: [[0, 0], [2180, 0], [3000, 16, "out"], [3620, 16], [4560, 0], [5200, 0]],
      y: [[0, 0], [2140, 0], [3000, -64, "out"], [3620, -64], [4580, 0], [5200, 0]],
      rotate: [[0, 0], [2140, 0], [2440, 2.2], [3020, -6.5, "out"], [3620, -6.5], [4560, 0], [5200, 0]],
    },
  },
  meta: {
    id: "A31", title: "Shine a light on it", description: "A flashlight finds a page in a small pile of notes.", references: ["sign-in", "notifications", "chats"],
    means: "A hand sweeps a flashlight away, snaps the light back onto a pile of notes, and tracks the found page as it rises out of the pile into the light.",
    says: "The light scans away, finds the pile, and follows one page as it rises.", rungWhy: "Sweeping the light and tracking one rising page tells discovery in one linked beat.",
    beats: [[0, "The light rests on the pile"], [260, "The wrist pivots the flashlight up and away"], [1420, "The beam sweeps back onto the pile"], [2140, "The found page rises from the pile as the beam tracks it"], [3620, "Both settle quietly back to rest"]],
    guide: { intent: ["search"], emotion: "focused", contexts: ["empty", "inline"], avoid: ["error", "loading", "success"], keywords: ["search", "find", "look", "flashlight", "light", "discover", "query"], alt: "A hand shines a flashlight on a small pile of notes" },
  },
});
