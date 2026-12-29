/** Every box on the clipboard is ticked, and the pencil rests. */
export default ({ seed = 1207 } = {}) => {
  const row = (i) => ({ x: 590 + i * 19, y: 440 + i * 140 });
  const rows = [0, 1, 2].flatMap((i) => {
    const { x, y } = row(i);
    return [
      [`box${i + 1}`, { part: "checkbox", at: [x, y], angle: -8, depth: 2, size: 88, ticked: false }],
      [`tick${i + 1}`, { part: "tick", at: [x + 6, y - 6], angle: -8 + i * 3, depth: 3, size: 92 }],
      [`line${i + 1}`, { part: "prose", at: [x + 180, y - 27], angle: -8, depth: 2, count: 1, w: 190 - i * 22 }],
    ];
  });
  return {
    version: 1, name: "all-done", family: "compact", seed,
    parts: {
      board: { part: "clipboard", at: [680, 560], angle: -8, depth: 1, w: 560, h: 720 },
      ...Object.fromEntries(rows),
      pencil: { part: "pencil", at: [905, 905], angle: -62, depth: 5, length: 470, w: 92 },
    },
  };
};
