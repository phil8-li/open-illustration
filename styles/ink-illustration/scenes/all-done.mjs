/** Every box on the clipboard is ticked, and the pencil rests. */
export const ranges = { tilt: [-11, -5], boardW: [550, 610], pencilTilt: [-35, -26], pencilDx: [-12, 12] };

export default ({ seed = 1207, tilt = -8, boardW = 580, pencilTilt = -31, pencilDx = 0 } = {}) => {
  const rows = [0, 1, 2].flatMap((i) => {
    const [x, y] = [500 + i * 21, 415 + i * 148];
    return [
      [`box${i + 1}`, { use: "checkbox", at: [x, y], size: [108 - i * 3, 108 - i * 3], tilt: tilt + (i - 1) * 2, depth: 10 + i, ticked: false }],
      [`line${i + 1}`, { use: "prose", at: [x + 186 - i * 14, y - 26], size: [boardW * 0.31 - i * 26, 20], tilt, depth: 20 + i, count: 1 }],
      [`tick${i + 1}`, { use: "tick", at: [x + 10, y - 18], size: [118, 118], tilt: tilt + i * 4, depth: 30 + i }],
    ];
  });
  return {
    version: 1, name: "all-done", family: "compact", seed, duration: 5200,
    parts: {
      board: { use: "clipboard", at: [620, 560], size: [boardW, 710], tilt, depth: 1, clip: 0.36 },
      ...Object.fromEntries(rows),
      pencil: { use: "pencil", at: [824 + pencilDx, 782], size: [470, 92], tilt: pencilTilt, pivot: "middle", depth: 40 },
      marks: { use: "tickCluster", at: [930, 260], size: [74, 0], tilt: 42, depth: 45, count: 3, reach: 66, spread: 34 },
    },
    contacts: [{ follow: "pencil.end", path: "tick3.end", from: 1100, to: 1650 }, { follow: "pencil.tip", path: "tick3.end", from: 2450, to: 3150 }],
    overlaps: [["pencil", "board"], ["tick1", "box1"], ["tick2", "box2"], ["tick3", "box3"]],
    motion: {
      tick3: { drawOn: [[0, 1], [1100, 1], [1650, 0, "inOut"], [2450, 0], [3150, 1, "out"], [5200, 1]] },
      pencil: {
        x: [[0, 0], [180, 0], [2050, -70], [3540, -140, "inOut"], [4550, 0, "out"], [5200, 0]],
        y: [[0, 0], [180, 0], [2050, -120], [3540, -70, "inOut"], [4550, 0, "out"], [5200, 0]],
        rotate: [[0, 0], [180, 0], [950, -168, "inOut"], [1650, -175, "soft"], [2350, -18, "inOut"], [3150, -14, "soft"], [3540, -10], [4550, 0, "out"], [5200, 0]],
      },
      marks: { x: [[0, 0], [3050, 0], [3420, 24, "out"], [3860, 24], [4550, 0], [5200, 0]], y: [[0, 0], [3050, 0], [3420, -22, "out"], [3860, -22], [4550, 0], [5200, 0]], rotate: [[0, 0], [3050, 0], [3420, 10, "out"], [3860, 10], [4550, 0], [5200, 0]] },
    },
    meta: {
      id: "A33", title: "Every box is ticked", description: "A clipboard has all boxes ticked, and the pencil rests.", references: ["notifications", "sign-in", "artifacts"],
      means: "The pencil turns to wipe out the last tick with its eraser, turns back to draw the tick again cleanly as celebratory ticks pop, and comes to rest.",
      says: "The pencil erases the last tick, draws it back cleanly, and rests.", rungWhy: "Erasing and redrawing the final tick shows a real cause while starting and ending all-done.",
      beats: [[0, "All boxes are ticked and the pencil rests"], [180, "The pencil turns its eraser toward the last tick"], [1100, "The eraser wipes the last tick away"], [1650, "The pencil flips back to its tip"], [2450, "It redraws the last tick and accent marks pop"], [3150, "It settles quietly back to rest"]],
      guide: { intent: ["finish"], emotion: "proud", contexts: ["success", "empty", "inline"], avoid: ["error", "loading"], keywords: ["all", "done", "complete", "checklist", "tasks", "finished", "tick"], alt: "A tilted clipboard with three ticked boxes, celebratory accent ticks, and a pencil at rest" },
    },
  };
};
