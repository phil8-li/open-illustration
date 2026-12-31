/** A heavy key hangs by a cord from the knob of a shut door. */
export const kind = "page";
export const options = { engine: "gesture" };

export default () => ({
  version: 1, name: "quiet-signed-out", family: "compact", seed: 52, duration: 4000,
  parts: {
    frame: {
      use: "custom", at: [0, 0], depth: 1,
      strokes: [
        { name: "posts", d: "M 420 984 C 414 730 410 460 402 212 C 402 186 414 172 440 168 C 640 150 830 134 1030 116 C 1062 114 1078 128 1080 158 C 1088 450 1090 740 1088 1030", width: [18, 22, 29, 36, 41, 41, 22] },
        { name: "sill-left", d: "M 224 976 C 300 970 368 972 428 980", width: [15, 18, 24, 28, 30, 28, 26] },
        { name: "sill", d: "M 420 980 C 640 994 860 1010 1096 1028", width: [24, 29, 35, 38, 36, 30, 26] },
        { name: "sill-right", d: "M 1088 1026 C 1140 1024 1190 1020 1246 1012", width: [28, 29, 30, 28, 24, 18, 15] },
      ],
    },
    leaf: {
      use: "custom", at: [0, 0], depth: 2,
      strokes: [{ name: "edge", d: "M 484 944 C 480 730 476 500 470 262 C 470 244 478 236 496 234 C 660 220 820 208 984 196 C 1002 194 1010 202 1010 220 C 1016 470 1018 730 1016 972", width: [16, 21, 26, 28, 25, 21, 18] }],
    },
    knob: {
      use: "custom", at: [866, 420], depth: 3,
      fills: ["M -34 -4 C -36 -44 28 -46 34 -6 C 38 36 -30 42 -34 -4 Z"],
    },
    key: {
      use: "custom", at: [866, 420], depth: 4, pivot: [866, 420], parent: "knob",
      strokes: [
        { name: "cord", d: "M -27 14 C -26 70 -18 124 -2 172 C 14 122 26 68 28 12", width: [15, 17, 22, 17, 15] },
        { name: "bow", d: "M 6 162 C -104 154 -122 316 -14 324 C 98 330 104 168 -8 162", width: [36, 46, 54, 52, 45, 38, 34] },
        { name: "shank", d: "M -4 322 C -10 390 -4 460 2 530", width: [48, 47, 45, 43, 42, 40, 34] },
      ],
      fills: ["M 4 418 C -32 422 -66 420 -98 415 L -103 454 L -64 459 L -66 484 L -106 484 L -103 530 C -66 537 -28 537 10 530 Z"],
    },
  },
  // One swing. At its end the cord pulls on the knob, and the door gives on its hinge and shuts again.
  motion: {
    key: { rotate: [[0, 0], [180, 0], [760, 15, "inOut"], [1330, -8, "soft"], [1900, 2, "soft"], [2440, 0, "soft"], [4000, 0]] },
    leaf: { bend: [[0, 0], [1210, 0], [1420, 1, "out"], [2490, 0, "soft"], [4000, 0]] },
    knob: { x: [[0, 0], [1245, 0], [1455, -13, "out"], [2530, 0, "soft"], [4000, 0]] },
  },
  meta: { links: [{ cause: "key", answer: "leaf", at: 1150 }, { cause: "leaf", answer: "knob" }] },
});

/** The door a little open: hinged on the left at 476, its free edge comes in and gets shorter. */
export const bend = {
  leaf: [([x, y]) => { const t = Math.max(0, (x - 476) / 540); return [x - 18 * t, y + (420 - y) * 0.035 * t]; }],
};

/** The knob stays on the door. */
export const contacts = [{ part: "knob", at: [866, 420], on: "leaf" }];
