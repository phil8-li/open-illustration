/** An arm goes up out of its long sleeve, palm open. */
export const kind = "spot";
export const options = { engine: "gesture" };

export default () => ({
  version: 1, name: "quiet-ask", family: "micro-spot", seed: 13,
  parts: {
    hand: {
      use: "custom", at: [550, 580], tilt: 12, depth: 1,
      strokes: [
        { name: "contour", d: "M -96 30 C -104 -30 -140 -80 -184 -132 C -226 -182 -262 -226 -282 -270 C -300 -318 -250 -346 -210 -314 C -176 -286 -150 -252 -122 -228 C -136 -300 -146 -360 -144 -414 C -138 -484 -48 -484 -34 -424 C -26 -506 82 -514 96 -430 C 116 -484 214 -462 212 -386 C 212 -280 204 -186 180 -104 C 164 -50 148 -10 140 30", width: [50, 54, 61, 68, 73, 73, 50] },
        { name: "gap-1", d: "M -33 -410 C -30 -356 -24 -304 -18 -256", width: [48, 54, 50] },
        { name: "gap-2", d: "M 97 -414 C 100 -356 100 -300 96 -246", width: [48, 54, 50] },
      ],
    },
    sleeve: {
      use: "custom", at: [550, 580], tilt: 12, depth: 2,
      strokes: [{ name: "cuff", d: "M -214 440 C -200 300 -180 160 -160 46 C -70 74 90 74 202 40 C 220 170 232 300 236 400", width: [48, 57, 70, 79, 77, 61, 48] }],
    },
  },
});
