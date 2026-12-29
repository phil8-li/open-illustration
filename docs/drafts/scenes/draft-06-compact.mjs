/** A hand tugs a file tucked inside a strapped, padlocked folder. */
export const ranges = { tilt: [-9, -5], lockTilt: [6, 11], folderW: [655, 685], pull: [-28, -20] };

export default ({ seed = 1207, tilt = -7, lockTilt = 8, folderW = 670, pull = -24 } = {}) => ({
  version: 1, name: "draft-06-compact", family: "compact", seed, duration: 4800,
  parts: {
    folder: { use: "folder", at: [625, 695], size: [folderW, 400], tilt, depth: 1, front: 3, open: 0.08, label: false },
    back: { use: "sheet", at: [686, 490], size: [235, 315], tilt: tilt - 8, depth: 1.5, heavy: "line", lines: 3 },
    doc: { use: "sheet", at: [790, 504], size: [248, 315], tilt: tilt + 4, depth: 2, heavy: "line", fold: "tr", foldSize: 0.21, lines: 3, anchors: { grab: [-18, -152] } },
    tag: {
      use: "custom", at: [762, 708], tilt, parent: "folder", depth: 3.5, fills: [],
      strokes: [
        { name: "box", d: "M-122 -64C-24 -68 38 -66 124 -62C130 -12 132 20 126 64C24 68 -38 66 -120 62C-126 12 -128 -18 -122 -64Z", width: [8, 11, 10, 12, 9, 10] },
        { name: "rule1", d: "M-92 -22C-16 -24 28 -23 94 -21", width: [8, 11, 10, 8] },
        { name: "rule2", d: "M-90 22C-20 21 18 22 76 23", width: [8, 10, 9, 8] },
      ],
    },
    lock: { use: "padlock", size: [260, 224], tilt: lockTilt, depth: 4, front: 6, open: false, pivot: "hook", anchors: { hook: [-6, -203] } },
    strap: { use: "custom", at: [465, 700], tilt, parent: "folder", depth: 5, anchors: { clasp: [4, -162] }, fills: [], strokes: [{ name: "band", d: "M-4 -244C2 -65 4 90 0 208", width: [19, 25, 22, 28, 24, 19], tooth: [0.22, 0.78] }], silhouette: "M-8 -236L7 -236L9 200L-6 200Z" },
    hand: { use: "hand", grip: "pinch-above", tilt: 8, scale: 0.81, depth: 7 },
    marks: { use: "tickCluster", at: [255, 515], size: [54, 0], tilt: -68, depth: 8, count: 2, reach: 64, spread: 28 },
  },
  contacts: [{ behind: "doc", lip: "folder.lip" }, { hold: "hand.grip", on: "doc.grab", turn: true }, { hinge: "lock.hook", on: "strap.clasp" }],
  overlaps: [["folder", "back"], ["folder", "doc"], ["folder", "strap"], ["folder", "lock"], ["folder", "tag"], ["back", "doc"], ["back", "lock"], ["back", "strap"], ["back", "hand"], ["back", "tag"], ["doc", "tag"], ["strap", "lock"], ["hand", "doc"]],
  motion: {
    folder: { rotate: [[0, 0], [280, 0], [960, -1.5, "out"], [1860, -1.7, "inOut"], [2460, -1.0, "soft"], [3820, 0, "inOut"], [4800, 0]] },
    doc: { y: [[0, 0], [280, 0], [960, pull, "out"], [1400, pull * 0.65, "inOut"], [1880, pull * 1.1, "out"], [2440, pull * 0.75, "soft"], [3800, 0, "inOut"], [4800, 0]], rotate: [[0, 0], [280, 0], [960, -2.4, "out"], [1880, -2.8, "inOut"], [2440, -1.8, "soft"], [3800, 0, "inOut"], [4800, 0]] },
    lock: { rotate: [[0, 0], [420, 0], [920, -6.5, "out"], [1360, 4.4, "inOut"], [1820, -4.2, "inOut"], [2280, 2.2, "inOut"], [3640, 0, "soft"], [4800, 0]] },
  },
  meta: {
    id: "A99", title: "This folder is locked", description: "A hand tugs a file inside a strapped, padlocked folder.", references: ["sign-in", "notifications", "artifacts"],
    means: "A hand tugs upward on a sheet inside a strapped folder, and the heavy closed padlock shudders twice without giving way.",
    says: "The hand tugs the file, the heavy padlock shudders shut, and everything settles back.", rungWhy: "Pulling against a closed padlock that shudders in place makes the lock felt physically.",
    beats: [[0, "The hand holds a page tucked in the locked folder"], [280, "The hand pulls upward"], [920, "The heavy padlock catches and shudders"], [1820, "A second tug rattles the lock"], [2440, "The hand eases back to rest"]],
    guide: { intent: ["restrict"], emotion: "calm", contexts: ["empty", "error", "inline"], avoid: ["success", "loading"], keywords: ["folder", "locked", "padlock", "private", "restricted", "draft", "compact"], alt: "A hand tugs a page tucked inside a strapped manila folder held shut by a closed padlock" },
  },
});
