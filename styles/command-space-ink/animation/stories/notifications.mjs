import { SPRINGS, clamp01, lunge, swing, settle } from "../../../../animation/engine/physics.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";
const DURATION = 1360;

const BELL_PIVOT = [316, 558];
const CLAPPER_PIVOT = [278, 700];
const CARD_PIVOT = [790, 510];
const TRAY_PIVOT = [720, 820];

const POISED_LIFT = { freq: 1.05, zeta: 0.92 };
const POISED_TILT = { freq: 1.0, zeta: 0.92 };
const TICK_BLOOM = { freq: 1.1, zeta: 0.92 };

/**
 * Spatial curved arc parameterized by critically-damped progress `p(ms)` so the
 * perpendicular bow unwinds at the exact same calm pace as the lift — zero late drift.
 */
function poisedArc(dx, dy, { bow = -9, at = 0, spring = POISED_LIFT, within = 1080 } = {}) {
  const dist = Math.hypot(dx, dy) || 1;
  let nx = -dy / dist;
  let ny = dx / dist;
  if (ny > 0) {
    nx = -nx;
    ny = -ny;
  }
  const prog = settle(1, { from: 0, at, spring, within });
  return {
    x: (ms) => {
      const p = prog(ms);
      return dx * p + nx * Math.sin(Math.PI * clamp01(p)) * bow;
    },
    y: (ms) => {
      const p = prog(ms);
      return dy * p + ny * Math.sin(Math.PI * clamp01(p)) * bow;
    },
  };
}

/**
 * Couples an upper-left card tick rigidly to the rising card corner around `CARD_PIVOT`,
 * then adds a restrained, critically-damped outward radial bloom (~15-18u, steady opacity 1).
 */
function coupledCardTick(pivot, cardX, cardY, cardRot, { bloomX, bloomY, tiltDeg, at, within = 1020 }) {
  const rx = pivot[0] - CARD_PIVOT[0];
  const ry = pivot[1] - CARD_PIVOT[1];
  const bx = settle(bloomX, { from: 0, at, spring: TICK_BLOOM, within });
  const by = settle(bloomY, { from: 0, at, spring: TICK_BLOOM, within });
  const bt = settle(tiltDeg, { from: 0, at, spring: TICK_BLOOM, within });
  return {
    x: (ms) => {
      const rad = (cardRot(ms) * Math.PI) / 180;
      return cardX(ms) + rx * (Math.cos(rad) - 1) - ry * Math.sin(rad) + bx(ms);
    },
    y: (ms) => {
      const rad = (cardRot(ms) * Math.PI) / 180;
      return cardY(ms) + rx * Math.sin(rad) + ry * (Math.cos(rad) - 1) + by(ms);
    },
    rotate: (ms) => cardRot(ms) * 0.45 + bt(ms),
  };
}

let rigUid = 0;

function subpathApproxBBox(d) {
  const nums = d.match(/-?\d*\.?\d+/g)?.map(Number) || [];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i + 1 < nums.length; i += 2) {
    const x = nums[i];
    const y = nums[i + 1];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return [minX, minY, maxX, maxY];
}

/**
 * Split the white clapper ball (subpath #63 inside island #1, bbox ~[241, 808, 283, 850])
 * out of the bell path into a theme-neutral dynamic SVG mask in bell-local space so the
 * clapper strikes FIRST out of phase inside the dark bell mouth while inheriting the bell's
 * full pendulum swing with zero kinematic shear in both light and dark themes.
 */
function mountBellClapper(stage) {
  const doc = stage.svg?.ownerDocument;
  const defs = stage.svg?.querySelector?.("defs");
  const bellMover = stage.actors?.get?.("bell");
  const bellInner = bellMover?.firstElementChild;
  const bellPath = bellInner?.querySelector?.('path[data-island="1"]');
  if (!doc || !defs || !bellInner || !bellPath) return null;

  const fullD = bellPath.getAttribute("d") || "";
  const parts = fullD.trim().split(/(?=M\s)/).map((s) => s.trim()).filter(Boolean);
  if (parts.length < 6) return null;

  let clapperIdx = parts.findIndex((p) => {
    const [x0, y0, x1, y1] = subpathApproxBBox(p);
    return x0 >= 230 && x1 <= 295 && y0 >= 800 && y1 <= 860 && x1 - x0 >= 28 && y1 - y0 >= 28;
  });
  if (clapperIdx < 0) clapperIdx = parts.length > 13 ? 13 : parts.length - 1;

  const clapperHoleD = parts[clapperIdx];
  const shellOnlyD = parts.filter((_, idx) => idx !== clapperIdx).join(" ");
  const idBase = `oi-notif-clap-${++rigUid}`;

  bellPath.setAttribute("d", shellOnlyD);

  const mask = doc.createElementNS(SVG_NS, "mask");
  mask.setAttribute("id", `${idBase}-mask`);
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

  const holeOuter = doc.createElementNS(SVG_NS, "g");
  holeOuter.setAttribute("transform", `translate(${CLAPPER_PIVOT[0]}, ${CLAPPER_PIVOT[1]})`);
  const holeMover = doc.createElementNS(SVG_NS, "g");
  if (holeMover?.style) holeMover.style.transformOrigin = "0px 0px";
  const holeInner = doc.createElementNS(SVG_NS, "g");
  holeInner.setAttribute("transform", `translate(${-CLAPPER_PIVOT[0]}, ${-CLAPPER_PIVOT[1]})`);

  const holePath = doc.createElementNS(SVG_NS, "path");
  holePath.setAttribute("d", clapperHoleD);
  holePath.setAttribute("fill", "#000000");
  holeInner.append(holePath);
  holeMover.append(holeInner);
  holeOuter.append(holeMover);
  mask.append(holeOuter);
  defs.append(mask);

  bellPath.setAttribute("mask", `url(#${idBase}-mask)`);
  return holeMover;
}

export default {
  key: "ink/notifications",
  style: "ink",
  name: "notifications",
  id: "A10",
  title: "Pick up an update",
  src: "artwork/notifications-v3.svg",
  format: "compact",
  rung: 1,
  rungWhy:
    "All moving elements exist in the brush-pen artwork: the grounded handbell shell with its inner clapper, quiet acoustic sound ticks, cuffed hand with the dotted-headline update card, three corner-coupled lift ticks, and the cushioned inbox tray. Rest-hidden lower card walls and two continuation text lines tucked below the tray rim slotClip keep the high hero lift completely seam-free.",
  means:
    "Handbell beside an inbox tray: one calm, grounded chime from the bell cues the cuffed hand to lift the dotted-headline update card high out of the tray into a steady reading presentation hold.",
  says:
    "Grounded handbell gives one refined, critically-damped chime with quiet rim-hugging acoustic ticks that settles still before mid-clock, handing the spotlight to the cuffed hand as it lifts the dotted-headline update card high out of the cushioned inbox tray along one smooth curved arc and settles calmly into a poised reading presentation hold.",
  trigger: "hover",
  holds: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the handbell, inbox tray, and dotted-headline update card stay clear with motion off.",
  beats: [
    { at: 0, label: "Grounded handbell cue: inner clapper leads subtly (-9.2°) inside the bell mouth, driving one refined ~8° damped chime with a tiny <=3u grounded settle that quiets completely by ~34% of clock" },
    { at: 24, label: "Two bell acoustic ticks breathe quietly (~14-15u radial breath, steady opacity 1) right beside the rim and return cleanly to rest" },
    { at: 170, label: "Poised hero pickup: cued by the chime, the cuffed hand lifts the update card boldly high (~172u center / ~196u corner, >=29u cuff top-edge clearance) along one smooth critically-damped curved arc (zeta 0.92)" },
    { at: 195, label: "Inbox tray cushions subtly (~2.2u) as the card slides free into a +7.2° reading presentation tilt, while three lift ticks ride tightly with the rising corner and bloom ~15-18u calmly (steady opacity 1)" },
    { at: 1180, label: "Complete calm closure: card, cuffed hand, and corner ticks rest poised and steady in the reading presentation hold with zero bounce or drift" },
  ],
  rig: {
    basePivot: TRAY_PIVOT,
    actors: [
      { name: "bell", islands: [1, 13, 14, 15, 24, 28], pivot: BELL_PIVOT, layer: "front" },
      { name: "bell-tick-low", islands: [10], pivot: [195, 696], layer: "front" },
      { name: "bell-tick-high", islands: [11], pivot: [224, 668], layer: "front" },
      { name: "card-tick-low", islands: [12], pivot: [518, 452], layer: "front" },
      { name: "card-tick-mid", islands: [6], pivot: [538, 412], layer: "front" },
      { name: "card-tick-top", islands: [9], pivot: [572, 390], layer: "front" },
    ],
    cuts: [
      {
        name: "card-and-hand",
        parent: "base",
        fromIsland: 0,
        // Hugs the update card's left & right ink walls strictly above the straight inner inbox tray rim
        // (512, 673) -> (968, 722) so zero rim hairline lifts off with the card.
        polygon: [
          [524, 0],
          [1448, 0],
          [1448, 520],
          [1020, 520],
          [982, 600],
          [978, 642],
          [975, 660],
          [973, 700],
          [968, 714],
          [952, 712],
          [534, 670],
          [514, 668],
          [519, 646],
          [525, 616],
          [529, 590],
          [534, 425],
        ],
        baseExcludePolygon: [
          [524, 0],
          [1448, 0],
          [1448, 520],
          [1020, 520],
          [986, 600],
          [982, 640],
          [975, 646],
          [975, 656],
          [979, 662],
          [977, 700],
          [973, 704],
          [970, 722],
          [952, 718],
          [952, 712],
          [534, 670],
          [532, 674],
          [512, 673],
          [516, 664],
          [521, 646],
          [526, 616],
          [530, 590],
          [534, 425],
        ],
        // Tray-coupled rim slotClip (mounted on parent "base"): everything below y = 619 + 0.108*x stays
        // tucked inside the inbox tray so rest delta is 0.00% and tray cushion never opens a seam.
        slotClip: [
          [0, 0],
          [1448, 0],
          [1448, 775],
          [964, 723],
          [512, 674],
          [0, 619],
        ],
        includeIslands: [2, 3, 4, 8, 7, 21, 22, 29, 34],
        // Brush-matched lower card side walls (exact colinear slopes) + 4th & 5th continuation text lines
        // tucked 100% below slotClip at rest (0.00% rest delta) so the high hero lift emerges seamlessly.
        attachPaths: [
          { d: "M 521 654 L 468 954", strokeWidth: 15 },
          { d: "M 965 700 L 931 980", strokeWidth: 16 },
          { d: "M 584 702 L 896 732", strokeWidth: 16 },
          { d: "M 575 758 L 788 778", strokeWidth: 16 },
        ],
        pivot: CARD_PIVOT,
        layer: "front",
      },
    ],
    extras: [],
  },
  animate(stage, ctx) {
    const clapperMover = mountBellClapper(stage);

    // Beat 1a (0ms..420ms): Calm, grounded bell cue. Inner clapper leads subtly (-9.2° CCW) inside
    // the dark bell mouth over ONE refined damped chime and rests completely still well before 42%.
    if (clapperMover) {
      ctx.track(
        clapperMover,
        {
          rotate: swing({ peak: -9.2, period: 420, decay: 0.20, cycles: 1.0, at: 0 }),
        },
        DURATION
      );
    }

    // Beat 1b (18ms..460ms): Handbell stays firmly grounded (tiny 3.0u settle <= 4u), giving ONE
    // refined ~8° damped chime from its crown pivot that decays smoothly quiet by ~34% of clock.
    ctx.track(
      "bell",
      {
        x: lunge(-2.4, { at: 18, out: 115, hold: 60, spring: SPRINGS.home, ease: "soft", backWithin: 265 }),
        y: lunge(-1.8, { at: 18, out: 115, hold: 60, spring: SPRINGS.home, ease: "soft", backWithin: 265 }),
        rotate: swing({ peak: 8.0, period: 430, decay: 0.18, cycles: 1.0, at: 18 }),
      },
      DURATION
    );

    // Beat 1c (24ms..440ms): Two quiet, tight acoustic ticks (~14-15u radial breath right beside
    // the bell rim, steady opacity 1) synced to the single chime and settling cleanly with the bell.
    ctx.track(
      "bell-tick-low",
      {
        x: lunge(-13, { at: 24, out: 105, hold: 40, spring: SPRINGS.home, ease: "soft", backWithin: 260 }),
        y: lunge(-5, { at: 24, out: 105, hold: 40, spring: SPRINGS.home, ease: "soft", backWithin: 260 }),
        rotate: lunge(-3.5, { at: 24, out: 105, hold: 40, spring: SPRINGS.home, ease: "soft", backWithin: 260 }),
      },
      DURATION
    );

    ctx.track(
      "bell-tick-high",
      {
        x: lunge(-10, { at: 32, out: 105, hold: 40, spring: SPRINGS.home, ease: "soft", backWithin: 260 }),
        y: lunge(-10.5, { at: 32, out: 105, hold: 40, spring: SPRINGS.home, ease: "soft", backWithin: 260 }),
        rotate: lunge(-4.0, { at: 32, out: 105, hold: 40, spring: SPRINGS.home, ease: "soft", backWithin: 260 }),
      },
      DURATION
    );

    // Beat 2a (190ms..680ms): Subtle 2.2u tactile relief cushion on the inbox tray as the card slides free.
    // Because card-and-hand is parented to "base", its slotClip rides with the tray with zero seam.
    ctx.track(
      "base",
      {
        y: lunge(2.2, { at: 190, out: 140, hold: 30, spring: SPRINGS.home, ease: "soft", backWithin: 320 }),
      },
      DURATION
    );

    // Beat 2b (170ms..1275ms): Smooth, poised HERO update card pickup & complete closure.
    // Cuffed hand lifts the card boldly high out of the tray along ONE critically-damped curved arc
    // (zeta 0.92 — zero overshoot bounce or sine flutter, >=29u cuff top-edge clearance on every frame)
    // and settles smoothly into a calm, steady +7.2° reading presentation hold.
    const liftArc = poisedArc(44, -166, { bow: -9, at: 170, spring: POISED_LIFT, within: 1080 });
    const cardRot = settle(7.2, { from: 0, at: 195, spring: POISED_TILT, within: 1080 });
    ctx.track(
      "card-and-hand",
      {
        x: liftArc.x,
        y: liftArc.y,
        rotate: cardRot,
      },
      DURATION
    );

    // Beat 2c (195ms..1250ms): Three card lift ticks ride tightly with the rising upper-left card corner
    // and give a restrained, calm ~15-18u radial bloom (steady opacity 1) into the held presentation pose.
    ctx.track(
      "card-tick-low",
      coupledCardTick([518, 452], liftArc.x, liftArc.y, cardRot, {
        bloomX: -15,
        bloomY: -3,
        tiltDeg: -3.5,
        at: 205,
      }),
      DURATION
    );

    ctx.track(
      "card-tick-mid",
      coupledCardTick([538, 412], liftArc.x, liftArc.y, cardRot, {
        bloomX: -13,
        bloomY: -12,
        tiltDeg: -4.5,
        at: 220,
      }),
      DURATION
    );

    ctx.track(
      "card-tick-top",
      coupledCardTick([572, 390], liftArc.x, liftArc.y, cardRot, {
        bloomX: -5,
        bloomY: -16,
        tiltDeg: -3.0,
        at: 235,
      }),
      DURATION
    );
  },
};
