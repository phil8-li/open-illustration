import { flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { inkStroke, mountContactShadow } from "../../../../animation/engine/cinema-fx.mjs";

const DURATION = 4600;
// The leaning lid. Where it touches the pot wall, both keep a copy of the shared stroke.
const LID = [[820, 492], [848, 474], [872, 440], [902, 404], [960, 384], [1090, 420], [1225, 560], [1300, 760], [1215, 935], [1080, 935], [955, 855], [890, 750], [868, 700], [848, 640], [830, 598], [820, 575]];
const LID_ONLY = [[866, 424], [896, 396], [960, 384], [1090, 420], [1225, 560], [1300, 760], [1215, 935], [1080, 935], [955, 855], [885, 750], [848, 660], [798, 640], [798, 505], [842, 455]];
// The pot wall behind the lid: it shows when the lid rocks away.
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
  rungWhy: "Rung 2 opens the leaning lid cleanly on its grounded rim while the solid pot stays completely still, adding one quiet ink curl of air rising from inside.",
  means: "A solid pot rests still on the floor while its leaning lid tilts open, letting one quiet wisp of air curl out before closing softly back.",
  says: "The solid pot stays still on the floor while the leaning lid tilts open, one thin curl of air rises out, and the lid returns softly.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion: "The drawn pot, leaning lid, handles and marks stay still and clear.",
  beats: [
    { at: 0, label: "A still pot and its leaning lid" },
    { at: 460, label: "The leaning lid tilts smoothly open on its rim" },
    { at: 1520, label: "One thin curl of air rises from the open pot" },
    { at: 2680, label: "The curl fades and the lid eases softly back" },
    { at: 4000, label: "Quiet stillness, ready to be filled" },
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

    // Solid pot stays completely grounded and still; only the leaning lid pivots smoothly on its rim.
    const lidRot = flow([
      [0, 0],
      [380, 0],
      [1480, 16.5],
      [2520, 17.2],
      [3380, 6.2],
      [3920, 0],
      [DURATION, 0],
    ]);
    move(ctx, "lid", { rotate: lidRot });

    if (!stage.layers) return;
    mountContactShadow(stage, ctx, {
      at: [1145, 945],
      width: 185,
      travel: (ms) => lidRot(ms) * 1.4,
      show: (ms) => Math.min(1, lidRot(ms) / 5) * 0.65,
      strokes: 2,
    });
    // One quiet thin curl of air rises out of the empty pot.
    const curl = (cx, cy, radius, lead) =>
      Array.from({ length: 36 }, (_, i) => {
        const u = i / 35;
        const turn = Math.PI * (0.5 - 1.85 * u);
        const r = radius * (1 - 0.58 * u);
        return [cx - lead * (1 - u) ** 2 + r * Math.cos(turn), cy + r * Math.sin(turn)];
      });
    inkStroke(stage, ctx, {
      points: curl(610, 155, 86, 170),
      widths: [2, 10, 7.5, 2],
      at: 1320,
      dur: 760,
      hold: 380,
      fadeDur: 440,
    });
  },
};
