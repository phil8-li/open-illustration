/** A tabbed folder sinks into its place in an open box. */
export const kind = "spot";
export const options = { engine: "gesture" };

export default () => ({
  version: 1, name: "quiet-file-away", family: "micro-spot", seed: 12,
  parts: {
    folder: {
      use: "custom", at: [0, 0], depth: 1,
      strokes: [{ name: "edge", d: "M 214 610 C 186 490 156 380 134 282 C 128 250 140 232 170 222 L 306 178 C 334 170 348 178 362 194 L 402 236 C 506 202 604 170 696 142 C 728 134 742 144 748 172 C 772 320 794 450 812 590", width: [52, 57, 65, 71, 74, 64, 50] }],
    },
    box: {
      use: "custom", at: [0, 0], depth: 2,
      silhouette: "M 100 568 L 992 530 L 946 955 L 150 980 Z",
      strokes: [
        { name: "tub", d: "M 100 556 C 112 690 128 816 154 914 C 162 946 180 958 214 958 C 430 966 660 954 876 934 C 910 930 924 914 930 884 C 954 774 974 656 984 524", width: [50, 64, 83, 92, 83, 64, 50] },
        { name: "rim", d: "M 92 566 C 300 572 720 554 996 520", width: [50, 58, 64, 62, 57, 51, 48] },
        { name: "grip", d: "M 520 756 C 580 762 672 752 732 734", width: [50, 68, 52] },
      ],
    },
  },
});
