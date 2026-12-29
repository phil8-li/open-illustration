/** A heavy strapped file folder rises on a pulley hoist as a hand pulls the rope. */
export const ranges = { tilt: [-9, -5], folderW: [465, 505], pullY: [56, 70], liftY: [-82, -66] };

export default ({ seed = 1207, tilt = -7, folderW = 485, pullY = 64, liftY = -74 } = {}) => ({
  version: 1, name: "draft-03-compact", family: "compact", seed, duration: 4800,
  parts: {
    ground: { use: "custom", at: [535, 956], depth: 1, silhouette: false, strokes: [{ name: "floor", d: "M-205 5C-65 -4 75 6 210 -4", width: [7, 12, 16, 12, 7], tooth: [0.5] }], fills: [] },
    leftCord: { use: "cord", at: [0, 0], depth: 2, points: [[534, 224], [533, 315], [535, 445], [533, 660]], weight: "line" },
    folder: { use: "folder", at: [535, 718], size: [folderW, 325], tilt, pivot: [533, 392], depth: 3, front: 5, open: 0.08, label: false },
    doc: { use: "sheet", at: [500, 494], size: [336, 238], tilt: tilt + 3, parent: "folder", depth: 4, lines: 2, fold: "tl", foldSize: 0.24, foldInk: true },
    strap: {
      use: "custom", at: [562, 636], tilt, parent: "folder", depth: 6, silhouette: false,
      strokes: [{ name: "band", d: "M0 -240C-2 -80 2 80 0 242", width: [30, 36, 40, 35, 30], tooth: [0.3, 0.72] }],
      fills: ["M-25 -248C-23 -270 25 -272 28 -246C30 -222 -23 -220 -25 -248Z"],
    },
    rightCord: { use: "cord", at: [0, 0], parent: "hand", depth: 7, points: [[592, 192], [660, 238], [802, 406], [932, 566], [936, 638], [934, 756]], weight: "line", frayed: true },
    wheel: {
      use: "custom", at: [598, 224], depth: 8, pivot: [598, 224],
      strokes: [{ name: "rim", d: "M-64 -3C-62 -43 -34 -66 3 -64C42 -62 66 -34 64 5C62 44 33 66 -5 64C-44 62 -66 34 -64 -3Z", width: [11, 17, 14, 21, 16, 11], tooth: [0.28, 0.72] }],
      fills: [],
      silhouette: "M-64 -3C-62 -43 -34 -66 3 -64C42 -62 66 -34 64 5C62 44 33 66 -5 64C-44 62 -66 34 -64 -3Z",
    },
    yoke: {
      use: "custom", at: [598, 224], depth: 9,
      strokes: [{ name: "beam", d: "M-78 -114C-24 -120 28 -116 82 -119", width: [10, 16, 19, 15, 10], tooth: [0.55] }],
      fills: ["M-14 -117C-13 -54 -18 -18 -20 2C-20 22 20 22 20 0C18 -20 13 -54 14 -117Z"],
      silhouette: "M-14 -117L14 -117L20 2C20 22 -20 22 -20 2Z",
    },
    hand: { use: "hand", grip: "wrap-edge", at: [936, 566], tilt: 146, scale: 0.94, mirror: true, depth: 10 },
    marks: { use: "tickCluster", at: [285, 442], size: [64, 0], tilt: -38, depth: 11, count: 2, reach: 66, spread: 28 },
  },
  overlaps: [["leftCord", "folder"], ["leftCord", "doc"], ["leftCord", "strap"], ["leftCord", "wheel"], ["leftCord", "yoke"], ["folder", "doc"], ["folder", "strap"], ["doc", "strap"], ["rightCord", "wheel"], ["rightCord", "yoke"], ["rightCord", "hand"], ["wheel", "yoke"]],
  motion: {
    folder: { y: [[0, 0], [240, 0], [580, 8], [2200, liftY], [2850, liftY], [4120, 0], [4800, 0]], rotate: [[0, 0], [240, 0], [580, -0.8], [2150, 2.6], [2850, 2.0], [4120, 0], [4800, 0]] },
    wheel: { rotate: [[0, 0], [240, 0], [580, 4], [2200, -34], [2850, -34], [4120, 0], [4800, 0]] },
    hand: { x: [[0, 0], [240, 0], [580, -5], [2200, Math.round(pullY * 0.65)], [2850, Math.round(pullY * 0.65)], [4120, 0], [4800, 0]], y: [[0, 0], [240, 0], [580, -8], [2200, pullY], [2850, pullY], [4120, 0], [4800, 0]], rotate: [[0, 0], [240, 0], [580, 1.4], [2200, -3.6], [2850, -3.6], [4120, 0], [4800, 0]] },
  },
  meta: { id: "D03", title: "On its way up", description: "A heavy strapped file rises on a pulley as a hand pulls.", references: ["sign-in", "notifications", "chats"], means: "A hand pulls down on a pulley rope to hoist a heavy strapped file folder upward off the ground, pauses high, and eases it back.", says: "A hand hauls a pulley rope and lifts a heavy strapped file upward.", rungWhy: "Pulling one side of a pulley rope while the heavy file rises tells the upload story in one beat.", beats: [[0, "The heavy file hangs clear above the ground"], [240, "The hand takes up the slack"], [580, "The hand pulls down and the file rises"], [2200, "The file holds high at peak lift"], [2850, "It eases calmly back to rest"]], guide: { intent: ["upload"], emotion: "warm", contexts: ["loading", "inline"], avoid: ["error", "empty"], keywords: ["upload", "large", "file", "pulley", "hoist", "folder", "up"], alt: "A hand pulls a pulley rope to hoist a large strapped file folder upward" } },
});
