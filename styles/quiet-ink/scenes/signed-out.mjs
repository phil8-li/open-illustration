/** A heavy key hangs by a cord from the knob of a shut door. */
export const kind = "page";

export default () => ({
  version: 1, name: "quiet-signed-out", family: "compact", seed: 52, duration: 4200,
  parts: {
    frame: {
      use: "custom", at: [0, 0], depth: 1,
      strokes: [
        { name: "posts", d: "M 420 984 C 414 730 410 460 402 212 C 402 186 414 172 440 168 C 640 150 830 134 1030 116 C 1062 114 1078 128 1080 158 C 1088 450 1090 740 1088 1030", width: [20, 26, 34, 28, 24, 38, 32, 24, 38, 44, 36, 24] },
        { name: "sill-left", d: "M 224 976 C 300 970 368 972 428 980", width: [15, 24, 30, 26] },
        { name: "sill", d: "M 420 980 C 640 994 860 1010 1096 1028", width: [24, 32, 38, 34, 26] },
        { name: "sill-right", d: "M 1088 1026 C 1140 1024 1190 1020 1246 1012", width: [28, 30, 24, 15] },
      ],
    },
    leaf: {
      use: "custom", at: [0, 0], depth: 2,
      strokes: [{ name: "edge", d: "M 484 944 C 480 730 476 500 470 262 C 470 244 478 236 496 234 C 660 220 820 208 984 196 C 1002 194 1010 202 1010 220 C 1016 470 1018 730 1016 972", width: [15, 18, 24, 18, 17, 26, 18, 17, 26, 20, 24, 16] }],
    },
    knob: {
      use: "custom", at: [872, 398], depth: 3, parent: "leaf",
      strokes: [{ name: "ball", d: "M 20 -44 C -40 -62 -66 6 -36 38 C 0 70 62 34 46 -18 C 42 -34 30 -44 8 -48", width: [22, 30, 40, 34, 26, 22, 20] }],
    },
    cord: {
      use: "custom", at: [872, 398], depth: 4, pivot: [872, 398], parent: "knob",
      strokes: [{ name: "cord", d: "M -52 10 C -48 70 -26 130 -4 184 C 18 130 42 72 50 8", width: [15, 17, 24, 17, 15] }],
    },
    key: {
      use: "custom", at: [872, 398], depth: 5, pivot: [872, 584], parent: "cord",
      strokes: [
        { name: "bow", d: "M 6 178 C -96 170 -116 316 -14 324 C 92 330 98 184 -8 178", width: [36, 46, 54, 44, 50, 40, 34] },
        { name: "shank", d: "M -4 322 C -10 390 -4 460 2 536", width: [48, 38, 36, 42, 34] },
      ],
      fills: ["M 4 424 C -32 428 -66 426 -98 421 L -103 460 L -64 465 L -66 490 L -106 490 L -103 536 C -66 543 -28 543 10 536 Z"],
    },
  },
  // The door gives in its frame. The key swings from the knob, the cord first and the heavy end after it.
  motion: {
    leaf: { x: [[0, 0], [180, 0], [320, -11, "out"], [470, 7, "inOut"], [640, 0, "out"], [1080, 0], [1160, 5, "out"], [1330, 0, "soft"], [2040, 0], [2120, 2.5, "out"], [3000, 0, "soft"], [4200, 0]] },
    cord: { rotate: [[0, 0], [240, 0], [620, 12, "inOut"], [1080, -8.5, "soft"], [1560, 6, "soft"], [2040, -4, "soft"], [2540, 1.8, "soft"], [3050, 0, "soft"], [4200, 0]] },
    key: { rotate: [[0, 0], [300, 0], [500, -5, "out"], [800, 6, "soft"], [1260, -5, "soft"], [1740, 3.4, "soft"], [2220, -2, "soft"], [2700, 1, "soft"], [3100, 0, "soft"], [4200, 0]] },
  },
});
