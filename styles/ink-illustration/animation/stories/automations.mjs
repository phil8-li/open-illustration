import { bend, carried, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { followChain } from "../../../../animation/engine/cinema-fx.mjs";
import { clamp01, loopBeat, loopEnvelope } from "../../../../animation/engine/physics.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";
const DURATION = 5200;

const CLOCK_CENTER = [387, 374];
const NOTE_PIVOT = [835, 616];

let autoRigUid = 0;

const CALENDAR_CLOCK_OCCLUDER = [
  [432, 480],
  [1050, 480],
  [1050, 945],
  [340, 945],
  [398, 608],
  [412, 540],
  [426, 488],
];

const HAND_NOTE_OCCLUDER = [
  [1170, 162],
  [1235, 200],
  [1280, 310],
  [1280, 396],
  [1160, 412],
  [1112, 466],
  [1056, 504],
  [1048, 548],
  [1024, 578],
  [1002, 584],
  [976, 592],
  [952, 604],
  [948, 678],
  [766, 736],
  [710, 548],
  [824, 508],
  [822, 444],
  [848, 372],
  [910, 304],
  [1020, 250],
];

const CALENDAR_CONTINUATIONS = [
  { d: "M 790 474 L 978 472", width: 15 },
  { d: "M 978 472 L 1006 638", width: 21 },
  { d: "M 678 560 L 944 547", width: 11 },
  { d: "M 944 547 L 973 726", width: 11 },
  { d: "M 724 656 L 960 644", width: 11 },
  { d: "M 712 558 L 738 725", width: 11 },
  { d: "M 838 552 L 863 726", width: 11 },
];

function mountClockBehindCalendarMask(stage) {
  const doc = stage.svg?.ownerDocument;
  const defs = stage.svg?.querySelector("defs");
  const clockMover = stage.actors.get("clock-dial");
  const backLayer = clockMover?.parentElement?.parentElement;
  if (!doc || !defs || !backLayer) return;

  const id = `oi-auto-clk-occ-${++autoRigUid}`;
  const mask = doc.createElementNS(SVG_NS, "mask");
  mask.setAttribute("id", id);
  mask.setAttribute("maskUnits", "userSpaceOnUse");
  mask.setAttribute("x", "0");
  mask.setAttribute("y", "0");
  mask.setAttribute("width", String(stage.width));
  mask.setAttribute("height", String(stage.height));

  const bg = doc.createElementNS(SVG_NS, "rect");
  bg.setAttribute("x", "0");
  bg.setAttribute("y", "0");
  bg.setAttribute("width", String(stage.width));
  bg.setAttribute("height", String(stage.height));
  bg.setAttribute("fill", "#ffffff");
  mask.append(bg);

  const poly = doc.createElementNS(SVG_NS, "polygon");
  poly.setAttribute("points", CALENDAR_CLOCK_OCCLUDER.map(([x, y]) => `${x},${y}`).join(" "));
  poly.setAttribute("fill", "#000000");
  mask.append(poly);
  defs.append(mask);
  backLayer.setAttribute("mask", `url(#${id})`);
}

function mountCalendarOcclusion(stage) {
  const doc = stage.svg?.ownerDocument;
  const defs = stage.svg?.querySelector("defs");
  const baseMover = stage.actors.get("base");
  const baseLayer = baseMover?.parentElement?.parentElement;
  const baseInner = baseMover?.firstElementChild;
  if (!doc || !defs || !baseLayer || !baseInner) return { occMover: null, occPoly: null, extGroup: null };

  let extGroup = baseInner.querySelector("[data-cal-ext]");
  if (!extGroup) {
    extGroup = doc.createElementNS(SVG_NS, "g");
    extGroup.setAttribute("data-cal-ext", "true");
    extGroup.setAttribute("opacity", "0");
    for (const seg of CALENDAR_CONTINUATIONS) {
      const p = doc.createElementNS(SVG_NS, "path");
      p.setAttribute("d", seg.d);
      p.setAttribute("fill", "none");
      p.setAttribute("stroke", "currentColor");
      p.setAttribute("stroke-width", String(seg.width));
      p.setAttribute("stroke-linecap", "round");
      p.setAttribute("stroke-linejoin", "round");
      extGroup.append(p);
    }
    baseInner.append(extGroup);
  }

  const id = `oi-auto-occ-${++autoRigUid}`;
  const mask = doc.createElementNS(SVG_NS, "mask");
  mask.setAttribute("id", id);
  mask.setAttribute("maskUnits", "userSpaceOnUse");
  mask.setAttribute("x", "0");
  mask.setAttribute("y", "0");
  mask.setAttribute("width", String(stage.width));
  mask.setAttribute("height", String(stage.height));

  const bg = doc.createElementNS(SVG_NS, "rect");
  bg.setAttribute("x", "0");
  bg.setAttribute("y", "0");
  bg.setAttribute("width", String(stage.width));
  bg.setAttribute("height", String(stage.height));
  bg.setAttribute("fill", "#ffffff");
  mask.append(bg);

  const outer = doc.createElementNS(SVG_NS, "g");
  outer.setAttribute("transform", `translate(${NOTE_PIVOT[0]}, ${NOTE_PIVOT[1]})`);
  const mover = doc.createElementNS(SVG_NS, "g");
  const inner = doc.createElementNS(SVG_NS, "g");
  inner.setAttribute("transform", `translate(${-NOTE_PIVOT[0]}, ${-NOTE_PIVOT[1]})`);

  const poly = doc.createElementNS(SVG_NS, "polygon");
  poly.setAttribute("points", HAND_NOTE_OCCLUDER.map(([x, y]) => `${x},${y}`).join(" "));
  poly.setAttribute("fill", "#000000");

  inner.append(poly);
  mover.append(inner);
  outer.append(mover);
  mask.append(outer);
  defs.append(mask);
  baseLayer.setAttribute("mask", `url(#${id})`);
  return { occMover: mover, occPoly: poly, extGroup };
}

/** Strictly monotonic 5-step 360-deg clockwise escapement (72 deg per tick): zero backward dip, lands exact 360. */
function buildEscapement(times) {
  const poses = [[0, 0]];
  let angle = 0;
  times.forEach((at) => {
    poses.push([at - 20, angle]);
    angle += 72;
    poses.push([at + 90, angle]);
  });
  poses.push([DURATION, 360]);
  return flow(poses);
}

export default {
  key: "ink/automations",
  style: "ink",
  name: "automations",
  id: "A13",
  title: "Choose when work happens",
  src: "artwork/automations-v3.svg",
  format: "compact",
  rung: 2,
  rungWhy:
    "Drives the wall clock with six steady 60-deg mechanical escapement ticks, leads the checked task card from the wrist into one deliberate calendar placement with subtle paper and cuff drag, and reveals rest-hidden calendar grid lines beneath.",
  means:
    "Keeping quiet rhythm with a ticking wall clock, a cuffed hand lifts a checked task, carries it smoothly over the calendar grid, places it decisively onto the target date, and returns calmly to rest.",
  says:
    "The wall clock ticks cleanly in six steady beats as the wrist lifts the checked task, places it deliberately onto the calendar date, and eases home.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the analog wall clock, desk calendar grid, and checked sticky note stay clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Wall clock, desk calendar, checked task, and cuffed hand at rest.",
    },
    {
      at: 420,
      label: "First clock tick — wrist leads the checked task upward, exposing the calendar grid beneath.",
    },
    {
      at: 1320,
      label: "Measured carry — hand glides across the grid toward the target square as the clock keeps steady time.",
    },
    {
      at: 2380,
      label: "Deliberate placement — card settles cleanly onto the date and the desk calendar takes a light cushion.",
    },
    {
      at: 3200,
      label: "Calm lift-off — hand releases pressure and glides directly back along a quiet return.",
    },
    {
      at: 5200,
      label: "Clock finishes its sixth tick at rest with every stroke restored.",
    },
  ],
  rig: {
    basePivot: [700, 860],
    actors: [
      {
        name: "clock-dial",
        islands: [
          2, 3, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 24, 25, 27, 28, 31, 33, 34, 35, 37, 39, 40,
          46, 47, 50, 53, 54, 57, 71, 77, 78, 79, 85, 97,
        ],
        pivot: CLOCK_CENTER,
        layer: "back",
      },
      { name: "place-tick-left", islands: [7], pivot: [719, 372], layer: "front" },
      { name: "place-tick-mid", islands: [6], pivot: [761, 321], layer: "front" },
      { name: "place-tick-right", islands: [8], pivot: [826, 312], layer: "front" },
    ],
    cuts: [
      {
        name: "clock-hour",
        fromIsland: 4,
        parent: "clock-dial",
        polygon: [
          [290, 265],
          [387, 265],
          [387, 374],
          [290, 392],
        ],
        baseExcludePolygon: [
          [290, 265],
          [515, 265],
          [515, 495],
          [290, 495],
        ],
        attachPaths: [
          { d: "M 374 374 A 13 13 0 1 0 400 374 A 13 13 0 1 0 374 374 Z", fill: "currentColor", stroke: "none" },
        ],
        pivot: CLOCK_CENTER,
        layer: "front",
      },
      {
        name: "clock-minute",
        fromIsland: 4,
        maskOutFromBase: false,
        parent: "clock-dial",
        polygon: [
          [387, 265],
          [515, 265],
          [515, 390],
          [387, 390],
        ],
        attachPaths: [
          { d: "M 374 374 A 13 13 0 1 0 400 374 A 13 13 0 1 0 374 374 Z", fill: "currentColor", stroke: "none" },
        ],
        pivot: CLOCK_CENTER,
        layer: "front",
      },
      {
        name: "clock-second",
        fromIsland: 4,
        maskOutFromBase: false,
        parent: "clock-dial",
        polygon: [
          [290, 392],
          [387, 374],
          [405, 390],
          [405, 495],
          [290, 495],
        ],
        attachPaths: [
          { d: "M 374 374 A 13 13 0 1 0 400 374 A 13 13 0 1 0 374 374 Z", fill: "currentColor", stroke: "none" },
        ],
        pivot: CLOCK_CENTER,
        layer: "front",
      },
      {
        name: "hand-and-note",
        fromIsland: 0,
        polygon: [
          [804, 502],
          [804, 380],
          [845, 295],
          [940, 220],
          [1120, 120],
          [1330, 120],
          [1330, 520],
          [1080, 560],
          [1020, 602],
          [986, 610],
          [958, 688],
          [872, 722],
          [758, 748],
          [744, 712],
          [735, 672],
          [727, 656],
          [718, 616],
          [696, 546],
          [704, 536],
          [804, 504],
        ],
        baseExcludePolygon: [
          [804, 502],
          [804, 380],
          [845, 295],
          [940, 220],
          [1120, 120],
          [1330, 120],
          [1330, 520],
          [1080, 560],
          [1020, 602],
          [986, 610],
          [958, 688],
          [872, 722],
          [758, 748],
          [744, 712],
          [735, 672],
          [727, 656],
          [718, 616],
          [696, 546],
          [704, 536],
          [804, 504],
        ],
        includeIslands: [5, 9, 11, 30, 44, 48, 49, 51, 60, 61, 62, 65, 84, 87],
        pivot: NOTE_PIVOT,
        layer: "front",
      },
    ],
    extras: [],
  },
  animate(stage, ctx) {
    restUncut(stage, ctx);
    mountClockBehindCalendarMask(stage);
    const { occMover, occPoly, extGroup } = mountCalendarOcclusion(stage);

    // Wall clock stays grounded; strictly monotonic clockwise 72-deg steps completing exact 360 right in sync with F5-F6 stamp (2950 ms), zero dip or collision.
    const clockSecondRot = buildEscapement([340, 960, 1620, 2320, 2860]);
    move(ctx, "clock-second", { rotate: clockSecondRot });

    // Desk calendar takes a tactile, heavy cushion when the card stamps down.
    move(ctx, "base", {
      y: (ms) => loopBeat(ms, { at: 2260, out: 180, hold: 280, back: 620, amp: 8.5, easeOut: "soft", easeBack: "cinematic" }),
      rotate: (ms) => loopBeat(ms, { at: 2260, out: 180, hold: 280, back: 620, amp: -2.4, easeOut: "soft", easeBack: "cinematic" }),
    });

    // F2 anticipation lift clear of place-tick-right, bold arc down-left aligning sticky note FLUSH with calendar grid lines (-2.8 deg slope) during F5-F6 press, wrist-led return.
    const handX = flow([
      [0, 0],
      [300, 0],
      [620, 20],
      [1240, -54],
      [1860, -98],
      [2300, -104],
      [3240, -102],
      [3940, -32],
      [4460, -1],
      [4720, 0],
      [DURATION, 0],
    ]);
    const handY = flow([
      [0, 0],
      [300, 0],
      [620, -28],
      [1240, -6],
      [1860, 32],
      [2300, 62],
      [2520, 64],
      [3240, 60],
      [3860, 20],
      [4440, 1],
      [4720, 0],
      [DURATION, 0],
    ]);
    const handRot = flow([
      [0, 0],
      [300, 0],
      [620, -4.0],
      [1240, 1.5],
      [1860, 6.8],
      [2300, 8.8],
      [3240, 8.4],
      [3880, 2.2],
      [4440, 0],
      [4720, 0],
      [DURATION, 0],
    ]);

    const handTracks = { x: handX, y: handY, rotate: handRot };
    move(ctx, "hand-and-note", handTracks);
    if (occMover) move(ctx, occMover, handTracks);

    // Richer paper flex, wrist articulation, and cuff follow-through (well-damped, zeta >= 0.78; note stays flush on grid during press).
    const [, cardLagY] = followChain(handY, { joints: 2, lag: 58, freq: 2.3, zeta: 0.78, duration: DURATION, fade: 240 });
    const [, cuffLagY] = followChain(handY, { joints: 2, lag: 72, freq: 2.1, zeta: 0.82, duration: DURATION, fade: 240 });
    const wristLead = flow([
      [0, 0],
      [260, 0],
      [620, -24],
      [1660, 6],
      [2300, 14],
      [3180, 10],
      [3920, 3],
      [4460, 0],
      [DURATION, 0],
    ]);
    const wristFlex = flow([
      [0, 0],
      [280, 0],
      [620, -9],
      [1760, 0],
      [2300, 2],
      [3200, 1.5],
      [3920, 0.4],
      [4460, 0],
      [DURATION, 0],
    ]);
    bend(
      stage,
      ctx,
      "hand-and-note",
      [
        ...carried([1020, 390], { rotate: wristFlex }, (x) => clamp01((x - 940) / 180)),
        {
          amount: (ms) => cardLagY(ms) * 0.68,
          shape: (x, y) => {
            const w = clamp01((900 - x) / 210) * clamp01((y - 510) / 220);
            return w > 0 ? [-w * w * 0.25, w * w * 0.8] : [0, 0];
          },
        },
        {
          amount: (ms) => cuffLagY(ms) * 0.56 + wristLead(ms),
          shape: (x) => {
            const w = clamp01((x - 1030) / 260);
            return w > 0 ? [0, w * w * 0.75] : [0, 0];
          },
        },
      ],
      occPoly ? [occPoly] : []
    );

    if (extGroup) {
      move(ctx, extGroup, {
        opacity: (ms) => loopEnvelope(ms, 280, 4560, 220, 260),
      });
    }

    // One restrained <=5u contact pulse on the placement marks right as the card seats, well before 65%.
    move(ctx, "place-tick-left", {
      x: (ms) => loopBeat(ms, { at: 2340, out: 180, hold: 120, back: 460, amp: -4.2, easeOut: "soft", easeBack: "cinematic" }),
      y: (ms) => loopBeat(ms, { at: 2340, out: 180, hold: 120, back: 460, amp: -3.2, easeOut: "soft", easeBack: "cinematic" }),
    });
    move(ctx, "place-tick-mid", {
      x: (ms) => loopBeat(ms, { at: 2380, out: 180, hold: 120, back: 460, amp: -2.0, easeOut: "soft", easeBack: "cinematic" }),
      y: (ms) => loopBeat(ms, { at: 2380, out: 180, hold: 120, back: 460, amp: -4.6, easeOut: "soft", easeBack: "cinematic" }),
    });
    move(ctx, "place-tick-right", {
      x: (ms) => loopBeat(ms, { at: 2420, out: 180, hold: 120, back: 460, amp: 3.0, easeOut: "soft", easeBack: "cinematic" }),
      y: (ms) => loopBeat(ms, { at: 2420, out: 180, hold: 120, back: 460, amp: -4.0, easeOut: "soft", easeBack: "cinematic" }),
    });
  },
};
