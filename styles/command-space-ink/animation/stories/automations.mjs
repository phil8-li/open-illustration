import { SPRINGS, arc, calmTurn, go, lunge, swing, paperDrag, keys, sum } from "../../../../animation/engine/physics.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";
const DURATION = 1600;

// Exact geometric center of the analog wall clock dial (#2/#3/#12..#21) and hands hub (#4).
const CLOCK_CENTER = [387, 374];
const NOTE_PIVOT = [835, 616];

let autoRigUid = 0;

// Static silhouette of the desk calendar easel & paper body so the wall clock's sweeping minute hand
// tucks naturally behind the desk calendar top edge without bleeding through in light or dark mode
// while leaving 100% of rest clock pixels untouched (0.00% rest delta).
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
// matching measured slopes (outer right wall dx/dy=+0.1775, inner right wall dx/dy=+0.170, horizontal
// bars dy/dx=-0.049). Faded cleanly in as the hand launches so t=0ms/8% has 0.00% delta and 25%..96%
// reveals an unbroken, complete desk calendar.
const CALENDAR_CONTINUATIONS = [
  // Top-right outer calendar rim matching island #1's measured top bar weight (15u) from ring #4 to corner
  { d: "M 790 474 L 978 472", width: 15 },
  // Upper-right outer calendar wall matching island #1's right wall weight (21u) & slope (dx/dy=+0.1775)
  { d: "M 978 472 L 1006 638", width: 21 },
  // Top inner horizontal grid bar continuing from (678, 560) to the top-right inner corner (944, 547)
  { d: "M 678 560 L 944 547", width: 11 },
  // Upper-right inner grid wall from (944, 547) through Row 1 (960, 646) into existing stub at (973, 726)
  { d: "M 944 547 L 973 726", width: 11 },
  // Row 1 middle-upper horizontal divider continuing cleanly behind the sticky note to the right inner grid wall
  { d: "M 724 656 L 960 644", width: 11 },
  // Column 2 vertical divider connecting top grid bar through Row 1 down to existing lower stroke at (738, 725)
  { d: "M 712 558 L 738 725", width: 11 },
  // Column 3 vertical divider continuing cleanly from top inner grid bar (838, 552) down to (863, 726)
  { d: "M 838 552 L 863 726", width: 11 },
];

/** Attach a static calendar-body mask to backLayer so the sweeping clock hand passes cleanly behind the calendar. */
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

/** Append hidden calendar continuations into base and attach a moving note occlusion mask to baseLayer. */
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
    "All moving elements exist in the brush-pen artwork: the analog clock dial with hierarchically mounted minute, hour, and second hands, the cuffed hand placing the bold checked sticky note, and the emphasis ticks above the calendar. No added marks are needed.",
  means:
    "Desk calendar beside an analog wall clock with a cuffed hand placing a checked sticky note: the clock sweeps forward with mechanical escapement settle, then the hand arcs the checked note onto the calendar date with a tactile press cushion.",
  says:
    "Analog clock case gives a subtle chime pulse while its minute hand sweeps decisively +120° clockwise with mechanical escapement settle and hour hand tracks +20°, then the cuffed hand sweeps along a graceful downward curved arc placing the bold checked sticky note onto the calendar date with a tactile press-and-settle cushion as emphasis ticks pop sequentially.",
  trigger: "hover",
  holds: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the analog wall clock, desk calendar grid, and checked sticky note stay clear with motion off.",
  beats: [
    { at: 0, label: "Analog clock minute hand sweeps decisively +120° clockwise with mechanical escapement tick-settle while hour hand tracks +20° and clock case gives a subtle chime pulse (L-40)" },
    { at: 220, label: "Cuffed hand sweeps along a graceful downward curved arc placing the bold checked sticky note squarely onto the calendar date with a tactile press-and-settle cushion (L-52)" },
    { at: 790, label: "Bold emphasis ticks above the calendar pop sequentially outward right as the note presses cleanly onto the date" },
  ],
  rig: {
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
        // Carves the complete cuffed hand (including its left thumb contour at x=812..865) + bold
        // checked sticky note cleanly out of island #0, separating along the sticky note's left wall
        // and bottom wall so stationary calendar grid lines stay intact with zero orphaned thumb arc.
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

    // Beat 1 (0ms..680ms, L-40): Analog clock case gives a subtle tactile chime pulse while its
    // skeletal child hands sweep clockwise around CLOCK_CENTER with crisp mechanical escapement settle!
    ctx.track(
      "clock-dial",
      {
        y: lunge(-14, { at: 0, out: 170, hold: 85, spring: SPRINGS.home, ease: "out", backWithin: 460 }),
        rotate: swing({ peak: -4.2, period: 340, decay: 0.42, cycles: 2.0, at: 0 }),
      },
      DURATION
    );

    ctx.track(
      "clock-minute",
      {
        rotate: sum(
          calmTurn(120, 560, 0),
          swing({ peak: 4.8, period: 155, decay: 0.34, cycles: 1.75, at: 530 })
        ),
      },
      DURATION
    );

    ctx.track(
      "clock-hour",
      {
        rotate: sum(
          calmTurn(20, 590, 12),
          swing({ peak: 1.4, period: 165, decay: 0.34, cycles: 1.5, at: 560 })
        ),
      },
      DURATION
    );

    ctx.track(
      "clock-second",
      {
        rotate: sum(
          calmTurn(160, 595, 0),
          swing({ peak: 6.0, period: 150, decay: 0.36, cycles: 2.0, at: 560 })
        ),
      },
      DURATION
    );

    // Beat 2 (220ms..1360ms, L-52): Cuffed hand sweeps along a graceful downward curved arc()
    // placing the bold checked sticky note squarely onto the calendar date cell, followed by a
    // tactile press-and-settle cushion + delicate paper corner settle.
    const placeArc = arc(-132, 74, { bow: 18, at: 220, dur: 620, ease: "soft" });
    const handTracks = {
      x: placeArc.x,
      y: sum(
        placeArc.y,
        lunge(16, { at: 790, out: 115, hold: 35, spring: SPRINGS.tactile, ease: "out", backWithin: 360 })
      ),
      rotate: paperDrag(8.2, {
        dragDeg: -4.4,
        at: 220,
        dur: 1140,
        spring: SPRINGS.gentle,
        flutterAmp: 1.7,
        flutterPeriod: 370,
      }),
    };

    ctx.track("hand-and-note", handTracks, DURATION);
    if (occMover) ctx.track(occMover, handTracks, DURATION);
    if (extGroup) {
      ctx.track(
        extGroup,
        { opacity: keys([[0, 0], [210, 0], [320, 1], [DURATION, 1]], "out") },
        DURATION
      );
    }

    // Beat 3 (240ms early clearance rise -> 790ms..1460ms sequential pop): Bold emphasis ticks
    // buoy gently upward ahead of the sweeping cuffed hand (keeping >= 28u clearance across the
    // full arc), then pop crisply outward in sequence as the sticky note presses onto the date.
    const tickLeftArc = arc(-38, -22, { bow: 12, at: 790, dur: 440, spring: SPRINGS.brisk, within: 520 });
    ctx.track(
      "place-tick-left",
      {
        x: sum(go(-12, { at: 260, dur: 340, ease: "out" }), tickLeftArc.x),
        y: sum(go(-12, { at: 260, dur: 340, ease: "out" }), tickLeftArc.y),
        rotate: sum(
          go(-4, { at: 260, dur: 340, ease: "out" }),
          go(-14, { at: 790, spring: SPRINGS.brisk, within: 520 })
        ),
        opacity: keys([[0, 1], [770, 1], [806, 0.78], [910, 1], [DURATION, 1]], "out"),
      },
      DURATION
    );

    const tickMidArc = arc(-22, -32, { bow: 12, at: 860, dur: 440, spring: SPRINGS.brisk, within: 520 });
    ctx.track(
      "place-tick-mid",
      {
        x: sum(go(-10, { at: 250, dur: 320, ease: "out" }), tickMidArc.x),
        y: sum(go(-26, { at: 250, dur: 320, ease: "out" }), tickMidArc.y),
        rotate: sum(
          go(-3, { at: 250, dur: 320, ease: "out" }),
          go(-7, { at: 860, spring: SPRINGS.brisk, within: 520 })
        ),
        opacity: keys([[0, 1], [840, 1], [876, 0.76], [980, 1], [DURATION, 1]], "out"),
      },
      DURATION
    );

    const tickRightArc = arc(12, -30, { bow: 10, at: 930, dur: 420, spring: SPRINGS.brisk, within: 500 });
    ctx.track(
      "place-tick-right",
      {
        x: sum(go(6, { at: 240, dur: 300, ease: "out" }), tickRightArc.x),
        y: sum(go(-34, { at: 240, dur: 300, ease: "out" }), tickRightArc.y),
        rotate: sum(
          go(4, { at: 240, dur: 300, ease: "out" }),
          go(12, { at: 930, spring: SPRINGS.brisk, within: 500 })
        ),
        opacity: keys([[0, 1], [910, 1], [946, 0.76], [1050, 1], [DURATION, 1]], "out"),
      },
      DURATION
    );
  },
};
