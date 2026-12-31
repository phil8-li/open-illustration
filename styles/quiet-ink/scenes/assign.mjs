/** A card has come to rest in an open hand. */
export const kind = "spot";
export const options = { engine: "gesture" };

export default () => ({
  version: 1, name: "quiet-assign", family: "micro-spot", seed: 20,
  parts: {
    card: {
      use: "custom", at: [668, 388], tilt: 13, depth: 1,
      strokes: [{ name: "edge", d: "M 40 -270 C -50 -274 -130 -272 -196 -268 C -222 -266 -234 -252 -236 -226 C -242 -80 -242 80 -234 230 C -232 256 -218 270 -192 270 C -60 276 70 274 194 266 C 220 264 234 250 236 224 C 242 80 242 -80 234 -226 C 232 -252 218 -268 192 -270 L 10 -271", width: [50, 54, 60, 66, 62, 56, 50] }],
    },
    hand: {
      use: "custom", at: [0, 0], depth: 2,
      silhouette: "M 70 720 C 170 690 260 600 330 520 C 380 466 452 496 440 566 C 430 626 396 680 420 716 C 540 770 740 730 880 640 C 960 590 1030 650 976 724 C 860 880 640 980 400 990 L 90 960 Z",
      strokes: [
        { name: "palm", d: "M 70 720 C 170 690 260 600 330 520 C 380 466 452 496 440 566 C 430 626 392 676 420 716 C 540 772 740 730 880 640 C 962 590 1032 650 976 724 C 860 880 640 984 400 990 C 280 990 180 976 92 950", width: [50, 55, 62, 68, 65, 58, 50] },
        { name: "finger", d: "M 838 746 C 772 794 704 822 626 834", width: [50, 56, 50] },
      ],
    },
  },
});
