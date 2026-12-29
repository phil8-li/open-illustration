/** `notifications` drawn again from library parts. A reference program: it never replaces the released drawing. */
export default ({ seed = 1207 } = {}) => ({
  version: 1, name: "notifications-rebuild", family: "compact", seed, duration: 4800,
  parts: {
    tray: { use: "tray", at: [716, 790], size: [590, 160], depth: 1, front: 3 },
    card: { use: "sheet", at: [764, 645], size: [420, 470], tilt: 10, depth: 2, lines: 3, anchors: { edge: [-30, -250] } },
    hand: { use: "hand", grip: "pinch-above", tilt: 10, depth: 4 },
    bell: { use: "custom", at: [270, 700], tilt: 7, depth: 5, silhouette: false, strokes: [
      { name: "handle", d: "M-8 -58C-16 -120 -34 -160 -2 -182C34 -196 44 -160 32 -120C24 -92 18 -78 16 -58", width: [16, 24, 30, 26, 24, 30, 22], tooth: [0.7] },
      { name: "dome", d: "M-98 118C-104 82 -70 66 -58 20C-46 -34 -28 -56 4 -56C44 -56 58 -28 62 18C64 58 96 74 94 112", width: [14, 17, 14, 16, 14, 20, 24, 16] },
      { name: "lip", d: "M-98 114C-50 150 52 150 94 108", width: [14, 18, 21, 18, 14] }],
      fills: ["M-90 108C-54 78 52 74 88 104C46 132 -48 136 -90 108Z"] },
    ring: { use: "tickCluster", at: [186, 640], size: [54, 0], tilt: -52, depth: 6, count: 2, reach: 34, spread: 30 },
    news: { use: "tickCluster", at: [548, 440], size: [64, 0], tilt: -54, depth: 7, count: 3, reach: 46, spread: 40 },
  },
  contacts: [{ hold: "hand.grip", on: "card.edge" }, { behind: "card", lip: "tray.lip" }],
  overlaps: [["card", "tray"]],
  motion: { card: { y: [[0, 0], [600, 0], [1500, -54], [2500, -54], [4100, 0], [4800, 0]], x: [[0, 0], [600, 0], [1500, 8], [2500, 8], [4100, 0], [4800, 0]] } },
});
