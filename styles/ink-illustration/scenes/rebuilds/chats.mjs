/** `chats` drawn again from library parts. A reference program: it never replaces the released drawing. */
export default ({ seed = 1207 } = {}) => ({
  version: 1, name: "chats-rebuild", family: "compact", seed, duration: 4400,
  parts: {
    reply: { use: "speechBubble", at: [925, 510], size: [440, 350], tilt: 6, depth: 1, tail: "right", mark: "lines" },
    voice: { use: "speechBubble", at: [545, 385], size: [480, 370], tilt: -6, depth: 2, parent: "left", tail: "left", mark: "dots" },
    left: { use: "hand", at: [404, 543], grip: "wrap-edge", depth: 3 },
    right: { use: "hand", at: [1046, 672], grip: "wrap-edge", mirror: true, depth: 4 },
    call: { use: "tickCluster", at: [330, 330], size: [58, 0], tilt: -72, depth: 5, reach: 60, spread: 30 },
    answer: { use: "tickCluster", at: [790, 330], size: [64, 0], tilt: 30, depth: 6, count: 2, reach: 58, spread: 20 },
  },
  overlaps: [["voice", "reply"], ["voice", "left"], ["reply", "right"]],
  motion: { left: { y: [[0, 0], [300, 0], [900, -14], [1500, -14], [3700, 0], [4400, 0]] } },
});
