import { flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { inkStroke } from "../../../../animation/engine/cinema-fx.mjs";
import { loopBeat } from "../../../../animation/engine/physics.mjs";

const DURATION = 4600;
// The leaning lid. Where it touches the pot wall, both keep a copy of the shared stroke.
const LID = [[820, 492], [848, 474], [872, 440], [902, 404], [960, 384], [1090, 420], [1225, 560], [1300, 760], [1215, 935], [1080, 935], [955, 855], [890, 750], [868, 700], [848, 640], [830, 598], [820, 575]];
const LID_ONLY = [[866, 424], [896, 396], [960, 384], [1090, 420], [1225, 560], [1300, 760], [1215, 935], [1080, 935], [955, 855], [885, 750], [848, 660], [798, 640], [798, 505], [842, 455]];
// The pot wall behind the lid: it shows when the lid slides lower against the side.
const WALL = "M 868 414 C 858 450, 834 476, 832 520 C 832 560, 832 590, 827 620 L 819 672";

export default {
  key: "ink/empty",
  style: "ink",
  name: "empty",
  id: "A27",
  title: "Room for the first thing",
  src: "artwork/empty-v2.svg",
  format: "compact",
  rung: 2,
  rungWhy: "Rung 2 gives the empty pot a warm grounded hollow tilt (-4.8 deg) as its leaning lid slides widely flatter against the pot wall (+92u, -14.5 deg) with continuous wall contact, releasing two bold fude-weight cool-air curls during an open ma hold before easing softly home.",
  means: "An open pot gives a warm grounded hollow tilt as its leaning lid slides wider and flatter along the pot wall, letting two bold staggered curls of air rise out through a calm open pause before returning softly.",
  says: "A warm hollow tilt on the pot slides the leaning lid wider and flatter against the pot wall while two bold fude-weight air curls rise out during a calm open pause and clear before returning softly.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn pot, leaning lid, handles and marks stay still and clear.",
  beats: [
    { at: 0, label: "A still empty pot and its leaning lid" },
    { at: 220, label: "Warm grounded hollow tilt rocks the empty pot (-4.8 deg)" },
    { at: 780, label: "Leaning lid slides wider and flatter against the pot wall" },
    { at: 1080, label: "Two bold full-weight ink curls of air rise from the open mouth" },
    { at: 1700, label: "Calm open ma hold while the air curls unfurl and clear before F7" },
    { at: 2820, label: "Lid slides monotonically back along the wall to rest" },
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

    // Act I: Warm grounded hollow tilt on the pot (-4.8 deg across F2-F3, coupled with lid so zero wall gap opens).
    move(ctx, "base", {
      rotate: flow([
        [0, 0],
        [220, 0],
        [660, -4.8],
        [1080, -4.2],
        [1660, 0],
        [DURATION, 0],
      ]),
    });

    // Act II-III: Grounded lid slides widely flatter against WALL (x: +92, rotate: -14.5 deg) — continuous wall contact, zero floating gap.
    const lidX = flow([
      [0, 0],
      [660, 0],
      [1680, 92],
      [2820, 90],
      [3128, 62],
      [3940, 0],
      [DURATION, 0],
    ]);
    const lidRot = flow([
      [0, 0],
      [220, 0],
      [660, -4.8],
      [1680, -14.5],
      [2820, -14.2],
      [3128, -9.8],
      [3940, 0],
      [DURATION, 0],
    ]);
    move(ctx, "lid", { x: lidX, rotate: lidRot });

    // Subtle <=4u outward echo breath on the upper-left marks when the first air curl peaks.
    const echo = (ms) => loopBeat(ms, { at: 1440, out: 280, hold: 120, back: 380, amp: 1, easeOut: "soft", easeBack: "cinematic" });
    move(ctx, "mark-long", { x: (ms) => -2.8 * echo(ms), y: (ms) => -2.8 * echo(ms) });
    move(ctx, "mark-low", { x: (ms) => -3.4 * echo(ms), y: (ms) => -1.4 * echo(ms) });
    move(ctx, "mark-high", { x: (ms) => -1.4 * echo(ms), y: (ms) => -3.4 * echo(ms) });

    if (!stage.layers) return;
    // Two bold, taller fude-weight cool-air/breeze curls rising gracefully from inside the open pot mouth and clearing cleanly before F7.
    const ribbonCurl = (x0, y0, cx, cy, radius, turns, dir = 1) =>
      Array.from({ length: 36 }, (_, i) => {
        const u = i / 35;
        if (u < 0.34) {
          const k = u / 0.34;
          const bx = x0 + (cx - x0) * k + dir * 26 * Math.sin(Math.PI * k);
          const by = y0 + (cy + radius - y0) * k;
          return [bx, by];
        }
        const v = (u - 0.34) / 0.66;
        const turn = Math.PI * (0.5 - dir * turns * v);
        const r = radius * (1 - 0.54 * v);
        return [cx + r * Math.cos(turn), cy + r * Math.sin(turn)];
      });

    inkStroke(stage, ctx, {
      points: ribbonCurl(535, 330, 480, 134, 92, 1.7, -1),
      widths: [4.5, 18, 17, 12, 4],
      at: 1080,
      dur: 800,
      hold: 540,
      fadeDur: 460,
    });
    inkStroke(stage, ctx, {
      points: ribbonCurl(642, 338, 712, 154, 72, 1.6, 1),
      widths: [3.5, 15, 14, 10, 3.5],
      at: 1400,
      dur: 740,
      hold: 460,
      fadeDur: 440,
    });
  },
};
