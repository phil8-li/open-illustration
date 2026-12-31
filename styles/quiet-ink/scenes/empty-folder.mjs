/** A paper plane lands nose first in an open folder, and the folder tips back on its edge. */
export const kind = "page";

const TIP = -5; // The folder stands on its left lower corner.
const CORNER = [300, 1000];

export default () => ({
  version: 1, name: "quiet-empty-folder", family: "compact", seed: 41, duration: 4000,
  parts: {
    ground: {
      use: "custom", at: [0, 0], depth: 0,
      strokes: [{ name: "line", d: "M 214 1016 C 480 1024 800 1026 1216 1014", width: [12, 18, 25, 23, 16, 12] }],
    },
    folder: {
      use: "custom", at: CORNER, tilt: TIP, depth: 1, pivot: CORNER,
      // One turn: over the tab, down the side, round the corner and along the base.
      strokes: [{ name: "back", d: "M 758 -552 C 600 -546 430 -540 292 -528 L 262 -576 C 248 -600 232 -610 204 -608 L 34 -590 C 4 -586 -12 -570 -12 -536 C -10 -380 -6 -200 0 -56 C 2 -18 18 0 56 2 C 180 6 300 4 440 0", width: [15, 21, 28, 20, 16, 26, 34, 23, 28, 33, 30, 12] }],
      fills: ["M 4 -10 L -10 -402 C 120 -412 240 -420 330 -424 L 560 -536 L 764 -548 L 836 -384 L 240 -300 L 22 0 Z"],
    },
    plane: {
      use: "custom", at: [4, -11], depth: 2, pivot: [528, 579],
      // Wider than the ink, so that the paper keeps a thin white rim against the dark mouth.
      silhouette: "M 478 608 L 776 94 L 822 94 L 874 280 L 916 318 L 1220 392 L 1214 430 L 520 636 Z",
      strokes: [
        { name: "far-wing", d: "M 512 604 C 606 434 702 272 800 122 C 822 180 840 234 852 288", width: [12, 20, 18, 28, 21, 15] },
        { name: "fold", d: "M 852 288 C 748 394 634 500 516 604", width: [18, 21, 16, 12] },
        { name: "tail", d: "M 850 294 C 866 316 882 330 900 340 C 1000 358 1100 380 1204 408", width: [15, 16, 21, 16, 12] },
        { name: "near-wing", d: "M 1182 398 C 962 466 736 540 514 608", width: [15, 28, 25, 18, 12] },
      ],
    },
    front: {
      use: "custom", at: CORNER, tilt: TIP, depth: 3, parent: "folder", pivot: CORNER,
      silhouette: "M 142 -338 L 900 -384 L 800 -20 L 26 -20 Z",
      strokes: [{ name: "flap", d: "M 70 2 C 360 8 620 -2 760 -12 C 792 -14 808 -26 820 -54 C 856 -150 892 -250 922 -352 C 930 -382 918 -396 886 -392 C 660 -376 420 -362 110 -340", width: [12, 28, 36, 36, 26, 20, 28, 25, 20, 26, 13] }],
    },
  },
  // The plane draws back and the folder drops flat. The plane darts in, and its push tips the folder up again.
  motion: {
    plane: {
      x: [[0, 0], [180, 0], [900, 96, "out"], [1200, 104, "soft"], [1580, -20, [0.5, 0, 0.8, 0.8]], [2000, 8, "out"], [2600, 0, "soft"], [4000, 0]],
      y: [[0, 0], [180, 0], [900, -50, "out"], [1200, -56, "soft"], [1580, 22, [0.5, 0, 0.8, 0.8]], [2000, -5, "out"], [2600, 0, "soft"], [4000, 0]],
      rotate: [[0, 0], [180, 0], [900, -7, "out"], [1200, -8, "soft"], [1580, 2, [0.5, 0, 0.8, 0.8]], [2000, -1, "out"], [2600, 0, "soft"], [4000, 0]],
    },
    folder: { rotate: [[0, 0], [240, 0], [640, 5, "in"], [760, 4.2, "out"], [900, 5, "in"], [1560, 5], [1840, -3.2, "out"], [2240, 1.1, "soft"], [2660, 0, "soft"], [4000, 0]] },
  },
});
