import {
  clamp01,
  go,
  keys,
  smooth,
  sum,
  swing,
} from "../../../../animation/engine/physics.mjs";

const DURATION = 1420;
const SVG_NS = "http://www.w3.org/2000/svg";
let maskUid = 0;

// Exact mechanical geometry verified on sign-in-v3.svg (1448x1086):
// - Keyhole cylinder axis: KEYHOLE_PIVOT = [782, 500].
// - Key shaft centerline angle: SHAFT_ANGLE_DEG = +24.7 deg below horizontal (from island #2 [632,431]->[732,477],
//   unit vector ux = 0.9085, uy = 0.4179). Aligning hand-and-key's local pivot frame to SHAFT_ANGLE_DEG lets
//   Beat 1 slide strictly along the shaft axis (x) and Beat 2 foreshorten strictly perpendicular to the shaft
//   axis (scaleY) for a genuine 3D axial key turn inside the cylinder without windmill arm rotation!
// - Shackle collar hinge at padlock top bar: SHACKLE_PIVOT = [957, 434], rest straight right leg angle
//   LEG_ALPHA0_RAD = +20.9 deg CW from vertical (slope dx/dy = -0.381).
// - Skeletal mechanical chain:
//     base (heavy bound journal, stays rock-solid grounded with only a tiny 0.25 deg / 1.0u cushioned settle)
//       └── padlock-body (crisp critically-damped mechanical click impulse -2.2 deg / +2.6u at latch snap)
//             ├── shackle (layer: "back", pops STRAIGHT UP +46u along collar leg axis to a crisp mechanical stop,
//             │            then pivots +6.8 deg CW open around trapped hinge collar with zero prolonged wobble)
//             └── padlock-left-wall (extra behind key shaft, theme-neutral #000000/#ffffff occluder mask
//                                    tracking the hollow key shaft so rim stays seam-free in light & dark)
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
    "Rung 1 drives the calm, tactile mechanical unlocking sequence with complete physical closure: cuffed hand slides the skeleton key straight into the keyhole along its exact +24.7 deg shaft axis, twists it axially with 3D perspective foreshortening (scaleY 0.84) past a brief 55ms tumbler resistance detent, fires a crisp damped padlock click as the U-shackle pops straight up (+46u) along its collar leg to a clean mechanical stop and pivots open (+6.8 deg) on its trapped hinge without wobble, gives three quiet 18-24u radial click ticks beside the latch (steady opacity 1), smoothly relaxes key bow twist (0.84 -> 0.965) and wrist tension back to a pure neutral grip (0 deg) while keeping the key seated in the unlocked cylinder, and keeps the heavy bound journal rock-solid grounded (<=0.25 deg); Rung 2 adds rest-hidden straight shackle-leg attachPaths behind a stationary collar slotClip and a theme-neutral occluder-masked padlock left-wall continuation behind the hollow key shaft (0.00% rest delta).",
  means:
    "Cuffed hand calmly unlocking a padlocked personal journal with complete physical closure: slides the skeleton key straight into the keyhole along its shaft axis, twists it axially in 3D perspective against a brief tumbler resistance detent, snaps the padlock latch with a crisp damped click as the U-shackle pops straight up to a clean stop and pivots open on its hinge collar, gives three subtle radial click ticks beside the latch, smoothly relaxes wrist torque and axial twist back to a restful neutral grip with the key seated in the unlocked cylinder, and keeps the heavy bound journal rock-solid grounded.",
  says:
    "Hand slides the skeleton key straight into the keyhole and twists it past a tactile tumbler detent; the padlock clicks crisply as the shackle pops straight up and pivots open with three quiet click ticks, then the hand relaxes cleanly back to a calm neutral grip while the journal stays grounded.",
  trigger: "hover",
  holds: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the cuffed hand, skeleton key, padlock, and bound personal journal remain clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Axial key insertion: cuffed hand slides the skeleton key straight into the keyhole along its exact +24.7 deg shaft axis (+28u, 0 deg windmill swing) (0-330ms)",
    },
    {
      at: 275,
      label: "Axial key twist & tumbler detent: key turns around its shaft axis with 3D perpendicular foreshortening (scaleY 0.84), local wrist roll (-4.0 deg), and a brief 55ms tumbler torque catch before latch release (275-600ms)",
    },
    {
      at: 565,
      label: "Crisp mechanical CLICK & damped shackle pop: padlock body fires a tight damped click (-2.2 deg / +2.6u) as the U-shackle pops straight up (+46u, zeta 0.88) to a clean stop and pivots +6.8 deg CW open on its hinge collar (zeta 0.90) with three quiet 18-24u radial click ticks (steady opacity 1) (565-1095ms)",
    },
    {
      at: 690,
      label: "Calm physical closure: hand smoothly releases axial twist (scaleY 0.84 -> 0.965) and wrist tension (-4.0 deg -> 0 deg) back to a restful neutral grip with the key seated cleanly in the unlocked cylinder while the heavy journal stays grounded (0.25 deg) (690-1340ms)",
    },
  ],
  rig: {
    basePivot: JOURNAL_PIVOT,
    actors: [
      // Three bold dry-brush unlock click ticks top-to-bottom (#3 top, #5 mid, #4 low)
      { name: "click-tick-top", islands: [3], pivot: [1115, 180], layer: "front" },
      { name: "click-tick-mid", islands: [5], pivot: [1141, 246], layer: "front" },
      { name: "click-tick-low", islands: [4], pivot: [1117, 320], layer: "front" },
    ],
    cuts: [
      {
        // Padlock body + dark keyhole (parent: "base"). Concave notch stays strictly outside the key shaft & teeth
        // ([650,410]->[774,464]->[782,502]->[764,552]->[686,550]->[688,504]->[638,476]) so zero key-shaft sliver
        // stays behind inside the lock body.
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
        // Bold U-shackle mounted inside padlock-body (`parent: "padlock-body"`, `layer: "back"`).
        // Polygon stays strictly ABOVE the padlock top bar ([932, 414] -> [988, 432]) and cleanly CLEAR
        // of both the journal's top-left corner and right cover line.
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
          {
            // Left straight shackle leg continuation along exact -0.381 slope (clipped behind collar at t=0)
            d: "M 940 384 L 868 572",
            strokeWidth: 19,
          },
          {
            // Right straight shackle leg continuation along exact -0.381 slope (clipped behind collar at t=0)
            d: "M 994 388 L 922 576",
            strokeWidth: 19,
          },
        ],
        includeIslands: [11, 12],
        pivot: SHACKLE_PIVOT,
        layer: "back",
      },
      {
        // Chunky cuffed hand + full bold round-bow skeleton key (max x=644 at y=344..387) + shaft inner highlight (#2).
        // Angled upper-right boundary ([662,276]->[662,352]->[650,408]->[654,414]) encloses the entire round key bow
        // with clean margin while staying strictly left of padlock-body's [694,352]->[650,410] left rim.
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
        // Padlock left-rim continuation behind the key shaft, curved to match the hand-inked left rim,
        // mounted inside padlock-body and masked by the dynamic theme-neutral shaft occluder so zero
        // line ever bleeds through the hollow key shaft.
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
    // Orient hand-and-key's local pivot frame to the exact key shaft axis (+24.7 deg) and attach
    // the theme-neutral shaft occluder mask to padlock-left-wall (both Node dry-run safe).
    const handMover = stage?.actors?.get?.("hand-and-key");
    alignActorToShaft(handMover, KEYHOLE_PIVOT, SHAFT_ANGLE_DEG);
    const wallMaskMover = attachWallShaftMask(stage);

    // -------------------------------------------------------------------------
    // Beat 1 (0-330ms, 0-23%): Axial Key Insertion
    //   Cuffed hand slides skeleton key STRAIGHT INTO the keyhole along its exact shaft axis (+28u)
    //   with smooth ease-in-out acceleration from rest and ZERO windmill arm rotation!
    // -------------------------------------------------------------------------
    const keySlide = go(28, { at: 0, dur: 330, ease: "inOut" });

    // -------------------------------------------------------------------------
    // Beat 2 (275-600ms, 19-42%): Axial Key Twist & Tumbler Detent
    //   3-phase mechanical torque profile:
    //     275..450ms: initial turn into the brass latch spring (0 -> 0.58)
    //     450..505ms: brief 55ms mechanical torque resistance detent (0.58 -> 0.62)
    //     505..600ms: latch gives way! Key snaps crisply through full axial turn (0.62 -> 1.00)
    // Beat 4 (690-1340ms, 49-94%): True Physical Closure on Hand & Key
    //   After the lock clicks and shackle pops open, the hand does not stay frozen mid-strain:
    //   key bow foreshortening smoothly relaxes back toward natural resting angle (0.84 -> 0.965)
    //   and wrist roll & skew ease calmly back to a pure neutral grip (0 deg) while keeping the
    //   key seated cleanly (+28u) inside the unlocked cylinder.
    // -------------------------------------------------------------------------
    const twistDrive = keys(
      [
        [0, 0],
        [275, 0],
        [450, 0.58],
        [505, 0.62],
        [600, 1.0],
        [690, 1.0],
        [1340, 0.22],
        [DURATION, 0.22],
      ],
      "inOut"
    );

    const wristTension = keys(
      [
        [0, 0],
        [275, 0],
        [450, 0.58],
        [505, 0.62],
        [600, 1.0],
        [690, 1.0],
        [1340, 0],
        [DURATION, 0],
      ],
      "inOut"
    );

    // 3D foreshortening strictly perpendicular to the shaft axis (1.00 -> 0.84 at peak twist,
    // relaxing calmly to 0.965) + subtle local wrist roll (-4.0 deg -> 0 deg) & axial shear
    // (-4.8 deg -> 0 deg) so the hand finishes in a completely natural, calm neutral grip.
    const keyForeshorten = (ms) => 1 - 0.16 * twistDrive(ms);
    const keyRoll = (ms) => -4.0 * wristTension(ms);
    const keySkew = (ms) => -4.8 * wristTension(ms);

    // -------------------------------------------------------------------------
    // Beat 3 (565-1095ms, 40-77%): Crisp Mechanical CLICK & Damped Shackle Pop
    //   - Tiny torque pre-strain on padlock body during the 55ms detent (445..565ms)
    //   - At latch release (565ms): crisp, tightly damped mechanical detent click (-2.2 deg / +2.6u,
    //     130ms period, fast 0.18 decay, 1.25 cycles) — snaps once and stops dead without wobble.
    //   - U-shackle pops STRAIGHT UP (+46u) along its collar leg axis (at: 570ms) with a critically
    //     damped mechanical stop (zeta: 0.88), then pivots cleanly open (+6.8 deg CW, zeta: 0.90)
    //     around its trapped hinge collar once the latch leg clears (at: 675ms).
    // -------------------------------------------------------------------------
    const lockPreStrain = keys(
      [
        [0, 0],
        [445, 0],
        [505, 0.5],
        [565, 0.6],
        [585, 0],
        [DURATION, 0],
      ],
      "inOut"
    );
    const lockClickDeg = sum(
      lockPreStrain,
      swing({ peak: -2.2, period: 130, decay: 0.18, cycles: 1.25, at: 565 })
    );
    const lockClickY = swing({ peak: 2.6, period: 125, decay: 0.18, cycles: 1.25, at: 565 });

    // Heavy bound personal journal stays rock-solid grounded (<= 0.3 deg: 0.25 deg / 1.0u settle).
    const journalSettleDeg = go(0.25, { at: 590, dur: 540, ease: "out" });
    const journalSettleY = go(1.0, { at: 590, dur: 540, ease: "out" });

    ctx.track(
      "base",
      {
        y: journalSettleY,
        rotate: journalSettleDeg,
      },
      DURATION
    );

    ctx.track(
      "padlock-body",
      {
        y: lockClickY,
        rotate: lockClickDeg,
      },
      DURATION
    );

    // Exact world displacement of KEYHOLE_PIVOT through base -> padlock-body, projected into
    // hand-and-key's shaft-aligned frame so the key tip stays 100% locked inside the keyhole!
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
        rotate: keyRoll,
        scaleY: keyForeshorten,
        skewX: keySkew,
      },
      DURATION
    );

    // Sync padlock-left-wall occluder mask hole to the exact hollow key shaft in padlock-body's local frame,
    // and reveal padlock-left-wall smoothly once the key moves (0.00% rest delta at ms === 0).
    if (wallMaskMover) {
      ctx.track(
        wallMaskMover,
        {
          x: keySlide,
          rotate: keyRoll,
          scaleY: keyForeshorten,
          skewX: keySkew,
        },
        DURATION
      );
    }

    ctx.track(
      "padlock-left-wall",
      {
        opacity: (ms) => {
          if (ms <= 24) return 0;
          return smooth(clamp01((ms - 24) / 96));
        },
      },
      DURATION
    );

    // U-shackle: pops STRAIGHT UP (+46u along collar leg axis to a crisp damped mechanical stop),
    // then pivots +6.8 deg CW open cleanly around its trapped hinge collar (105ms after pop launch).
    const shacklePop = go(46, {
      at: 570,
      spring: { freq: 3.2, zeta: 0.88 },
      within: 340,
    });
    const shacklePivot = go(6.8, {
      at: 675,
      spring: { freq: 2.3, zeta: 0.90 },
      within: 420,
    });

    ctx.track(
      "shackle",
      {
        x: (ms) => {
          const d = shacklePop(ms);
          const a = LEG_ALPHA0_RAD + (shacklePivot(ms) * Math.PI) / 180;
          return d * Math.sin(a);
        },
        y: (ms) => {
          const d = shacklePop(ms);
          const a = LEG_ALPHA0_RAD + (shacklePivot(ms) * Math.PI) / 180;
          return -d * Math.cos(a);
        },
        rotate: shacklePivot,
      },
      DURATION
    );

    // -------------------------------------------------------------------------
    // Quiet Radial Click Ticks beside popped shackle (595-965ms)
    //   Three crisp, realistically damped radial clicks (~18-24u, <= 4 deg, steady opacity: 1)
    //   right beside the latch — calm, balanced spacing, and cleanly clear of the popped shackle.
    // -------------------------------------------------------------------------
    const tickSpring = { freq: 2.8, zeta: 0.90 };

    ctx.track(
      "click-tick-top",
      {
        x: go(21, { at: 595, spring: tickSpring, within: 330 }),
        y: go(-11, { at: 595, spring: tickSpring, within: 330 }),
        rotate: go(-4, { at: 595, spring: tickSpring, within: 330 }),
      },
      DURATION
    );

    ctx.track(
      "click-tick-mid",
      {
        x: go(22, { at: 615, spring: tickSpring, within: 330 }),
        y: go(-4, { at: 615, spring: tickSpring, within: 330 }),
        rotate: go(1.5, { at: 615, spring: tickSpring, within: 330 }),
      },
      DURATION
    );

    ctx.track(
      "click-tick-low",
      {
        x: go(17, { at: 635, spring: tickSpring, within: 330 }),
        y: go(4, { at: 635, spring: tickSpring, within: 330 }),
        rotate: go(4, { at: 635, spring: tickSpring, within: 330 }),
      },
      DURATION
    );
  },
};
