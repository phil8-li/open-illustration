/** A big button has come off its cloth. One thread still holds it, and the needle is still on the thread. */
export const kind = "page";
export const options = { engine: "gesture", breathingGap: { button: 14 } };

export default () => ({
  version: 1, name: "quiet-loading-failed", family: "compact", seed: 113, duration: 4000,
  parts: {
    cloth: {
      use: "custom", at: [0, 0], depth: 1,
      strokes: [
        { name: "hem", d: "M 216 146 C 218 206 226 258 238 302 C 246 328 262 338 290 336 C 560 320 860 312 1146 326 C 1174 328 1188 316 1194 288 C 1204 236 1208 182 1208 114", width: [17, 24, 32, 38, 32, 24, 17] },
        { name: "stitch-1", d: "M 284 232 C 318 226 354 224 388 224", width: [18, 26, 18] },
        { name: "stitch-2", d: "M 454 220 C 488 214 524 212 558 212", width: [18, 26, 18] },
        { name: "stitch-3", d: "M 796 206 C 830 200 866 198 900 198", width: [18, 26, 18] },
        { name: "stitch-4", d: "M 966 208 C 1000 202 1036 200 1070 200", width: [18, 26, 18] },
      ],
    },
    thread: {
      use: "custom", at: [0, 0], depth: 2, pivot: [600, 336],
      strokes: [
        { name: "short", d: "M 590 238 C 612 262 596 300 594 340 C 580 440 604 540 606 750", width: [15, 18, 20, 18, 15] },
        { name: "long", d: "M 690 740 C 770 610 850 466 950 466 C 1010 466 1040 506 1054 560", width: [15, 18, 20, 18, 15] },
      ],
    },
    button: {
      use: "custom", at: [640, 816], tilt: -8, depth: 3, pivot: [640, 816],
      silhouette: "M 221 33 C 204 151 90 232 -32 214 C -155 195 -239 84 -221 -33 C -204 -151 -90 -232 32 -214 C 155 -195 239 -84 221 33 Z",
      strokes: [],
      fills: ["M 221 33 C 204 151 90 232 -32 214 C -155 195 -239 84 -221 -33 C -204 -151 -90 -232 32 -214 C 155 -195 239 -84 221 33 Z M -16 -38 C -19 -22 -35 -12 -52 -16 C -69 -19 -80 -34 -76 -50 C -73 -66 -57 -76 -40 -72 C -23 -69 -12 -54 -16 -38 Z M 78 -38 C 78 -21 65 -7 48 -7 C 31 -7 18 -21 18 -38 C 18 -55 31 -69 48 -69 C 65 -69 78 -55 78 -38 Z M -12 48 C -12 65 -25 78 -42 78 C -59 78 -72 65 -72 48 C -72 31 -59 18 -42 18 C -25 18 -12 31 -12 48 Z M 81 63 C 76 79 58 87 41 82 C 25 76 15 60 19 45 C 24 29 42 21 59 26 C 75 32 85 48 81 63 Z M -142 79 L -159 50 L -168 17 L -169 -17 L -162 -51 L -149 -83 L -128 -112 L -101 -135 L -70 -152 L -36 -163 L 0 -166 L 35 -161 L 69 -149 L 98 -131 L 122 -106 L 94 -126 L 64 -140 L 33 -149 L 0 -151 L -32 -148 L -63 -137 L -91 -122 L -115 -101 L -135 -75 L -149 -47 L -156 -16 L -157 16 L -152 48 Z M 143 -74 L 158 -46 L 166 -16 L 167 15 L 162 47 L 150 76 L 132 103 L 109 126 L 82 144 L 52 157 L 19 163 L -13 162 L -45 156 L -75 143 L -100 124 L -72 137 L -43 147 L -12 151 L 18 149 L 47 143 L 74 131 L 99 114 L 120 94 L 137 70 L 149 43 L 155 14 L 156 -15 L 152 -45 Z"],
    },
    needle: {
      use: "custom", at: [1054, 568], tilt: -14, depth: 4, pivot: [1054, 568],
      strokes: [],
      fills: ["M -16 -30 C -10 -52 18 -52 22 -28 C 28 120 24 280 6 452 C 2 466 -4 466 -8 452 C -22 280 -24 120 -16 -30 Z M -2 -22 C -6 0 -6 24 0 46 C 8 24 8 0 4 -22 Z"],
    },
  },
  // The thread pulls tight and lifts the button half way to the cloth. The needle follows its end of the thread.
  motion: {
    button: {
      y: [[0, 0], [180, 0], [420, 6, "soft"], [1740, -150, "soft"], [2020, -150], [3340, 0, "soft"], [4000, 0]],
      rotate: [[0, 0], [180, 0], [1740, 9, "soft"], [2020, 9], [3340, 0, "soft"], [4000, 0]],
    },
    thread: { bend: [[0, 0], [450, 0], [1770, 1, "soft"], [2050, 1], [3372, 0, "soft"], [4000, 0]] },
    needle: { rotate: [[0, 0], [500, 0], [1300, 6, "soft"], [2000, -5, "soft"], [2700, 3, "soft"], [3430, 0, "soft"], [4000, 0]] },
  },
  meta: { links: [{ cause: "button", answer: "thread", at: 380 }, { cause: "thread", answer: "needle" }] },
});

/** The thread gets shorter: what hangs under the hem comes up. */
export const bend = {
  thread: [([x, y]) => { const t = Math.max(0, Math.min(1, (y - 336) / 364)) * Math.max(0, Math.min(1, (1050 - x) / 340)); return [x, y - 150 * t]; }],
};

/** The button hangs on the thread. */
export const contacts = [{ part: "button", at: [640, 700], on: "thread", axis: "y" }];
