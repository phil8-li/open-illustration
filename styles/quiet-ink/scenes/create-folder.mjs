/** A folder stands a little open and waits for its first card. */
export const kind = "sheet";
export const options = { engine: "gesture", durationRange: [900, 1300] };

export default () => ({
  version: 1, name: "quiet-create-folder", family: "compact", seed: 101, duration: 1100,
  parts: {
    back: {
      use: "custom", at: [-14, 0], depth: 1,
      strokes: [{ name: "panel", d: "M 1152 546 C 1150 460 1144 372 1134 300 C 1130 272 1114 260 1084 262 C 930 268 772 278 628 288 L 584 210 C 568 182 550 172 520 174 L 340 188 C 308 192 294 208 294 240 C 294 340 298 444 304 548", width: [18, 24, 32, 38, 32, 24, 18] }],
      fills: ["M 298 426 C 560 406 880 390 1146 388 L 1154 540 L 304 560 Z"],
    },
    card: {
      use: "custom", at: [-14, 0], depth: 2, pivot: [720, 800],
      silhouette: "M 470 570 L 960 556 L 976 900 L 486 914 Z",
      strokes: [{ name: "edge", d: "M 500 910 C 490 800 484 700 482 604 C 482 580 494 570 516 568 C 660 560 800 556 930 556 C 954 556 966 568 968 592 C 974 690 976 800 976 900", width: [17, 22, 28, 34, 28, 22, 17] }],
    },
    front: {
      use: "custom", at: [-14, 0], depth: 3, pivot: [724, 1010],
      silhouette: "M 262 500 L 1236 470 L 1168 992 L 300 1004 Z",
      strokes: [{ name: "flap", d: "M 318 488 C 284 490 264 506 266 538 C 272 684 282 824 294 952 C 298 990 318 1006 356 1006 C 620 1012 880 1004 1112 988 C 1150 984 1168 966 1174 930 C 1200 790 1222 646 1238 498 C 1238 468 1220 456 1190 456 C 900 456 600 466 298 490", width: [18, 24, 32, 40, 32, 24, 18] }],
    },
  },
  // The card hops up and pushes the front open. It drops, and the front follows it back.
  motion: {
    card: {
      y: [[0, 0], [60, 0], [420, -330, "inOut"], [520, -334, "soft"], [840, 6, "in"], [900, 0, "out"], [1100, 0]],
      rotate: [[0, 0], [60, 0], [420, -5, "inOut"], [840, 1, "soft"], [900, 0], [1100, 0]],
    },
    front: { bend: [[0, 0], [100, 0], [440, 1, "inOut"], [560, 1], [960, 0, "soft"], [1100, 0]] },
  },
  meta: { motionProfile: "invite" },
});

/** The front falls towards us: its upper edge comes down and gets wider. */
export const bend = {
  front: [([x, y]) => { const t = Math.max(0, (1000 - y) / 500); return [x + (x - 724) * 0.07 * t, y + 74 * t * t]; }],
};

/** The front keeps its lower edge on the ground. */
export const contacts = [{ part: "front", at: [724, 1002] }];
