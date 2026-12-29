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
    version: 1, name: "all-done", family: "compact", seed,
    parts: {
      board: { use: "clipboard", at: [640, 565], size: [590, 720], tilt: -8, depth: 1, clip: 0.38 },
      ...Object.fromEntries(rows),
      pencil: { use: "pencil", at: [842, 806], size: [470, 92], tilt: -44, depth: 40 },
    },
    overlaps: [["pencil", "board"], ["tick1", "box1"], ["tick2", "box2"], ["tick3", "box3"]],
  };
};
