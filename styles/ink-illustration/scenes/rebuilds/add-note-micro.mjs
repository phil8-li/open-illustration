/** `add-note-micro` drawn again from library parts. A reference program: it never replaces the released drawing. */
export default ({ seed = 1207 } = {}) => ({
  version: 1, name: "add-note-micro-rebuild", family: "micro-spot", seed, duration: 3300,
  parts: {
    page: { use: "sheet", at: [612, 652], size: [540, 480], tilt: -13, depth: 1, fold: "tl", foldSize: 0.24, radius: 40, heavy: "heavy" },
    mark: { use: "custom", at: [700, 640], depth: 2, strokes: [{ name: "swoop", d: "M-190 8C-160 -30 -122 -34 -88 -6C-54 22 -18 26 14 -12", width: [14, 20, 22, 23, 24, 21, 17] }], anchors: { end: [0, 0] } },
    pencil: { use: "pencil", size: [620, 138], tilt: -44, depth: 3 },
    marks: { use: "tickCluster", at: [676, 412], size: [84, 0], tilt: -8, depth: 4, count: 2, reach: 84, spread: 20 },
  },
  contacts: [{ follow: "pencil.tip", path: "mark.end", from: 700, to: 1500 }],
  overlaps: [["page", "pencil"], ["mark", "pencil"]],
  motion: {
    mark: { drawOn: [[0, 1], [660, 1], [661, 0], [700, 0], [1500, 1], [3300, 1]] },
    pencil: { x: [[0, 0], [150, 0], [3300, 0]], y: [[0, 0], [150, 0], [3300, 0]], rotate: [[0, 0], [700, 2], [1500, 0], [3300, 0]] },
  },
});
