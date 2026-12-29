/** A chunky pushpin pins a tilted speech bubble in place. */
export const ranges = { bubbleTilt: [-11, -6], pinTilt: [34, 41], bubbleW: [670, 715], press: [16, 24] };

export default ({ seed = 1207, bubbleTilt = -9, pinTilt = 37, bubbleW = 695, press = 20 } = {}) => ({
  version: 1, name: "draft-08-micro-spot", family: "micro-spot", seed, duration: 3300,
  parts: {
    bubble: { use: "speechBubble", at: [580, 654], size: [bubbleW, 478], tilt: bubbleTilt, pivot: [776, 514], depth: 1, tail: "left", mark: "dots" },
    pin: {
      use: "custom", at: [776, 514], tilt: pinTilt, pivot: [776, 514], depth: 2,
      strokes: [
        { name: "cap", d: "M-112 -382C-42 -404 46 -400 116 -376", width: [25, 30, 33, 32, 28, 23], tooth: [0.46] },
        { name: "left", d: "M-74 -374C-58 -324 -56 -274 -76 -236C-96 -204 -136 -192 -140 -168C-144 -146 -108 -134 -34 -135C-12 -135 -2 -135 8 -135", width: [20, 23, 26, 29, 31, 27, 22], tooth: [0.64] },
        { name: "right", d: "M78 -368C62 -320 60 -270 80 -232C100 -200 138 -186 142 -162C146 -142 110 -132 36 -134C14 -134 2 -135 -8 -135", width: [19, 22, 26, 29, 30, 26, 22], tooth: [0.56] },
        { name: "collar", d: "M-76 -236C-24 -218 26 -219 80 -232", width: [18, 22, 24, 21, 17] },
      ],
      fills: ["M-17 -140C-12 -94 -7 -46 -2 -2C-1 3 3 3 4 -2C9 -46 13 -94 18 -140Z"],
      silhouette: "M-112 -382C-42 -404 46 -400 116 -376L78 -368C62 -320 60 -270 80 -232C100 -200 138 -186 142 -162C146 -142 110 -132 36 -134L-34 -135C-108 -134 -144 -146 -140 -168C-136 -192 -96 -204 -76 -236C-56 -274 -58 -324 -74 -374Z",
    },
    marks: { use: "tickCluster", at: [672, 348], size: [88, 0], tilt: -42, depth: 3, count: 2, reach: 78, spread: 28 },
  },
  overlaps: [["bubble", "pin"]],
  motion: {
    pin: {
      x: [[0, 0], [180, 0], [640, 25], [1160, -Math.round(press * 0.6)], [1680, -Math.round(press * 0.6)], [2800, 0], [3300, 0]],
      y: [[0, 0], [180, 0], [640, -33], [1160, Math.round(press * 0.8)], [1680, Math.round(press * 0.8)], [2800, 0], [3300, 0]],
      rotate: [[0, 0], [180, 0], [640, 2.4], [1160, -2.2], [1680, -2.2], [2800, 0], [3300, 0]],
    },
    bubble: {
      y: [[0, 0], [640, 0], [1180, Math.round(press * 0.5)], [1680, Math.round(press * 0.5)], [2800, 0], [3300, 0]],
      rotate: [[0, 0], [180, 0], [640, 1.4], [1180, -4.6], [1680, -4.6], [2800, 0], [3300, 0]],
    },
  },
  meta: {
    id: "A36", title: "Pin this message", description: "A pushpin holds a tilted speech bubble in place.", references: ["add-note-micro", "first-project-micro", "chats"],
    means: "A pushpin lifts slightly, presses firmly into the corner of a speech bubble so the message dips and settles, then returns to rest.",
    says: "The pushpin tacks the message down and the bubble settles.", rungWhy: "One press of the pushpin and the bubble's small dip around it make the pinning physical.",
    beats: [[0, "The pushpin sits in the tilted speech bubble"], [180, "The pin lifts slightly"], [640, "The pin presses firmly in"], [1180, "The bubble dips and pauses"], [1680, "Both settle back"]],
    guide: { intent: ["pin"], emotion: "focused", contexts: ["micro", "card"], avoid: ["error", "loading"], keywords: ["pin", "message", "chat", "bubble", "tack", "save", "micro"], alt: "A chunky pushpin pinning a tilted speech bubble with three dots" },
  },
});
