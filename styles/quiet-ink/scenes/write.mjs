/** A pen leans on its nib at the end of one looping line. */
export const kind = "spot";
export const options = { engine: "gesture" };

export default () => ({
  version: 1, name: "quiet-write", family: "micro-spot", seed: 23,
  parts: {
    line: {
      use: "custom", at: [0, 0], depth: 1,
      strokes: [{ name: "script", d: "M 70 860 C 194 824 380 676 330 538 C 292 458 164 506 164 676 C 164 854 282 968 428 964 C 488 962 526 960 572 958", width: [48, 56, 64, 68, 64, 56, 48] }],
    },
    pen: {
      use: "custom", at: [576, 974], tilt: 24, depth: 2,
      silhouette: "M 0 0 L -96 -232 L -94 -748 L -50 -868 L 5 -886 L 62 -868 L 98 -748 L 98 -232 Z",
      strokes: [
        { name: "body", d: "M -2 -4 C -26 -72 -80 -174 -96 -234 C -104 -412 -94 -608 -90 -762 C -86 -848 -46 -890 6 -888 C 62 -884 94 -840 96 -762 C 102 -608 94 -412 100 -238 C 78 -174 30 -66 2 -4", width: [54, 60, 66, 68, 64, 58, 52] },
        { name: "collar", d: "M -90 -252 C -44 -226 36 -224 92 -256", width: [50, 56, 50] },
      ],
    },
  },
});
