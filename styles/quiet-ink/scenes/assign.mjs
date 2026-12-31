/** One hand lays a card into another open hand. */
export const kind = "spot";

export default () => ({
  version: 1, name: "quiet-assign", family: "micro-spot", seed: 20,
  parts: {
    giver: {
      use: "custom", at: [0, 0], depth: 1,
      strokes: [{ name: "back", d: "M 1010 96 C 900 90 800 96 720 130 C 640 166 580 220 560 300", width: [50, 60, 74, 66, 52] }],
    },
    card: {
      use: "custom", at: [470, 520], tilt: 10, depth: 2,
      silhouette: "M -250 -190 L 250 -190 L 250 180 L -250 180 Z",
      strokes: [{ name: "edge", d: "M -190 -176 C -60 -182 80 -182 196 -176 C 224 -174 236 -160 238 -134 C 244 -50 244 50 238 126 C 236 154 222 166 194 168 C 60 176 -80 174 -196 168 C -224 166 -236 152 -238 126 C -244 40 -244 -50 -236 -134 C -234 -162 -220 -176 -184 -178", width: [50, 54, 66, 54, 62, 76, 72, 58, 52, 50] }],
    },
    thumb: {
      use: "custom", at: [0, 0], depth: 3,
      silhouette: "M 1010 340 C 920 350 860 390 800 440 C 740 490 650 480 660 420 C 670 370 740 330 800 270 L 1010 200 Z",
      strokes: [{ name: "grip", d: "M 800 262 C 740 320 668 366 654 420 C 646 482 734 494 794 446 C 860 392 920 352 1012 344", width: [48, 56, 72, 70, 56, 50] }],
    },
    receiver: {
      use: "custom", at: [0, 0], depth: 4,
      strokes: [{ name: "palm", d: "M 66 770 C 130 772 190 764 240 790 C 330 836 560 846 760 812 C 850 796 880 868 800 896 C 600 966 330 990 76 960", width: [48, 60, 56, 74, 66, 80, 66, 50] }],
    },
  },
});
