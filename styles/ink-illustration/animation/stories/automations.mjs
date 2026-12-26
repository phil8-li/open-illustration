import {
  keys,
  loopArc,
  loopBeat,
  loopEnvelope,
  loopPendulum,
  sum,
} from "../../../../animation/engine/physics.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";
const DURATION = 5200;

// Exact geometric center of the analog wall clock dial (#2/#3/#12..#21) and hands hub (#4).
const CLOCK_CENTER = [387, 374];
const NOTE_PIVOT = [835, 616];

let autoRigUid = 0;

// Static silhouette of the desk calendar easel & paper body so the clock sits cleanly behind it.
const CALENDAR_CLOCK_OCCLUDER = [
  [432, 480],
  [1050, 480],
  [1050, 945],
  [340, 945],
  [398, 608],
  [412, 540],
  [426, 488],
];

// Exact midline contour of the foreground checked sticky note + cuffed hand + curled fingers
// so the hand stays 100% opaque in both themes while never erasing calendar lines below the wrist.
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

// Brush-matched continuations of the calendar top-right corner, outer right border, and inner date grid
// matching measured slopes. Faded in cleanly while the hand lifts clear and faded back out as the hand
// returns over its resting footprint so t=0 and t=DURATION match the source illustration 100%.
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
  if (!doc || !defs || !baseLayer || !baseInner) return { occMover: null, extGroup: null };

  let extGroup = baseInner.querySelector("[data-cal-ext]");
  if (!extGroup) {
    extGroup = doc.createElementNS(SVG_NS, "g");
    extGroup.setAttribute("data-cal-ext", "true");
    if (extGroup?.style) extGroup.style.opacity = "0";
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
  if (mover?.style) mover.style.transformOrigin = "0px 0px";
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
  return { occMover: mover, extGroup };
}

export default {
  key: "ink/automations",
  style: "ink",
  name: "automations",
  id: "A13",
  title: "Choose when work happens",
  src: "artwork/automations-v3.svg",
  format: "compact",
  rung: 1,
  rungWhy:
    "All moving elements exist in the brush-pen artwork: the cuffed hand holding the checked task card, the desk calendar with rest-hidden empty grid continuations behind a theme-neutral occluder mask, the quiet analog clock holding its illustrated appointment as witness, and three emphasis strokes above the page.",
  means:
    "A cuffed hand lifts a checked task slightly upward toward the clock to expose the calendar grid, sweeps down along a decisive arc to seat the card onto its chosen date with a tactile press cushion while three accents fan open, then pauses in confirmation before gliding cleanly home.",
  says:
    "Hand lifts the checked task away from the calendar to choose the day beside the steadfast clock, sweeps it smoothly down onto the grid with a tactile press cushion as three emphasis strokes fan open, then eases back into poised resting readiness.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the analog wall clock, desk calendar grid, and checked sticky note stay clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Exact source registration — quiet clock behind the calendar, four binding loops, checked task, pinching hand, and three emphasis strokes.",
    },
    {
      at: 570,
      label: "Choosing the moment — the hand draws the checked task upward and toward the clock, exposing the open calendar grid beneath.",
    },
    {
      at: 1150,
      label: "Suspended decision — task hovers cleanly clear of the grid at a -4.8 deg wrist turn while the clock holds the chosen hour.",
    },
    {
      at: 1990,
      label: "Commitment — the hand sweeps smoothly down and left along a descending crescent toward the chosen date cell.",
    },
    {
      at: 2570,
      label: "Tactile placement — the card seats onto the page with a crisp press cushion; the calendar flexes and three accents fan open in stagger.",
    },
    {
      at: 3620,
      label: "Quiet confirmation — pressure eases, the page and accents relax in succession, and the hand glides along a wide upper arc back to rest.",
    },
    {
      at: 5200,
      label: "Exact original task silhouette, check, cuffed hand, calendar, illustrated clock hands, and accents restored in complete stillness.",
    },
  ],
  rig: {
    basePivot: [700, 740],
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
    mountClockBehindCalendarMask(stage);
    const { occMover, extGroup } = mountCalendarOcclusion(stage);

    // -------------------------------------------------------------------------
    // Clock holds its exact illustrated appointment (zero backward ticking),
    // answering the placement with one subtle sympathetic witness chime breath.
    // -------------------------------------------------------------------------
    ctx.track(
      "clock-dial",
      {
        y: (ms) => loopBeat(ms, { at: 2440, out: 340, hold: 140, back: 780, amp: -5.0, easeOut: "soft", easeBack: "cinematic" }),
        rotate: (ms) => loopPendulum(ms, { peak: -2.0, period: 620, decay: 0.36, at: 2460, dur: 1550 }),
      },
      DURATION
    );

    // Desk calendar paper sheet gives a restrained 3.5u binding-constrained cushion right at placement.
    ctx.track(
      "base",
      {
        y: (ms) => loopBeat(ms, { at: 2520, out: 280, hold: 140, back: 760, amp: 3.5, easeOut: "soft", easeBack: "cinematic" }),
      },
      DURATION
    );

    // -------------------------------------------------------------------------
    // Checked task & cuffed hand (0..4960 ms):
    // - Act I (0..1240 ms): lifts upward & toward the clock (-44u, -58u, -5.0 deg)
    //   exposing the reconstructed empty calendar grid cells beneath.
    // - Act II (1200..3380 ms): sweeps decisively down-left (-118u, +64u, bow +20)
    //   onto the chosen date with a firm +14u tactile press cushion at 2520 ms.
    // - Act III (3380..4960 ms): eases upward in brief confirmation inspection,
    //   then returns along a wide upper arc (returnBow -30) to exact rest by 4960 ms.
    // -------------------------------------------------------------------------
    const chooseArc = loopArc(-44, -58, {
      bow: -14,
      returnBow: 10,
      at: 0,
      out: 820,
      hold: 360,
      back: 660,
      easeOut: "cinematic",
      easeBack: "cinematic",
    });
    const placeArc = loopArc(-118, 64, {
      bow: 20,
      returnBow: -32,
      at: 1180,
      out: 1320,
      hold: 860,
      back: 1580,
      easeOut: "soft",
      easeBack: "cinematic",
    });
    const pressY = (ms) =>
      loopBeat(ms, { at: 2480, out: 240, hold: 160, back: 620, amp: 14, easeOut: "soft", easeBack: "cinematic" });
    const inspectLiftY = (ms) =>
      loopBeat(ms, { at: 3320, out: 340, hold: 120, back: 640, amp: -12, easeOut: "cinematic", easeBack: "cinematic" });

    const handTracks = {
      x: sum(chooseArc.x, placeArc.x),
      y: sum(chooseArc.y, placeArc.y, pressY, inspectLiftY),
      rotate: sum(
        keys(
          [
            [0, 0],
            [860, -5.0],
            [1320, -3.6],
            [2520, 7.6],
            [3300, 6.8],
            [4080, -2.2],
            [4580, 0.8],
            [4960, 0],
            [DURATION, 0],
          ],
          "cinematic"
        ),
        (ms) => loopPendulum(ms, { peak: 1.8, period: 520, decay: 0.38, at: 2540, dur: 1100 })
      ),
    };

    ctx.track("hand-and-note", handTracks, DURATION);
    if (occMover) ctx.track(occMover, handTracks, DURATION);

    // Reveal the obscured calendar grid lines cleanly while the hand is away from rest,
    // fading smoothly back to 0 as HAND_NOTE_OCCLUDER glides back over them (0.000% seam delta).
    if (extGroup) {
      ctx.track(
        extGroup,
        {
          opacity: (ms) => loopEnvelope(ms, 40, 4920, 200, 240),
        },
        DURATION
      );
    }

    // Three existing accent marks above the calendar: give clearance while the hand chooses,
    // then fan open in a crisp 80 ms stagger right as the check seats onto the date cell.
    ctx.track(
      "place-tick-left",
      {
        x: sum(
          (ms) => loopBeat(ms, { at: 180, out: 640, hold: 380, back: 560, amp: -10, easeOut: "cinematic", easeBack: "cinematic" }),
          (ms) => loopBeat(ms, { at: 2500, out: 380, hold: 620, back: 1220, amp: -32, easeOut: "soft", easeBack: "cinematic" })
        ),
        y: sum(
          (ms) => loopBeat(ms, { at: 180, out: 640, hold: 380, back: 560, amp: -12, easeOut: "cinematic", easeBack: "cinematic" }),
          (ms) => loopBeat(ms, { at: 2500, out: 380, hold: 620, back: 1220, amp: -22, easeOut: "soft", easeBack: "cinematic" })
        ),
        rotate: (ms) => loopBeat(ms, { at: 2500, out: 380, hold: 620, back: 1220, amp: -11, easeOut: "soft", easeBack: "cinematic" }),
      },
      DURATION
    );

    ctx.track(
      "place-tick-mid",
      {
        x: sum(
          (ms) => loopBeat(ms, { at: 220, out: 640, hold: 380, back: 560, amp: -6, easeOut: "cinematic", easeBack: "cinematic" }),
          (ms) => loopBeat(ms, { at: 2580, out: 380, hold: 620, back: 1220, amp: -18, easeOut: "soft", easeBack: "cinematic" })
        ),
        y: sum(
          (ms) => loopBeat(ms, { at: 220, out: 640, hold: 380, back: 560, amp: -18, easeOut: "cinematic", easeBack: "cinematic" }),
          (ms) => loopBeat(ms, { at: 2580, out: 380, hold: 620, back: 1220, amp: -32, easeOut: "soft", easeBack: "cinematic" })
        ),
        rotate: (ms) => loopBeat(ms, { at: 2580, out: 380, hold: 620, back: 1220, amp: -6, easeOut: "soft", easeBack: "cinematic" }),
      },
      DURATION
    );

    ctx.track(
      "place-tick-right",
      {
        x: sum(
          (ms) => loopBeat(ms, { at: 260, out: 640, hold: 380, back: 560, amp: 8, easeOut: "cinematic", easeBack: "cinematic" }),
          (ms) => loopBeat(ms, { at: 2660, out: 380, hold: 600, back: 1200, amp: 14, easeOut: "soft", easeBack: "cinematic" })
        ),
        y: sum(
          (ms) => loopBeat(ms, { at: 260, out: 640, hold: 380, back: 560, amp: -20, easeOut: "cinematic", easeBack: "cinematic" }),
          (ms) => loopBeat(ms, { at: 2660, out: 380, hold: 600, back: 1200, amp: -28, easeOut: "soft", easeBack: "cinematic" })
        ),
        rotate: (ms) => loopBeat(ms, { at: 2660, out: 380, hold: 600, back: 1200, amp: 10, easeOut: "soft", easeBack: "cinematic" }),
      },
      DURATION
    );
  },
};
