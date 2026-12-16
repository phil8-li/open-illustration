import {
  EASES,
  clamp01,
  smoother,
  settle,
  pathTrack,
  go,
} from "../../../../animation/engine/physics.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";
const DURATION = 1310;
const APPROACH_MS = 340;
const DRAW_DUR = 560;
const DRAW_END_MS = APPROACH_MS + DRAW_DUR; // 900 ms (68.7% of clock)
const LIFT_AT = DRAW_END_MS - 20; // 880 ms — seamless momentum carry off the mark
const LIFT_DUR = 370; // settles calmly by 1250 ms (95.4% of clock)
const ROLL_END_MS = 1250;
const TICK_BREATH_AT = 470;
const TICK_BREATH_DUR = 740; // settles cleanly at 1210 ms alongside the poised lift

// Critically damped spring (zeta 0.92, zero rebound) for calm, poised lift closure
const LIFT_SPRING = { freq: 1.55, zeta: 0.92 };

// Exact graphite nib apex of the bold brush-pen pencil (island #1) at rest
const REST_TIP = [696, 644];

let maskUid = 0;

// Exact measured centerline of the flowing fude brush S-wave (from island #1, x=512..696),
// tracing left-to-right from the rounded start tip over the upper crest, through the lower belly,
// and up into the resting graphite nib apex.
const S_WAVE_CENTERLINE = [
  [515, 641],
  [524, 635],
  [536, 627],
  [550, 621],
  [564, 617.5],
  [577, 617],
  [592, 620],
  [607, 626],
  [622, 635],
  [637, 643.5],
  [652, 649.5],
  [667, 651.5],
  [682, 649.5],
  [696, 644],
];

const START_X = S_WAVE_CENTERLINE[0][0]; // 515
const START_DX = START_X - REST_TIP[0]; // -181
const START_DY = S_WAVE_CENTERLINE[0][1] - REST_TIP[1]; // -3
const TOUCHDOWN_DEG = -3.2;
const LIFTOFF_DEG = 2.3; // gentle 5.5 deg single monotonic wrist arc

// Hollow interior silhouette of the pencil barrel (strictly inside island #1's outer ink contours,
// with >30u clearance from the note page and ink ticks at rest for 0.00% rest delta). Masks the
// note page and background ticks whenever the pencil sweeps in front so the barrel stays solid opaque.
const PENCIL_PAGE_OCCLUDER = [
  [1072, 178],
  [1044, 198],
  [1014, 224],
  [976, 258],
  [918, 315],
  [838, 395],
  [764, 475],
  [736, 550],
  [718, 598],
  [706, 636],
  [750, 622],
  [836, 595],
  [896, 550],
  [972, 475],
  [1048, 395],
  [1128, 315],
  [1170, 260],
  [1168, 220],
  [1140, 186],
  [1106, 174],
];

/** Smooth launch ease for approach: zero initial jerk, steady travel, zero-velocity touch-down. */
const approachEase = (u) => EASES.inOut(u) ** 1.75;

/** Calm, unhurried painterly cadence: zero-velocity touch-down, steady flowing middle, silky release. */
const drawCadence = (u) => {
  const v = clamp01(u);
  return 0.6 * EASES.inOut(v) + 0.4 * smoother(v);
};

/**
 * C1-smooth curved arc whose perpendicular bow follows the eased progress `prog(ms)`
 * rather than raw linear `u`, guaranteeing zero launch and landing velocity in both axes.
 */
function smoothArc(dx, dy, { bow = 0, prog }) {
  const dist = Math.hypot(dx, dy) || 1;
  let nx = -dy / dist;
  let ny = dx / dist;
  if (ny > 0) {
    nx = -nx;
    ny = -ny;
  }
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

function mountPencilOccluder(stage) {
  const defs = stage.svg?.querySelector?.("defs");
  const doc = stage.svg?.ownerDocument;
  const baseMover = stage.actors.get("base");
  const baseLayer = baseMover?.parentElement?.parentElement;
  const backLayer = stage.svg?.querySelector?.('[data-layer-order="back"]');
  if (!defs || !doc || !baseLayer) return null;

  const maskId = `oi-anm-pencil-occ-${++maskUid}`;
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

  const outer = doc.createElementNS(SVG_NS, "g");
  outer.setAttribute("transform", `translate(${REST_TIP[0]}, ${REST_TIP[1]})`);
  const mover = doc.createElementNS(SVG_NS, "g");
  if (mover?.style) mover.style.transformOrigin = "0px 0px";
  const inner = doc.createElementNS(SVG_NS, "g");
  inner.setAttribute("transform", `translate(${-REST_TIP[0]}, ${-REST_TIP[1]})`);

  const poly = doc.createElementNS(SVG_NS, "polygon");
  poly.setAttribute("points", PENCIL_PAGE_OCCLUDER.map(([x, y]) => `${x},${y}`).join(" "));
  poly.setAttribute("fill", "#000000");

  inner.append(poly);
  mover.append(inner);
  outer.append(mover);
  mask.append(outer);
  defs.append(mask);
  baseLayer.setAttribute("mask", `url(#${maskId})`);
  if (backLayer) backLayer.setAttribute("mask", `url(#${maskId})`);

  return mover;
}

/**
 * Whisper-subtle outward breath along each ink tick's radial stem direction (~11.5u),
 * steady opacity: 1 throughout with zero chasing, flinging, or spinning.
 */
function buildTickBreath({ holdX, holdY, holdRot }) {
  return {
    x: go(holdX, { at: TICK_BREATH_AT, dur: TICK_BREATH_DUR, ease: "inOut" }),
    y: go(holdY, { at: TICK_BREATH_AT, dur: TICK_BREATH_DUR, ease: "inOut" }),
    rotate: go(holdRot, { at: TICK_BREATH_AT, dur: TICK_BREATH_DUR, ease: "inOut" }),
  };
}

export default {
  key: "ink/add-note-micro",
  style: "ink",
  name: "add-note-micro",
  id: "A20",
  title: "Make the first mark",
  src: "artwork/add-note-micro-v2.svg",
  format: "micro-spot",
  rung: 1,
  rungWhy:
    "Rung 1 expresses one unhurried, painterly brush gesture using only the illustration's bold ink: the pencil glides gently out of rest to the left tip while clearing the prior mark beneath the nib, draws the S-wave in one soft monotonic wrist arc (-3.2 to +2.3 deg, L-34, L-33), and lifts ~23u into a calm, poised rest above the finished mark as both ink ticks breathe subtly outward (~11.5u) at steady opacity.",
  means:
    "A tilted note page with a folded corner, a bold flowing S-wave brush stroke, a short pencil, and two bold ink ticks: the pencil glides smoothly to the mark's start while clearing the prior line, paints the S-wave in one calm wrist arc, and lifts into a poised rest above the mark as both ticks breathe gently outward.",
  says:
    "Pencil glides softly back, paints one calm S-wave under the nib, and lifts into poised rest as both ticks breathe.",
  trigger: "hover",
  holds: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the tilted note page, completed bold brush S-wave, pencil, and two ink ticks stay clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Pencil eases gently out of rest along a low curve to the left start tip (-3.2 deg touch-down) while the prior ink stroke clears smoothly beneath the retreating nib",
    },
    {
      at: 340,
      label: "Pencil paints the S-wave end-to-end in one unhurried, continuous painterly stroke and gentle 5.5 deg monotonic wrist arc (-3.2 to +2.3 deg) with ink revealed directly under the nib (L-34)",
    },
    {
      at: 880,
      label: "Stroke flows seamlessly into a critically damped ~23u poised wrist lift above the finished mark as both visible ink ticks settle into a whisper-subtle ~11.5u outward breath",
    },
  ],
  rig: {
    basePivot: [549, 658],
    actors: [
      // Island #2: left bold ink tick above the pencil; base(719,400) -> tip(690,310)
      { name: "tick-left", islands: [2], pivot: [718, 398], layer: "back" },
      // Island #3: right bold ink tick above the pencil; base(763,385) -> tip(782,310)
      { name: "tick-right", islands: [3], pivot: [764, 386], layer: "back" },
    ],
    cuts: [
      {
        // Flowing bold brush S-wave carved cleanly from island #1 right at the graphite nib junction.
        // Includes a rest-hidden rounded brush cap tucked strictly inside the solid black nib tip
        // so frame 0 is 0.00% delta and the completed stroke ends in a natural rounded brush tip on lift-off.
        name: "ink-stroke",
        fromIsland: 1,
        maskOutFromBase: false,
        polygon: [
          [500, 595],
          [696, 595],
          [698, 629],
          [708, 653],
          [708, 672],
          [500, 672],
        ],
        attachPaths: [
          { d: "M 696 643 L 702 640", strokeWidth: 20, strokeLinecap: "round" },
        ],
        pivot: [604, 634],
        layer: "front",
        reveal: {
          name: "ink-stroke",
          rect: [506, 595, 208, 80],
        },
      },
      {
        // Complete bold brush pencil carved cleanly from island #1 (overlapping 6px into the solid black
        // nib junction for a crisp pointed graphite apex on lift-off) + enclosed eraser dry-brush flecks #4 & #5.
        name: "pencil",
        fromIsland: 1,
        polygon: [
          [698, 629],
          [692, 648],
          [708, 653],
          [708, 672],
          [1200, 672],
          [1200, 145],
          [696, 145],
          [696, 595],
        ],
        baseExcludePolygon: [
          [500, 145],
          [1200, 145],
          [1200, 675],
          [500, 675],
        ],
        includeIslands: [4, 5],
        pivot: REST_TIP,
        layer: "front",
      },
    ],
    extras: [
      // Rest-hidden tangent-matched continuation bridging the sticky note's right border behind the resting pencil barrel.
      // Mounted under `parent: "base"` so PENCIL_PAGE_OCCLUDER masks it whenever the barrel crosses over,
      // and faded 0->1 once the pencil moves off REST_TIP (0.00% rest delta, clean edge across 8%..96%).
      {
        name: "note-edge-bridge",
        parent: "base",
        layer: "back",
        d: "M 718 488 L 862 618",
        strokeWidth: 23,
        strokeLinecap: "round",
        pivot: [790, 552],
      },
    ],
  },
  animate(stage, ctx) {
    const occMover = mountPencilOccluder(stage);

    // Beat 1 (0..340 ms): Silky, calm glide along a low C1-smooth curve to the left start tip [515, 641]
    // Gentle power-weighted ease-in-out softens the opening at 8% while landing at zero velocity at 340 ms.
    const approachArc = smoothArc(START_DX, START_DY, {
      bow: 10,
      prog: go(1, { at: 0, dur: APPROACH_MS, ease: approachEase }),
    });

    // Beat 2 (340..900 ms): Single unhurried, painterly brush stroke tracing the S-wave end-to-end
    const waveTrack = pathTrack(S_WAVE_CENTERLINE, {
      rest: REST_TIP,
      at: APPROACH_MS,
      dur: DRAW_DUR,
      ease: drawCadence,
      hold: true,
    });

    // Beat 3 (880..1250 ms): Calm, critically damped ~23u poised wrist lift along the barrel axis
    // into a grounded resting pose above the completed mark (zero overshoot, rebound, or velocity kink).
    const liftArc = smoothArc(17, -16, {
      bow: 5,
      prog: settle(1, { from: 0, at: LIFT_AT, spring: LIFT_SPRING, within: LIFT_DUR }),
    });

    // ONE calm monotonic wrist arc: soft -3.2 deg touch-down on approach (0..340 ms),
    // rolling once monotonically from -3.2 deg to +2.3 deg (5.5 deg total) across draw and poised lift.
    const rollSpan = ROLL_END_MS - APPROACH_MS;
    const pencilTracks = {
      x: (ms) => {
        if (ms <= 0) return 0;
        if (ms < APPROACH_MS) return approachArc.x(ms);
        return waveTrack.x(ms) + liftArc.x(ms);
      },
      y: (ms) => {
        if (ms <= 0) return 0;
        if (ms < APPROACH_MS) return approachArc.y(ms);
        return waveTrack.y(ms) + liftArc.y(ms);
      },
      rotate: (ms) => {
        if (ms <= 0) return 0;
        if (ms < APPROACH_MS) {
          return TOUCHDOWN_DEG * approachEase(ms / APPROACH_MS);
        }
        const u = clamp01((ms - APPROACH_MS) / rollSpan);
        return TOUCHDOWN_DEG + (LIFTOFF_DEG - TOUCHDOWN_DEG) * EASES.inOut(u);
      },
    };

    ctx.track("pencil", pencilTracks, DURATION);
    if (occMover) ctx.track(occMover, pencilTracks, DURATION);

    // Smoothly fade the sticky note's right-edge continuation 0->1 once the pencil moves off REST_TIP
    // so frame 0 has 0.00% rest delta while the page contour stays whole across 8%..96% (masked by PENCIL_PAGE_OCCLUDER).
    ctx.track(
      "note-edge-bridge",
      {
        opacity: (ms) => {
          if (ms <= 24) return 0;
          if (ms < 140) return EASES.inOut((ms - 24) / 116);
          return 1;
        },
      },
      DURATION
    );

    // Coupled bold brush-stroke reveal locked 1:1 to the graphite nib across both retreat (0..340 ms)
    // and forward painterly draw (340..900 ms) with zero discontinuity at touch-down or lift-off (L-34, L-33).
    const retreatSpan = REST_TIP[0] - START_X;
    const drawSpan = REST_TIP[0] - 512;
    ctx.sweepReveal("ink-stroke", {
      axis: "width",
      from: 0,
      to: 208,
      duration: DURATION,
      delay: 0,
      retractFirst: false,
      ease: (u) => {
        const ms = u * DURATION;
        if (ms <= 0) return 1;
        if (ms < APPROACH_MS) {
          const nibX = REST_TIP[0] + approachArc.x(ms);
          return clamp01((nibX - START_X) / retreatSpan);
        }
        if (ms < DRAW_END_MS) {
          const nibX = REST_TIP[0] + waveTrack.x(ms);
          return clamp01((nibX - 512) / drawSpan);
        }
        return 1;
      },
    });

    // Both ink ticks stay calmly visible at steady opacity: 1 with only a whisper-subtle ~11.5u
    // outward breath along their natural radial stem directions (zero flinging, chasing, or spinning).
    ctx.track(
      "tick-left",
      buildTickBreath({
        holdX: -5,
        holdY: -10.5,
        holdRot: -2.2,
      }),
      DURATION
    );

    ctx.track(
      "tick-right",
      buildTickBreath({
        holdX: 3.5,
        holdY: -11,
        holdRot: 2.2,
      }),
      DURATION
    );
  },
};
