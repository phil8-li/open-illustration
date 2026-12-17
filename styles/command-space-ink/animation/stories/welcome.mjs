import {
  clamp01,
  go,
  keys,
  settle,
  smooth,
} from "../../../../animation/engine/physics.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";
const DURATION = 1680;

// Critically damped heavy-wood door & quiet prop springs (zeta >= 0.88, zero cartoony bounce).
const HEAVY_WOOD_SPRING = { freq: 1.0, zeta: 0.93 };
const PENCIL_FOLLOW_SPRING = { freq: 0.95, zeta: 0.92 };

// Exact architectural & anatomical pivots measured from 1:1 pixel scans of welcome-v3.svg (1448x1086):
// - Grounded vertical door hinge sits at x = 700 (`DOOR_HINGE = [700, 555]`); outer stile at x = 895..905.
// - Oversized pencil doorstop rests its graphite tip on the floor at `PENCIL_TIP = [1102, 962]`.
// - Walking person uses a full 9-part Disney skeletal hierarchy rooted at `person-root`:
//   `person-root -> {
//      person-back-leg -> person-back-shoe,
//      person-front-leg -> person-front-shoe,
//      person-torso -> { person-left-arm, person-right-arm -> person-right-forearm, person-head }
//    }`.
const DOOR_HINGE = [700, 555];
const DOOR_STILE_REST_X = 895;
const PENCIL_TIP = [1102, 962];
const PENCIL_ERASER_TOP = [895, 550];
const PENCIL_ERASER_R = Math.hypot(PENCIL_TIP[0] - PENCIL_ERASER_TOP[0], PENCIL_TIP[1] - PENCIL_ERASER_TOP[1]);
const PENCIL_ERASER_PHI = Math.atan2(PENCIL_TIP[0] - PENCIL_ERASER_TOP[0], PENCIL_TIP[1] - PENCIL_ERASER_TOP[1]);

const PERSON_PELVIS = [556, 656];
const BACK_HIP = [534, 668];
const FRONT_HIP = [576, 668];
const BACK_ANKLE = [438, 886];
const FRONT_ANKLE = [608, 852];
const FRONT_HEEL_REST = [592, 886];
const PERSON_WAIST = [552, 626];
const LEFT_SHOULDER = [512, 532];
const RIGHT_SHOULDER = [608, 534];
const RIGHT_ELBOW = [676, 570];
const RIGHT_WRIST = [722, 534];
const PERSON_NECK = [558, 498];

/** Exact contact angle (deg) where the pencil's top-left eraser corner [895, 550] sits at `stileX - margin`. */
function pencilContactDeg(stileX, margin = 0.8) {
  const sinVal = Math.max(-1, Math.min(1, (stileX - margin - PENCIL_TIP[0]) / PENCIL_ERASER_R));
  return ((Math.asin(sinVal) + PENCIL_ERASER_PHI) * 180) / Math.PI;
}

/** Single calm, friction-damped settle cushion (CW, >= 0, zero second bounce) as the pencil catches on the stile. */
function singleFrictionCushion({ peak = 0.75, at = 520, dur = 480 } = {}) {
  return (ms) => {
    const u = clamp01((ms - at) / dur);
    if (u <= 0 || u >= 1) return 0;
    return peak * Math.sin(Math.PI * u) * (1 - smooth(u * 0.85));
  };
}

// Per-limb hollow-white silhouette occluders (inset inside black brush outlines in rest coords).
// Transformed every frame along each limb's exact skeletal chain into pure `#000000` mask holes on `#ffffff`
// so zero doorframe jamb, molding, threshold, door panel, doorknob, or dark trouser ever bleeds through
// her hollow white face, sweater, sleeves, elbow, hands, or ankles in light or dark mode.
const TORSO_OCCLUDER = [
  [526, 502],
  [586, 504],
  [604, 520],
  [610, 626],
  [490, 626],
  [496, 540],
  [510, 514],
];

const HEAD_OCCLUDER = [
  [548, 404],
  [604, 408],
  [608, 424],
  [620, 444],
  [610, 464],
  [598, 476],
  [578, 488],
  [576, 502],
  [546, 502],
  [546, 480],
  [520, 456],
  [514, 426],
  [528, 412],
];

const LEFT_ARM_OCCLUDER = [
  [500, 518],
  [522, 542],
  [500, 608],
  [482, 638],
  [464, 654],
  [448, 694],
  [416, 694],
  [414, 654],
  [438, 602],
  [468, 554],
];

// Inset left-arm sleeve mask for torso-local occlusion (erases torso ink inside swinging sleeve)
const LEFT_ARM_TORSO_OCC = [
  [496, 536],
  [516, 548],
  [496, 608],
  [478, 638],
  [446, 686],
  [422, 684],
  [422, 654],
  [444, 604],
  [472, 556],
];

// Generously extends through the elbow arc (+6-8px outward) so zero horizontal door-panel rail peeks between upper arm & forearm
const RIGHT_ARM_OCCLUDER = [
  [592, 500],
  [638, 522],
  [682, 542],
  [702, 574],
  [682, 608],
  [628, 608],
  [596, 594],
  [592, 554],
];

// Forearm occluder covering the sleeve up to the wrist cuff and overlapping the elbow socket with `RIGHT_ARM_OCCLUDER`
// (snug on outer edge so door hinge jamb x=690..708 stays 100% unbroken at relaxed arrival).
const RIGHT_FOREARM_OCCLUDER = [
  [656, 550],
  [682, 530],
  [706, 524],
  [736, 548],
  [740, 560],
  [720, 584],
  [684, 606],
  [654, 600],
];

// Articulated right hand occluder covering wrist, palm, and fingers (snug on thumb edge so hinge x=700 stays unbroken)
const RIGHT_HAND_OCCLUDER = [
  [707, 522],
  [711, 482],
  [724, 470],
  [743, 474],
  [746, 514],
  [737, 546],
  [714, 540],
];

// Solid front-trouser + pelvis silhouette strictly below the waistband (y >= 624, 0.00% rest delta);
// inverse-transformed into the far right arm/forearm/hand local spaces so her relaxing far right arm
// tucks cleanly behind her near front trouser hip without cutting any notch or crossing trouser dry-brush ink.
const FRONT_LEG_HIP_OCC = [
  [504, 624],
  [612, 628],
  [646, 840],
  [566, 844],
  [548, 742],
  [502, 696],
];

// Strictly above the black waistband stroke (y <= 624, 0.00% rest delta);
// masks lifted back/front leg hip caps & pelvis-seal in person-root space so dark trousers never bleed
// into or outside the hollow white sweater when the trailing leg lifts onto the indoor floor plane.
const TORSO_WAIST_OCC = [
  [440, 480],
  [640, 480],
  [640, 624],
  [440, 624],
];

// Strictly inside the hollow white sweater torso left of person-right-arm at rest (x <= 612, 0.00% rest delta);
// inverse-transformed into person-right-arm local space so rotating the upper arm CW can NEVER swing
// its lower sleeve contour into her chest/belly.
const TORSO_INTERIOR_OCC = [
  [490, 512],
  [590, 512],
  [604, 548],
  [614, 626],
  [488, 626],
];

// Crisp 4px editorial separation rim around the front trouser & front shoe (strictly below the V-crotch y >= 748,
// faded in only once backLegRot < -5 deg -> 0.00% rest delta) so both legs and shoes stay cleanly distinct
// at the closed standing arrival stance without merging into a single black blob.
const FRONT_LEG_SEP_OCC = [
  [554, 748],
  [614, 748],
  [642, 846],
  [560, 848],
  [552, 766],
];

const FRONT_SHOE_SEP_OCC = [
  [586, 846],
  [632, 842],
  [668, 854],
  [614, 892],
  [584, 872],
];

// Inset forearm interior mask for upper-arm-local elbow occlusion (cleanly seals the straightened elbow)
const RIGHT_FOREARM_ELBOW_OCC = [
  [682, 550],
  [704, 534],
  [730, 552],
  [712, 578],
  [690, 592],
  [680, 586],
];

// Back trouser + white ankle interior occluder (inset inside black outlines; shoe has its own articulated occluder)
const BACK_LEG_OCCLUDER = [
  [504, 636],
  [562, 636],
  [552, 738],
  [504, 854],
  [486, 878],
  [460, 886],
  [416, 874],
  [428, 856],
  [418, 839],
  [448, 788],
  [490, 718],
];

const BACK_SHOE_OCCLUDER = [
  [414, 876],
  [462, 888],
  [466, 922],
  [492, 948],
  [488, 960],
  [440, 962],
  [386, 922],
  [390, 902],
];

// Front trouser + white ankle interior occluder (shoe has its own articulated occluder)
const FRONT_LEG_OCCLUDER = [
  [558, 636],
  [608, 636],
  [634, 815],
  [626, 846],
  [590, 850],
  [590, 836],
  [566, 822],
  [554, 738],
];

const FRONT_SHOE_OCCLUDER = [
  [590, 846],
  [630, 844],
  [664, 855],
  [614, 886],
  [590, 868],
];

let welcomeMaskUid = 0;

function xformPt([x, y], [px, py], tx, ty, deg) {
  const rad = (deg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const lx = x - px;
  const ly = y - py;
  return [px + tx + lx * c - ly * s, py + ty + lx * s + ly * c];
}

function invXformPt([x, y], [px, py], tx, ty, deg) {
  const rad = (-deg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const lx = x - px - tx;
  const ly = y - py - ty;
  return [px + lx * c - ly * s, py + lx * s + ly * c];
}

function polyStr(pts) {
  return pts.map(([x, y]) => `${Math.round(x * 10) / 10},${Math.round(y * 10) / 10}`).join(" ");
}

function createMask(doc, defs, width, height, suffix, holeCount) {
  const id = `oi-wel-m-${++welcomeMaskUid}-${suffix}`;
  const mask = doc.createElementNS(SVG_NS, "mask");
  mask.setAttribute("id", id);
  mask.setAttribute("maskUnits", "userSpaceOnUse");
  mask.setAttribute("x", "0");
  mask.setAttribute("y", "0");
  mask.setAttribute("width", String(width));
  mask.setAttribute("height", String(height));

  const bg = doc.createElementNS(SVG_NS, "rect");
  bg.setAttribute("x", "0");
  bg.setAttribute("y", "0");
  bg.setAttribute("width", String(width));
  bg.setAttribute("height", String(height));
  bg.setAttribute("fill", "#ffffff");
  mask.append(bg);

  const holes = [];
  for (let i = 0; i < holeCount; i++) {
    const hole = doc.createElementNS(SVG_NS, "polygon");
    hole.setAttribute("fill", "#000000");
    mask.append(hole);
    holes.push(hole);
  }
  defs.append(mask);
  return { id, holes };
}

function attachSharedMask(stage, actorNames, suffix, holeCount = 1) {
  const doc = stage.svg?.ownerDocument;
  const defs = stage.svg?.querySelector?.("defs");
  if (!doc || !defs) return null;

  const targets = actorNames
    .map((name) => stage.svg.querySelector(`[data-actor="${name}"]`))
    .filter((outer) => outer && outer.parentNode);
  if (!targets.length) return null;

  const { id, holes } = createMask(doc, defs, stage.width, stage.height, suffix, holeCount);
  for (const outer of targets) {
    const holder = doc.createElementNS(SVG_NS, "g");
    holder.setAttribute("mask", `url(#${id})`);
    outer.parentNode.insertBefore(holder, outer);
    holder.append(outer);
  }
  return holeCount === 1 ? holes[0] : holes;
}

/** Attach a local-space mask strictly to an actor's own clip-path artwork (never masking its skeletal children). */
function attachSelfArtMask(stage, actorName, suffix, holeCount = 1) {
  const doc = stage.svg?.ownerDocument;
  const defs = stage.svg?.querySelector?.("defs");
  const outer = stage.svg?.querySelector?.(`[data-actor="${actorName}"]`);
  const artGroup = outer?.querySelector?.(":scope > [data-mover] > g > g[clip-path]");
  if (!doc || !defs || !artGroup || !artGroup.parentNode) return null;

  const { id, holes } = createMask(doc, defs, stage.width, stage.height, suffix, holeCount);
  const holder = doc.createElementNS(SVG_NS, "g");
  holder.setAttribute("mask", `url(#${id})`);
  artGroup.parentNode.insertBefore(holder, artGroup);
  holder.append(artGroup);
  return holeCount === 1 ? holes[0] : holes;
}

function attachDynamicClip(stage, actorName, suffix) {
  const doc = stage.svg?.ownerDocument;
  const defs = stage.svg?.querySelector?.("defs");
  const outer = stage.svg?.querySelector?.(`[data-actor="${actorName}"]`);
  if (!doc || !defs || !outer || !outer.parentNode) return null;

  const id = `oi-wel-c-${++welcomeMaskUid}-${suffix}`;
  const clip = doc.createElementNS(SVG_NS, "clipPath");
  clip.setAttribute("id", id);
  const poly = doc.createElementNS(SVG_NS, "polygon");
  clip.append(poly);
  defs.append(clip);

  const holder = doc.createElementNS(SVG_NS, "g");
  holder.setAttribute("clip-path", `url(#${id})`);
  outer.parentNode.insertBefore(holder, outer);
  holder.append(outer);
  return poly;
}

export default {
  key: "ink/welcome",
  style: "ink",
  name: "welcome",
  id: "A04",
  title: "A place to begin",
  src: "artwork/welcome-v3.svg",
  format: "compact",
  rung: 1,
  rungWhy:
    "Rung 1 acts with the bold brush-pen ink plus rest-hidden jamb, pelvis, and floor continuations (L-31): a full 9-part articulated Disney skeleton with hip-and-ankle walk biomechanics completes her step cleanly into the room with zero foot sliding — her front foot stays mathematically locked on the floor while rolling flat under her advancing pelvis (front leg +11 deg CW, front ankle +10.5 deg CW), her trailing back leg pushes off, lifts, swings cleanly through the doorway with wide trouser separation, and plants flat on the threshold floor line beside her front foot, while her reaching right arm pushes the heavy-wood paneled door wide open (zeta 0.92) then relaxes naturally beside her thigh, left arm relaxes to her side, head settles in a calm warm look-around, the leaning pencil tracks flush behind the stile with a single friction-damped settle, and ticks breathe quietly at steady opacity.",
  means:
    "A smiling person calmly pushes an open paneled door wide, transfers weight onto her locked front foot, swings her trailing foot cleanly through the doorway to plant both feet flat on the floor in a poised standing stance, relaxes both arms to her sides, and settles with a quiet warm gaze while the leaning pencil doorstop settles once behind the stile and ticks breathe softly.",
  says:
    "Person calmly pushes the paneled door open and finishes walking into the room, planting both feet flat on the floor as her arms relax naturally to her sides and the leaning pencil settles once behind the door.",
  trigger: "hover",
  holds: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the open paneled doorway, entering person, and leaning pencil doorstop remain clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Phase 1 — Weight Transfer & Calm Door Push: planted front foot stays locked on the floor while rolling flat as her pelvis glides smoothly forward over it (front leg +11 deg CW) and her right hand pushes the heavy-wood door open (zeta 0.92) (0–38%)",
    },
    {
      at: 340,
      label: "Phase 2 — Back-Leg Swing-Through & Flat Plant: trailing back foot pushes off, lifts cleanly through the doorway with open leg separation, and plants flat on the threshold floor neatly beside her front foot while the leaning pencil tracks flush and settles once (20–72%)",
    },
    {
      at: 1040,
      label: "Phase 3 — Calm Closure & Poised Arrival: weight eases softly down 2.5px onto both planted feet, torso straightens upright, right arm releases the door and relaxes naturally beside her thigh, left arm relaxes to her side, head settles warmly, and doorway/pencil ticks breathe quietly (62–96%)",
    },
  ],
  rig: {
    basePivot: [724, 540],
    actors: [
      // Two welcoming doorway ticks above the entering person (Beat 4 sequential bloom)
      { name: "tick-left", islands: [5], pivot: [544, 337], layer: "front" },
      { name: "tick-top", islands: [6], pivot: [590, 298], layer: "front" },
      // Three floor ticks beside the pencil tip (sympathetic reaction as the pencil rocks and settles)
      { name: "pencil-tick-1", islands: [7], pivot: [1144, 861], layer: "front" },
      { name: "pencil-tick-2", islands: [8], pivot: [1166, 891], layer: "front" },
      { name: "pencil-tick-3", islands: [9], pivot: [1160, 952], layer: "front" },
    ],
    cuts: [
      {
        // Architectural paneled door strictly right of the locked vertical hinge jamb (x >= 704)
        // and covering the COMPLETE outer vertical stile right edge, notched cleanly around her reaching hand.
        name: "door",
        fromIsland: 0,
        polygon: [
          [704, 112],
          [912, 112],
          [906, 548],
          [896, 560],
          [896, 702],
          [898, 706],
          [898, 912],
          [895, 920],
          [895, 976],
          [704, 976],
          [704, 596],
          [750, 566],
          [750, 466],
          [704, 466],
        ],
        baseExcludePolygon: [
          [706, 112],
          [912, 112],
          [906, 548],
          [896, 560],
          [896, 702],
          [898, 706],
          [898, 912],
          [895, 920],
          [895, 976],
          [706, 976],
          [706, 596],
          [750, 566],
          [750, 466],
          [706, 466],
        ],
        includeIslands: [1, 2, 3, 22, 45, 56, 64],
        pivot: DOOR_HINGE,
        layer: "front",
      },
      {
        // Oversized leaning pencil doorstop carved right of the door outer stile (x >= 895) and strictly
        // above the horizontal floor wedge bar. All 25 interior dry-brush flecks stay bundled with the pencil.
        name: "pencil",
        fromIsland: 0,
        polygon: [
          [895, 550],
          [1126, 550],
          [1126, 976],
          [1072, 976],
          [1048, 944],
          [980, 902],
          [897, 704],
          [895, 690],
        ],
        baseExcludePolygon: [
          [894, 550],
          [1126, 550],
          [1126, 974],
          [1072, 974],
          [1048, 942],
          [980, 900],
          [896, 704],
          [894, 690],
        ],
        slotClip: [
          [892, 520],
          [1200, 520],
          [1200, 1000],
          [892, 1000],
        ],
        attachPaths: [
          // Rest-hidden rounded left eraser/ferrule contour tucked behind the solid door stile at t=0;
          // emerges cleanly when the pencil rocks CW away from the open door stile.
          { d: "M 897 567 Q 890 573 890 586 L 892 688", strokeWidth: 9, strokeLinecap: "round" },
        ],
        includeIslands: [
          11, 13, 16, 20, 21, 25, 27, 28, 29, 31, 32, 37, 38, 39, 40, 41, 42, 43, 44, 46, 48, 49, 55, 57, 63,
        ],
        pivot: PENCIL_TIP,
        layer: "back",
      },
      {
        // Structural locomotion root for the 9-part articulated walking person (carries forward stride & step-plant arcs).
        name: "person-root",
        fromIsland: null,
        pivot: PERSON_PELVIS,
        layer: "front",
      },
      {
        // Thin ground-shadow stroke directly under her lifted back heel (x=383..424, y=954..967).
        // Fades smoothly to 0 as her back foot lifts off into the doorway so zero stray barb trails her swinging shoe.
        name: "back-heel-shadow",
        fromIsland: 0,
        polygon: [
          [378, 952],
          [424, 952],
          [438, 968],
          [378, 968],
        ],
        baseExcludePolygon: [
          [378, 952],
          [424, 952],
          [438, 968],
          [378, 968],
        ],
        pivot: [406, 960],
        layer: "back",
      },
      {
        // Articulated back trouser leg & upper ankle pivoting at `BACK_HIP = [534, 668]`.
        // Top-left corner trimmed inward to `[506, 634]` with a rounded hip cap strictly inside the pelvis
        // under `TORSO_WAIST_OCC` so zero black stair-step ever juts out on her left hip during leg swing.
        name: "person-back-leg",
        parent: "person-root",
        fromIsland: 0,
        polygon: [
          [506, 634],
          [574, 630],
          [570, 704],
          [560, 748],
          [546, 774],
          [518, 844],
          [498, 886],
          [472, 890],
          [406, 874],
          [412, 856],
          [407, 839],
          [414, 822],
          [426, 800],
          [437, 788],
          [448, 720],
          [478, 704],
          [495, 656],
        ],
        baseExcludePolygon: [
          [476, 620],
          [568, 626],
          [562, 748],
          [546, 776],
          [518, 846],
          [498, 886],
          [472, 890],
          [406, 874],
          [412, 856],
          [407, 839],
          [414, 822],
          [426, 800],
          [437, 788],
          [448, 720],
          [478, 704],
          [478, 650],
        ],
        attachPaths: [
          // Rest-hidden rounded solid-black hip cap strictly inside pure-black pelvis (0.00% rest delta)
          { d: "M 508 644 Q 536 634 568 644 L 568 676 L 508 676 Z", fill: "currentColor", stroke: "none" },
        ],
        includeIslands: [30, 33, 50],
        pivot: BACK_HIP,
        layer: "back",
      },
      {
        // Articulated back shoe pivoting at `BACK_ANKLE = [438, 886]` so her trailing sole rolls from +20.7 deg
        // toe-off cleanly to 0 deg dead-flat on the threshold floor line at arrival.
        name: "person-back-shoe",
        parent: "person-back-leg",
        fromIsland: 0,
        polygon: [
          [406, 874],
          [472, 890],
          [474, 922],
          [506, 924],
          [506, 974],
          [438, 974],
          [424, 952],
          [378, 952],
          [378, 898],
        ],
        baseExcludePolygon: [
          [406, 874],
          [472, 890],
          [474, 922],
          [506, 924],
          [506, 974],
          [438, 974],
          [424, 952],
          [378, 952],
          [378, 898],
        ],
        attachPaths: [
          // Rest-hidden round-cap ankle outline overlaps tucked strictly inside existing black strokes (0.00% rest delta)
          { d: "M 420 860 L 412 882", strokeWidth: 7, strokeLinecap: "round" },
          { d: "M 465 880 L 456 896", strokeWidth: 7, strokeLinecap: "round" },
        ],
        pivot: BACK_ANKLE,
        layer: "back",
      },
      {
        // Articulated front trouser leg & upper ankle pivoting at `FRONT_HIP = [576, 668]`.
        // Overlaps solid-black upper hip cleanly (x >= 544, y = 626..740) down to the natural V-crotch apex [558, 748].
        name: "person-front-leg",
        parent: "person-root",
        fromIsland: 0,
        polygon: [
          [544, 626],
          [612, 630],
          [654, 842],
          [574, 848],
          [556, 848],
          [554, 760],
          [556, 744],
          [544, 676],
        ],
        baseExcludePolygon: [
          [554, 626],
          [616, 630],
          [654, 842],
          [574, 848],
          [556, 848],
          [554, 760],
          [556, 744],
        ],
        attachPaths: [
          // Rest-hidden solid-black upper hip ball strictly inside pure-black pelvis (y=636..672, 0.00% rest delta)
          { d: "M 548 644 L 596 644 L 596 672 L 548 672 Z", fill: "currentColor", stroke: "none" },
        ],
        pivot: FRONT_HIP,
        layer: "front",
      },
      {
        // Articulated front shoe pivoting at `FRONT_ANKLE = [608, 852]` so her forefoot rolls smoothly down
        // from -21.5 deg heel-strike to 0 deg dead-flat on the floor while her heel stays mathematically locked.
        name: "person-front-shoe",
        parent: "person-front-leg",
        fromIsland: 0,
        polygon: [
          [574, 848],
          [654, 842],
          [676, 842],
          [676, 896],
          [574, 896],
        ],
        baseExcludePolygon: [
          [574, 848],
          [654, 842],
          [676, 842],
          [676, 896],
          [574, 896],
        ],
        attachPaths: [
          // Rest-hidden round-cap ankle outline overlaps tucked strictly inside existing black strokes (0.00% rest delta)
          { d: "M 594 842 L 594 856", strokeWidth: 7, strokeLinecap: "round" },
          { d: "M 625 836 L 625 852", strokeWidth: 7, strokeLinecap: "round" },
        ],
        pivot: FRONT_ANKLE,
        layer: "front",
      },
      {
        // Sweater torso pivoting at `PERSON_WAIST = [552, 626]`, keeping the complete right armpit seam
        // (`[620, 593]`) on the torso while trimmed cleanly at both shoulder sockets (`[510, 514]` and `[602, 512]`).
        name: "person-torso",
        parent: "person-root",
        fromIsland: 0,
        polygon: [
          [510, 514],
          [524, 496],
          [558, 506],
          [588, 496],
          [602, 512],
          [614, 548],
          [622, 592],
          [630, 596],
          [630, 612],
          [622, 636],
          [488, 632],
          [498, 574],
          [506, 540],
        ],
        baseExcludePolygon: [
          [504, 504],
          [524, 496],
          [558, 504],
          [588, 496],
          [608, 508],
          [616, 548],
          [622, 592],
          [630, 596],
          [630, 612],
          [622, 634],
          [486, 632],
          [494, 560],
        ],
        attachPaths: [
          // Rest-hidden round-cap waist overlap tucked strictly inside solid black trousers (0.00% rest delta)
          { d: "M 494 627 L 516 633", strokeWidth: 12, strokeLinecap: "round" },
          { d: "M 512 633 L 604 633", strokeWidth: 15, strokeLinecap: "round" },
        ],
        pivot: PERSON_WAIST,
        layer: "front",
      },
      {
        // Trailing left arm & hand pivoting at `LEFT_SHOULDER = [512, 532]` for natural opposite counter-swing.
        // Owns the complete left shoulder cap `[524, 500] -> [474, 514]` so zero shoulder seam or static ledge shows.
        name: "person-left-arm",
        parent: "person-torso",
        fromIsland: 0,
        polygon: [
          [474, 500],
          [522, 500],
          [516, 526],
          [526, 548],
          [512, 594],
          [494, 632],
          [484, 652],
          [468, 704],
          [420, 704],
          [414, 694],
          [413, 666],
          [430, 616],
          [444, 586],
        ],
        baseExcludePolygon: [
          [470, 498],
          [524, 498],
          [524, 548],
          [512, 594],
          [494, 634],
          [484, 654],
          [468, 704],
          [420, 704],
          [414, 694],
          [413, 666],
          [430, 616],
          [444, 586],
        ],
        attachPaths: [
          // Rest-hidden round-cap collar/shoulder overlap tucked strictly inside the existing black stroke
          { d: "M 522 504 Q 510 516 500 528", strokeWidth: 10, strokeLinecap: "round" },
        ],
        pivot: LEFT_SHOULDER,
        layer: "front",
      },
      {
        // Reaching right upper arm pivoting at `RIGHT_SHOULDER = [608, 534]`.
        // Bottom-left underside trimmed cleanly (`x >= 630`) with no inward-swinging armpit attachPath,
        // and masked by `TORSO_INTERIOR_OCC` so its underside can never enter the hollow white sweater chest.
        name: "person-right-arm",
        parent: "person-torso",
        fromIsland: 0,
        polygon: [
          [590, 498],
          [640, 520],
          [670, 536],
          [682, 572],
          [680, 610],
          [630, 610],
          [630, 596],
          [622, 592],
          [614, 548],
        ],
        baseExcludePolygon: [
          [588, 496],
          [640, 520],
          [670, 536],
          [682, 572],
          [680, 610],
          [630, 610],
          [630, 596],
          [622, 592],
          [614, 548],
        ],
        attachPaths: [
          // Rest-hidden round-cap shoulder-collar overlap tucked strictly inside rest ink (0.00% rest delta)
          { d: "M 594 502 Q 610 510 626 522", strokeWidth: 10, strokeLinecap: "round" },
        ],
        pivot: RIGHT_SHOULDER,
        layer: "front",
      },
      {
        // Reaching right forearm pivoting at `RIGHT_ELBOW = [676, 570]` (centered cleanly on the elbow joint).
        // Seam matches `person-right-arm` edge-for-edge along `[670, 536] -> [682, 572] -> [680, 610]` and meets
        // `person-right-hand` cleanly along the wrist cuff `[704, 523] -> [738, 548]`.
        name: "person-right-forearm",
        parent: "person-right-arm",
        fromIsland: 0,
        polygon: [
          [670, 536],
          [684, 526],
          [704, 523],
          [738, 548],
          [744, 568],
          [692, 610],
          [680, 610],
          [682, 572],
        ],
        baseExcludePolygon: [
          [670, 536],
          [684, 526],
          [704, 523],
          [738, 548],
          [744, 568],
          [692, 610],
          [680, 610],
          [682, 572],
        ],
        attachPaths: [
          // Rest-hidden outer elbow contour overlap tucked strictly inside existing black brush contour (0.00% rest delta)
          { d: "M 664 544 Q 676 542 688 534", strokeWidth: 8, strokeLinecap: "round" },
        ],
        pivot: RIGHT_ELBOW,
        layer: "front",
      },
      {
        // Articulated right hand pivoting at `RIGHT_WRIST = [722, 534]` so her pushed-flat door palm
        // relaxes smoothly into a natural downward-hanging hand beside her thigh, strictly left of hinge x=700.
        name: "person-right-hand",
        parent: "person-right-forearm",
        fromIsland: 0,
        polygon: [
          [704, 523],
          [712, 466],
          [750, 466],
          [750, 556],
          [738, 548],
        ],
        baseExcludePolygon: [
          [704, 523],
          [712, 466],
          [750, 466],
          [750, 556],
          [738, 548],
        ],
        attachPaths: [
          // Rest-hidden round-cap wrist-outline overlaps tucked strictly inside existing black strokes (0.00% rest delta)
          { d: "M 705 520 L 708 531", strokeWidth: 6, strokeLinecap: "round" },
          { d: "M 738 525 L 733 541", strokeWidth: 6, strokeLinecap: "round" },
        ],
        pivot: RIGHT_WRIST,
        layer: "front",
      },
      {
        // Smiling head & ponytail hinged at `PERSON_NECK = [558, 498]`, lagging ~90ms behind torso/stride.
        name: "person-head",
        parent: "person-torso",
        fromIsland: 0,
        polygon: [
          [464, 384],
          [626, 384],
          [626, 502],
          [588, 504],
          [558, 512],
          [524, 502],
          [464, 502],
        ],
        baseExcludePolygon: [
          [464, 384],
          [626, 384],
          [626, 502],
          [588, 502],
          [558, 508],
          [524, 502],
          [464, 504],
        ],
        attachPaths: [
          // Rest-hidden round-cap neck/collar overlaps tucked strictly inside solid black strokes (0.00% rest delta)
          { d: "M 544 498 L 522 512", strokeWidth: 13, strokeLinecap: "round" },
          { d: "M 572 499 L 600 505", strokeWidth: 12, strokeLinecap: "round" },
        ],
        pivot: PERSON_NECK,
        layer: "front",
      },
    ],
    extras: [
      {
        // Rest-hidden upper door-panel lower-left vertical border & corner continuation (behind her rest hand).
        // Parented to `door` so it tracks the door swing and stays masked by `worldHoles` while her hand is on the door,
        // revealing a crisp unbroken recessed panel once her hand drops away (initialOpacity 0 -> 0.00% rest delta).
        name: "door-panel-ext",
        parent: "door",
        d: "M 733.5 450 L 733.5 520 L 753 520",
        stroke: "currentColor",
        strokeWidth: 9,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        initialOpacity: 0,
        pivot: DOOR_HINGE,
        layer: "back",
      },
      {
        // Rest-hidden rounded outer-elbow sleeve bridge parented to `person-right-arm` (initialOpacity 0 -> 0.00% rest delta).
        // Fades in cleanly as the forearm extends downward past +12 deg so the outer sleeve outline never breaks.
        name: "right-elbow-seal",
        parent: "person-right-arm",
        d: "M 664 538 Q 689 544 709 558",
        stroke: "currentColor",
        strokeWidth: 9,
        strokeLinecap: "round",
        initialOpacity: 0,
        pivot: RIGHT_ELBOW,
        layer: "front",
      },
      {
        // Rest-hidden outer-wrist contour bridge parented to `person-right-forearm` (initialOpacity 0 -> 0.00% rest delta).
        // Closes the outer wrist wedge as `person-right-hand` relaxes CW (+30 deg) into a downward hang.
        name: "right-wrist-seal",
        parent: "person-right-forearm",
        d: "M 702 524 Q 707 519 713 514",
        stroke: "currentColor",
        strokeWidth: 7,
        strokeLinecap: "round",
        initialOpacity: 0,
        pivot: RIGHT_WRIST,
        layer: "front",
      },
      {
        // Rest-hidden solid-black full upper-pelvis core (x=498..606, y=632..736, initialOpacity 0 -> 0.00% rest delta).
        // Seals the entire hip/crotch seam cleanly under TORSO_WAIST_OCC across the full -18.5 deg back-leg swing.
        name: "pelvis-seal",
        parent: "person-root",
        d: "M 498 632 L 606 632 L 604 696 Q 582 728 558 736 Q 534 728 502 696 Z",
        fill: "currentColor",
        stroke: "none",
        initialOpacity: 0,
        pivot: PERSON_PELVIS,
        layer: "back",
      },
      {
        // Rest-hidden vertical hinge jamb continuation behind her wrist crossing (y=500..612, x=699).
        name: "jamb-ext",
        d: "M 699 500 L 699 612",
        stroke: "currentColor",
        strokeWidth: 18,
        strokeLinecap: "butt",
        initialOpacity: 0,
        pivot: [699, 556],
        layer: "back",
      },
      {
        // Rest-hidden outer left doorframe jamb continuation revealed cleanly behind her as she walks into the room.
        name: "left-jamb-ext",
        d: "M 411 530 L 407 917",
        stroke: "currentColor",
        strokeWidth: 18,
        strokeLinecap: "butt",
        initialOpacity: 0,
        pivot: [409, 724],
        layer: "back",
      },
      {
        // Rest-hidden inner left doorframe molding continuation passing cleanly through island #10 to the floor.
        name: "inner-left-jamb-ext",
        d: "M 433.5 576 L 429.5 720 L 426.5 914",
        stroke: "currentColor",
        strokeWidth: 8,
        strokeLinecap: "butt",
        initialOpacity: 0,
        pivot: [430, 745],
        layer: "back",
      },
      {
        // Rest-hidden floor/threshold continuation bridging island #4 under the left jamb into the threshold.
        name: "left-floor-ext",
        d: "M 366 916 L 486 907",
        stroke: "currentColor",
        strokeWidth: 10,
        strokeLinecap: "round",
        initialOpacity: 0,
        pivot: [426, 912],
        layer: "back",
      },
      {
        // Rest-hidden horizontal floor-wedge continuation extending back to x=818 for the wider door opening (scaleX -> 0.68).
        name: "floor-wedge-ext",
        d: "M 818 918 L 908 930",
        stroke: "currentColor",
        strokeWidth: 12,
        strokeLinecap: "butt",
        initialOpacity: 0,
        pivot: [894, 926],
        layer: "back",
      },
    ],
  },
  animate(stage, ctx) {
    // -------------------------------------------------------------------------
    // Phase 1 (0–40%, 0..680ms) + heavy-wood settle: Architectural paneled door
    // swings calmly WIDE open on grounded vertical hinge [700, 555] with
    // critically damped weight (zeta 0.93, zero bounce).
    // -------------------------------------------------------------------------
    const doorScaleX = settle(0.84, { from: 1, at: 0, spring: HEAVY_WOOD_SPRING, within: 1360 });
    const doorDeg = settle(-2.8, { from: 0, at: 0, spring: HEAVY_WOOD_SPRING, within: 1360 });
    const doorScaleY = (ms) => Math.cos((doorDeg(ms) * Math.PI) / 180);
    ctx.track(
      "door",
      {
        rotate: doorDeg,
        skewX: doorDeg,
        scaleX: doorScaleX,
        scaleY: doorScaleY,
      },
      DURATION
    );

    // -------------------------------------------------------------------------
    // Calm Prop Follow-Through: Oversized leaning pencil doorstop tracks flush
    // behind the outer stile (zero penetration) and settles ONCE with gentle
    // friction (no multi-cycle bouncy rock).
    // -------------------------------------------------------------------------
    const doorStileXAt = (ms) => {
      const rad = (doorDeg(ms) * Math.PI) / 180;
      return DOOR_HINGE[0] + (DOOR_STILE_REST_X - DOOR_HINGE[0]) * doorScaleX(ms) * Math.cos(rad);
    };
    const pencilFollow = settle(-4.6, { from: 0, at: 100, spring: PENCIL_FOLLOW_SPRING, within: 1300 });
    const pencilCushion = singleFrictionCushion({ peak: 0.65, at: 680, dur: 520 });
    const pencilRot = (ms) => Math.max(pencilContactDeg(doorStileXAt(ms), 0.8), pencilFollow(ms) + pencilCushion(ms));
    ctx.track("pencil", { rotate: pencilRot }, DURATION);

    // Whisper-quiet pencil floor ticks (~8-12u gentle radial breath, steady opacity: 1, zero spinning)
    const pencilTicks = [
      { name: "pencil-tick-1", at: 520, dx: 8, dy: -9 },
      { name: "pencil-tick-2", at: 600, dx: 11, dy: -5 },
      { name: "pencil-tick-3", at: 680, dx: 10, dy: 3 },
    ];
    for (const pt of pencilTicks) {
      ctx.track(
        pt.name,
        {
          x: go(pt.dx, { at: pt.at, dur: 660, ease: "soft" }),
          y: go(pt.dy, { at: pt.at, dur: 660, ease: "soft" }),
        },
        DURATION
      );
    }

    // -------------------------------------------------------------------------
    // Complete 3-Phase Walk Biomechanics with True Closure & Organic Pacing:
    // - Phase 1 Weight Transfer (0–40%): front foot stays mathematically LOCKED
    //   on the floor (zero moonwalk sliding) while rolling flat (+11.3 deg ankle)
    //   as her pelvis glides calmly forward over it (front leg ~4.5 deg at 480ms,
    //   10.2 deg by 1080ms).
    // - Phase 2 Back-Leg Swing-Through & Flat Plant (15–76%): trailing back foot
    //   pushes off, peaks passing clearance at 760ms (backLegY -66, monotonic rot),
    //   and plants smoothly flat onto the threshold floor at 1260ms (backLegY -54).
    // - Phase 3 Calm Closure (62–96%): weight eases softly down onto BOTH planted
    //   feet, torso straightens upright, far right arm releases the door and settles
    //   around 1420ms cleanly outside the torso contour & behind her near trouser hip
    //   (fingertips strictly left of hinge jamb x=700), left arm relaxes, head settles.
    // -------------------------------------------------------------------------
    const frontLegRot = keys(
      [
        [0, 0],
        [1080, 10.2],
        [DURATION, 10.2],
      ],
      "inOut"
    );
    ctx.track("person-front-leg", { rotate: frontLegRot }, DURATION);

    const frontShoeRot = keys(
      [
        [0, 0],
        [860, 11.3],
        [DURATION, 11.3],
      ],
      "inOut"
    );
    ctx.track("person-front-shoe", { rotate: frontShoeRot }, DURATION);

    const rootRot = keys(
      [
        [0, 0],
        [460, 0.8],
        [1040, -0.5],
        [1520, 0],
        [DURATION, 0],
      ],
      "inOut"
    );

    // Exact inverse-kinematics foot lock: her planted front heel stays locked at x = 592.0 on every frame!
    const rootX = (ms) => {
      const pShoe = xformPt(FRONT_HEEL_REST, FRONT_ANKLE, 0, 0, frontShoeRot(ms));
      const pLeg = xformPt(pShoe, FRONT_HIP, 0, 0, frontLegRot(ms));
      const pRoot = xformPt(pLeg, PERSON_PELVIS, 0, 0, rootRot(ms));
      return FRONT_HEEL_REST[0] - pRoot[0];
    };

    // Gentle inverted-pendulum vault over the supporting front leg, easing softly onto BOTH planted feet at closure
    // (final rootY=6 locks front heel Y at exact rest y=886 alongside X=592).
    const rootY = keys(
      [
        [0, 0],
        [360, -2.0],
        [800, 3.2],
        [1240, 5.2],
        [1440, 7.2],
        [1640, 6.0],
        [DURATION, 6.0],
      ],
      "inOut"
    );
    ctx.track("person-root", { x: rootX, y: rootY, rotate: rootRot }, DURATION);

    // Back-heel ground shadow fades smoothly as her trailing heel lifts off the outside floor
    ctx.track(
      "back-heel-shadow",
      {
        opacity: keys(
          [
            [0, 1],
            [160, 1],
            [480, 0],
            [DURATION, 0],
          ],
          "out"
        ),
      },
      DURATION
    );

    // Trailing back leg: brief push-off (0..220ms), lifted mid-swing passing clearance peaking at 760ms
    // (backLegY -66, strictly monotonic backLegRot without backtracking), then planting smoothly flat
    // onto the threshold floor plane at 1260ms (-5.5 deg CCW, backLegX -10, backLegY -54).
    const backLegRot = keys(
      [
        [0, 0],
        [220, 1.8],
        [760, -3.5],
        [1260, -5.5],
        [DURATION, -5.5],
      ],
      "inOut"
    );
    const backLegX = keys(
      [
        [0, 0],
        [220, 0],
        [760, -6],
        [1260, -10],
        [DURATION, -10],
      ],
      "inOut"
    );
    const backLegY = keys(
      [
        [0, 0],
        [220, -3],
        [760, -66],
        [1260, -54],
        [DURATION, -54],
      ],
      "inOut"
    );
    ctx.track("person-back-leg", { x: backLegX, y: backLegY, rotate: backLegRot }, DURATION);

    // Back shoe: gentle toe push-off (+2.5 deg), lifted passing dorsiflexion (-18.5 deg at 760ms),
    // planting flat on the threshold floor plane at 1260ms (combined -32.0 deg CCW).
    const backShoeRot = keys(
      [
        [0, 0],
        [220, 2.5],
        [760, -18.5],
        [1260, -26.5],
        [DURATION, -26.5],
      ],
      "inOut"
    );
    ctx.track("person-back-shoe", { rotate: backShoeRot }, DURATION);

    // Torso: calm forward lean pushing the door & shifting weight (+3.0 deg), straightening smoothly upright (-0.4 deg)
    const torsoRot = keys(
      [
        [0, 0],
        [460, 3.0],
        [1040, 1.2],
        [1500, -0.4],
        [DURATION, -0.4],
      ],
      "inOut"
    );
    ctx.track("person-torso", { rotate: torsoRot }, DURATION);

    // Trailing left arm: subtle natural counterbalance, then relaxes cleanly beside her left hip (-11 deg, open silhouette)
    const leftArmRot = keys(
      [
        [0, 0],
        [460, 3.8],
        [1060, -8.5],
        [1500, -11],
        [DURATION, -11],
      ],
      "inOut"
    );
    ctx.track("person-left-arm", { rotate: leftArmRot }, DURATION);

    // Far right arm + forearm + wrist:
    // - Phase 1 (0..180ms): calmly pushes the paneled door open (-2.5 / +1.5 / 0) with rightArmX = 0.
    // - Phase 2 (180..860ms): smoothly unfolds off the upper door panel (at 420ms: rar=17, rfr=-2, rax=-2
    //   so elbow stays cleanly outside sweater with zero seam crossing and hand clears doorknob #3).
    // - Phase 3 (860..1440ms): settles organically into a relaxed hang beside her right side (rax=-2,
    //   rar=+55, rfr=+78, rhr=+29) so the upper sleeve hangs visibly outside the right torso contour (x>=620),
    //   the far forearm/hand tucks cleanly behind her unbroken near front trouser hip (zero hip notch),
    //   and her fingertips rest strictly left of the x=700 door hinge jamb (world x <= 682).
    const rightArmRot = keys(
      [
        [0, 0],
        [180, -2.5],
        [420, 17],
        [806, 40],
        [1210, 53],
        [1460, 55],
        [DURATION, 55],
      ],
      "inOut"
    );
    const rightArmX = keys(
      [
        [0, 0],
        [180, 0],
        [420, -2],
        [806, -2],
        [1210, -2],
        [1460, -2],
        [DURATION, -2],
      ],
      "inOut"
    );
    const rightArmY = keys(
      [
        [0, 0],
        [180, 0],
        [420, 0.5],
        [806, 1.5],
        [1460, 2.5],
        [DURATION, 2.5],
      ],
      "inOut"
    );
    ctx.track("person-right-arm", { x: rightArmX, y: rightArmY, rotate: rightArmRot }, DURATION);

    const rightForearmRot = keys(
      [
        [0, 0],
        [180, 1.5],
        [420, -2],
        [620, 32],
        [806, 54],
        [1210, 75],
        [1460, 79],
        [DURATION, 79],
      ],
      "inOut"
    );
    ctx.track("person-right-forearm", { rotate: rightForearmRot }, DURATION);

    const rightHandRot = keys(
      [
        [0, 0],
        [180, 0],
        [420, -2],
        [806, 18],
        [1210, 27],
        [1460, 30],
        [DURATION, 30],
      ],
      "inOut"
    );
    ctx.track("person-right-hand", { rotate: rightHandRot }, DURATION);

    // Head + ponytail: calm trailing poise into a quiet, warm look-around settle (zero spring bounce)
    const headRot = keys(
      [
        [0, 0],
        [340, 1.6],
        [880, -2.4],
        [1340, 0.8],
        [1620, 0],
        [DURATION, 0],
      ],
      "inOut"
    );
    ctx.track("person-head", { rotate: headRot }, DURATION);

    // -------------------------------------------------------------------------
    // Dynamic theme-neutral SVG occluder masks (#000000 holes on #ffffff),
    // stile slotClip, and rest-hidden jamb/floor/pelvis continuations.
    // -------------------------------------------------------------------------
    const pencilSlot = stage.svg?.querySelector?.('clipPath[id$="-slot-pencil"] polygon') ?? null;
    const floorExtSlot = attachDynamicClip(stage, "floor-wedge-ext", "floor-wedge");
    const floorExtPath = stage.extras?.get("floor-wedge-ext") ?? null;
    const doorPanelExtPath = stage.extras?.get("door-panel-ext") ?? null;
    const rightElbowSealPath = stage.extras?.get("right-elbow-seal") ?? null;
    const rightWristSealPath = stage.extras?.get("right-wrist-seal") ?? null;
    const pelvisSealPath = stage.extras?.get("pelvis-seal") ?? null;
    const jambExtPath = stage.extras?.get("jamb-ext") ?? null;
    const leftJambExtPath = stage.extras?.get("left-jamb-ext") ?? null;
    const innerLeftJambExtPath = stage.extras?.get("inner-left-jamb-ext") ?? null;
    const leftFloorExtPath = stage.extras?.get("left-floor-ext") ?? null;

    // World-space occluders masking static background + door behind her entire 10-part articulated body
    const worldHoles = attachSharedMask(
      stage,
      ["base", "jamb-ext", "left-jamb-ext", "inner-left-jamb-ext", "left-floor-ext", "door"],
      "person-world",
      10
    );
    // person-root-local occluders masking dark trousers & pelvis-seal (since all three live inside person-root):
    // [0] near left sleeve swinging in front of back hip, [1] hollow white sweater strictly above waistband.
    // The far right arm sits BEHIND her torso and near front trouser so it never cuts a notch into her black hip.
    const legArmHoles = attachSharedMask(
      stage,
      ["person-back-leg", "person-front-leg", "pelvis-seal"],
      "arms-over-legs",
      2
    );
    // person-root-local editorial separation rim masking person-back-leg (+ child person-back-shoe) behind
    // the planted front leg & shoe once her trailing foot swings into the closed arrival stance.
    const frontOverBackHoles = attachSharedMask(stage, ["person-back-leg"], "front-over-back", 2);
    // Local-space sleeve occluder masking torso's own ink strictly under the near left arm (never masking far right arm)
    const torsoLeftArmHole = attachSelfArtMask(stage, "person-torso", "arms-over-torso", 1);
    // Local-space occluders on far right upper arm's own ink: [0] forearm at elbow bend, [1] torso interior, [2] front trouser hip
    const rightArmSelfHoles = attachSelfArtMask(stage, "person-right-arm", "right-arm-self-occ", 3);
    // Local-space occluders on far right forearm's own ink: [0] torso interior, [1] near front trouser hip
    const rightForearmSelfHoles = attachSelfArtMask(stage, "person-right-forearm", "right-forearm-self-occ", 2);
    // Local-space occluder on far right hand's own ink: tucks cleanly behind near front trouser hip
    const rightHandSelfHole = attachSelfArtMask(stage, "person-right-hand", "right-hand-self-occ", 1);

    const updateDynamicMasks = (ms) => {
      // 1. Synchronize pencil stile slotClip & floor-wedge continuation with wide-opening door stile
      if (pencilSlot || floorExtSlot || floorExtPath) {
        const rad = (doorDeg(ms) * Math.PI) / 180;
        const sx = doorScaleX(ms);
        const stileX = DOOR_HINGE[0] + (DOOR_STILE_REST_X - DOOR_HINGE[0]) * sx * Math.cos(rad);
        if (pencilSlot) {
          const clipX = Math.round((stileX - 1) * 10) / 10;
          pencilSlot.setAttribute(
            "points",
            polyStr([
              [clipX, 520],
              [1200, 520],
              [1200, 1000],
              [clipX, 1000],
            ])
          );
        }
        if (floorExtSlot || floorExtPath) {
          const openU = clamp01((1 - sx) / 0.025);
          if (floorExtSlot) {
            const leftX = Math.round((894 + (stileX - 6 - 894) * openU) * 10) / 10;
            floorExtSlot.setAttribute(
              "points",
              polyStr([
                [leftX, 904],
                [908, 904],
                [908, 946],
                [leftX, 946],
              ])
            );
          }
          if (floorExtPath?.style) {
            floorExtPath.style.opacity =
              openU <= 0.001 ? "0" : String(Math.round(Math.min(1, openU * 2) * 1000) / 1000);
          }
        }
      }

      // 2. Synchronize rest-hidden jamb/floor/pelvis continuations + 9-part skeletal occluder masks
      const rx = rootX(ms);
      const ry = rootY(ms);
      const rr = rootRot(ms);
      const blr = backLegRot(ms);
      const blx = backLegX(ms);
      const bly = backLegY(ms);
      const bsr = backShoeRot(ms);
      const flr = frontLegRot(ms);
      const fsr = frontShoeRot(ms);
      const tr = torsoRot(ms);
      const lar = leftArmRot(ms);
      const rar = rightArmRot(ms);
      const rax = rightArmX(ms);
      const ray = rightArmY(ms);
      const rfr = rightForearmRot(ms);
      const rhr = rightHandRot(ms);
      const hr = headRot(ms);

      const moveU = clamp01((Math.abs(rx) + Math.abs(blr) * 0.6 + Math.abs(flr) * 0.6 - 0.25) / 2.0);
      const opStr = moveU <= 0.001 ? "0" : String(Math.round(moveU * 1000) / 1000);
      if (jambExtPath?.style) jambExtPath.style.opacity = opStr;
      if (leftJambExtPath?.style) leftJambExtPath.style.opacity = opStr;
      if (innerLeftJambExtPath?.style) innerLeftJambExtPath.style.opacity = opStr;
      if (leftFloorExtPath?.style) leftFloorExtPath.style.opacity = opStr;
      if (pelvisSealPath?.style) pelvisSealPath.style.opacity = opStr;
      if (doorPanelExtPath?.style) doorPanelExtPath.style.opacity = opStr;
      if (rightElbowSealPath?.style) {
        const elbowU = clamp01((rfr - 10) / 26);
        rightElbowSealPath.style.opacity = elbowU <= 0.001 ? "0" : String(Math.round(elbowU * 1000) / 1000);
      }
      if (rightWristSealPath?.style) {
        const wristU = clamp01((rhr - 6) / 18);
        rightWristSealPath.style.opacity = wristU <= 0.001 ? "0" : String(Math.round(wristU * 1000) / 1000);
      }

      const toRoot = (pt) => xformPt(pt, PERSON_PELVIS, rx, ry, rr);
      const torsoToRoot = (pt) => xformPt(pt, PERSON_WAIST, 0, 0, tr);
      const torsoToWorld = (pt) => toRoot(torsoToRoot(pt));
      const backLegToRoot = (pt) => xformPt(pt, BACK_HIP, blx, bly, blr);
      const backLegToWorld = (pt) => toRoot(backLegToRoot(pt));
      const frontLegToRoot = (pt) => xformPt(pt, FRONT_HIP, 0, 0, flr);
      const frontLegToWorld = (pt) => toRoot(frontLegToRoot(pt));

      const leftArmLocal = LEFT_ARM_TORSO_OCC.map((pt) => xformPt(pt, LEFT_SHOULDER, 0, 0, lar));
      const rightForearmInUpper = RIGHT_FOREARM_ELBOW_OCC.map((pt) => xformPt(pt, RIGHT_ELBOW, 0, 0, rfr));
      const torsoInteriorInUpper = TORSO_INTERIOR_OCC.map((pt) => invXformPt(pt, RIGHT_SHOULDER, rax, ray, rar));
      const torsoInteriorInForearm = torsoInteriorInUpper.map((pt) => invXformPt(pt, RIGHT_ELBOW, 0, 0, rfr));
      const frontLegHipInTorso = FRONT_LEG_HIP_OCC.map((pt) =>
        invXformPt(frontLegToRoot(pt), PERSON_WAIST, 0, 0, tr)
      );
      const frontLegHipInUpper = frontLegHipInTorso.map((pt) => invXformPt(pt, RIGHT_SHOULDER, rax, ray, rar));
      const frontLegHipInForearm = frontLegHipInUpper.map((pt) => invXformPt(pt, RIGHT_ELBOW, 0, 0, rfr));
      const frontLegHipInHand = frontLegHipInForearm.map((pt) => invXformPt(pt, RIGHT_WRIST, 0, 0, rhr));

      if (torsoLeftArmHole) {
        torsoLeftArmHole.setAttribute("points", polyStr(leftArmLocal));
      }
      if (Array.isArray(rightArmSelfHoles)) {
        rightArmSelfHoles[0].setAttribute("points", polyStr(rightForearmInUpper));
        rightArmSelfHoles[1].setAttribute("points", polyStr(torsoInteriorInUpper));
        rightArmSelfHoles[2].setAttribute("points", polyStr(frontLegHipInUpper));
      }
      if (Array.isArray(rightForearmSelfHoles)) {
        rightForearmSelfHoles[0].setAttribute("points", polyStr(torsoInteriorInForearm));
        rightForearmSelfHoles[1].setAttribute("points", polyStr(frontLegHipInForearm));
      }
      if (rightHandSelfHole) {
        rightHandSelfHole.setAttribute("points", polyStr(frontLegHipInHand));
      }

      if (Array.isArray(frontOverBackHoles)) {
        // Calibrated to the actual back-leg arrival angle (-5.5 deg) so editorial leg separation
        // smoothly reaches full 1.0 strength at arrival while staying 0.000 at frame 0.
        const sepU = clamp01((-blr - 1.5) / 3.8);
        const sepOp = sepU <= 0.001 ? "0" : String(Math.round(sepU * 1000) / 1000);
        const frontLegSepRoot = FRONT_LEG_SEP_OCC.map(frontLegToRoot);
        const frontShoeSepRoot = FRONT_SHOE_SEP_OCC.map((pt) => frontLegToRoot(xformPt(pt, FRONT_ANKLE, 0, 0, fsr)));
        frontOverBackHoles[0].setAttribute("points", polyStr(frontLegSepRoot));
        frontOverBackHoles[0].setAttribute("fill-opacity", sepOp);
        frontOverBackHoles[1].setAttribute("points", polyStr(frontShoeSepRoot));
        frontOverBackHoles[1].setAttribute("fill-opacity", sepOp);
      }

      if (Array.isArray(legArmHoles)) {
        const leftArmRoot = LEFT_ARM_TORSO_OCC.map((pt) => torsoToRoot(xformPt(pt, LEFT_SHOULDER, 0, 0, lar)));
        const torsoWaistRoot = TORSO_WAIST_OCC.map(torsoToRoot);
        legArmHoles[0].setAttribute("points", polyStr(leftArmRoot));
        legArmHoles[1].setAttribute("points", polyStr(torsoWaistRoot));
      }

      if (Array.isArray(worldHoles)) {
        const leftArmWorld = LEFT_ARM_OCCLUDER.map((pt) => torsoToWorld(xformPt(pt, LEFT_SHOULDER, 0, 0, lar)));
        const rightArmWorld = RIGHT_ARM_OCCLUDER.map((pt) => torsoToWorld(xformPt(pt, RIGHT_SHOULDER, rax, ray, rar)));
        const rightForearmWorld = RIGHT_FOREARM_OCCLUDER.map((pt) =>
          torsoToWorld(xformPt(xformPt(pt, RIGHT_ELBOW, 0, 0, rfr), RIGHT_SHOULDER, rax, ray, rar))
        );
        const rightHandWorld = RIGHT_HAND_OCCLUDER.map((pt) =>
          torsoToWorld(
            xformPt(xformPt(xformPt(pt, RIGHT_WRIST, 0, 0, rhr), RIGHT_ELBOW, 0, 0, rfr), RIGHT_SHOULDER, rax, ray, rar)
          )
        );
        const torsoWorld = TORSO_OCCLUDER.map(torsoToWorld);
        const headWorld = HEAD_OCCLUDER.map((pt) => torsoToWorld(xformPt(pt, PERSON_NECK, 0, 0, hr)));
        // Keep back-leg world occluder strictly below the waistband (y >= 624 in person-root space)
        // so lifting the trailing leg onto the indoor floor plane never clips background ink above her waist.
        const backLegWorld = BACK_LEG_OCCLUDER.map((pt) => {
          const pRoot = backLegToRoot(pt);
          return toRoot([pRoot[0], Math.max(624, pRoot[1])]);
        });
        const backShoeWorld = BACK_SHOE_OCCLUDER.map((pt) => backLegToWorld(xformPt(pt, BACK_ANKLE, 0, 0, bsr)));
        const frontLegWorld = FRONT_LEG_OCCLUDER.map(frontLegToWorld);
        const frontShoeWorld = FRONT_SHOE_OCCLUDER.map((pt) => frontLegToWorld(xformPt(pt, FRONT_ANKLE, 0, 0, fsr)));

        worldHoles[0].setAttribute("points", polyStr(torsoWorld));
        worldHoles[1].setAttribute("points", polyStr(headWorld));
        worldHoles[2].setAttribute("points", polyStr(leftArmWorld));
        worldHoles[3].setAttribute("points", polyStr(rightArmWorld));
        worldHoles[4].setAttribute("points", polyStr(rightForearmWorld));
        worldHoles[5].setAttribute("points", polyStr(backLegWorld));
        worldHoles[6].setAttribute("points", polyStr(backShoeWorld));
        worldHoles[7].setAttribute("points", polyStr(frontLegWorld));
        worldHoles[8].setAttribute("points", polyStr(frontShoeWorld));
        worldHoles[9].setAttribute("points", polyStr(rightHandWorld));
      }
    };

    updateDynamicMasks(0);
    ctx.tween({
      duration: DURATION,
      onUpdate: (_u, ms) => updateDynamicMasks(ms),
    });

    // -------------------------------------------------------------------------
    // Whisper-quiet welcoming doorway ticks (~9-12u gentle breath, steady opacity: 1, zero spinning)
    // -------------------------------------------------------------------------
    const welcomeTicks = [
      { name: "tick-left", at: 820, dx: -9, dy: -8 },
      { name: "tick-top", at: 920, dx: 5, dy: -11 },
    ];
    for (const tk of welcomeTicks) {
      ctx.track(
        tk.name,
        {
          x: go(tk.dx, { at: tk.at, dur: 640, ease: "soft" }),
          y: go(tk.dy, { at: tk.at, dur: 640, ease: "soft" }),
        },
        DURATION
      );
    }
  },
};
