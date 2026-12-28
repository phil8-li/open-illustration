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
  rungWhy: "Rung 2 gives the empty pot a gentle hollow nudge before its leaning lid slides slightly flatter against the pot wall with continuous contact, releasing two staggered full-weight ink air curls during an open ma hold before easing softly back.",
  means: "An open pot gives a gentle hollow nudge as its leaning lid slides slightly flatter along the pot wall, letting two staggered curls of cool air drift out through a calm pause before easing softly back.",
  says: "A gentle hollow nudge on the pot lets the leaning lid slide slightly flatter against the pot wall while two full-weight ink air curls drift out during a calm open pause before returning softly.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn pot, leaning lid, handles and marks stay still and clear.",
  beats: [
    { at: 0, label: "A still empty pot and its leaning lid" },
    { at: 280, label: "Gentle hollow nudge rocks the empty pot lightly" },
    { at: 880, label: "Leaning lid slides slightly flatter against the pot wall" },
    { at: 1120, label: "Two staggered full-weight ink curls of air drift from the open mouth" },
    { at: 1760, label: "Calm open ma hold while the air curls unfurl and fade" },
    { at: 2860, label: "Lid slides monotonically back along the wall to rest" },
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

    // Act I: Gentle hollow check/nudge on the pot (zero separation because lid follows lightly before sliding out).
    move(ctx, "base", {
      rotate: flow([
        [0, 0],
        [280, 0],
        [680, -2.2],
        [940, -1.2],
        [1180, 0],
        [DURATION, 0],
      ]),
    });

    // Act II-III: Grounded lid slides slightly flatter against WALL (x: +56, rotate: -8.8 deg) — continuous wall contact, zero floating gap.
    const lidX = flow([
      [0, 0],
      [780, 0],
      [1760, 56],
      [2860, 54],
      [3380, 24],
      [3980, 0],
      [DURATION, 0],
    ]);
    const lidRot = flow([
      [0, 0],
      [280, 0],
      [680, -1.8],
      [1760, -8.8],
      [2860, -8.5],
      [3380, -3.8],
      [3980, 0],
      [DURATION, 0],
    ]);
    move(ctx, "lid", { x: lidX, rotate: lidRot });

    // Subtle <=4u outward echo breath on the upper-left marks when the first air curl peaks.
    const echo = (ms) => loopBeat(ms, { at: 1460, out: 280, hold: 120, back: 380, amp: 1, easeOut: "soft", easeBack: "cinematic" });
    move(ctx, "mark-long", { x: (ms) => -2.8 * echo(ms), y: (ms) => -2.8 * echo(ms) });
    move(ctx, "mark-low", { x: (ms) => -3.4 * echo(ms), y: (ms) => -1.4 * echo(ms) });
    move(ctx, "mark-high", { x: (ms) => -1.4 * echo(ms), y: (ms) => -3.4 * echo(ms) });

    if (!stage.layers) return;
    // Two staggered, full fude-weight cool-air/breeze curls rising gracefully from inside the open pot mouth.
    const ribbonCurl = (x0, y0, cx, cy, radius, turns, dir = 1) =>
      Array.from({ length: 36 }, (_, i) => {
        const u = i / 35;
        if (u < 0.34) {
          const k = u / 0.34;
          const bx = x0 + (cx - x0) * k + dir * 24 * Math.sin(Math.PI * k);
          const by = y0 + (cy + radius - y0) * k;
          return [bx, by];
        }
        const v = (u - 0.34) / 0.66;
        const turn = Math.PI * (0.5 - dir * turns * v);
        const r = radius * (1 - 0.56 * v);
        return [cx + r * Math.cos(turn), cy + r * Math.sin(turn)];
      });

    inkStroke(stage, ctx, {
      points: ribbonCurl(535, 332, 484, 146, 84, 1.65, -1),
      widths: [4, 16, 15, 11, 4],
      at: 1120,
      dur: 860,
      hold: 520,
      fadeDur: 480,
    });
    inkStroke(stage, ctx, {
      points: ribbonCurl(642, 340, 708, 168, 64, 1.55, 1),
      widths: [3, 13, 12, 8, 3],
      at: 1460,
      dur: 760,
      hold: 420,
      fadeDur: 440,
    });
  },
};
