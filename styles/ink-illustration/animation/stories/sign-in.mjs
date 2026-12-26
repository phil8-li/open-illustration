import {
  EASES,
  clamp01,
  keys,
  loopBeat,
  loopEnvelope,
  loopPendulum,
  smoother,
  sum,
} from "../../../../animation/engine/physics.mjs";

const DURATION = 4400;
const SVG_NS = "http://www.w3.org/2000/svg";
let maskUid = 0;

// Exact mechanical geometry verified on sign-in-v3.svg (1448x1086):
// - Keyhole cylinder axis: KEYHOLE_PIVOT = [782, 500].
// - Key shaft centerline angle: SHAFT_ANGLE_DEG = +24.7 deg below horizontal (from island #2 [632,431]->[732,477],
//   unit vector ux = 0.9085, uy = 0.4179). Aligning hand-and-key's local pivot frame to SHAFT_ANGLE_DEG lets
//   axial travel run strictly along local x and 3D bow rotation foreshorten strictly along local scaleY
//   without artificial windmill rotation.
// - Shackle collar hinge at padlock top bar: SHACKLE_PIVOT = [957, 434], rest straight right leg angle
//   LEG_ALPHA0_RAD = +20.9 deg CW from vertical (slope dx/dy = -0.381).
const JOURNAL_PIVOT = [810, 590];
const PADLOCK_PIVOT = [820, 540];
const KEYHOLE_PIVOT = [782, 500];
const SHAFT_ANGLE_DEG = 24.7;
const SHAFT_RAD = (SHAFT_ANGLE_DEG * Math.PI) / 180;
const COS_SHAFT = Math.cos(SHAFT_RAD);
const SIN_SHAFT = Math.sin(SHAFT_RAD);
const SHACKLE_PIVOT = [957, 434];
const LEG_ALPHA0_RAD = (20.9 * Math.PI) / 180;

// Key-shaft hollow-interior occluder polygon (tucked inside the black top/bottom shaft borders so
// padlock-left-wall seamlessly fills exposed rim notches without ever bleeding through the hollow shaft).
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
 * into the keyhole and local scaleY foreshortens strictly perpendicular to the shaft axis.
 * Identity at rest (T · R(+a) · I · R(-a) · T^-1 = I) for 0.00% rest delta. Node dry-run safe.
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
 * Attaches a theme-neutral SVG occluder <mask> (#ffffff field, #000000 hole) to padlock-left-wall
 * in padlock-body's local coordinate space, returning the mask mover <g> aligned to the key shaft.
 * Node dry-run safe.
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
  if (mover?.style) mover.style.transformOrigin = "0px 0px";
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
    "Rung 1 drives the complete 3-act mechanical unlocking cycle on existing ink actors: cuffed hand takes up keyway free play and tests spring resistance, turns the key axially in 3D foreshortening around the true +24.7 deg shaft axis, snaps the padlock latch so the open shackle springs to its open stop with a subtle captive-leg swivel and three staggered release rays, then yields smoothly to the return spring back to the exact illustrated open-shackle rest pose; Rung 2 adds rest-hidden shackle-leg continuations behind the collar slotClip and a theme-neutral occluder-masked padlock left-wall continuation behind the hollow key shaft.",
  means:
    "A careful hand completes the final axial turn of an engaged skeleton key against spring resistance; the padlock clicks crisply as the open shackle rises to its open stop with three staggered release marks, rebounds once, and settles back under spring balance beside the rock-solid bound journal.",
  says:
    "Hand takes up the key's play and turns it axially against spring resistance until the padlock clicks, sending the open shackle to its stop with three staggered release rays before hand and mechanism ease smoothly back to the calm open-shackle rest pose.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the cuffed hand, skeleton key, padlock, and bound personal journal remain clear with motion off.",
  beats: [
    {
      at: 0,
      label: "On the threshold — key engaged, shackle visibly open, heavy journal planted beneath the lock at exact source silhouette.",
    },
    {
      at: 500,
      label: "The hand takes up free play along the shaft while a gentle wrist counter-roll seats the thumb into leverage.",
    },
    {
      at: 950,
      label: "Spring resistance builds; the open shackle compresses a few pixels along its guide and the three rays draw inward.",
    },
    {
      at: 1650,
      label: "The final axial turn — the key bow foreshortens in depth around the true shaft axis while the tip stays planted in the keyway.",
    },
    {
      at: 2050,
      label: "CLICK — the padlock fires a crisp damped impulse as the shackle springs to its open stop and the three rays flare in succession.",
    },
    {
      at: 3050,
      label: "One restrained metallic rebound settles the shackle; the hand yields to the return spring, keeping the work accessible.",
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
    const handMover = stage?.actors?.get?.("hand-and-key");
    alignActorToShaft(handMover, KEYHOLE_PIVOT, SHAFT_ANGLE_DEG);
    const wallMaskMover = attachWallShaftMask(stage);

    // -------------------------------------------------------------------------
    // Act I (0..950 ms) -> Act II (950..2550 ms) -> Act III (2550..4400 ms)
    // All curves are C2 quintic ("cinematic") returning to exact 0 at t=0 & t=4400.
    // -------------------------------------------------------------------------

    // Key shaft axial engagement: takes up free play promptly in Act I (+18u by 620ms,
    // already moving visibly at 8% = 352ms), seats fully (+34u) during the Act II turn,
    // then yields smoothly back under the return spring (2850..4220ms).
    const keySlide = keys(
      [
        [0, 0],
        [620, 18],
        [950, 22],
        [1650, 34],
        [2020, 36],
        [2850, 32],
        [3650, 11],
        [4220, 0],
        [DURATION, 0],
      ],
      "cinematic"
    );

    // Axial 3D key-bow rotation expressed as perpendicular foreshortening (scaleY 1 -> 0.88)
    // with a tactile resistance catch at 1500..1760ms before snapping past the detent at 1960ms,
    // then easing back under the torsion return spring (2480..4100ms).
    const twistDrive = keys(
      [
        [0, 0],
        [520, -0.12],
        [950, 0.16],
        [1520, 0.62],
        [1760, 0.68],
        [2010, 1.0],
        [2480, 0.94],
        [3350, 0.28],
        [4100, 0],
        [DURATION, 0],
      ],
      "cinematic"
    );

    // Wrist counter-roll anticipation (+4.0 deg at 520ms -> -1.4 deg load at 950ms),
    // decisive torque roll (-5.4 deg at release), then 110ms-lagged spring return relaxation.
    const wristRoll = keys(
      [
        [0, 0],
        [520, 4.0],
        [960, -1.4],
        [1540, -4.4],
        [1780, -4.8],
        [2020, -5.6],
        [2590, -4.6],
        [3480, -1.2],
        [4210, 0],
        [DURATION, 0],
      ],
      "cinematic"
    );

    const keyForeshorten = (ms) => 1 - 0.11 * Math.max(0, twistDrive(ms));
    const keySkew = (ms) => -3.0 * twistDrive(ms);

    // Heavy bound journal remains calm and planted (at most 0.4 deg / 1.4u compliant seating).
    const journalSettleDeg = (ms) =>
      loopBeat(ms, { at: 1750, out: 340, hold: 380, back: 1350, amp: 0.35, easeOut: "cinematic", easeBack: "cinematic" });
    const journalSettleY = (ms) =>
      loopBeat(ms, { at: 1750, out: 320, hold: 380, back: 1350, amp: 1.4, easeOut: "cinematic", easeBack: "cinematic" });

    // Padlock body: gentle compliant preload against the strap in Act I, then crisp damped
    // mechanical CLICK impulse at 1980ms that settles cleanly without prolonged wobble.
    const lockPreLoad = keys(
      [
        [0, 0],
        [620, 0.55],
        [1020, 0.9],
        [1780, 1.35],
        [1980, 0],
        [DURATION, 0],
      ],
      "cinematic"
    );
    const lockClickDeg = sum(
      lockPreLoad,
      (ms) => loopPendulum(ms, { peak: -2.8, period: 260, decay: 0.24, at: 1960, dur: 820 })
    );
    const lockClickY = sum(
      (ms) => loopBeat(ms, { at: 380, out: 620, hold: 780, back: 240, amp: 1.8, easeOut: "cinematic", easeBack: "cinematic" }),
      (ms) => loopPendulum(ms, { peak: 3.4, period: 250, decay: 0.24, at: 1960, dur: 780 })
    );

    ctx.track("base", { y: journalSettleY, rotate: journalSettleDeg }, DURATION);
    ctx.track("padlock-body", { y: lockClickY, rotate: lockClickDeg }, DURATION);

    // Keep the key tip 100% anchored inside KEYHOLE_PIVOT through base -> padlock-body.
    const evalKeyholeLocalDelta = (ms) => {
      const pAfterLock = xformPt(KEYHOLE_PIVOT, PADLOCK_PIVOT, 0, lockClickY(ms), lockClickDeg(ms));
      const pWorld = xformPt(pAfterLock, JOURNAL_PIVOT, 0, journalSettleY(ms), journalSettleDeg(ms));
      const wx = pWorld[0] - KEYHOLE_PIVOT[0];
      const wy = pWorld[1] - KEYHOLE_PIVOT[1];
      return [wx * COS_SHAFT + wy * SIN_SHAFT, -wx * SIN_SHAFT + wy * COS_SHAFT];
    };

    ctx.track(
      "hand-and-key",
      {
        x: (ms) => keySlide(ms) + evalKeyholeLocalDelta(ms)[0],
        y: (ms) => evalKeyholeLocalDelta(ms)[1],
        rotate: wristRoll,
        scaleY: keyForeshorten,
        skewX: keySkew,
      },
      DURATION
    );

    if (wallMaskMover) {
      ctx.track(
        wallMaskMover,
        {
          x: keySlide,
          rotate: wristRoll,
          scaleY: keyForeshorten,
          skewX: keySkew,
        },
        DURATION
      );
    }

    // Reveal padlock-left-wall only while the key shaft has moved off exact rest (0 at t=0 & t=4400).
    ctx.track(
      "padlock-left-wall",
      {
        opacity: (ms) => loopEnvelope(ms, 20, 4240, 140, 180),
      },
      DURATION
    );

    // Shackle travel along inclined guide:
    // - Act I (380..1120ms): compresses -6.5u along its spring guide (never closing).
    // - Act II (1990..2360ms): springs briskly +44u to open stop + one crisp 4u metallic rebound.
    // - Act III (2820..4180ms): eases gracefully from open stop back to the exact illustrated open gap.
    const shackleTravel = sum(
      keys(
        [
          [0, 0],
          [380, -2.8],
          [980, -6.8],
          [1650, -5.2],
          [1980, -3.5],
          [2240, 45.0],
          [2460, 41.0],
          [2680, 43.2],
          [2950, 42.0],
          [3620, 14.0],
          [4180, 0],
          [DURATION, 0],
        ],
        "cinematic"
      ),
      (ms) => loopPendulum(ms, { peak: 3.8, period: 310, decay: 0.28, at: 2200, dur: 900 })
    );

    // Captive-leg open swivel lags 65ms behind shackle launch, peaking at +6.6 deg at the open stop.
    const shackleSwivel = keys(
      [
        [0, 0],
        [980, -0.8],
        [2040, -0.4],
        [2420, 6.6],
        [2780, 5.8],
        [3120, 5.4],
        [3780, 1.5],
        [4220, 0],
        [DURATION, 0],
      ],
      "cinematic"
    );

    ctx.track(
      "shackle",
      {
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
      },
      DURATION
    );

    // Three existing release rays: subtle inward draw during Act I tension, then brisk staggered
    // outward flare on the 2020ms CLICK (top -> mid -> low, 75ms apart), settling smoothly home.
    const rayTrack = ({ antX, antY, flareX, flareY, rot, at, backLag }) => ({
      x: sum(
        (ms) => loopBeat(ms, { at: 360, out: 620, hold: 780, back: 280, amp: antX, easeOut: "cinematic", easeBack: "cinematic" }),
        (ms) => loopBeat(ms, { at, out: 280, hold: 560, back: 1050 + backLag, amp: flareX, easeOut: "soft", easeBack: "cinematic" })
      ),
      y: sum(
        (ms) => loopBeat(ms, { at: 360, out: 620, hold: 780, back: 280, amp: antY, easeOut: "cinematic", easeBack: "cinematic" }),
        (ms) => loopBeat(ms, { at, out: 280, hold: 560, back: 1050 + backLag, amp: flareY, easeOut: "soft", easeBack: "cinematic" })
      ),
      rotate: (ms) =>
        loopBeat(ms, { at, out: 280, hold: 560, back: 1050 + backLag, amp: rot, easeOut: "soft", easeBack: "cinematic" }),
    });

    ctx.track(
      "click-tick-top",
      rayTrack({ antX: -6, antY: 4, flareX: 28, flareY: -16, rot: -5.5, at: 2010, backLag: 140 }),
      DURATION
    );
    ctx.track(
      "click-tick-mid",
      rayTrack({ antX: -7, antY: 1, flareX: 30, flareY: -5, rot: 2.0, at: 2085, backLag: 70 }),
      DURATION
    );
    ctx.track(
      "click-tick-low",
      rayTrack({ antX: -6, antY: -2, flareX: 24, flareY: 6, rot: 5.5, at: 2160, backLag: 0 }),
      DURATION
    );
  },
};
