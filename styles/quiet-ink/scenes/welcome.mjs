/** A wide mat has rolled out of the dark open doorway of a small house and lies in front of us. */
export const kind = "page";
export const options = { engine: "gesture" };

/** Starts late, runs, and comes to rest slowly. */
const HEAVY = [0.4, 0, 0.35, 1];

export default () => ({
  version: 1, name: "quiet-welcome", family: "compact", seed: 71, duration: 4400,
  parts: {
    house: {
      use: "custom", at: [0, 0], depth: 1,
      strokes: [
        { name: "left-wall", d: "M 448 462 C 446 560 452 640 462 716 C 466 744 480 754 508 752 C 560 748 606 744 652 740", width: [16, 19, 25, 30, 32, 26, 18] },
        { name: "right-wall", d: "M 1042 406 C 1056 504 1064 600 1064 682 C 1064 710 1052 722 1024 724 C 976 728 920 730 868 732", width: [18, 21, 27, 32, 34, 26, 16] },
      ],
      // The doorway stands open and dark.
      fills: ["M 640 746 C 630 670 630 600 640 540 C 662 430 840 416 862 524 C 872 590 876 660 878 738 Z"],
    },
    roof: {
      use: "custom", at: [0, 0], depth: 2,
      strokes: [{ name: "sweep", d: "M 318 536 C 448 404 566 276 672 158 C 690 138 712 136 732 152 C 872 256 1010 350 1168 440", width: [16, 25, 38, 49, 51, 34, 16] }],
    },
    mat: {
      use: "custom", at: [0, 0], depth: 4, pivot: [750, 740],
      silhouette: "M 648 728 L 872 720 C 900 800 960 880 1040 950 L 330 978 C 480 900 600 820 648 728 Z",
      strokes: [
        { name: "left-edge", d: "M 648 724 C 612 812 500 896 352 964", width: [16, 21, 29, 32, 29, 23, 18] },
        { name: "right-edge", d: "M 872 716 C 896 800 950 880 1024 944", width: [16, 21, 27, 30, 28, 22, 18] },
      ],
    },
    roll: {
      use: "custom", at: [0, 0], depth: 6, pivot: [690, 980],
      silhouette: "M 338 942 L 1040 922 C 1092 928 1092 1010 1042 1014 L 340 1034 C 294 1026 294 950 338 942 Z",
      strokes: [{ name: "body", d: "M 1036 924 C 800 926 560 934 342 946 C 300 952 300 1014 342 1022 C 580 1026 810 1016 1040 1002", width: [16, 20, 27, 33, 36, 30, 18] }],
    },
    curl: {
      use: "custom", at: [1040, 963], depth: 7, pivot: [1040, 963], parent: "roll",
      silhouette: "M -42 0 C -42 -55 42 -55 42 0 C 42 55 -42 55 -42 0 Z",
      strokes: [{ name: "spiral", d: "M -6 40 C 52 48 56 -40 0 -41 C -54 -40 -52 38 -8 38 C 20 34 20 -8 0 -9 C -10 -8 -10 4 -4 6", width: [18, 23, 23, 21, 18, 15, 14] }],
    },
  },
  // The mat gathers at the door, lets go and rolls out again. Its loose end turns with it.
  motion: {
    roll: { y: [[0, 0], [180, 0], [1240, -98, "soft"], [1500, -98], [2900, 0, HEAVY], [4400, 0]] },
    mat: { bend: [[0, 0], [210, 0], [1270, 1, "soft"], [1530, 1], [2930, 0, HEAVY], [4400, 0]] },
    curl: { rotate: [[0, 0], [240, 0], [1300, -138, "soft"], [1560, -138], [2970, 0, HEAVY], [4400, 0]] },
  },
});

/** The mat drawn in: what lies on the ground comes back towards the door at 736. */
export const bend = {
  mat: [([x, y]) => (y <= 736 ? [x, y] : [x, 736 + (y - 736) * 0.55])],
};

/** The roll lies on the end of the mat. */
export const contacts = [{ part: "roll", at: [700, 955], on: "mat", axis: "y" }];
