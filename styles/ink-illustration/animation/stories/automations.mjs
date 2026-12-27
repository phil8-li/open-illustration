import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { followChain, particles, smear } from "../../../../animation/engine/cinema-fx.mjs";
import { clamp01, loopBeat, loopEnvelope, loopPendulum, sum } from "../../../../animation/engine/physics.mjs";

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

/** Mechanical 6-step 360-deg clock escapement: crisp 60-deg snaps with damped overshoot, zero rewind. */
function buildEscapement(times) {
  const poses = [[0, 0]];
  let angle = 0;
  for (const at of times) {
    poses.push([at - 24, angle]);
    angle += 60;
    poses.push([at + 58, angle + 4.8]);
    poses.push([at + 132, angle - 1.4]);
    poses.push([at + 205, angle]);
  }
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
    "Drives the existing wall clock with crisp 6-step mechanical escapement ticks, cuffed hand, flexing checked sticky card, hinged desk calendar with rest-hidden grid continuations, and emphasis strokes, plus temporary monochrome spark confirmation marks and a brief sweep smear.",
  means:
    "Keeping rhythm with a ticking wall clock, a cuffed hand lifts a checked task, nearly commits to an earlier day, abruptly reconsiders on the next tick, and sweeps decisively onto the right date with a tactile press, calendar hinge flex, and crisp check-mark pop before gliding home.",
  says:
    "Wall clock ticks in crisp mechanical escapement beats as the hand hovers over an earlier day, reconsiders sharply, and sweeps the checked task decisively onto the calendar with a tactile press and check-mark spark pop.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the analog wall clock, desk calendar grid, and checked sticky note stay clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Exact source registration — wall clock behind the desk calendar, checked task, and pinching hand at rest.",
    },
    {
      at: 460,
      label: "First tick — hand lifts the checked task high toward the clock, exposing the empty calendar grid beneath.",
    },
    {
      at: 1180,
      label: "Considering an earlier day — card dips toward a left cell as the clock snaps forward a second escapement beat.",
    },
    {
      at: 1760,
      label: "Not today — wrist jerks back sharply on the third tick in a clear visual change of mind.",
    },
    {
      at: 2480,
      label: "THUNK! — card sweeps down and seats decisively onto the target date; easel flexes and check-mark sparks pop.",
    },
    {
      at: 3560,
      label: "Scheduled — pressure eases, emphasis strokes relax, and the hand glides along a wide upper arc back to rest.",
    },
    {
      at: 5200,
      label: "Clock completes a full 360-deg revolution back to its exact resting hour with every stroke restored.",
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

    // -------------------------------------------------------------------------
    // Wall clock escapement rhythm: 6 crisp 60-deg clockwise steps (0 -> 360 deg,
    // exact full revolution with zero backward ticking) synchronized to every beat!
    // -------------------------------------------------------------------------
    const clockSecondRot = buildEscapement([420, 1120, 1740, 2480, 3480, 4420]);
    move(ctx, "clock-second", { rotate: clockSecondRot });

    // Minute hand gives a tiny mechanical impulse shudder on the 2480 ms THUNK placement.
    move(ctx, "clock-minute", {
      rotate: (ms) => loopPendulum(ms, { peak: 2.6, period: 260, decay: 0.28, at: 2480, dur: 640 }),
    });

    move(ctx, "clock-dial", {
      y: sum(
        (ms) => loopBeat(ms, { at: 1710, out: 120, hold: 40, back: 280, amp: -3.5, easeOut: "soft", easeBack: "cinematic" }),
        (ms) => loopBeat(ms, { at: 2460, out: 160, hold: 120, back: 620, amp: -7.5, easeOut: "soft", easeBack: "cinematic" })
      ),
      rotate: (ms) => loopPendulum(ms, { peak: -3.2, period: 560, decay: 0.34, at: 2480, dur: 1480 }),
    });

    // Desk calendar A-frame easel hinges back cleanly around its lower foot on THUNK!
    move(ctx, "base", {
      y: (ms) => loopBeat(ms, { at: 2490, out: 160, hold: 140, back: 740, amp: 7.5, easeOut: "soft", easeBack: "cinematic" }),
      rotate: sum(
        (ms) => loopBeat(ms, { at: 1320, out: 160, hold: 80, back: 240, amp: -0.7, easeOut: "soft", easeBack: "cinematic" }),
        (ms) => loopPendulum(ms, { peak: -2.4, period: 480, decay: 0.32, at: 2490, dur: 1240 })
      ),
    });

    // -------------------------------------------------------------------------
    // Checked task & cuffed hand ("Not today. Tomorrow."):
    // - 0..920 ms: lifts high & left (-56u, -82u, -7.8 deg), exposing empty grid
    // - 920..1620 ms: hovers & dips toward an earlier square (-154u, +18u, +4.8 deg)
    // - 1620..1920 ms: abrupt "No!" pullback (-70u, -64u, -9.8 deg) on Tick 3!
    // - 1920..2560 ms: decisive sweep down-right & THUNK onto target (-92u, +82u, +10.2 deg)
    // - 3320..4960 ms: satisfied lift and wide upper arc return to exact rest.
    // -------------------------------------------------------------------------
    const handX = flow([
      [0, 0],
      [480, -34],
      [880, -56],
      [1380, -154],
      [1580, -152],
      [1880, -68],
      [2500, -104],
      [3220, -102],
      [3960, -34],
      [4580, 10],
      [4960, 0],
      [DURATION, 0],
    ]);
    const handY = sum(
      flow([
        [0, 0],
        [480, -56],
        [880, -82],
        [1380, 16],
        [1580, 18],
        [1880, -68],
        [2500, 68],
        [3240, 64],
        [3880, -44],
        [4560, -12],
        [4960, 0],
        [DURATION, 0],
      ]),
      (ms) => loopBeat(ms, { at: 2470, out: 150, hold: 140, back: 560, amp: 18, easeOut: "soft", easeBack: "cinematic" })
    );
    const handRot = sum(
      flow([
        [0, 0],
        [520, -5.2],
        [900, -7.8],
        [1380, 4.8],
        [1580, 4.4],
        [1880, -9.8],
        [2500, 10.4],
        [3220, 9.6],
        [3940, -3.4],
        [4560, 1.2],
        [4960, 0],
        [DURATION, 0],
      ]),
      (ms) => loopPendulum(ms, { peak: 2.6, period: 440, decay: 0.34, at: 2510, dur: 1020 })
    );

    const handTracks = { x: handX, y: handY, rotate: handRot };
    move(ctx, "hand-and-note", handTracks);
    if (occMover) move(ctx, occMover, handTracks);

    // Flexible paper card corner lag + delayed sleeve cuff drag.
    const [, cardLagY] = followChain(handY, { joints: 2, lag: 54, freq: 2.8, zeta: 0.38, duration: DURATION, fade: 220 });
    const [, cuffLagY] = followChain(handY, { joints: 2, lag: 68, freq: 2.4, zeta: 0.44, duration: DURATION, fade: 220 });
    bend(
      stage,
      ctx,
      "hand-and-note",
      [
        {
          amount: (ms) => cardLagY(ms) * 0.25,
          shape: (x, y) => {
            const w = clamp01((900 - x) / 210) * clamp01((y - 510) / 220);
            return w > 0 ? [-w * w * 0.3, w * w * 0.9] : [0, 0];
          },
        },
        {
          amount: (ms) => cuffLagY(ms) * 0.24,
          shape: (x) => {
            const w = clamp01((x - 1045) / 260);
            return w > 0 ? [0, w * w * 0.85] : [0, 0];
          },
        },
      ],
      occPoly ? [occPoly] : []
    );

    if (extGroup) {
      move(ctx, extGroup, {
        opacity: (ms) => loopEnvelope(ms, 40, 4920, 180, 220),
      });
    }

    // Three existing accent marks: clear during hesitation, then pop crisply in 55 ms stagger on THUNK!
    move(ctx, "place-tick-left", {
      x: sum(
        (ms) => loopBeat(ms, { at: 180, out: 540, hold: 380, back: 520, amp: -12, easeOut: "cinematic", easeBack: "cinematic" }),
        (ms) => loopBeat(ms, { at: 2480, out: 220, hold: 560, back: 1180, amp: -42, easeOut: "soft", easeBack: "cinematic" })
      ),
      y: sum(
        (ms) => loopBeat(ms, { at: 180, out: 540, hold: 380, back: 520, amp: -14, easeOut: "cinematic", easeBack: "cinematic" }),
        (ms) => loopBeat(ms, { at: 2480, out: 220, hold: 560, back: 1180, amp: -30, easeOut: "soft", easeBack: "cinematic" })
      ),
      rotate: (ms) => loopBeat(ms, { at: 2480, out: 220, hold: 560, back: 1180, amp: -15, easeOut: "soft", easeBack: "cinematic" }),
    });

    move(ctx, "place-tick-mid", {
      x: sum(
        (ms) => loopBeat(ms, { at: 220, out: 540, hold: 380, back: 520, amp: -7, easeOut: "cinematic", easeBack: "cinematic" }),
        (ms) => loopBeat(ms, { at: 2535, out: 220, hold: 560, back: 1180, amp: -22, easeOut: "soft", easeBack: "cinematic" })
      ),
      y: sum(
        (ms) => loopBeat(ms, { at: 220, out: 540, hold: 380, back: 520, amp: -20, easeOut: "cinematic", easeBack: "cinematic" }),
        (ms) => loopBeat(ms, { at: 2535, out: 220, hold: 560, back: 1180, amp: -42, easeOut: "soft", easeBack: "cinematic" })
      ),
      rotate: (ms) => loopBeat(ms, { at: 2535, out: 220, hold: 560, back: 1180, amp: -8, easeOut: "soft", easeBack: "cinematic" }),
    });

    move(ctx, "place-tick-right", {
      x: sum(
        (ms) => loopBeat(ms, { at: 260, out: 540, hold: 380, back: 520, amp: 10, easeOut: "cinematic", easeBack: "cinematic" }),
        (ms) => loopBeat(ms, { at: 2590, out: 220, hold: 540, back: 1160, amp: 20, easeOut: "soft", easeBack: "cinematic" })
      ),
      y: sum(
        (ms) => loopBeat(ms, { at: 260, out: 540, hold: 380, back: 520, amp: -22, easeOut: "cinematic", easeBack: "cinematic" }),
        (ms) => loopBeat(ms, { at: 2590, out: 220, hold: 540, back: 1160, amp: -36, easeOut: "soft", easeBack: "cinematic" })
      ),
      rotate: (ms) => loopBeat(ms, { at: 2590, out: 220, hold: 540, back: 1160, amp: 14, easeOut: "soft", easeBack: "cinematic" }),
    });

    // Check-mark confirmation spark burst at THUNK + brief dry-brush sweep smear!
    if (stage.svg?.ownerDocument) {
      particles(stage, ctx, {
        preset: "spark",
        origin: [736, 650],
        spread: [30, 26],
        count: 5,
        birth: 2500,
        life: 440,
        duration: DURATION,
        seed: 13,
      });
      smear(stage, ctx, {
        of: (ms) => [820 + handX(ms), 635 + handY(ms)],
        at: 1860,
        dur: 680,
        bristles: 3,
        threshold: 0.24,
        colorOpacity: 0.7,
        duration: DURATION,
      });
    }
  },
};
