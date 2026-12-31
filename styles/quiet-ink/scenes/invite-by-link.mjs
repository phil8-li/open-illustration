/** One hand lets a chain down, and its last link comes to lie on another open hand. */
export const kind = "sheet";
export const options = { engine: "gesture", breathingGap: { chain: 14, upper: 14 } };

const PINCH = [800, 268]; // Where the upper hand holds the chain.

export default () => ({
  version: 1, name: "quiet-invite-by-link", family: "compact", seed: 94, duration: 4000,
  parts: {
    lower: {
      use: "custom", at: [-50, 0], depth: 0, pivot: [840, 800],
      strokes: [
        { name: "hand", d: "M 300 872 C 430 842 566 832 700 814 C 790 800 860 762 934 748 C 990 742 1000 794 950 828 C 866 882 764 932 660 964 C 560 992 450 1010 344 1022", width: [18, 24, 30, 36, 32, 25, 18] },
        { name: "thumb", d: "M 560 836 C 590 786 640 748 690 736 C 734 730 744 772 712 796 C 700 804 690 810 680 818", width: [17, 22, 28, 32, 26, 21, 17] },
      ],
      fills: ["M 214 838 C 244 828 274 824 302 828 C 330 892 348 962 356 1028 C 324 1040 292 1044 262 1040 C 252 970 236 906 214 838 Z"],
    },
    chain: {
      use: "custom", at: PINCH, depth: 2, pivot: PINCH, parent: "upper",
      silhouette: false,
      strokes: [
        { name: "first", d: "M -2 -30 C -58 -26 -74 36 -68 92 C -62 146 -36 176 4 172 C 52 166 66 112 60 58 C 54 8 32 -32 -8 -30", width: [20, 26, 32, 38, 32, 26, 20] },
        { name: "second", d: "M 2 132 C -4 190 -4 248 2 312", width: [32, 42, 44, 34] },
        { name: "third", d: "M 2 274 C -58 278 -78 344 -72 412 C -66 484 -36 526 10 522 C 64 516 80 450 74 380 C 68 314 42 270 -6 274", width: [22, 28, 34, 40, 34, 28, 22] },
      ],
    },
    upper: {
      use: "custom", at: PINCH, depth: 3, pivot: PINCH,
      silhouette: "M 380 -176 C 240 -200 100 -190 10 -132 C -70 -76 -108 -20 -94 22 C -76 64 -20 40 26 -14 C 8 44 14 104 66 112 C 128 114 170 60 222 28 C 270 0 326 -2 380 0 Z",
      strokes: [
        { name: "fingers", d: "M 372 -146 C 240 -170 100 -164 10 -112 C -70 -62 -108 -12 -94 26 C -76 64 -20 40 26 -10 C 50 -38 78 -62 108 -82", width: [18, 24, 32, 36, 30, 24, 17] },
        { name: "thumb", d: "M 34 -18 C 8 40 14 94 66 102 C 128 104 170 56 222 28 C 270 4 326 0 374 2", width: [17, 24, 32, 34, 28, 22, 17] },
      ],
      // Dark cuffs hold the two ends of the picture.
      fills: ["M 372 -176 C 408 -178 440 -176 468 -172 C 486 -110 490 -30 480 46 C 446 50 410 48 374 42 C 386 -34 386 -106 372 -176 Z"],
    },
  },
  // The chain goes up and swings. It comes down again on the open hand, and the hand gives under it.
  motion: {
    upper: { y: [[0, 0], [180, 0], [1000, -62, "inOut"], [1360, -62], [2120, 4, "inOut"], [2400, 0, "soft"], [4000, 0]] },
    chain: { rotate: [[0, 0], [240, 0], [860, 6, "inOut"], [1400, -4, "soft"], [1960, 1, "soft"], [2440, 0, "soft"], [4000, 0]] },
    lower: { y: [[0, 0], [2090, 0], [2230, 12, "out"], [2500, 0, "soft"], [4000, 0]] },
  },
  meta: { links: [{ cause: "upper", answer: "chain" }, { cause: "chain", answer: "lower", at: 2040 }] },
});

/** The chain never leaves the upper hand. */
export const contacts = [{ part: "chain", at: PINCH, on: "upper" }];
