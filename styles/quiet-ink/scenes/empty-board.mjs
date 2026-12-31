/** A magnet holds the first card in its column. The other column is still free. */
export const kind = "page";
export const options = { engine: "gesture" };

export default () => ({
  version: 1, name: "quiet-empty-board", family: "compact", seed: 81, duration: 4000,
  parts: {
    legs: {
      use: "custom", at: [0, 0], depth: 1,
      strokes: [
        { name: "left-leg", d: "M 432 800 C 424 880 402 960 372 1024", width: [24, 32, 36, 28, 20] },
        { name: "right-leg", d: "M 1040 772 C 1056 860 1080 950 1108 1022", width: [24, 32, 36, 28, 20] },
      ],
    },
    board: {
      use: "custom", at: [0, 0], depth: 2, pivot: [740, 800],
      strokes: [
        { name: "frame", d: "M 668 150 C 530 158 400 168 286 180 C 256 184 242 198 242 228 C 244 410 250 590 260 762 C 262 796 280 810 312 810 C 600 802 880 786 1148 762 C 1180 758 1194 742 1194 710 C 1198 524 1196 340 1186 160 C 1184 130 1168 118 1138 120 C 1010 126 880 134 748 144", width: [18, 23, 29, 36, 31, 24, 17] },
        { name: "divider", d: "M 742 196 C 748 380 756 540 764 700", width: [16, 24, 30, 24, 15] },
      ],
    },
    card: {
      use: "custom", at: [506, 372], tilt: 6, depth: 3, pivot: [506, 372], parent: "board",
      silhouette: false,
      strokes: [{ name: "corner", d: "M 190 128 C 164 160 134 190 98 216", width: [17, 20, 22, 20, 17] }],
      // A dark card under a white magnet. One lower corner is turned up and shows its light back.
      fills: ["M -156 -78 C -50 -88 70 -88 164 -76 C 184 -74 192 -64 192 -44 C 198 20 198 78 194 128 L 100 220 C 10 226 -80 226 -158 218 C -180 216 -190 204 -190 184 C -196 110 -194 30 -188 -44 C -186 -68 -176 -76 -156 -78 Z M -40 -22 C -40 26 48 26 48 -24 C 44 -68 -38 -66 -40 -22 Z M 170 130 L 98 200 C 100 172 100 148 98 124 C 122 128 146 130 170 130 Z"],
    },
  },
  // The card slips under its own weight. The magnet catches it, pulls it back, and the board nods.
  motion: {
    card: {
      y: [[0, 0], [180, 0], [980, 70, "in"], [1160, 64, "out"], [1300, 66], [1540, -6, "in"], [1800, 2, "out"], [2300, 0, "soft"], [4000, 0]],
      rotate: [[0, 0], [180, 0], [980, 9, "in"], [1300, 8, "soft"], [1540, -4, "in"], [1860, 1.4, "out"], [2300, 0, "soft"], [4000, 0]],
    },
    board: { rotate: [[0, 0], [1530, 0], [1740, -1.1, "out"], [2060, 0.5, "soft"], [2370, 0, "soft"], [4000, 0]] },
  },
  meta: { links: [{ cause: "card", answer: "board", at: 1480 }] },
});

/** The board stays on its legs. */
export const contacts = [{ part: "board", at: [432, 800] }, { part: "board", at: [1040, 772] }];
