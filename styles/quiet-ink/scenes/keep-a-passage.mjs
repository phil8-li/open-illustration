/** A clothes peg bites the edge of a page beside one marked line. */
export const kind = "sheet";
export const options = { engine: "gesture", breathingGap: { upper: 16, lower: 16 } };

export default () => ({
  version: 1, name: "quiet-keep-a-passage", family: "compact", seed: 92, duration: 4000,
  parts: {
    page: {
      use: "custom", at: [0, 0], depth: 1, pivot: [280, 960],
      strokes: [
        { name: "edge", d: "M 420 124 C 340 126 262 130 194 136 C 160 140 144 156 144 190 C 148 440 156 700 170 944 C 172 980 190 998 226 1000 C 410 1010 590 1004 758 988 C 792 984 808 966 808 932 C 812 680 806 420 792 158 C 790 124 774 110 740 108 C 660 106 580 110 500 116", width: [18, 23, 30, 38, 32, 24, 18] },
        { name: "line-above", d: "M 250 304 C 390 292 540 288 684 294", width: [18, 28, 32, 26, 17] },
        { name: "line-below", d: "M 264 782 C 390 772 500 770 606 774", width: [18, 28, 32, 26, 17] },
      ],
    },
    passage: {
      use: "custom", at: [0, 0], depth: 2, parent: "page",
      fills: ["M 240 470 C 420 450 610 446 800 456 C 808 520 808 586 802 648 C 610 664 420 666 250 652 C 238 594 234 530 240 470 Z M 320 538 C 450 526 560 524 660 530 C 560 536 440 540 320 538 Z M 328 594 C 420 586 500 586 572 590 C 500 596 420 598 328 594 Z"],
      strokes: [],
    },
    lower: {
      use: "custom", at: [962, 552], tilt: -9, depth: 3, pivot: [962, 552], parent: "page",
      silhouette: "M -218 14 L -208 84 C -110 100 -20 98 66 92 L 290 176 C 322 182 330 148 312 126 C 240 66 130 20 20 10 Z",
      strokes: [{ name: "leg", d: "M 18 10 C 128 22 236 70 312 130 C 332 150 318 180 288 172 C 216 144 146 106 68 92 C -28 98 -116 98 -190 86 C -212 82 -222 64 -220 40 C -216 16 -202 8 -182 10 C -118 14 -48 12 14 12", width: [17, 22, 28, 34, 28, 22, 17] }],
    },
    upper: {
      use: "custom", at: [962, 552], tilt: -9, depth: 4, pivot: [962, 552], parent: "page",
      silhouette: "M -222 -14 L -212 -86 C -110 -104 -20 -100 64 -96 L 276 -200 C 310 -208 320 -172 300 -150 C 230 -80 130 -26 20 -10 Z",
      strokes: [{ name: "leg", d: "M 18 -10 C 128 -24 226 -78 300 -148 C 320 -170 306 -204 276 -196 C 206 -164 140 -120 66 -96 C -30 -102 -120 -102 -196 -88 C -218 -84 -228 -64 -224 -40 C -220 -16 -204 -8 -184 -10 C -120 -14 -50 -12 14 -12", width: [17, 22, 28, 34, 28, 22, 17] }],
    },
    spring: {
      use: "custom", at: [968, 548], depth: 5, pivot: [962, 552], parent: "upper",
      silhouette: "M -56 0 C -56 -72 56 -72 56 0 C 56 72 -56 72 -56 0 Z",
      strokes: [{ name: "coil", d: "M 10 -52 C -60 -58 -68 48 -4 52 C 60 52 64 -42 6 -52", width: [22, 30, 36, 30, 22] }],
    },
  },
  // The peg opens, slips off a little, comes back and bites. The page gives.
  motion: {
    upper: {
      x: [[0, 0], [180, 0], [640, 0], [1060, 96, "inOut"], [1420, 100, "soft"], [1840, -6, "in"], [2100, 0, "out"], [4000, 0]],
      rotate: [[0, 0], [180, 0], [600, 9, "out"], [1840, 9], [1980, -1, "in"], [2360, 0, "soft"], [4000, 0]],
    },
    lower: {
      x: [[0, 0], [230, 0], [640, 0], [1060, 96, "inOut"], [1420, 100, "soft"], [1840, -6, "in"], [2100, 0, "out"], [4000, 0]],
      rotate: [[0, 0], [230, 0], [650, -9, "out"], [1840, -9], [1980, 1, "in"], [2400, 0, "soft"], [4000, 0]],
    },
    page: { rotate: [[0, 0], [1890, 0], [2080, -1.4, "out"], [2320, 0.5, "soft"], [2460, 0, "soft"], [4000, 0]] },
  },
  meta: { links: [{ cause: "upper", answer: "lower" }, { cause: "lower", answer: "page", at: 1840 }] },
});

/** The two halves of the peg share their spring. */
export const contacts = [{ part: "upper", at: [962, 552], on: "lower" }];
