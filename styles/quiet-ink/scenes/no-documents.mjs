/** A loaded brush presses its first fat dab on a blank sheet, and the sheet gives. */
export const kind = "page";

export default () => ({
  version: 1, name: "quiet-no-documents", family: "compact", seed: 61, duration: 4000,
  parts: {
    sheet: {
      use: "custom", at: [0, 0], depth: 1, pivot: [660, 1000],
      strokes: [
        { name: "edge", d: "M 876 392 C 740 402 600 416 468 434 C 436 438 420 452 414 480 C 384 640 350 800 318 944 C 312 978 326 994 358 998 C 560 1020 820 1030 1010 1008 C 1042 1004 1056 990 1060 958 C 1074 830 1082 700 1086 566", width: [18, 26, 36, 26, 28, 40, 30, 36, 48, 42, 32, 40, 28, 18] },
        { name: "fold", d: "M 874 392 C 872 446 868 494 866 536 C 866 562 878 572 904 571 C 966 567 1028 565 1090 567 C 1024 504 950 446 872 388", width: [18, 24, 34, 26, 22, 30, 18] },
      ],
    },
    dab: {
      use: "custom", at: [0, 0], depth: 2, pivot: [600, 800],
      strokes: [{ name: "mark", d: "M 442 812 C 490 784 560 776 640 792", width: [44, 70, 82, 70] }],
    },
    brush: {
      use: "custom", at: [640, 806], tilt: 12, depth: 3, pivot: [640, 806],
      silhouette: "M -20 -60 L -80 -130 L -60 -282 L -42 -680 L 0 -704 L 42 -680 L 60 -282 L 80 -150 L 40 -30 Z",
      strokes: [
        { name: "handle", d: "M -40 -276 C -56 -420 -52 -560 -34 -650 C -24 -698 28 -698 36 -650 C 54 -560 60 -420 44 -276", width: [22, 30, 42, 26, 34, 26, 40, 28, 22] },
      ],
    },
    hairs: {
      use: "custom", at: [640, 806], tilt: 12, depth: 4, pivot: [640, 806], parent: "brush",
      silhouette: false,
      strokes: [],
      // The hairs bend back towards the mark that they leave.
      fills: ["M -62 -284 C -22 -270 28 -270 66 -286 C 96 -214 110 -140 88 -82 C 70 -36 30 6 -30 26 C -66 38 -112 34 -124 14 C -106 -14 -100 -50 -98 -92 C -96 -160 -88 -228 -62 -284 Z"],
    },
  },
  // The brush lifts to show the mark and presses again. The hairs close, then spread. The sheet gives under them.
  motion: {
    brush: {
      x: [[0, 0], [180, 0], [860, 44, "inOut"], [1240, 50, "soft"], [1620, -6, "in"], [2060, 2, "out"], [2600, 0, "soft"], [4000, 0]],
      y: [[0, 0], [180, 0], [860, -66, "inOut"], [1240, -72, "soft"], [1620, 9, "in"], [2060, -3, "out"], [2600, 0, "soft"], [4000, 0]],
      rotate: [[0, 0], [180, 0], [860, 5, "inOut"], [1240, 6, "soft"], [1620, -2.5, "in"], [2060, 0.6, "out"], [2600, 0, "soft"], [4000, 0]],
    },
    hairs: { bend: [[0, 0], [230, 0], [760, 1, "out"], [1540, 1], [2650, 0, [0.1, 0.7, 0.25, 1]], [4000, 0]] },
    sheet: { bend: [[0, 0], [260, 0], [620, 1, "out"], [1580, 1], [2700, 0, [0.1, 0.7, 0.25, 1]], [4000, 0]] },
  },
});

/** Points of the picture, moved. The still is the pressed state, so these are the states without weight. */
export const bend = {
  // The tuft closes to a point.
  hairs: [([x, y]) => { const t = Math.min(1, Math.max(0, (y - 560) / 270)); return [x + (634 - x) * 0.8 * t ** 1.5, y]; }],
  // The sheet lies flat again: its middle comes up.
  sheet: [([x, y]) => [x, y - 20 * Math.exp(-(((x - 640) / 300) ** 2)) * Math.min(1, Math.max(0, (y - 400) / 300))]],
};
