/** The biggest of three cups is tipped up, and nothing is under it. */
export const kind = "page";
export const options = { engine: "gesture", breathingGap: { cup: 16 } };

const EDGE = [770, 984]; // The cup stands on this point of its rim.

export default () => ({
  version: 1, name: "quiet-no-search-result", family: "compact", seed: 112, duration: 4000,
  parts: {
    ground: {
      use: "custom", at: [0, 0], depth: 1,
      strokes: [{ name: "line", d: "M 150 1018 C 480 1026 900 1026 1330 1012", width: [15, 22, 28, 32, 28, 22, 15] }],
    },
    last: {
      use: "custom", at: [34, -14], depth: 2,
      strokes: [{ name: "side", d: "M 1070 976 C 1080 870 1096 770 1112 676 C 1118 650 1132 640 1158 640 C 1190 638 1220 640 1246 644 C 1270 648 1282 660 1286 686 C 1298 780 1308 880 1314 972", width: [17, 22, 28, 34, 28, 22, 17] }, { name: "rim", d: "M 1072 966 C 1140 990 1250 990 1312 962", width: [16, 22, 26, 22, 16] }],
    },
    next: {
      use: "custom", at: [0, -14], depth: 3, pivot: [1050, 1000],
      silhouette: "M 800 1000 L 852 660 L 1020 650 L 1084 1000 Z",
      strokes: [{ name: "side", d: "M 872 648 C 910 646 950 647 990 650 C 1014 652 1028 664 1034 690 C 1050 780 1062 880 1070 978", width: [17, 22, 28, 34, 28, 22, 17] }, { name: "rim", d: "M 800 976 C 880 992 990 990 1068 968", width: [16, 22, 26, 22, 16] }],
    },
    cup: {
      use: "custom", at: EDGE, tilt: 25, depth: 4, pivot: EDGE,
      silhouette: "M -604 0 L -530 -640 C -520 -690 -500 -700 -460 -700 L -150 -704 C -110 -704 -90 -690 -84 -650 L 4 -10 C -60 80 -540 90 -604 0 Z",
      strokes: [
        { name: "body", d: "M -598 -6 C -580 -220 -556 -430 -532 -626 C -526 -676 -504 -698 -458 -702 C -356 -708 -256 -708 -156 -704 C -110 -700 -88 -680 -80 -634 C -50 -430 -24 -220 0 -8", width: [18, 24, 32, 38, 32, 24, 18] },
      ],
      // The dark inside.
      fills: ["M -604 -4 C -600 -74 -440 -96 -300 -96 C -150 -96 0 -72 4 -6 C 4 66 -140 92 -300 92 C -460 92 -606 66 -604 -4 Z"],
    },
  },
  // The cup sits down, tips up again and shows the same empty place. It leans on its neighbour, which gives.
  motion: {
    cup: { rotate: [[0, 0], [180, 0], [860, -15, "inOut"], [1240, -15], [1900, 3, "inOut"], [2200, -1, "soft"], [2560, 0, "soft"], [4000, 0]] },
    next: { rotate: [[0, 0], [1840, 0], [2020, 1.6, "out"], [2320, -0.4, "soft"], [2620, 0, "soft"], [4000, 0]] },
  },
  meta: { links: [{ cause: "cup", answer: "next", at: 1780 }] },
});

/** The cup never leaves the point of its rim that it stands on. */
export const contacts = [{ part: "cup", at: EDGE }];
