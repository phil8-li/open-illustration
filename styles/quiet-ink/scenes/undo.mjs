/** A chunky block eraser leans back and wipes the end of a curved stroke. */
export const kind = "spot";
export const options = { engine: "gesture" };

export default () => ({
  version: 1, name: "quiet-undo", family: "micro-spot", seed: 35,
  parts: {
    mark: {
      use: "custom", at: [0, 0], depth: 1,
      strokes: [
        { name: "stroke", d: "M 80 908 C 190 822 300 790 406 854 C 476 896 544 946 632 938", width: [52, 60, 68, 60, 48] },
        { name: "wisp", d: "M 768 954 C 840 960 912 950 976 922", width: [46, 54, 46] },
      ],
    },
    eraser: {
      use: "custom", at: [536, 514], tilt: -33, depth: 2,
      silhouette: "M -204 -352 L 204 -352 L 214 362 L -214 362 Z",
      strokes: [
        { name: "block", d: "M -66 -344 C -140 -348 -198 -338 -208 -276 C -222 -90 -222 120 -208 298 C -204 344 -178 364 -128 366 C -20 372 78 372 158 358 C 202 350 214 326 218 278 C 226 100 224 -100 210 -280 C 206 -330 182 -348 134 -350 C 54 -352 -12 -348 -70 -344", width: [50, 56, 64, 72, 64, 56, 50] },
        { name: "sleeve", d: "M -212 36 C -86 58 76 58 214 28", width: [52, 64, 54] },
      ],
    },
  },
});
