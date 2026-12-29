/** A hand sends an open envelope carrying an itemized invoice. */
export const ranges = { envTilt: [-12, -8], sheetTilt: [-8, -4], envW: [530, 570], sendX: [64, 90] };

export default ({ seed = 1207, envTilt = -10, sheetTilt = -6, envW = 550, sendX = 78 } = {}) => ({
  version: 1, name: "draft-01-compact", family: "compact", seed, duration: 4800,
  parts: {
    env: { use: "envelope", at: [885, 650], size: [envW, 338], tilt: envTilt, depth: 1, front: 5, flap: 0.56, dip: 0.42, lining: true, anchors: { hold: [-envW * 0.485, -14] } },
    invoice: { use: "sheet", at: [860, 450], size: [338, 452], tilt: sheetTilt, depth: 2, parent: "env", fold: "tr", foldSize: 0.19, bow: 0.018 },
    ledger: {
      use: "custom", at: [860, 450], tilt: sheetTilt, depth: 3, parent: "invoice", silhouette: false,
      strokes: [
        { name: "head", d: "M-40 -150C-8 -153 28 -152 58 -150", width: [15, 22, 19, 13] },
        { name: "item1", d: "M-116 -80C-70 -83 -18 -81 20 -79", width: [11, 15, 14, 10] },
        { name: "amt1", d: "M64 -80C82 -82 100 -80 112 -79", width: [12, 17, 13] },
        { name: "item2", d: "M-114 -26C-74 -28 -32 -27 -4 -25", width: [11, 15, 13, 10] },
        { name: "amt2", d: "M68 -27C86 -28 100 -26 114 -25", width: [12, 17, 13] },
        { name: "rule", d: "M-116 18C-40 15 36 16 112 14", width: [9, 12, 11, 9] },
        { name: "total", d: "M40 54C64 52 88 52 110 50", width: [18, 25, 21, 15] },
      ],
      fills: ["M-118 -170C-98 -173 -78 -171 -68 -168C-65 -154 -67 -138 -70 -128C-88 -126 -106 -127 -118 -130C-121 -144 -120 -158 -118 -170Z"],
    },
    hand: { use: "hand", grip: "pinch-side", tilt: 104 + envTilt, scale: 0.84, depth: 6 },
    marks: { use: "tickCluster", at: [1096, 268], size: [54, 0], tilt: 45, depth: 7, count: 3, reach: 66, spread: 35 },
  },
  contacts: [{ hold: "hand.grip", on: "env.hold", turn: true }, { behind: "invoice", lip: "env.lip" }],
  overlaps: [["invoice", "env"], ["ledger", "env"], ["hand", "env"]],
  motion: {
    env: { x: [[0, 0], [250, 0], [750, -24, "inOut"], [2050, sendX, "out"], [2650, sendX, "soft"], [4100, 0, "inOut"], [4800, 0]], y: [[0, 0], [250, 0], [750, 12, "inOut"], [2050, -34, "out"], [2650, -34, "soft"], [4100, 0, "inOut"], [4800, 0]], rotate: [[0, 0], [250, 0], [750, -2.2, "inOut"], [2050, 4.2, "out"], [2650, 4.2, "soft"], [4100, 0, "inOut"], [4800, 0]] },
    invoice: { y: [[0, 0], [250, 0], [750, -14, "inOut"], [1850, 22, "out"], [2650, 22, "soft"], [4100, 0, "inOut"], [4800, 0]], rotate: [[0, 0], [250, 0], [750, 1.6, "inOut"], [1950, -2.4, "out"], [2650, -2.4, "soft"], [4100, 0, "inOut"], [4800, 0]] },
  },
  meta: {
    id: "A99", title: "An invoice was sent", description: "A hand sends an open envelope carrying an invoice.", references: ["notifications", "artifacts", "sign-in"],
    means: "A hand draws an envelope back slightly as the invoice tucks in, then slides the envelope forward to send it.", says: "The invoice tucks in and the hand sends the envelope on its way.", rungWhy: "One forward dispatch gesture with the invoice clearly visible tells the whole story.",
    beats: [[0, "The hand holds the envelope with the invoice inside"], [250, "The hand draws back slightly"], [750, "The invoice tucks in as the envelope glides forward"], [2050, "It pauses after dispatch"], [2650, "It settles quietly back to rest"]],
    guide: { intent: ["confirm"], emotion: "calm", contexts: ["success", "inline"], avoid: ["error", "loading"], keywords: ["invoice", "sent", "bill", "envelope", "mail", "payment", "dispatch"], alt: "A hand sends an open envelope holding an itemized invoice" },
  },
});
