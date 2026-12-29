/** Every box on the clipboard is ticked, and the pencil rests. */
export default ({ seed = 1207 } = {}) => {
  const rows = [0, 1, 2].flatMap((i) => {
    const [x, y] = [520 + i * 21, 425 + i * 150];
    return [
      [`box${i + 1}`, { use: "checkbox", at: [x, y], size: [112, 112], tilt: -8, depth: 10 + i, ticked: false }],
      [`line${i + 1}`, { use: "prose", at: [x + 200 - i * 14, y - 29], size: [205 - i * 34, 20], tilt: -8, depth: 20 + i, count: 1 }],
      [`tick${i + 1}`, { use: "tick", at: [x + 12, y - 14], size: [118, 118], tilt: -8 + i * 4, depth: 30 + i }],
    ];
  });
  return {
    version: 1, name: "all-done", family: "compact", seed, duration: 5200,
    parts: {
      board: { use: "clipboard", at: [640, 565], size: [590, 720], tilt: -8, depth: 1, clip: 0.38 },
      ...Object.fromEntries(rows),
      pencil: { use: "pencil", at: [842, 806], size: [470, 92], tilt: -44, depth: 40 },
    },
    contacts: [
      { hold: "pencil.tip", on: "tick1.end", from: 950, to: 1150 },
      { hold: "pencil.tip", on: "tick2.end", from: 1650, to: 1850 },
      { follow: "pencil.tip", path: "tick3.end", from: 2450, to: 3100 },
    ],
    overlaps: [["pencil", "board"], ["tick1", "box1"], ["tick2", "box2"], ["tick3", "box3"]],
    motion: {
      pencil: {
        x: [[0, 0], [150, 0], [4500, 0], [5200, 0]],
        y: [[0, 0], [150, 0], [1400, -400], [2150, -300], [4500, 0], [5200, 0]],
        rotate: [[0, 0], [150, 0], [950, 16], [1850, 10], [3100, 2], [4400, 0], [5200, 0]],
      },
    },
    meta: {
    id: "A33", title: "Every box is ticked", description: "A clipboard has all boxes ticked, and the pencil rests.", references: ["notifications", "sign-in", "artifacts"],
      means: "A pencil goes down a finished list, touches every tick, goes over the last one again and comes to rest.",
      says: "One look down the list, one more stroke on the last tick, and there is nothing left to do.", rungWhy: "The list is complete from the first frame. The pencil only confirms it.",
      beats: [[0, "All boxes are ticked and the pencil rests"], [150, "The pencil lifts"], [950, "It touches the first tick"], [1650, "It touches the second"], [2450, "It goes over the last tick"], [3100, "It returns to its place"]],
      guide: { intent: ["finish"], emotion: "proud", contexts: ["success", "empty", "inline"], avoid: ["error", "loading"], keywords: ["all", "done", "complete", "checklist", "tasks", "finished", "tick"], alt: "A clipboard with three ticked boxes and a pencil at rest" },
    },
  };
};
