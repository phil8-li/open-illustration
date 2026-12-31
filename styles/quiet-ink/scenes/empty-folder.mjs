/** A paper plane lands nose first in an open folder, and the folder tips back on its edge. */
export const kind = "page";
export const options = { engine: "gesture", breathingGap: { plane: 16 } };

const TIP = -5; // The folder stands on its left lower corner.
const CORNER = [300, 1018];

export default () => ({
  version: 1, name: "quiet-empty-folder", family: "compact", seed: 41, duration: 4000,
  parts: {
    folder: {
      use: "custom", at: CORNER, tilt: TIP, depth: 1, pivot: CORNER,
      // One turn: over the tab, down the side, round the corner and along the base.
      strokes: [{ name: "back", d: "M 758 -552 C 560 -546 370 -536 232 -522 L 200 -570 C 186 -594 172 -604 144 -602 L 34 -590 C 4 -586 -12 -570 -12 -536 C -10 -380 -6 -200 0 -56 C 2 -18 18 0 56 2 C 180 6 300 4 440 0", width: [15, 21, 29, 34, 31, 20, 12] }],
      fills: ["M 4 -10 L -10 -402 C 120 -412 240 -420 330 -424 L 560 -536 L 764 -548 L 836 -384 L 240 -300 L 30 -14 Z"],
    },
    plane: {
      use: "custom", at: [4, 8], depth: 2, pivot: [528, 598],
      silhouette: "M 512 606 L 800 122 L 852 290 L 900 340 L 1200 406 Z",
      strokes: [
        { name: "far-wing", d: "M 512 604 C 606 434 702 272 800 122 C 822 180 840 234 852 288", width: [12, 16, 22, 27, 27, 21, 15] },
        { name: "fold", d: "M 852 288 C 748 394 634 500 516 604", width: [18, 20, 21, 20, 17, 14, 12] },
        { name: "tail", d: "M 850 294 C 866 316 882 330 900 340 C 1000 358 1096 378 1186 400", width: [15, 17, 20, 21, 19, 15, 12] },
        { name: "near-wing", d: "M 1182 398 C 962 466 736 540 514 608", width: [15, 25, 28, 25, 20, 15, 12] },
      ],
    },
    front: {
      use: "custom", at: CORNER, tilt: TIP, depth: 3, parent: "folder", pivot: CORNER,
      silhouette: "M 142 -338 L 900 -384 L 800 -20 L 34 -24 Z",
      strokes: [{ name: "flap", d: "M 70 2 C 360 8 620 -2 760 -12 C 792 -14 808 -26 820 -54 C 856 -150 892 -250 922 -352 C 930 -382 918 -396 886 -392 C 660 -376 420 -362 110 -340", width: [12, 35, 35, 30, 23, 17, 13] }],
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

/** The folder never leaves the corner that it stands on. */
export const contacts = [{ part: "folder", at: CORNER }];
