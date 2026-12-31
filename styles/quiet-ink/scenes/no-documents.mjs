/** A brush has pressed its first fat dab on a blank sheet. */
export const kind = "page";
export const options = { engine: "gesture", breathingGap: { hairs: 15 } };

export default () => ({
  version: 1, name: "quiet-no-documents", family: "compact", seed: 61, duration: 4000,
  parts: {
    sheet: {
      use: "custom", at: [0, 0], depth: 1, pivot: [660, 1000],
      strokes: [
        { name: "edge", d: "M 906 392 C 760 402 610 416 468 434 C 436 438 420 452 414 480 C 384 640 350 800 318 944 C 312 978 326 994 358 998 C 570 1022 840 1032 1042 1008 C 1074 1004 1088 990 1092 958 C 1106 830 1114 700 1118 566", width: [17, 23, 32, 38, 39, 28, 17] },
        { name: "fold", d: "M 904 392 C 902 446 898 494 896 536 C 896 562 908 572 934 571 C 996 567 1060 565 1122 567 C 1056 504 980 446 902 388", width: [17, 23, 28, 27, 23, 19, 17] },
      ],
    },
    dab: {
      use: "custom", at: [0, 0], depth: 2, pivot: [600, 860],
      strokes: [],
      fills: ["M 416 878 C 430 846 500 826 580 820 C 650 816 716 820 746 828 C 772 836 774 878 748 888 C 690 898 560 886 486 892 C 456 896 440 908 426 904 C 414 900 410 890 416 878 Z"],
    },
    brush: {
      use: "custom", at: [742, 826], tilt: 8, depth: 3, pivot: [742, 826],
      silhouette: "M -60 -270 L -42 -640 C -30 -724 30 -724 42 -640 L 60 -270 Z",
      strokes: [{ name: "handle", d: "M -40 -270 C -54 -410 -50 -550 -34 -646 C -24 -700 28 -700 36 -646 C 52 -550 58 -410 44 -270", width: [18, 31, 34, 31, 26, 21, 18] }],
    },
    hairs: {
      use: "custom", at: [742, 826], tilt: 8, depth: 4, pivot: [742, 826], parent: "brush",
      silhouette: "M -62 -278 L 66 -280 C 100 -200 96 -110 60 -50 C 34 -14 -20 4 -96 0 C -70 -40 -92 -130 -62 -278 Z",
      strokes: [],
      // The hairs bend back along the mark that they leave.
      fills: ["M -62 -278 C -22 -264 28 -264 66 -280 C 96 -206 98 -118 62 -56 C 34 -14 -26 6 -100 2 C -76 -22 -76 -54 -80 -96 C -86 -164 -84 -222 -62 -278 Z M 22 -226 C 33 -184 33 -144 24 -104 C 28 -142 28 -184 22 -226 Z M -18 -196 C -15 -166 -18 -136 -27 -110 C -25 -138 -23 -168 -18 -196 Z"],
    },
  },
  // The brush lifts, goes back to the start and draws the dab again. The hairs close in the air and spread on the sheet.
  motion: {
    brush: {
      x: [[0, 0], [180, 0], [900, -262, "inOut"], [1180, -274, "soft"], [2160, 0, "soft"], [2700, 0], [4000, 0]],
      // From 1180 ms on, the hairs stay on the line of the dab.
      y: [[0, 0], [180, 0], [560, -92, "out"], [900, -46, "soft"], [1180, 21, "in"], [1320, 16, "linear"], [1460, 5, "linear"], [1600, -4, "linear"], [1740, -6, "linear"], [1880, -3, "linear"], [2020, 1, "linear"], [2160, 2, "linear"], [2430, 1, "linear"], [2700, 0, "linear"], [4000, 0]],
      rotate: [[0, 0], [180, 0], [900, -5, "inOut"], [1180, -4, "soft"], [2160, 3, "soft"], [2700, 0, "soft"], [4000, 0]],
    },
    hairs: { bend: [[0, 0], [230, 0], [600, 1, "out"], [1080, 1], [2750, 0, [0.1, 0.8, 0.3, 1]], [4000, 0]] },
    sheet: { bend: [[0, 0], [265, 0], [700, 1, "out"], [1130, 1], [2800, 0, [0.1, 0.8, 0.3, 1]], [4000, 0]] },
  },
});

/** Points of the picture, moved. The still is the pressed state, so these are the states without weight. */
export const bend = {
  // The tuft closes to a point.
  hairs: [([x, y]) => { const t = Math.min(1, Math.max(0, (y - 580) / 250)); return [x + (738 - x) * 0.8 * t ** 1.5, y]; }],
  // The sheet lies flat again: its middle comes up.
  sheet: [([x, y]) => [x, y - 20 * Math.exp(-(((x - 640) / 300) ** 2)) * Math.min(1, Math.max(0, (y - 400) / 300))]],
};

/** While the brush draws, its hairs follow the middle of the dab. */
export const contacts = [{ part: "brush", at: [700, 826], along: "M 424 872 C 500 838 600 832 742 852", from: 1180, to: 4000 }];
