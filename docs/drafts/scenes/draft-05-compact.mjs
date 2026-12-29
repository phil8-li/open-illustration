/** A hand settles a confirmed feedback speech bubble into an open inbox tray. */
export const ranges = { trayTilt: [-7, -5], bubbleTilt: [11, 13], lift: [-86, -70], handScale: [0.98, 1.08] };

export default ({ seed = 1207, trayTilt = -6, bubbleTilt = 12, lift = -78, handScale = 1.04 } = {}) => ({
  version: 1, name: "draft-05-compact", family: "compact", seed, duration: 4800,
  parts: {
    tray: { use: "tray", at: [665, 796], size: [650, 196], tilt: trayTilt, depth: 1, front: 5, reach: 120, notch: true },
    bubble: { use: "speechBubble", at: [625, 610], size: [500, 360], tilt: bubbleTilt, depth: 3, tail: "left", mark: "none", anchors: { hold: [100, -158] } },
    check: { use: "tick", at: [568, 568], size: [134, 134], tilt: bubbleTilt - 8, parent: "bubble", depth: 4 },
    hand: { use: "hand", grip: "hold-edge", tilt: bubbleTilt + 4, scale: handScale, depth: 6 },
    marks: { use: "tickCluster", at: [345, 405], size: [58, 0], tilt: -38, depth: 7, count: 3, reach: 64, spread: 28 },
  },
  contacts: [{ hold: "hand.grip", on: "bubble.hold", turn: true }],
  overlaps: [["bubble", "tray"], ["hand", "bubble"]],
  motion: {
    bubble: {
      x: [[0, 0], [220, 0], [1250, 22], [1600, 22, "soft"], [2650, -4, "inOut"], [4100, 0, "out"], [4800, 0]],
      y: [[0, 0], [220, 0], [1250, lift], [1600, lift, "soft"], [2650, 14, "inOut"], [4100, 0, "out"], [4800, 0]],
      rotate: [[0, 0], [220, 0], [1250, -4.5], [1600, -4.5, "soft"], [2650, 1.8, "inOut"], [4100, 0, "out"], [4800, 0]],
    },
    tray: {
      y: [[0, 0], [2000, 0], [2680, 8, "inOut"], [4100, 0, "out"], [4800, 0]],
      rotate: [[0, 0], [2000, 0], [2680, 2.4, "inOut"], [4100, 0, "out"], [4800, 0]],
    },
  },
  meta: {
    id: "A36", title: "Got your feedback", description: "A hand settles a ticked feedback bubble into an open tray.", references: ["notifications", "chats", "artifacts"],
    means: "A hand lifts a confirmed feedback speech bubble slightly, then settles it warmly into an open inbox tray as the tray catches its weight.",
    says: "The hand sets the ticked speech bubble into the open tray, which nods softly to receive it.", rungWhy: "A speech bubble with a tick tucked into an inbox tray by a hand reads as received feedback without words.",
    beats: [[0, "The ticked feedback bubble rests in the open tray"], [220, "The hand lifts the bubble slightly to present it"], [1600, "It lowers the bubble into the tray"], [2650, "The tray dips warmly to catch it"], [4100, "Both settle calmly at rest"]],
    guide: { intent: ["confirm"], emotion: "warm", contexts: ["success", "inline", "dialog"], avoid: ["error", "loading"], keywords: ["feedback", "thanks", "received", "inbox", "comment", "tray", "bubble"], alt: "A hand sets a ticked speech bubble into an open inbox tray" },
  },
});
