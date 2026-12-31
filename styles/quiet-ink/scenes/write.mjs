/** A pen leans on its nib at the end of one looping line. */
export const kind = "spot";
export const options = { engine: "gesture" };

export default () => ({
  version: 1, name: "quiet-write", family: "micro-spot", seed: 23,
  parts: {
    line: {
      use: "custom", at: [0, 0], depth: 1,
      strokes: [{ name: "script", d: "M 72 850 C 190 822 366 690 320 566 C 286 492 168 536 168 690 C 168 850 280 954 420 950 C 480 948 520 946 566 944", width: [50, 50, 62, 69, 68, 57, 50] }],
    },
    pen: {
      use: "custom", at: [574, 962], tilt: 26, depth: 2,
      silhouette: "M 0 0 L -90 -215 L -88 -680 L -46 -790 L 5 -808 L 58 -790 L 92 -680 L 92 -215 Z",
      strokes: [
        { name: "body", d: "M -2 -4 C -24 -66 -74 -160 -90 -216 C -98 -380 -88 -560 -84 -700 C -80 -778 -44 -816 6 -814 C 58 -810 88 -770 90 -700 C 96 -560 88 -380 94 -220 C 74 -160 28 -60 2 -4", width: [57, 63, 69, 70, 65, 59, 56] },
        { name: "collar", d: "M -84 -232 C -40 -208 34 -206 86 -236", width: [50, 54, 50] },
      ],
    },
  },
});
