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
      use: "custom", at: [496, 330], tilt: 6, depth: 3, pivot: [496, 330], parent: "board",
      silhouette: false,
      strokes: [],
      // A dark card, its lower corner a little lifted, under a light round magnet. Two dry slits follow the hand.
      fills: ["M -132 -80 C -40 -88 50 -86 128 -76 C 146 -74 154 -64 154 -46 C 160 60 158 160 146 262 C 140 300 118 318 84 322 C 14 332 -60 334 -122 326 C -144 324 -152 312 -154 292 C -164 180 -162 60 -156 -50 C -154 -70 -146 -78 -132 -80 Z M -54 -26 C -52 32 52 30 52 -28 C 48 -80 -52 -76 -54 -26 Z M -24 -26 C -22 -48 22 -48 22 -26 C 20 -2 -22 -2 -24 -26 Z M -104 276 C -50 288 10 288 66 280 C 10 296 -52 298 -104 276 Z M 112 60 C 120 110 118 160 108 206 C 110 160 114 110 112 60 Z"],
    },
  },
  // The card slips under its own weight. The magnet catches it, pulls it back, and the board nods.
  motion: {
    card: {
      y: [[0, 0], [180, 0], [980, 70, "in"], [1160, 64, "out"], [1300, 66], [1540, -6, "in"], [1800, 2, "out"], [2300, 0, "soft"], [4000, 0]],
      rotate: [[0, 0], [180, 0], [980, 9, "in"], [1300, 8, "soft"], [1540, -4, "in"], [1860, 1.4, "out"], [2300, 0, "soft"], [4000, 0]],
    },
    board: { rotate: [[0, 0], [1530, 0], [1740, -1.3, "out"], [2060, 0.5, "soft"], [2370, 0, "soft"], [4000, 0]] },
  },
  meta: { links: [{ cause: "card", answer: "board", at: 1480 }] },
});
