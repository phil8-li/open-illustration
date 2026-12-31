/** A heavy mat has rolled out of the open doorway of a small house, over the step and towards us. */
export const kind = "page";

/** Starts late, runs, and comes to rest slowly. */
const HEAVY = [0.5, 0, 0.2, 1];

export default () => ({
  version: 1, name: "quiet-welcome", family: "compact", seed: 71, duration: 4400,
  parts: {
    house: {
      use: "custom", at: [0, 0], depth: 1,
      strokes: [
        { name: "left-wall", d: "M 429 448 C 424 540 426 650 432 752 C 434 780 446 792 474 792 C 524 794 568 794 616 794", width: [16, 22, 32, 26, 38, 30, 18] },
        { name: "right-wall", d: "M 1035 434 C 1042 540 1040 650 1034 746 C 1032 776 1020 790 992 790 C 948 792 900 792 850 794", width: [18, 28, 36, 28, 42, 32, 18] },
        { name: "arch", d: "M 614 796 C 606 720 606 660 614 606 C 634 494 822 488 840 602 C 848 660 850 730 850 796", width: [18, 24, 34, 28, 36, 24, 18] },
      ],
    },
    roof: {
      use: "custom", at: [0, 0], depth: 2,
      strokes: [{ name: "sweep", d: "M 312 492 C 454 372 588 256 704 148 C 724 130 746 130 766 148 C 892 250 1016 352 1146 462", width: [18, 36, 52, 42, 46, 60, 50, 38, 18] }],
    },
    door: {
      use: "custom", at: [0, 0], depth: 3, pivot: [850, 720],
      silhouette: "M 850 556 C 900 564 946 612 952 684 L 950 884 L 854 822 Z",
      strokes: [{ name: "leaf", d: "M 846 570 C 902 576 946 624 950 690 C 954 760 952 826 948 886 C 916 866 884 846 854 824", width: [16, 26, 32, 24, 34, 24, 16] }],
      fills: ["M 896 722 C 898 706 918 706 920 724 C 920 744 898 744 896 722 Z"],
    },
    mat: {
      use: "custom", at: [0, 0], depth: 4, pivot: [730, 800],
      strokes: [],
      silhouette: "M 646 716 L 818 716 L 838 796 L 846 836 L 862 960 L 440 972 C 500 930 590 900 606 840 L 618 796 Z",
      // The mat bends over the step. Two thin white lines are its border.
      fills: ["M 650 722 C 700 716 764 716 814 722 L 834 794 C 840 808 842 818 844 834 C 848 878 856 920 864 962 L 436 976 C 500 936 588 900 604 838 C 608 820 614 808 622 794 Z M 626 806 C 700 816 768 816 836 804 C 768 826 700 828 626 806 Z M 634 842 C 622 896 560 930 510 956 C 574 936 640 904 634 842 Z M 812 840 C 816 880 820 916 830 950 C 834 914 828 876 812 840 Z"],
    },
    roll: {
      use: "custom", at: [0, 0], depth: 5, pivot: [650, 990],
      silhouette: "M 436 952 L 862 940 C 912 944 912 1024 866 1030 L 438 1034 C 394 1026 394 960 436 952 Z",
      strokes: [{ name: "body", d: "M 862 948 C 720 948 580 952 438 962 C 398 968 398 1018 438 1024 C 580 1028 720 1024 864 1020", width: [16, 20, 22, 20, 28, 34, 30, 18] }],
    },
    curl: {
      use: "custom", at: [864, 984], depth: 6, pivot: [864, 984], parent: "roll",
      silhouette: "M -40 0 C -40 -53 40 -53 40 0 C 40 53 -40 53 -40 0 Z",
      strokes: [{ name: "spiral", d: "M -6 40 C 52 48 56 -40 0 -41 C -54 -40 -52 38 -8 38 C 20 34 20 -8 0 -9 C -10 -8 -10 4 -4 6", width: [18, 24, 20, 24, 20, 15, 14] }],
    },
  },
  // The mat gathers at the step, lets go and rolls out again. Its loose end turns with it.
  motion: {
    roll: { y: [[0, 0], [180, 0], [1000, -78, "inOut"], [1320, -78], [2700, 0, HEAVY], [4400, 0]] },
    mat: { bend: [[0, 0], [210, 0], [1030, 1, "inOut"], [1350, 1], [2740, 0, HEAVY], [4400, 0]] },
    curl: { rotate: [[0, 0], [240, 0], [1060, -116, "inOut"], [1390, -116], [2780, 0, HEAVY], [4400, 0]] },
  },
});

/** The mat drawn in: what lies on the ground comes back towards the step at 838. */
export const bend = {
  mat: [([x, y]) => (y <= 838 ? [x, y] : [x, 838 + (y - 838) * 0.38])],
};
