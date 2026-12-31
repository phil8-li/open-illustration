/** An arm goes up out of its long sleeve, palm open. */
export const kind = "spot";

export default () => ({
  version: 1, name: "quiet-ask", family: "micro-spot", seed: 13,
  parts: {
    hand: {
      use: "custom", at: [560, 560], tilt: 12, depth: 1,
      strokes: [
        { name: "contour", d: "M -96 30 C -104 -30 -140 -80 -184 -132 C -226 -182 -262 -226 -282 -270 C -300 -318 -250 -346 -210 -314 C -176 -286 -150 -252 -122 -228 C -132 -300 -138 -366 -134 -420 C -126 -484 -34 -482 -26 -422 C -14 -506 90 -502 96 -416 C 112 -470 204 -456 200 -384 C 202 -280 200 -180 178 -100 C 164 -50 148 -10 140 30", width: [50, 54, 70, 56, 64, 54, 52, 66, 72, 54, 70, 56, 74, 66, 54, 50] },
        { name: "gap-1", d: "M -24 -408 C -22 -350 -20 -300 -16 -252", width: [50, 56, 46] },
        { name: "gap-2", d: "M 96 -402 C 98 -346 98 -296 94 -244", width: [50, 56, 46] },
      ],
    },
    sleeve: {
      use: "custom", at: [560, 560], tilt: 12, depth: 2,
      strokes: [{ name: "cuff", d: "M -214 440 C -200 300 -180 160 -160 46 C -70 74 90 74 202 40 C 220 170 232 300 236 400", width: [48, 54, 64, 76, 80, 70, 56, 48] }],
    },
  },
});
