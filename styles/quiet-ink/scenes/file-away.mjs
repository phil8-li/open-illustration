/** A tabbed folder sinks into its place in an open box. */
export const kind = "spot";

export default () => ({
  version: 1, name: "quiet-file-away", family: "micro-spot", seed: 12,
  parts: {
    folder: {
      use: "custom", at: [0, 0], depth: 1,
      strokes: [{ name: "edge", d: "M 226 610 C 200 480 176 360 162 254 C 158 222 170 204 200 196 L 344 162 C 372 156 386 164 400 182 L 436 226 C 540 200 640 176 732 154 C 764 148 778 158 782 188 C 798 330 814 450 830 590", width: [52, 52, 62, 70, 52, 52, 74, 64, 52, 50] }],
    },
    box: {
      use: "custom", at: [0, 0], depth: 2,
      silhouette: "M 100 568 L 992 530 L 946 955 L 150 980 Z",
      strokes: [
        { name: "tub", d: "M 100 556 C 112 690 128 816 154 914 C 162 946 180 958 214 958 C 430 966 660 954 876 934 C 910 930 924 914 930 884 C 954 774 974 656 984 524", width: [50, 52, 66, 88, 92, 90, 66, 54, 50] },
        { name: "rim", d: "M 92 566 C 300 572 720 554 996 520", width: [50, 64, 56, 48] },
        { name: "grip", d: "M 452 750 C 510 758 604 752 668 734", width: [50, 68, 52] },
      ],
    },
  },
});
