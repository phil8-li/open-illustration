import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { followChain } from "../../../../animation/engine/cinema-fx.mjs";
import { clamp01, loopBeat, loopEnvelope } from "../../../../animation/engine/physics.mjs";

const DURATION = 4400;
const SVG_NS = "http://www.w3.org/2000/svg";
let maskUid = 0;

// Mechanical landmarks verified on sign-in-v3.svg (1448x1086):
// - Keyhole cylinder axis: KEYHOLE_PIVOT = [782, 500].
// - Key shaft centerline angle: SHAFT_ANGLE_DEG = +24.7 deg below horizontal.
// - Shackle collar hinge at padlock top bar: SHACKLE_PIVOT = [957, 434], rest right leg angle +20.9 deg CW.
const JOURNAL_PIVOT = [810, 590];
const PADLOCK_PIVOT = [820, 540];
const KEYHOLE_PIVOT = [782, 500];
const SHAFT_ANGLE_DEG = 24.7;
const SHAFT_RAD = (SHAFT_ANGLE_DEG * Math.PI) / 180;
const COS_SHAFT = Math.cos(SHAFT_RAD);
const SIN_SHAFT = Math.sin(SHAFT_RAD);
const SHACKLE_PIVOT = [957, 434];
const LEG_ALPHA0_RAD = (20.9 * Math.PI) / 180;

const KEY_SHAFT_OCCLUDER = [
  [590, 392],
  [772, 472],
  [758, 506],
  [576, 426],
];

function xformPt(pt, pivot, tx, ty, deg) {
  const rad = (deg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const lx = pt[0] - pivot[0];
  const ly = pt[1] - pivot[1];
  return [pivot[0] + tx + lx * c - ly * s, pivot[1] + ty + lx * s + ly * c];
}

function polyStr(pts) {
  return pts.map(([x, y]) => `${x},${y}`).join(" ");
}

/**
 * Aligns an actor's wrapPivot outer/inner <g> to the key shaft axis so local x runs straight
 * into the keyhole without scaling or skewing the hand.
 */
function alignActorToShaft(mover, pivot, angleDeg) {
  const outer = mover?.parentElement;
  const inner = mover?.firstElementChild;
  if (!outer?.setAttribute || !inner?.setAttribute) return;
  const [px, py] = pivot;
  outer.setAttribute("transform", `translate(${px}, ${py}) rotate(${angleDeg})`);
  inner.setAttribute("transform", `rotate(${-angleDeg}) translate(${-px}, ${-py})`);
}

/**
 * Theme-neutral occluder mask for padlock-left-wall in padlock-body local space.
 */
function attachWallShaftMask(stage) {
  const svg = stage?.svg;
  const doc = svg?.ownerDocument;
  const defs = svg?.querySelector?.("defs");
  const wallMover = stage?.actors?.get?.("padlock-left-wall");
  const wallOuter = wallMover?.parentElement;
  const wallParent = wallOuter?.parentElement;
  if (!doc?.createElementNS || !defs || !wallOuter || !wallParent) return null;

  const maskId = `oi-signin-wallmask-${++maskUid}`;
  const mask = doc.createElementNS(SVG_NS, "mask");
  mask.setAttribute("id", maskId);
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

  const [px, py] = KEYHOLE_PIVOT;
  const outer = doc.createElementNS(SVG_NS, "g");
  outer.setAttribute("transform", `translate(${px}, ${py}) rotate(${SHAFT_ANGLE_DEG})`);
  const mover = doc.createElementNS(SVG_NS, "g");
  const inner = doc.createElementNS(SVG_NS, "g");
  inner.setAttribute("transform", `rotate(${-SHAFT_ANGLE_DEG}) translate(${-px}, ${-py})`);

  const hole = doc.createElementNS(SVG_NS, "polygon");
  hole.setAttribute("points", polyStr(KEY_SHAFT_OCCLUDER));
  hole.setAttribute("fill", "#000000");

  inner.append(hole);
  mover.append(inner);
  outer.append(mover);
  mask.append(outer);
  defs.append(mask);

  const holder = doc.createElementNS(SVG_NS, "g");
  holder.setAttribute("mask", `url(#${maskId})`);
  wallParent.insertBefore(holder, wallOuter);
  holder.append(wallOuter);
  return mover;
}

export default {
  key: "ink/sign-in",
  style: "ink",
  name: "sign-in",
  id: "A09",
  title: "Unlock your work",
  src: "artwork/sign-in-v3.svg",
  format: "compact",
  rung: 2,
  rungWhy:
    "Drives steady wrist torque on the undeformed hand and key, a crisp damped release on the padlock shackle with rest-hidden leg continuations, and a quiet return while the bound journal stays still.",
  means:
    "A steady hand seats the skeleton key, applies calm wrist pressure against the padlock detent until the latch releases and the shackle rises cleanly to its stop, then eases both key and shackle back to rest.",
  says:
    "With steady wrist pressure and zero distortion, the hand turns the key until the padlock shackle lifts cleanly to a single damped stop while the journal stays still, then eases home.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the cuffed hand, skeleton key, padlock, and bound personal journal remain clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Skeleton key engaged in the padlock over the still bound journal at rest.",
    },
    {
      at: 420,
      label: "Steady torque — hand guides the key inward and applies measured wrist pressure.",
    },
    {
      at: 1620,
      label: "Latch release — brass body checks softly and the shackle rises cleanly to its open stop.",
    },
    {
      at: 2300,
      label: "Poised open hold — shackle rests cleanly at its stop while wrist tension eases.",
    },
    {
      at: 2800,
      label: "Calm return — shackle and key glide smoothly back to exact rest.",
    },
    {
      at: 4400,
      label: "Original padlock, shackle gap, key, hand, and still journal restored.",
    },
  ],
  rig: {
    basePivot: JOURNAL_PIVOT,
    actors: [
      { name: "click-tick-top", islands: [3], pivot: [1115, 180], layer: "front" },
      { name: "click-tick-mid", islands: [5], pivot: [1141, 246], layer: "front" },
      { name: "click-tick-low", islands: [4], pivot: [1117, 320], layer: "front" },
    ],
    cuts: [
      {
        name: "padlock-body",
        parent: "base",
        fromIsland: 0,
        polygon: [
          [694, 352],
          [982, 438],
          [1018, 496],
          [944, 650],
          [856, 722],
          [766, 728],
          [662, 656],
          [624, 558],
          [638, 476],
          [688, 504],
          [686, 550],
          [764, 552],
          [782, 502],
          [774, 464],
          [650, 410],
        ],
        baseExcludePolygon: [
          [692, 350],
          [984, 436],
          [1020, 496],
          [944, 650],
          [856, 722],
          [766, 728],
          [660, 656],
          [622, 558],
          [638, 476],
          [688, 504],
          [686, 550],
          [764, 552],
          [782, 502],
          [774, 464],
          [650, 410],
        ],
        includeIslands: [6, 7],
        pivot: PADLOCK_PIVOT,
        layer: "front",
      },
      {
        name: "shackle",
        parent: "padlock-body",
        fromIsland: 0,
        polygon: [
          [736, 108],
          [1062, 108],
          [1062, 344],
          [1022, 346],
          [1002, 396],
          [988, 430],
          [932, 412],
          [954, 346],
          [944, 336],
          [842, 336],
          [824, 346],
          [736, 348],
        ],
        baseExcludePolygon: [
          [734, 106],
          [1064, 106],
          [1064, 344],
          [1022, 346],
          [1002, 396],
          [988, 432],
          [930, 414],
          [954, 346],
          [944, 336],
          [842, 336],
          [824, 346],
          [734, 348],
        ],
        slotClip: [
          [640, 0],
          [1380, 0],
          [1380, 456],
          [992, 446],
          [924, 424],
          [640, 356],
        ],
        attachPaths: [
          { d: "M 940 384 L 868 572", strokeWidth: 19 },
          { d: "M 994 388 L 922 576", strokeWidth: 19 },
        ],
        includeIslands: [11, 12],
        pivot: SHACKLE_PIVOT,
        layer: "back",
      },
      {
        name: "hand-and-key",
        fromIsland: 0,
        polygon: [
          [140, 276],
          [662, 276],
          [662, 352],
          [650, 408],
          [654, 414],
          [774, 466],
          [780, 502],
          [762, 548],
          [688, 546],
          [692, 500],
          [640, 472],
          [570, 566],
          [400, 694],
          [140, 694],
        ],
        baseExcludePolygon: [
          [138, 274],
          [664, 274],
          [664, 352],
          [652, 408],
          [656, 414],
          [774, 466],
          [780, 502],
          [762, 548],
          [688, 546],
          [692, 500],
          [640, 472],
          [570, 566],
          [400, 696],
          [138, 696],
        ],
        includeIslands: [2],
        pivot: KEYHOLE_PIVOT,
        layer: "front",
      },
    ],
    extras: [
      {
        name: "padlock-left-wall",
        parent: "padlock-body",
        d: "M 668 398 Q 652 444 641 490",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: 19,
        strokeLinecap: "round",
        pivot: [653, 444],
        layer: "back",
      },
    ],
  },
  animate(stage, ctx) {
    restUncut(stage, ctx);
    const handMover = stage?.actors?.get?.("hand-and-key");
    alignActorToShaft(handMover, KEYHOLE_PIVOT, SHAFT_ANGLE_DEG);
    const wallMaskMover = attachWallShaftMask(stage);

    // Steady axial key insertion (+46u) & natural wrist torque; hand softens during F5-F6 living ma hold.
    const keySlide = flow([
      [0, 0],
      [260, 0],
      [1260, 46],
      [1860, 46],
      [2460, 44],
      [2980, 42],
      [3460, 12],
      [3820, 0],
      [DURATION, 0],
    ]);

    const wristRoll = flow([
      [0, 0],
      [300, 0],
      [1280, -2.4],
      [1760, -2.2],
      [2460, -1.6],
      [2980, -1.2],
      [3460, -0.3],
      [3820, 0],
      [DURATION, 0],
    ]);

    // Pronounced axial pronation/supination torque shear (±16u perp to shaft axis), softening gently in open ma.
    const wristTorque = flow([
      [0, 0],
      [280, 0],
      [1120, 16],
      [1620, 16],
      [2420, 12],
      [2980, 10],
      [3460, 2.5],
      [3820, 0],
      [DURATION, 0],
    ]);

    // Heavy journal (`base`) stays completely still on the table.
    // Padlock body twists/shudders under torque (-4.5 deg) then recoils cleanly (+5 deg) on latch pop.
    const lockClickDeg = flow([
      [0, 0],
      [360, 0],
      [1180, -4.5],
      [1520, -4.2],
      [1680, 5.0],
      [2120, 1.2],
      [2560, 0],
      [DURATION, 0],
    ]);
    const lockClickY = (ms) => loopBeat(ms, { at: 1520, out: 160, hold: 90, back: 480, amp: 5.5, easeOut: "soft", easeBack: "cinematic" });

    move(ctx, "padlock-body", { y: lockClickY, rotate: lockClickDeg });

    // Keep the key tip anchored inside KEYHOLE_PIVOT through padlock-body.
    const evalKeyholeLocalDelta = (ms) => {
      const pWorld = xformPt(KEYHOLE_PIVOT, PADLOCK_PIVOT, 0, lockClickY(ms), lockClickDeg(ms));
      const wx = pWorld[0] - KEYHOLE_PIVOT[0];
      const wy = pWorld[1] - KEYHOLE_PIVOT[1];
      return [wx * COS_SHAFT + wy * SIN_SHAFT, -wx * SIN_SHAFT + wy * COS_SHAFT];
    };

    move(ctx, "hand-and-key", {
      x: (ms) => keySlide(ms) + evalKeyholeLocalDelta(ms)[0],
      y: (ms) => evalKeyholeLocalDelta(ms)[1],
      rotate: wristRoll,
    });

    // Axial pronation/supination torque on hand/fingers (x: 380..620) + well-damped sleeve cuff lag.
    const [, cuffLag] = followChain(wristTorque, { joints: 2, lag: 56, freq: 2.3, zeta: 0.76, duration: DURATION, fade: 220 });
    bend(stage, ctx, "hand-and-key", [
      {
        amount: wristTorque,
        shape: (x, y) => {
          const hx = clamp01((x - 360) / 80) * clamp01((640 - x) / 80);
          if (hx <= 0) return [0, 0];
          const side = Math.max(-1, Math.min(1, (470 - y) / 95));
          const mag = hx * hx * side;
          return [mag * -SIN_SHAFT, mag * COS_SHAFT];
        },
      },
      {
        amount: cuffLag,
        shape: (x, y) => {
          const w = clamp01((410 - x) / 210);
          return w > 0 ? [w * w * ((y - 520) * 0.015), -w * w * 0.55] : [0, 0];
        },
      },
    ]);

    if (wallMaskMover) {
      move(ctx, wallMaskMover, {
        x: keySlide,
        rotate: wristRoll,
      });
    }

    move(ctx, "padlock-left-wall", {
      opacity: (ms) => loopEnvelope(ms, 220, 3800, 140, 180),
    });

    // NO downward compression at F2! Shackle stays cleanly 0 until latch pop, shoots HIGH (+82u, +14 deg), holds living ma (2300..2980 ms), returns smoothly by 3820 ms.
    const shackleTravel = flow([
      [0, 0],
      [1420, 0],
      [1680, 82],
      [2300, 80],
      [2980, 78],
      [3480, 22],
      [3820, 0],
      [DURATION, 0],
    ]);

    const shackleSwivel = flow([
      [0, 0],
      [1420, 0],
      [1680, 14.0],
      [2300, 13.6],
      [2980, 13.2],
      [3480, 3.6],
      [3820, 0],
      [DURATION, 0],
    ]);

    move(ctx, "shackle", {
      x: (ms) => {
        const d = shackleTravel(ms);
        const a = LEG_ALPHA0_RAD + (shackleSwivel(ms) * Math.PI) / 180;
        return d * Math.sin(a);
      },
      y: (ms) => {
        const d = shackleTravel(ms);
        const a = LEG_ALPHA0_RAD + (shackleSwivel(ms) * Math.PI) / 180;
        return -d * Math.cos(a);
      },
      rotate: shackleSwivel,
    });

    // One tight <=5u acoustic click pulse right on latch release (completed before 2200 ms).
    move(ctx, "click-tick-top", {
      x: (ms) => loopBeat(ms, { at: 1560, out: 130, hold: 80, back: 380, amp: 4.4, easeOut: "soft", easeBack: "cinematic" }),
      y: (ms) => loopBeat(ms, { at: 1560, out: 130, hold: 80, back: 380, amp: -2.6, easeOut: "soft", easeBack: "cinematic" }),
    });
    move(ctx, "click-tick-mid", {
      x: (ms) => loopBeat(ms, { at: 1600, out: 130, hold: 80, back: 380, amp: 4.8, easeOut: "soft", easeBack: "cinematic" }),
      y: (ms) => loopBeat(ms, { at: 1600, out: 130, hold: 80, back: 380, amp: -0.8, easeOut: "soft", easeBack: "cinematic" }),
    });
    move(ctx, "click-tick-low", {
      x: (ms) => loopBeat(ms, { at: 1640, out: 130, hold: 80, back: 380, amp: 4.0, easeOut: "soft", easeBack: "cinematic" }),
      y: (ms) => loopBeat(ms, { at: 1640, out: 130, hold: 80, back: 380, amp: 1.4, easeOut: "soft", easeBack: "cinematic" }),
    });
  },
};
