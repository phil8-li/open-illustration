import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { followChain, mountContactShadow, particles } from "../../../../animation/engine/cinema-fx.mjs";
import { clamp01, loopBeat, loopEnvelope, loopPendulum, sum } from "../../../../animation/engine/physics.mjs";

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
 * into the keyhole and local scaleY foreshortens perpendicular to the shaft axis.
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
    "Drives a tactile 3-act unlocking performance on existing ink actors with cuff cloth drag, rest-hidden shackle-leg and padlock-wall continuations, plus temporary monochrome spark marks at the latch release and grounded ink contact strokes beneath the journal.",
  means:
    "A confident hand tests the engaged skeleton key against a stubborn spring detent, backs off to coil its wrist, drives the key axially through resistance until the latch snaps free with a tiny spark and popping shackle, then recoils in relief before easing smoothly to rest.",
  says:
    "Hand tests the key against a stubborn detent, coils its wrist into full axial torque, and snaps the padlock latch free with a crisp mechanical spark and popping shackle before settling smoothly back to rest.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the cuffed hand, skeleton key, padlock, and bound personal journal remain clear with motion off.",
  beats: [
    {
      at: 0,
      label: "On the threshold — skeleton key engaged, padlock seated on the bound journal at exact rest.",
    },
    {
      at: 520,
      label: "Tentative test — hand takes up keyway slack and tries a casual twist, meeting stubborn spring resistance.",
    },
    {
      at: 1180,
      label: "Coil & regroup — shackle compresses along its guide while the wrist winds back into a deep anticipation curve.",
    },
    {
      at: 1740,
      label: "Full torque — sleeve cuff bunches behind the forearm as the key bow foreshortens deeply into the cylinder.",
    },
    {
      at: 1980,
      label: "SNAP! — latch breaks free with a crisp mechanical spark, rocking the brass body and popping the shackle to its open stop.",
    },
    {
      at: 2820,
      label: "Relieved recoil — grip loosens as the shackle finishes a metallic rebound and the cuff settles late.",
    },
    {
      at: 4400,
      label: "Original open-shackle gap, key, cuffed hand, journal, and three release rays restored in exact stillness.",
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

    // -------------------------------------------------------------------------
    // Act I (0..1360 ms): Test keyway play -> hit stubborn detent -> back off & coil.
    // Act II (1360..2480 ms): Deep axial torque -> explosive 1980 ms SNAP & overshoot.
    // Act III (2480..4220 ms): Relieved recoil & smooth spring return to exact rest.
    // -------------------------------------------------------------------------
    const keySlide = flow([
      [0, 0],
      [480, 22],
      [880, 26],
      [1260, 14],
      [1760, 40],
      [1970, 42],
      [2120, 48],
      [2560, 34],
      [3380, 12],
      [4200, 0],
      [DURATION, 0],
    ]);

    // Axial 3D key-bow rotation: first casual attempt stalls at 0.44, coils back to -0.18,
    // drives hard to 0.88 resistance catch, then snaps cleanly through 1.0 overshoot!
    const twistDrive = flow([
      [0, 0],
      [460, 0.36],
      [820, 0.44],
      [1220, -0.18],
      [1740, 0.82],
      [1910, 0.86],
      [2040, 1.12],
      [2340, 0.86],
      [2960, 0.42],
      [3680, 0.1],
      [4180, 0],
      [DURATION, 0],
    ]);

    // Pronounced wrist roll: tentative test (-4.2 deg), deep anticipation coil (+10.0 deg),
    // strained drive (-9.8 deg), sharp release overshoot (-13.6 deg -> recoil -4.6 deg).
    const wristRoll = flow([
      [0, 0],
      [460, -4.4],
      [820, -5.0],
      [1240, 10.0],
      [1740, -9.6],
      [1920, -10.2],
      [2050, -13.6],
      [2320, -4.6],
      [2880, -5.8],
      [3620, -1.6],
      [4200, 0],
      [DURATION, 0],
    ]);

    const keyForeshorten = (ms) => 1 - 0.2 * Math.max(0, twistDrive(ms));
    const keySkew = (ms) => -5.8 * twistDrive(ms);

    // Journal stays heavy and grounded, taking a crisp 3.4u cushion on the 1980ms lock impact.
    const journalSettleDeg = sum(
      (ms) => loopBeat(ms, { at: 1380, out: 480, hold: 120, back: 240, amp: 0.9, easeOut: "cinematic", easeBack: "cinematic" }),
      (ms) => loopPendulum(ms, { peak: -1.4, period: 360, decay: 0.25, at: 1980, dur: 960 })
    );
    const journalSettleY = sum(
      (ms) => loopBeat(ms, { at: 1380, out: 480, hold: 120, back: 240, amp: 2.2, easeOut: "cinematic", easeBack: "cinematic" }),
      (ms) => loopBeat(ms, { at: 1970, out: 120, hold: 60, back: 560, amp: 4.5, easeOut: "soft", easeBack: "cinematic" })
    );

    // Padlock body stays rigid brass: loads against torque (+2.8 deg), then rocks violently (-6.4 deg) on SNAP.
    const lockPreLoad = flow([
      [0, 0],
      [480, 1.1],
      [860, 1.5],
      [1240, -0.6],
      [1820, 2.9],
      [1960, 3.1],
      [2040, 0],
      [DURATION, 0],
    ]);
    const lockClickDeg = sum(
      lockPreLoad,
      (ms) => loopPendulum(ms, { peak: -6.4, period: 280, decay: 0.28, at: 1970, dur: 1120 })
    );
    const lockClickY = sum(
      (ms) => loopBeat(ms, { at: 320, out: 560, hold: 880, back: 240, amp: 3.0, easeOut: "cinematic", easeBack: "cinematic" }),
      (ms) => loopPendulum(ms, { peak: 7.5, period: 270, decay: 0.26, at: 1970, dur: 1020 })
    );

    move(ctx, "base", { y: journalSettleY, rotate: journalSettleDeg });
    move(ctx, "padlock-body", { y: lockClickY, rotate: lockClickDeg });

    // Keep the key tip anchored inside KEYHOLE_PIVOT through base -> padlock-body.
    const evalKeyholeLocalDelta = (ms) => {
      const pAfterLock = xformPt(KEYHOLE_PIVOT, PADLOCK_PIVOT, 0, lockClickY(ms), lockClickDeg(ms));
      const pWorld = xformPt(pAfterLock, JOURNAL_PIVOT, 0, journalSettleY(ms), journalSettleDeg(ms));
      const wx = pWorld[0] - KEYHOLE_PIVOT[0];
      const wy = pWorld[1] - KEYHOLE_PIVOT[1];
      return [wx * COS_SHAFT + wy * SIN_SHAFT, -wx * SIN_SHAFT + wy * COS_SHAFT];
    };

    move(ctx, "hand-and-key", {
      x: (ms) => keySlide(ms) + evalKeyholeLocalDelta(ms)[0],
      y: (ms) => evalKeyholeLocalDelta(ms)[1],
      rotate: wristRoll,
      scaleY: keyForeshorten,
      skewX: keySkew,
    });

    // Lagging cuff & forearm cloth drag (rigid key x > 440 stays 100% undeformed).
    const [, cuffLag] = followChain(wristRoll, { joints: 2, lag: 52, freq: 2.8, zeta: 0.44, duration: DURATION, fade: 220 });
    bend(stage, ctx, "hand-and-key", [
      {
        amount: cuffLag,
        shape: (x, y) => {
          const w = clamp01((410 - x) / 210);
          return w > 0 ? [w * w * ((y - 520) * 0.045), -w * w * 2.1] : [0, 0];
        },
      },
    ]);

    if (wallMaskMover) {
      move(ctx, wallMaskMover, {
        x: keySlide,
        rotate: wristRoll,
        scaleY: keyForeshorten,
        skewX: keySkew,
      });
    }

    move(ctx, "padlock-left-wall", {
      opacity: (ms) => loopEnvelope(ms, 20, 4220, 120, 160),
    });

    // Shackle compresses visibly (-22u) under spring preload, then POPS explosively (+64u) on SNAP!
    const shackleTravel = sum(
      flow([
        [0, 0],
        [480, -8],
        [860, -14],
        [1240, -6],
        [1760, -21],
        [1950, -23],
        [2110, 64],
        [2320, 52],
        [2540, 58],
        [2920, 54],
        [3560, 18],
        [4180, 0],
        [DURATION, 0],
      ]),
      (ms) => loopPendulum(ms, { peak: 6.0, period: 300, decay: 0.3, at: 2100, dur: 1080 })
    );

    const shackleSwivel = flow([
      [0, 0],
      [860, -1.6],
      [1960, -2.2],
      [2260, 11.5],
      [2560, 7.2],
      [2920, 8.4],
      [3640, 2.2],
      [4200, 0],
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

    // Existing release rays pull tight during preload, then flare sharply on the 1980ms SNAP.
    const rayTrack = ({ antX, antY, flareX, flareY, rot, at, backLag }) => ({
      x: sum(
        (ms) => loopBeat(ms, { at: 320, out: 580, hold: 880, back: 200, amp: antX, easeOut: "cinematic", easeBack: "cinematic" }),
        (ms) => loopBeat(ms, { at, out: 170, hold: 540, back: 1080 + backLag, amp: flareX, easeOut: "soft", easeBack: "cinematic" })
      ),
      y: sum(
        (ms) => loopBeat(ms, { at: 320, out: 580, hold: 880, back: 200, amp: antY, easeOut: "cinematic", easeBack: "cinematic" }),
        (ms) => loopBeat(ms, { at, out: 170, hold: 540, back: 1080 + backLag, amp: flareY, easeOut: "soft", easeBack: "cinematic" })
      ),
      rotate: (ms) =>
        loopBeat(ms, { at, out: 170, hold: 540, back: 1080 + backLag, amp: rot, easeOut: "soft", easeBack: "cinematic" }),
    });

    move(ctx, "click-tick-top", rayTrack({ antX: -12, antY: 8, flareX: 44, flareY: -26, rot: -9.5, at: 1975, backLag: 130 }));
    move(ctx, "click-tick-mid", rayTrack({ antX: -14, antY: 2, flareX: 48, flareY: -8, rot: 3.5, at: 2025, backLag: 65 }));
    move(ctx, "click-tick-low", rayTrack({ antX: -12, antY: -4, flareX: 38, flareY: 10, rot: 9.0, at: 2075, backLag: 0 }));

    // Living ink accents: crisp mechanical spark burst in the open shackle gap + grounded journal shadow.
    if (stage.svg?.ownerDocument) {
      particles(stage, ctx, {
        preset: "spark",
        origin: [852, 355],
        spread: [46, 34],
        count: 7,
        birth: 1975,
        life: 520,
        duration: DURATION,
        seed: 9,
      });
      mountContactShadow(stage, ctx, {
        at: [795, 964],
        width: 260,
        strokes: 2,
        lift: (ms) => clamp01(-lockClickY(ms) / 14),
        travel: (ms) => -lockClickDeg(ms) * 1.4,
        show: (ms) => loopEnvelope(ms, 180, 4160, 260, 320) * 0.72,
        duration: DURATION,
      });
    }
  },
};
