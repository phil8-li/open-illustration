import { bend, carried, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { inkStroke, mountContactShadow, particles } from "../../../../animation/engine/cinema-fx.mjs";

const DURATION = 4600;
// The leaning lid. Where it touches the pot wall, both keep a copy of the shared stroke.
const LID = [[820, 492], [848, 474], [872, 440], [902, 404], [960, 384], [1090, 420], [1225, 560], [1300, 760], [1215, 935], [1080, 935], [955, 855], [890, 750], [868, 700], [848, 640], [830, 598], [820, 575]];
const LID_ONLY = [[866, 424], [896, 396], [960, 384], [1090, 420], [1225, 560], [1300, 760], [1215, 935], [1080, 935], [955, 855], [885, 750], [848, 660], [798, 640], [798, 505], [842, 455]];
// The pot wall behind the lid: it shows when the lid rocks away.
const WALL = "M 868 414 C 858 450, 834 476, 832 520 C 832 560, 832 590, 827 620 L 819 672";


/** How much the opening deepens at a point: the far rim rises, the near rim dips, the foot holds. */
function mouth(x, y) {
  const column = Math.max(0, Math.min(1, (x - 170) / 90, (960 - x) / 70));
  return Math.max(-1, Math.min(1, (y - 372) / 125)) * column * Math.max(0, Math.min(1, (690 - y) / 180));
}

export default {
  key: "ink/empty",
  style: "ink",
  name: "empty",
  id: "A27",
  title: "Room for the first thing",
  src: "artwork/empty-v2.svg",
  format: "compact",
  rung: 2,
  rungWhy: "Rung 2 squashes, springs and deepens the drawn pot, rocks its lid to the tipping point, swings the handles, and adds a wind curl, contact strokes and impact marks.",
  means: "An eager pot presents its insides with a great flourish, and there is nothing in there but a breeze.",
  says: "The pot gathers and springs open wide, the lid teeters, a lone gust curls out, the lid clanks back and the pot sags.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn pot, leaning lid, handles and marks stay still and clear.",
  beats: [
    { at: 0, label: "An empty pot and its lid" },
    { at: 750, label: "It gathers itself" },
    { at: 1250, label: "Ta-da!" },
    { at: 2150, label: "...just a breeze. The lid teeters" },
    { at: 2750, label: "Clank" },
    { at: 3200, label: "A sheepish slump" },
    { at: 4200, label: "Ready to be filled" },
  ],
  rig: {
    basePivot: [575, 905],
    cuts: [{ name: "lid", fromIsland: 0, polygon: LID, baseExcludePolygon: LID_ONLY, includeIslands: [2, 3, 8, 9, 11, 12, 13], pivot: [1140, 908] }],
    continuations: [{ name: "wall", parent: "base", d: WALL, strokeWidth: 17 }],
    actors: [
      { name: "mark-long", islands: [4], pivot: [262, 276] },
      { name: "mark-low", islands: [6], pivot: [228, 320] },
      { name: "mark-high", islands: [7], pivot: [305, 248] },
    ],
  },
  animate(stage, ctx) {
    restUncut(stage, ctx);
    const hop = flow([[0, 0], [1000, 0], [1260, -76], [1480, 0], [1600, -16], [1720, 0]]);
    move(ctx, "base", {
      y: hop,
      rotate: flow([[0, 0], [350, 1.5], [850, 4], [1260, -8], [1600, -5.5], [2150, -6.5], [2700, -4], [2820, -8], [3000, -1], [3300, 4], [3600, 3], [3950, -1], [4300, 0]]),
      scaleX: flow([[0, 1], [350, 0.98], [850, 1.05], [1200, 0.93], [1480, 1.06], [1700, 1], [2750, 1], [2850, 1.04], [3300, 1.05], [3800, 0.99], [4300, 1]]),
      scaleY: flow([[0, 1], [350, 1.03], [850, 0.87], [1200, 1.1], [1480, 0.93], [1700, 1.02], [2150, 1], [2850, 0.97], [3000, 1], [3300, 0.93], [3800, 1.015], [4300, 1]]),
    });
    const open = flow([[0, 0], [350, 8], [850, -26], [1300, 62], [1550, 46], [2150, 54], [2700, 36], [3300, -30], [3750, 8], [4200, 0]]);

    // The lid stays behind, rocks almost upright, hangs there, falls back and bounces.
    move(ctx, "lid", {
      y: (ms) => hop(Math.max(0, ms - 120)) * 0.35,
      rotate: flow([[0, 0], [350, 3], [850, 15], [1260, -1], [1650, 18], [1950, 15], [2400, 23], [2560, 21], [2750, -4.5], [2920, 7], [3100, -1.5], [3300, 9], [3550, 4], [3900, 0]]),
    });

    // Mouth flex and both handles combined into one base bend so every mode composes cleanly.
    const near = flow([[0, 0], [350, 6], [850, -12], [1150, 24], [1420, -20], [1650, 17], [1900, -11], [2150, 7], [2450, -3], [2850, 16], [3050, -11], [3300, 9], [3600, -5], [3900, 2], [4200, 0]]);
    const far = (ms) => -0.75 * near(Math.max(0, ms - 90));
    bend(
      stage,
      ctx,
      "base",
      [
        { amount: open, shape: (x, y) => [0, mouth(x, y)] },
        ...carried([345, 530], { rotate: near }, (x, y) => (y > 415 && y < 650 && x < 345 ? Math.min(1, (345 - x) / 120) : 0)),
        ...carried([815, 300], { rotate: far }, (x, y) => {
          const out = (x - 815) * 0.62 - (y - 300) * 0.78;
          return y < 350 && x > 735 && out > 0 ? Math.min(1, out / 75) : 0;
        }),
      ],
      stage.layers ? [stage.extras.get("wall")] : []
    );

    [["mark-long", -44, -44, 1250], ["mark-low", -56, -14, 1330], ["mark-high", -10, -58, 1410]].forEach(([name, dx, dy, at]) => {
      const pop = flow([[0, 0], [350, -0.2], [900, -0.75], [at + 80, 1.3], [at + 320, 0.5], [2300, 0.8], [2750, 0.1], [2900, 0.7], [3400, -0.35], [3950, 0.08], [4300, 0]]);
      move(ctx, name, { x: (ms) => dx * pop(ms), y: (ms) => dy * pop(ms) });
    });

    if (!stage.layers) return;
    mountContactShadow(stage, ctx, { at: [580, 945], width: 440, lift: (ms) => -hop(ms) / 90 });
    mountContactShadow(stage, ctx, { at: [1150, 945], width: 190, travel: (ms) => (ms > 1400 && ms < 2800 ? 30 * Math.sin((Math.PI * (ms - 1400)) / 1400) : 0), strokes: 2 });
    // A single hollow curl of wind rises out of the wide, empty inside.
    const curl = (cx, cy, radius, lead) =>
      Array.from({ length: 36 }, (_, i) => {
        const u = i / 35;
        const turn = Math.PI * (0.5 - 1.9 * u);
        const r = radius * (1 - 0.6 * u);
        return [cx - lead * (1 - u) ** 2 + r * Math.cos(turn), cy + r * Math.sin(turn)];
      });
    inkStroke(stage, ctx, { points: curl(610, 140, 95, 190), widths: [2, 15, 11, 3], at: 1800, dur: 520, hold: 60, fadeDur: 340 });
    inkStroke(stage, ctx, { points: curl(430, 165, 58, 100), widths: [2, 10, 2], at: 2020, dur: 420, hold: 40, fadeDur: 300 });
    particles(stage, ctx, { preset: "gust", origin: [700, 130], spread: [70, 50], gravity: -200, count: 4, birth: 2150, life: 520, seed: 3 });
    particles(stage, ctx, { preset: "spark", origin: [878, 452], spread: [8, 20], count: 8, birth: 2745, life: 300, seed: 9 });
    particles(stage, ctx, { preset: "dust", origin: [760, 935], spread: [60, 8], count: 7, birth: 1480, life: 420, seed: 6 });
  },
};
