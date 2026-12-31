/** The top leaf of a block of notes has its first line, and its lower corner curls gently. */
export const kind = "sheet";
export const options = { engine: "gesture", durationRange: [900, 1300] };

export default () => ({
  version: 1, name: "quiet-create-note", family: "compact", seed: 102, duration: 1100,
  parts: {
    block: {
      use: "custom", at: [0, 0], depth: 1,
      strokes: [
        { name: "leaf", d: "M 294 316 C 304 540 320 752 342 948 C 344 982 364 996 398 996 C 570 1002 740 996 904 982", width: [17, 24, 34, 46, 36, 24, 17] },
        { name: "side", d: "M 1114 248 C 1128 410 1138 568 1148 724", width: [16, 22, 28, 22, 16] },
      ],
      // The glued top edge anchors the pad with a slight confident slant.
      fills: ["M 288 206 C 548 172 836 146 1092 140 C 1112 140 1122 150 1124 170 L 1130 264 C 850 272 562 292 284 324 L 268 232 C 268 216 274 208 288 206 Z"],
    },
    line: {
      use: "custom", at: [0, 0], depth: 2,
      // Sits clearly above the rest curl, inside the reach of the gentle lift.
      strokes: [{ name: "first", d: "M 642 642 C 742 624 852 618 964 624", width: [32, 42, 44, 36, 24] }],
    },
    corner: {
      use: "custom", at: [0, 0], depth: 3, pivot: [1020, 860],
      // Hide both the turned-back flap and the peeled lower-right void so side/leaf peel cleanly.
      silhouette: "M 1152 716 L 1168 996 L 892 994 L 916 742 Z",
      strokes: [{ name: "curl", d: "M 1146 724 C 1072 720 1000 726 940 740 C 924 744 916 756 914 774 C 908 842 904 910 902 980 C 994 906 1080 820 1148 724", width: [13, 17, 22, 24, 20, 16, 13] }],
    },
  },
  // The lower corner curls gently over the line (~38% of pad), resets while hidden, then lowers as the line draws in.
  motion: {
    corner: { bend: [[0, 0], [60, 0], [380, 1, "out"], [500, 1], [940, 0, "inOut"], [1100, 0]] },
    line: { drawOn: [[0, 1], [390, 1], [480, 0, "linear"], [600, 0], [1000, 1, "out"], [1100, 1]] },
  },
  meta: { motionProfile: "invite", links: [{ cause: "corner", answer: "line", at: 340, until: 930 }] },
});

/** Gentle curl (~38% of pad): pulls the turned tip up over the first line while keeping the crease light. */
const from = [[1148, 724], [902, 980], [924, 746]];
const to = [[1140, 560], [620, 990], [612, 578]];
function carry([x, y]) {
  const [a, b, c] = from;
  const d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
  const u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / d;
  const v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / d;
  return [0, 1].map((i) => u * to[0][i] + v * to[1][i] + (1 - u - v) * to[2][i]);
}
export const bend = { corner: [carry] };

/** The first line does not move on the leaf. */
export const contacts = [{ part: "line", at: [642, 642] }];
