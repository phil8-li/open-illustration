/** The top leaf of a block of notes has its first line, and one corner still curls. */
export const kind = "sheet";
export const options = { engine: "gesture", durationRange: [900, 1300] };

export default () => ({
  version: 1, name: "quiet-create-note", family: "compact", seed: 102, duration: 1100,
  parts: {
    block: {
      use: "custom", at: [0, 0], depth: 1,
      strokes: [
        { name: "leaf", d: "M 302 300 C 304 520 312 740 324 926 C 326 958 344 972 376 970 C 540 963 700 956 846 949", width: [18, 24, 32, 38, 30, 24, 18] },
        { name: "side", d: "M 1130 280 C 1136 410 1140 540 1142 672", width: [18, 24, 28, 24, 18] },
        { name: "thickness", d: "M 350 1018 C 640 1028 900 1018 1140 994 C 1178 986 1192 968 1192 932 C 1192 850 1190 776 1186 700", width: [17, 24, 32, 38, 30, 22, 17] },
      ],
      // The glued edge.
      fills: ["M 300 180 C 560 156 850 146 1106 150 C 1126 152 1136 162 1138 184 L 1142 290 C 860 288 570 296 290 314 L 278 208 C 278 192 284 182 300 180 Z"],
    },
    line: {
      use: "custom", at: [0, 0], depth: 2,
      strokes: [{ name: "first", d: "M 500 526 C 610 508 730 504 846 512", width: [42, 48, 46, 40, 26] }],
    },
    corner: {
      use: "custom", at: [0, 0], depth: 3, pivot: [1000, 840],
      silhouette: "M 1146 660 L 846 972 L 862 684 Z",
      strokes: [{ name: "curl", d: "M 1138 664 C 1044 658 950 664 876 676 C 860 680 852 690 852 708 C 846 790 844 880 850 960 C 968 888 1070 790 1144 662", width: [17, 22, 30, 34, 28, 22, 17] }],
    },
  },
  // The leaf lifts over the place of the line. The line is drawn while the leaf comes down.
  motion: {
    corner: { bend: [[0, 0], [60, 0], [380, 1, "out"], [500, 1], [940, 0, "inOut"], [1100, 0]] },
    line: { drawOn: [[0, 1], [390, 1], [480, 0, "linear"], [600, 0], [1000, 1, "out"], [1100, 1]] },
  },
  meta: { motionProfile: "invite", links: [{ cause: "corner", answer: "line", at: 340, until: 930 }] },
});

/** The corner carried to the upper left: a map of the triangle that gives the curl its shape. */
const from = [[1140, 662], [848, 966], [862, 684]];
const to = [[1132, 330], [430, 964], [470, 330]];
function carry([x, y]) {
  const [a, b, c] = from;
  const d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
  const u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / d;
  const v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / d;
  return [0, 1].map((i) => u * to[0][i] + v * to[1][i] + (1 - u - v) * to[2][i]);
}
export const bend = { corner: [carry] };

/** The first line does not move on the leaf. */
export const contacts = [{ part: "line", at: [500, 526] }];
