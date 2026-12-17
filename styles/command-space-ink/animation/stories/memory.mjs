import { arc, go, lunge, sum } from "../../../../animation/engine/physics.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";
const DURATION = 1140;

// Critically damped illustration springs (zeta >= 0.86) for calm, weighty, bounce-free motion:
const CALM_GUIDE = { freq: 1.15, zeta: 0.9 };
const CALM_SETTLE = { freq: 1.2, zeta: 0.92 };
const CALM_NOD = { freq: 1.5, zeta: 0.88 };
const CALM_SWING = { freq: 1.15, zeta: 0.88 };
const CALM_CUSHION = { freq: 1.25, zeta: 0.94 };
const CALM_BREATH = { freq: 1.25, zeta: 0.92 };

// Exact anatomical & mechanical pivots measured from pixel scans of memory-v3.svg (1448x1086):
// - Perched person sits on the right open page upper rim at SEAT_PIVOT=[912, 444], with
//   skeletal child `person-head` hinged at NECK_PIVOT=[890, 294] (soft approving nod at closure).
// - Tall star-finial bookmark shaft glides in one smooth, deliberate stroke down its exact (-9 : +78)
//   spine channel into the stationary spine slotClip (overlapping base's black spine by 32px so zero
//   white slit opens), while unmasked `bookmark-star` rides rigidly and settles still at [745, 272].
// - Bottom swallowtail ribbon tail slips smoothly out the bottom spine behind its stationary slotClip
//   and settles calmly in one gentle weighted swing.
const SEAT_PIVOT = [912, 444];
const NECK_PIVOT = [890, 294];
const SHAFT_PIVOT = [734, 480];
const STAR_PIVOT = [745, 272];
const TAIL_PIVOT = [604, 874];

let maskUid = 0;

// Opaque silhouette of the perched person's hollow white hands, arms, sweater torso, and seated calves/shoes.
// Masks `bookmark-shaft` and `page-rim-bridge` (never `bookmark-star`) so the person stays 100% opaque
// in front of the gliding black ribbon and right page rim in light and dark mode.
const PERSON_HANDS_OCCLUDER = [
  [750, 304],
  [788, 306],
  [856, 286],
  [934, 296],
  [986, 355],
  [982, 434],
  [926, 446],
  [910, 464],
  [894, 496],
  [832, 496],
  [812, 462],
  [820, 444],
  [838, 400],
  [750, 418],
  [746, 380],
  [784, 372],
  [846, 344],
  [786, 346],
  [752, 340],
];

/** Mounts a dynamic theme-agnostic SVG mask of the moving person/hands on `bookmark-shaft` and `page-rim-bridge`. */
function mountPersonHandsMask(stage) {
  const doc = stage.svg?.ownerDocument;
  const defs = stage.svg?.querySelector?.("defs");
  if (!doc || !defs) return null;

  const targets = ["bookmark-shaft", "page-rim-bridge"]
    .map((name) => {
      const mover = stage.actors.get(name);
      const outer = mover?.parentElement;
      if (!outer) return null;
      return outer.parentElement?.hasAttribute?.("clip-path") ? outer.parentElement : outer;
    })
    .filter((node) => node && node.parentElement);
  if (!targets.length) return null;

  const id = `oi-mem-hands-${++maskUid}`;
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
  outer.setAttribute("transform", `translate(${SEAT_PIVOT[0]}, ${SEAT_PIVOT[1]})`);
  const mover = doc.createElementNS(SVG_NS, "g");
  if (mover?.style) mover.style.transformOrigin = "0px 0px";
  const inner = doc.createElementNS(SVG_NS, "g");
  inner.setAttribute("transform", `translate(${-SEAT_PIVOT[0]}, ${-SEAT_PIVOT[1]})`);

  const poly = doc.createElementNS(SVG_NS, "polygon");
  poly.setAttribute("points", PERSON_HANDS_OCCLUDER.map(([x, y]) => `${x},${y}`).join(" "));
  poly.setAttribute("fill", "#000000");
  inner.append(poly);
  mover.append(inner);
  outer.append(mover);
  mask.append(outer);
  defs.append(mask);

  for (const target of targets) {
    const holder = doc.createElementNS(SVG_NS, "g");
    holder.setAttribute("mask", `url(#${id})`);
    target.parentElement.insertBefore(holder, target);
    holder.append(target);
  }
  return mover;
}

export default {
  key: "ink/memory",
  style: "ink",
  name: "memory",
  id: "A02",
  title: "Keep what matters",
  src: "artwork/memory-v3.svg",
  format: "compact",
  rung: 1,
  rungWhy:
    "Rung 1 acts with the brush-pen artwork plus rest-hidden ribbon continuations behind stationary spine slotClips (L-31): the perched person leans smoothly forward with critically damped weight (zeta >= 0.88) to glide the tall star-finial bookmark cleanly deeper into the book spine while the swallowtail ribbon slips out below and settles in one gentle weighted swing; she then eases back into a content, grounded posture with a soft approving head nod, the heavy open book stays calmly grounded with only a whisper-subtle inner page cushion, and three quiet ticks breathe gently beside the settled star.",
  means:
    "A tiny person perched on a heavy open book guides a tall star-finial ribbon bookmark smoothly down into the spine: she leans calmly forward in one deliberate stroke as the swallowtail tail slips out below and settles in a single weighted swing, then relaxes into a grounded, content posture with a soft approving nod while three quiet ticks breathe gently beside the settled star.",
  says:
    "Perched reader leans smoothly forward to glide the star bookmark deeper into the spine, then settles back with a soft approving nod as the silk tail and quiet ticks come to calm rest.",
  trigger: "hover",
  holds: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the open book, tall star-finial ribbon bookmark, and perched reader remain clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Perched reader leans smoothly forward (0–580ms, zeta 0.90) guiding the tall star-finial bookmark cleanly down into the spine slotClip (0–630ms, 52u)",
    },
    {
      at: 55,
      label: "Swallowtail ribbon tail slips smoothly out the bottom spine (55–630ms) and settles calmly in one gentle weighted swing with zero multi-cycle jitter (140–1000ms)",
    },
    {
      at: 500,
      label: "Three quiet emphasis ticks breathe gently outward beside the seated star (480–1000ms, 12–16u, steady opacity 1) as the four inner page lines give a whisper-subtle 2.5u cushion",
    },
    {
      at: 560,
      label: "True closure (560–1080ms): reader eases back into a grounded, content seated posture with one soft approving head nod as the star settles completely still",
    },
  ],
  rig: {
    basePivot: [724, 650],
    actors: [
      // Three quiet emphasis ticks upper-left of the star finial (calm outward breath, steady opacity)
      { name: "tick-top", islands: [16], pivot: [614, 144], layer: "front" },
      { name: "tick-mid", islands: [22], pivot: [591, 201], layer: "front" },
      { name: "tick-bot", islands: [15], pivot: [609, 258], layer: "front" },

      // Four interior page lines only (whisper-subtle critically damped cushion; outer book edges stay grounded in base)
      { name: "page-left-top", islands: [6], pivot: [493, 539], layer: "back" },
      { name: "page-left-bot", islands: [10], pivot: [447, 571], layer: "back" },
      { name: "page-right-top", islands: [7], pivot: [974, 621], layer: "back" },
      { name: "page-right-bot", islands: [8], pivot: [949, 658], layer: "back" },
    ],
    cuts: [
      {
        // Tall vertical ribbon shaft sliding smoothly down the (-9 : +78) spine axis into the stationary
        // spine slotClip. `baseExcludePolygon` stops cleanly at y=492 while `polygon` and `slotClip` extend
        // 32px lower to y=524 right into base's solid black spine channel, guaranteeing zero white crack!
        name: "bookmark-shaft",
        fromIsland: 0,
        polygon: [
          [710, 266],
          [745, 250],
          [778, 268],
          [776, 304],
          [758, 314],
          [758, 344],
          [774, 352],
          [772, 374],
          [746, 386],
          [746, 422],
          [772, 430],
          [774, 524],
          [702, 524],
          [710, 464],
          [712, 438],
          [714, 360],
        ],
        baseExcludePolygon: [
          [710, 266],
          [745, 250],
          [778, 268],
          [776, 304],
          [758, 314],
          [758, 344],
          [774, 352],
          [772, 374],
          [746, 386],
          [746, 422],
          [772, 430],
          [772, 492],
          [708, 492],
          [710, 464],
          [712, 438],
          [714, 360],
        ],
        slotClip: [
          [560, 0],
          [920, 0],
          [920, 524],
          [560, 524],
        ],
        attachPaths: [
          {
            // Rest-hidden ribbon fill behind upper hand grip (masked at t=0 by PERSON_HANDS_OCCLUDER)
            d: "M 748 302 L 774 302 L 772 348 L 748 348 Z",
            fill: "currentColor",
            stroke: "none",
          },
          {
            // Rest-hidden ribbon fill behind lower hand grip (masked at t=0 by PERSON_HANDS_OCCLUDER)
            d: "M 742 372 L 772 372 L 770 432 L 742 432 Z",
            fill: "currentColor",
            stroke: "none",
          },
        ],
        includeIslands: [33, 43, 45, 62, 63, 65, 67, 69],
        pivot: SHAFT_PIVOT,
        layer: "front",
      },
      {
        // Five-pointed star finial analytically locked to `bookmark-shaft` as an unmasked sibling so
        // `PERSON_HANDS_OCCLUDER` masks only `bookmark-shaft`, never slicing the star finial.
        name: "bookmark-star",
        fromIsland: 0,
        polygon: [
          [656, 110],
          [838, 110],
          [838, 280],
          [778, 276],
          [774, 270],
          [745, 256],
          [712, 272],
          [708, 282],
          [656, 282],
        ],
        baseExcludePolygon: [
          [656, 110],
          [838, 110],
          [838, 280],
          [778, 276],
          [774, 268],
          [745, 252],
          [712, 268],
          [708, 282],
          [656, 282],
        ],
        pivot: STAR_PIVOT,
        layer: "front",
      },
      {
        // Bottom swallowtail ribbon tail emerging cleanly out the bottom book spine behind a stationary slotClip.
        // `baseExcludePolygon` begins at y=897 (strictly below base's solid black spine lip y=864..896) so zero
        // vertical white spine crack can ever open during the glide or pendulum swing.
        name: "bookmark-tail",
        fromIsland: 0,
        polygon: [
          [544, 898],
          [636, 898],
          [636, 986],
          [522, 986],
        ],
        baseExcludePolygon: [
          [542, 897],
          [638, 897],
          [636, 986],
          [522, 986],
        ],
        slotClip: [
          [420, 896],
          [546, 896],
          [550, 884],
          [642, 884],
          [646, 896],
          [740, 896],
          [740, 1086],
          [420, 1086],
        ],
        attachPaths: [
          {
            // Rest-hidden upper ribbon continuation locked to the true 90px tail width & -0.25 spine slope
            d: "M 545 904 L 586 738 L 676 738 L 634 904 Z",
            fill: "currentColor",
            stroke: "none",
          },
        ],
        pivot: TAIL_PIVOT,
        layer: "front",
      },
      {
        // Tiny charming perched person's torso, seated legs/shoes, and both reaching arms/hands
        // pivoting organically at her seated contact on the right open page rim [912, 444].
        // Back contour cuts strictly above the right page rim (y <= 434 at x >= 968) so zero rim shard lifts.
        name: "person-torso",
        fromIsland: 0,
        polygon: [
          [744, 302],
          [774, 294],
          [838, 280],
          [852, 282],
          [888, 304],
          [924, 282],
          [968, 286],
          [1030, 324],
          [1030, 418],
          [984, 426],
          [968, 434],
          [920, 438],
          [910, 464],
          [898, 512],
          [828, 512],
          [812, 462],
          [830, 424],
          [744, 426],
          [744, 372],
          [776, 354],
          [750, 348],
        ],
        baseExcludePolygon: [
          [754, 302],
          [770, 278],
          [842, 278],
          [856, 282],
          [888, 304],
          [924, 282],
          [968, 286],
          [1030, 324],
          [1030, 418],
          [984, 426],
          [968, 434],
          [920, 438],
          [906, 460],
          [896, 512],
          [828, 512],
          [812, 462],
          [834, 422],
          [744, 426],
          [744, 372],
          [776, 354],
          [754, 348],
        ],
        pivot: SEAT_PIVOT,
        layer: "front",
      },
      {
        // Skeletal child head (`parent: "person-torso"`) hinged at neck [890, 294] with all facial feature islands.
        // Inherits the torso's organic forward lean with zero shear and lags 95ms in a warm approving nod.
        name: "person-head",
        parent: "person-torso",
        fromIsland: 0,
        polygon: [
          [840, 212],
          [954, 212],
          [954, 290],
          [924, 292],
          [888, 308],
          [854, 292],
          [840, 276],
        ],
        baseExcludePolygon: [
          [840, 212],
          [954, 212],
          [954, 290],
          [924, 290],
          [888, 304],
          [854, 288],
          [840, 274],
        ],
        includeIslands: [26, 28, 29, 30],
        pivot: NECK_PIVOT,
        layer: "front",
      },
    ],
    extras: [
      {
        // Rest-hidden smooth continuation of the right page's upper rim underneath the perched shoes/seat,
        // masked behind PERSON_HANDS_OCCLUDER so the page rim stays unbroken as she leans forward.
        name: "page-rim-bridge",
        d: "M 796 484 Q 864 442 978 438",
        stroke: "currentColor",
        strokeWidth: 15,
        strokeLinecap: "round",
        pivot: [880, 454],
        layer: "back",
      },
    ],
  },
  animate(stage, ctx) {
    const handsMaskMover = mountPersonHandsMask(stage);

    // Beat 1 (0..580ms) + True Closure (560..1070ms):
    // Perched reader stays solidly grounded on the right page rim (`SEAT_PIVOT=[912, 444]`),
    // leans smoothly forward with critically damped weight (zeta 0.90) while guiding the bookmark
    // deeper into the spine, then eases gently back into a relaxed, content seated posture.
    const leanInArc = arc(3.5, 3.0, { bow: -1.4, at: 0, dur: 560, ease: "soft" });
    const easeBackX = go(-1.5, { at: 560, spring: CALM_SETTLE, within: 510 });
    const easeBackY = go(-1.1, { at: 560, spring: CALM_SETTLE, within: 510 });
    const personRot = sum(
      go(-12.5, { at: 0, spring: CALM_GUIDE, within: 580 }),
      go(3.5, { at: 560, spring: CALM_SETTLE, within: 510 })
    );
    const personTracks = {
      x: sum(leanInArc.x, easeBackX),
      y: sum(leanInArc.y, easeBackY),
      rotate: personRot,
    };
    ctx.track("person-torso", personTracks, DURATION);
    if (handsMaskMover) ctx.track(handsMaskMover, personTracks, DURATION);

    // Beat 1b + Closure Nod (40..1080ms):
    // Skeletal child head stays gently poised on the bookmark during placement (+2.8 deg rel),
    // then performs one soft, warm approving nod downward (-8.8 deg rel at 500..820ms) and eases
    // gently into a calm, content lifted gaze (+7.5 deg rel -> +1.5 deg rel by 1080ms).
    ctx.track(
      "person-head",
      {
        rotate: sum(
          go(2.8, { at: 40, spring: CALM_GUIDE, within: 480 }),
          go(-8.8, { at: 500, spring: CALM_NOD, within: 320 }),
          go(7.5, { at: 730, spring: CALM_SETTLE, within: 350 })
        ),
      },
      DURATION
    );

    // Beat 1c (0..630ms): Tall bookmark shaft glides smoothly and decisively down along the true
    // (-9 : +78) spine slope in ONE deliberate, critically damped stroke (`bmY = 52u`,
    // `bmX = -0.115 * bmY`), keeping clean clearance between the star finial and upper hand.
    const bmY = go(52, { at: 0, spring: CALM_GUIDE, within: 630 });
    const bmX = (ms) => -0.115 * bmY(ms);
    const bmRot = go(-2.0, { at: 0, spring: CALM_GUIDE, within: 630 });
    ctx.track(
      "bookmark-shaft",
      {
        x: bmX,
        y: bmY,
        rotate: bmRot,
      },
      DURATION
    );

    // Beat 2 (0..700ms): Unmasked star finial rides `bookmark-shaft` with exact rigid-body
    // composition, showing a brief inertial lag (-4.0 deg) during the downward glide and
    // settling critically damped back to exact alignment with the shaft (`bmRot = -2.0 deg`).
    const starOffX = STAR_PIVOT[0] - SHAFT_PIVOT[0];
    const starOffY = STAR_PIVOT[1] - SHAFT_PIVOT[1];
    const starX = (ms) => {
      const r = (bmRot(ms) * Math.PI) / 180;
      return bmX(ms) + starOffX * (Math.cos(r) - 1) - starOffY * Math.sin(r);
    };
    const starY = (ms) => {
      const r = (bmRot(ms) * Math.PI) / 180;
      return bmY(ms) + starOffX * Math.sin(r) + starOffY * (Math.cos(r) - 1);
    };
    ctx.track(
      "bookmark-star",
      {
        x: starX,
        y: starY,
        rotate: sum(
          bmRot,
          lunge(-4.0, { at: 20, out: 220, hold: 40, backWithin: 420, ease: "soft", spring: CALM_SETTLE })
        ),
      },
      DURATION
    );

    // Beat 2b (55..1000ms): Bottom swallowtail ribbon tail conserves true physical ribbon length
    // (`incomingLength` lagged 55 ms) along the bottom spine channel (`dx = -0.238 * dy`) instead of
    // stretching ~40u longer than the top shaft, settling in ONE calm weighted swing.
    const incomingLen = (ms) => Math.hypot(bmX(ms), bmY(ms));
    const tailSlopeHyp = Math.hypot(1, 0.238);
    const tailY = (ms) => incomingLen(Math.max(0, ms - 55)) / tailSlopeHyp;
    const tailX = (ms) => -0.238 * tailY(ms);
    ctx.track(
      "bookmark-tail",
      {
        x: tailX,
        y: tailY,
        rotate: sum(
          go(6.8, { at: 140, spring: CALM_SWING, within: 480 }),
          go(-5.0, { at: 540, spring: CALM_SETTLE, within: 460 })
        ),
      },
      DURATION
    );

    // Beat 3 (380..1020ms): Realistic heavy open book stays calmly grounded.
    // All 8 outer/bottom page-edge lines remain completely still in `base`; only the 4 inner page
    // lines give a whisper-subtle 2.5u critically damped cushion as the bookmark seats.
    const innerPages = [
      { name: "page-left-top", at: 380, dy: 2.5, rot: -0.35 },
      { name: "page-right-top", at: 395, dy: 2.5, rot: 0.35 },
      { name: "page-left-bot", at: 415, dy: 2.2, rot: -0.3 },
      { name: "page-right-bot", at: 430, dy: 2.2, rot: 0.3 },
    ];
    for (const pg of innerPages) {
      ctx.track(
        pg.name,
        {
          y: sum(
            go(pg.dy, { at: pg.at, spring: CALM_CUSHION, within: 280 }),
            go(-pg.dy, { at: pg.at + 240, spring: CALM_CUSHION, within: 360 })
          ),
          rotate: sum(
            go(pg.rot, { at: pg.at, spring: CALM_CUSHION, within: 280 }),
            go(-pg.rot, { at: pg.at + 240, spring: CALM_CUSHION, within: 360 })
          ),
        },
        DURATION
      );
    }

    // Beat 4 (480 / 530 / 580ms): Three quiet emphasis ticks breathe softly outward (~13-16u)
    // alongside the seated star with steady `opacity: 1` (zero burst, zero opacity dip).
    const tickSpecs = [
      { name: "tick-top", at: 480, dx: -10, dy: 8, rot: -3.0 },
      { name: "tick-mid", at: 530, dx: -12, dy: 10, rot: -1.0 },
      { name: "tick-bot", at: 580, dx: -10, dy: 12, rot: 3.0 },
    ];
    for (const tk of tickSpecs) {
      ctx.track(
        tk.name,
        {
          x: go(tk.dx, { at: tk.at, spring: CALM_BREATH, within: 420 }),
          y: go(tk.dy, { at: tk.at, spring: CALM_BREATH, within: 420 }),
          rotate: go(tk.rot, { at: tk.at, spring: CALM_BREATH, within: 420 }),
        },
        DURATION
      );
    }
  },
};
