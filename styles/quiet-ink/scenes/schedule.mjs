/** One loose loop of the brush picks a day on a leaning calendar. */
export const kind = "spot";
export const options = { engine: "gesture" };

export default () => ({
  version: 1, name: "quiet-schedule", family: "micro-spot", seed: 31,
  parts: {
    calendar: {
      use: "custom", at: [520, 570], tilt: -6, depth: 1,
      strokes: [
        { name: "sheet", d: "M 60 -310 C -90 -316 -230 -314 -330 -306 C -364 -302 -380 -286 -382 -252 C -390 -80 -390 130 -380 300 C -378 336 -362 352 -326 354 C -110 364 130 362 326 348 C 362 344 376 328 380 292 C 390 120 390 -80 380 -250 C 378 -286 362 -302 328 -306 L 30 -311", width: [50, 53, 60, 66, 62, 55, 50] },
        { name: "ring-left", d: "M -190 -396 C -196 -346 -194 -296 -186 -240", width: [60, 68, 60] },
        { name: "ring-right", d: "M 190 -400 C 186 -350 188 -300 196 -246", width: [60, 68, 60] },
        { name: "head", d: "M -300 -132 C -110 -122 110 -126 300 -146", width: [58, 64, 58] },
        { name: "loop", d: "M 206 6 C 100 -36 -10 24 -14 122 C -16 214 90 262 176 216 C 264 168 258 44 150 -12 C 120 -28 90 -34 58 -34", width: [50, 54, 60, 66, 60, 54, 50] },
      ],
    },
  },
});
