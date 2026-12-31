/** A strip of paper turns round and points back to where it came from. */
export const kind = "spot";
export const options = { engine: "gesture" };

export default () => ({
  version: 1, name: "quiet-undo", family: "micro-spot", seed: 32,
  parts: {
    strip: {
      use: "custom", at: [0, 0], depth: 1,
      strokes: [
        { name: "outer", d: "M 396 232 C 402 170 398 120 384 80 C 270 170 160 270 76 384 C 180 480 290 562 408 630 C 412 590 412 552 406 510", width: [50, 56, 64, 72, 66, 56, 50] },
        { name: "back", d: "M 398 250 C 560 236 740 246 868 340 C 1010 450 1020 700 890 850 C 820 930 700 980 560 996", width: [50, 56, 64, 72, 68, 58, 50] },
        { name: "belly", d: "M 408 508 C 540 482 660 490 716 560 C 776 640 730 740 540 772", width: [50, 56, 64, 60, 50] },
        { name: "end", d: "M 540 774 C 580 846 584 920 556 996", width: [50, 56, 50] },
      ],
    },
  },
});
