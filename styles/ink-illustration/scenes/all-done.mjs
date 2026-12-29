/** Every box on the clipboard is ticked, and the pencil rests. */
export const ranges = { tilt: [-11, -5], boardW: [560, 620], pencilTilt: [-48, -38], pencilDx: [-20, 20] };

export default ({ seed = 1207, tilt = -8, boardW = 590, pencilTilt = -44, pencilDx = 0 } = {}) => {
  const rows = [0, 1, 2].flatMap((i) => {
    const [x, y] = [520 + i * 21, 425 + i * 150];
    return [
      [`box${i + 1}`, { use: "checkbox", at: [x, y], size: [112, 112], tilt, depth: 10 + i, ticked: false }],
      [`line${i + 1}`, { use: "prose", at: [x + 200 - i * 14, y - 29], size: [205 - i * 34, 20], tilt, depth: 20 + i, count: 1 }],
      [`tick${i + 1}`, { use: "tick", at: [x + 12, y - 14], size: [118, 118], tilt: tilt + i * 4, depth: 30 + i }],
    ];
  });
  return {
    version: 1, name: "all-done", family: "compact", seed, duration: 5200,
    parts: {
      board: { use: "clipboard", at: [640, 565], size: [boardW, 720], tilt, depth: 1, clip: 0.38 },
      ...Object.fromEntries(rows),
      pencil: { use: "pencil", at: [842 + pencilDx, 806], size: [470, 92], tilt: pencilTilt, pivot: "middle", depth: 40 },
    },
    contacts: [
      { follow: "pencil.end", path: "tick3.end", from: 1100, to: 1650 },
      { follow: "pencil.tip", path: "tick3.end", from: 2450, to: 3150 },
    ],
    overlaps: [["pencil", "board"], ["tick1", "box1"], ["tick2", "box2"], ["tick3", "box3"]],
    motion: {
      tick3: { drawOn: [[0, 1], [1100, 1], [1650, 0, "inOut"], [2450, 0], [3150, 1, "out"], [5200, 1]] },
      pencil: {
        x: [[0, 0], [180, 0], [2050, -70], [3540, -140, "inOut"], [4550, 0, "out"], [5200, 0]],
        y: [[0, 0], [180, 0], [2050, -120], [3540, -70, "inOut"], [4550, 0, "out"], [5200, 0]],
        rotate: [[0, 0], [180, 0], [950, -155, "inOut"], [1650, -162, "soft"], [2350, -10, "inOut"], [3150, -5, "soft"], [3540, -4], [4550, 0, "out"], [5200, 0]],
      },
    },
    meta: {
      id: "A33", title: "Every box is ticked", description: "A clipboard has all boxes ticked, and the pencil rests.", references: ["notifications", "sign-in", "artifacts"],
      means: "The pencil turns to wipe out the last tick with its eraser, turns back to draw the tick again cleanly, and comes to rest.",
      says: "The pencil erases the last tick, draws it back cleanly, and rests.", rungWhy: "Erasing and redrawing the final tick shows a real cause while starting and ending all-done.",
      beats: [[0, "All boxes are ticked and the pencil rests"], [180, "The pencil turns its eraser toward the last tick"], [1100, "The eraser wipes the last tick away"], [1650, "The pencil flips back to its tip"], [2450, "It redraws the last tick"], [3150, "It settles quietly back to rest"]],
      guide: { intent: ["finish"], emotion: "proud", contexts: ["success", "empty", "inline"], avoid: ["error", "loading"], keywords: ["all", "done", "complete", "checklist", "tasks", "finished", "tick"], alt: "A clipboard with three ticked boxes and a pencil at rest" },
    },
  };
};
