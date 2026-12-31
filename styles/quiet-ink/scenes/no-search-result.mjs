/** A magnifying glass peers under an overturned tilted cup and finds nothing there. */
export const kind = "page";
export const options = { engine: "gesture", breathingGap: { glass: 18 } };

const RIM = [424, 1014];     // Left rim point where the tipped cup stands firmly on the ground line.
const HANDLE = [1214, 984];  // Lower-right tip of the magnifying glass handle.

export default () => ({
  version: 1, name: "quiet-no-search-result", family: "compact", seed: 118, duration: 4000,
  parts: {
    ground: {
      use: "custom", at: [0, 0], depth: 1,
      strokes: [{ name: "line", d: "M 186 1022 C 470 1030 780 1028 1076 1020", width: [15, 22, 28, 32, 26, 20, 15] }],
    },
    cup: {
      use: "custom", at: RIM, tilt: -26, depth: 2, pivot: RIM,
      // Overturned cup tipped back on its left rim, open mouth lifted to expose completely empty space.
      silhouette: "M -6 -10 L 62 -704 C 72 -750 94 -766 138 -768 L 392 -766 C 436 -764 456 -746 464 -702 L 528 -10 C 446 82 76 84 -6 -10 Z",
      strokes: [
        { name: "body", d: "M 0 -6 C 20 -244 44 -482 68 -698 C 74 -746 96 -768 142 -770 C 226 -774 308 -774 390 -768 C 436 -764 456 -742 464 -696 C 488 -480 510 -242 526 -6", width: [18, 25, 34, 40, 32, 24, 17] },
        { name: "mouth-front", d: "M -6 -6 C 58 84 470 84 532 -6", width: [18, 26, 36, 28, 18] },
        { name: "mouth-back", d: "M 14 -16 C 112 -78 414 -78 512 -16", width: [16, 22, 24, 20, 15] },
      ],
    },
    glass: {
      use: "custom", at: [0, 0], depth: 3, pivot: HANDLE,
      // Clear open round brushed lens inspecting the empty spot + heavy solid-black handle down-right (matches search icon).
      silhouette: "M 892 406 C 1022 406 1116 500 1112 628 C 1108 754 1008 844 882 840 C 754 836 662 740 668 614 C 674 490 766 406 892 406 Z",
      strokes: [
        { name: "rim", d: "M 888 418 C 768 420 678 510 680 626 C 682 746 774 832 896 830 C 1016 828 1104 740 1102 618 C 1100 498 1006 416 874 420", width: [24, 34, 44, 48, 38, 28, 22] },
      ],
      // Heavy solid-black tapered handle angled down-right, with one subtle dry-brush slit.
      fills: [
        "M 1022 772 C 1044 756 1068 738 1084 720 C 1152 798 1218 876 1270 946 C 1284 968 1276 992 1252 1002 C 1226 1012 1198 1004 1182 982 C 1126 914 1072 844 1022 772 Z " +
        "M 1112 824 C 1144 864 1174 902 1198 940 C 1168 906 1140 864 1112 824 Z",
      ],
    },
  },
  // The cup lowers slightly then tips back up to expose the empty space; the magnifier leans in to inspect it and settles back.
  motion: {
    cup: {
      rotate: [[0, 0], [180, 0], [820, 14, "inOut"], [1160, 14], [1860, -3.5, "inOut"], [2240, 0.8, "soft"], [2600, 0, "soft"], [4000, 0]],
    },
    glass: {
      rotate: [[0, 0], [230, 0], [880, 7.5, "inOut"], [1240, 7.5], [1920, -4.5, "inOut"], [2320, 1, "soft"], [2660, 0, "soft"], [4000, 0]],
    },
  },
});

/** Both objects keep their planted contacts within 1 pt. */
export const contacts = [{ part: "cup", at: RIM }, { part: "glass", at: HANDLE }];
