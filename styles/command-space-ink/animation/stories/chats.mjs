import { SPRINGS, arc, lunge, wave, followThrough, keys, sum } from "../../../../animation/engine/physics.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";
const DURATION = 1680;

const LEFT_PIVOT = [255, 700];
const RIGHT_PIVOT = [1155, 760];

let chatRigUid = 0;

// Midline contour of the foreground left speech bubble (#0) so as the two bubbles pass near each
// other during the turn-taking exchange, the left bubble stays 100% opaque in both light and dark
// themes while hiding the right bubble's continuation arc completely at t=0ms (0.00% rest delta).
const LEFT_BUBBLE_OCCLUDER = [
  [560, 194],
  [660, 206],
  [735, 248],
  [776, 304],
  [782, 354],
  [770, 418],
  [740, 474],
  [700, 518],
  [632, 558],
  [538, 572],
  [444, 560],
  [396, 526],
  [310, 514],
  [325, 458],
  [304, 386],
  [316, 306],
  [368, 242],
  [455, 202],
];

/** Attach a theme-neutral dynamic SVG occlusion mask to backLayer locked to left-chat. */
function mountLeftBubbleMask(stage) {
  const doc = stage.svg?.ownerDocument;
  const defs = stage.svg?.querySelector("defs");
  const rightMover = stage.actors.get("right-chat");
  const backLayer = rightMover?.parentElement?.parentElement;
  if (!doc || !defs || !backLayer) return null;

  const id = `oi-chats-occ-${++chatRigUid}`;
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
  outer.setAttribute("transform", `translate(${LEFT_PIVOT[0]}, ${LEFT_PIVOT[1]})`);
  const mover = doc.createElementNS(SVG_NS, "g");
  if (mover?.style) mover.style.transformOrigin = "0px 0px";
  const inner = doc.createElementNS(SVG_NS, "g");
  inner.setAttribute("transform", `translate(${-LEFT_PIVOT[0]}, ${-LEFT_PIVOT[1]})`);

  const poly = doc.createElementNS(SVG_NS, "polygon");
  poly.setAttribute("points", LEFT_BUBBLE_OCCLUDER.map(([x, y]) => `${x},${y}`).join(" "));
  poly.setAttribute("fill", "#000000");

  inner.append(poly);
  mover.append(inner);
  outer.append(mover);
  mask.append(outer);
  defs.append(mask);
  backLayer.setAttribute("mask", `url(#${id})`);
  return mover;
}

export default {
  key: "ink/chats",
  style: "ink",
  name: "chats",
  id: "A11",
  title: "Start a conversation",
  src: "artwork/chats-v3.svg",
  format: "compact",
  rung: 1,
  rungWhy:
    "All moving elements exist in the brush-pen artwork: two cuffed hands with overlapping speech bubbles, three individual typing dots, two bold reply lines, three left emphasis ticks, and two central spark ticks. Skeletal parent chains keep dots and sweeping reply lines locked to their bubbles with zero shear.",
  means:
    "Two cuffed hands in a living turn-taking dialogue: the left hand arcs inward with staggered typing dots while the right listens, then the left yields as the right answers along an inward arc with sweeping reply lines and bursting central sparks.",
  says:
    "Left cuffed hand gestures its bold speech bubble upward and inward along a warm curved arc while its three typing dots ripple in natural cadence and the right bubble tilts attentively, then the left yields as the right answers inward with left-to-right sweeping reply lines and radial spark bursts before both settle smoothly home.",
  trigger: "hover",
  holds: false,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; both cuffed hands, speech bubbles, dots, reply lines, and spark ticks stay clear with motion off.",
  beats: [
    { at: 0, label: "Left cuffed hand gestures its speech bubble upward and inward along a warm curved arc while left emphasis ticks fan outward" },
    { at: 70, label: "Three conversation dots animate in natural living typing cadence (dot 1 -> dot 2 -> dot 3 staggered pop and wave, L-51)" },
    { at: 180, label: "Right speech bubble gives a subtle attentive listening tilt (180ms lag) before launching its reply" },
    { at: 460, label: "Left yields gently as the right cuffed hand answers along an inward curved arc, sweeping both bold reply lines left-to-right at full brush weight while central spark ticks burst radially (L-52)" },
  ],
  rig: {
    actors: [
      { name: "dot-1", islands: [5], pivot: [459, 384], parent: "left-chat", layer: "front" },
      { name: "dot-2", islands: [6], pivot: [549, 377], parent: "left-chat", layer: "front" },
      { name: "dot-3", islands: [4], pivot: [637, 371], parent: "left-chat", layer: "front" },
      {
        name: "reply-line-1",
        islands: [1],
        pivot: [930, 485],
        parent: "right-chat",
        layer: "front",
        reveal: { name: "reply-line-1", rect: [792, 464, 282, 44] },
      },
      {
        name: "reply-line-2",
        islands: [2, 14],
        pivot: [920, 542],
        parent: "right-chat",
        layer: "front",
        reveal: { name: "reply-line-2", rect: [822, 522, 198, 46] },
      },
      { name: "left-tick-top", islands: [8], pivot: [270, 267], layer: "front" },
      { name: "left-tick-mid", islands: [10], pivot: [245, 313], layer: "front" },
      { name: "left-tick-low", islands: [9], pivot: [244, 369], layer: "front" },
      { name: "spark-top", islands: [7], pivot: [805, 229], layer: "front" },
      { name: "spark-right", islands: [3], pivot: [847, 266], layer: "front" },
    ],
    cuts: [
      {
        name: "left-chat",
        fromIsland: 0,
        // Carves the entire left cuffed hand + foreground left speech bubble strictly outside its outer
        // right rim (from top V-notch [790, 347] through the right bubble's white interior to bottom
        // V-notch [694, 529]) so zero rim sliver is sliced onto right-chat and zero horn onto left-chat.
        polygon: [
          [0, 0],
          [786, 0],
          [790, 325],
          [790, 344],
          [790, 347],
          [790, 371],
          [794, 376],
          [790, 404],
          [782, 434],
          [774, 454],
          [764, 474],
          [752, 492],
          [724, 513],
          [715, 513],
          [694, 529],
          [692, 534],
          [660, 562],
          [565, 620],
          [565, 1086],
          [0, 1086],
        ],
        // Together with right-chat, partitions 100% of island #0 so zero residual sliver stays in base.
        baseExcludePolygon: [
          [0, 0],
          [1448, 0],
          [1448, 1086],
          [0, 1086],
        ],
        includeIslands: [11, 13, 16],
        pivot: LEFT_PIVOT,
        layer: "front",
      },
      {
        name: "right-chat",
        fromIsland: 0,
        maskOutFromBase: false,
        polygon: [
          [786, 0],
          [1448, 0],
          [1448, 1086],
          [565, 1086],
          [565, 620],
          [660, 562],
          [692, 534],
          [694, 529],
          [715, 513],
          [724, 513],
          [752, 492],
          [764, 474],
          [774, 454],
          [782, 434],
          [790, 404],
          [794, 376],
          [790, 371],
          [790, 347],
          [790, 344],
          [790, 325],
        ],
        includeIslands: [12, 15],
        // Brush-matched left curve of the right speech bubble tucked strictly inside the top/bottom
        // stroke centers and behind LEFT_BUBBLE_OCCLUDER at rest (zero seam bump, silky separation).
        attachPaths: [
          { d: "M 789 357 C 738 378, 696 448, 706 536", strokeWidth: 19 },
        ],
        pivot: RIGHT_PIVOT,
        layer: "back",
      },
    ],
    extras: [],
  },
  animate(stage, ctx) {
    const maskMover = mountLeftBubbleMask(stage);

    // Beat 1 (0ms..520ms): Left cuffed hand gestures upward along a warm curved arc() that bows
    // cleanly left of the central spark ticks, yields gently down-left during Beat 2 to listen
    // (440ms..1040ms), then glides organically to exact rest.
    const leftOut = arc(-6, -78, { bow: -18, at: 0, dur: 330, ease: "soft" });
    const leftYield = arc(-8, 90, { bow: -14, at: 440, dur: 420, ease: "inOut" });
    const leftHome = arc(14, -12, { bow: -8, at: 1080, dur: 460, spring: SPRINGS.home, within: 560 });

    const leftTracks = {
      x: sum(leftOut.x, leftYield.x, leftHome.x),
      y: sum(leftOut.y, leftYield.y, leftHome.y),
      rotate: sum(
        lunge(3.8, { at: 0, out: 280, hold: 165, spring: SPRINGS.home, ease: "out", backWithin: 440 }),
        lunge(-1.8, { at: 600, out: 240, hold: 210, spring: SPRINGS.home, ease: "inOut", backWithin: 440 })
      ),
    };

    ctx.track("left-chat", leftTracks, DURATION);
    if (maskMover) ctx.track(maskMover, leftTracks, DURATION);

    // Beat 1 sequential conversation dots (parent: "left-chat", L-51): natural living typing cadence
    // with staggered upward pop (70ms -> 170ms -> 270ms) and gentle trailing ripple wave (constant dot weight L-33).
    const dotSpecs = [
      { name: "dot-1", at: 70 },
      { name: "dot-2", at: 170 },
      { name: "dot-3", at: 270 },
    ];
    for (const d of dotSpecs) {
      ctx.track(
        d.name,
        {
          y: sum(
            lunge(-28, { at: d.at, out: 120, hold: 35, spring: SPRINGS.brisk, ease: "out", backWithin: 320 }),
            wave({ amp: 6, period: 340, at: d.at + 180, dur: 520, fadeIn: 90, fadeOut: 260 })
          ),
          opacity: keys(
            [
              [0, 1],
              [16, 0.15],
              [d.at - 10, 0.15],
              [d.at + 65, 1],
              [DURATION, 1],
            ],
            "out"
          ),
        },
        DURATION
      );
    }

    // Left emphasis ticks fan radially outward along their drawn rays on Beat 1 and cushion
    // gently outward during Beat 2's leftward yield so every tick keeps >=21u air gap.
    ctx.track(
      "left-tick-top",
      {
        x: sum(
          lunge(-38, { at: 35, out: 175, hold: 115, spring: SPRINGS.home, ease: "out", backWithin: 440 }),
          lunge(-14, { at: 620, out: 220, hold: 220, spring: SPRINGS.home, ease: "inOut", backWithin: 420 })
        ),
        y: sum(
          lunge(-44, { at: 35, out: 175, hold: 115, spring: SPRINGS.home, ease: "out", backWithin: 440 }),
          lunge(-10, { at: 620, out: 220, hold: 220, spring: SPRINGS.home, ease: "inOut", backWithin: 420 })
        ),
        rotate: lunge(-14, { at: 35, out: 175, hold: 115, spring: SPRINGS.home, ease: "out", backWithin: 440 }),
        opacity: keys([[0, 1], [25, 1], [58, 0.78], [165, 1], [DURATION, 1]], "out"),
      },
      DURATION
    );

    ctx.track(
      "left-tick-mid",
      {
        x: sum(
          lunge(-46, { at: 75, out: 175, hold: 115, spring: SPRINGS.home, ease: "out", backWithin: 440 }),
          lunge(-16, { at: 620, out: 220, hold: 220, spring: SPRINGS.home, ease: "inOut", backWithin: 420 })
        ),
        y: lunge(-14, { at: 75, out: 175, hold: 115, spring: SPRINGS.home, ease: "out", backWithin: 440 }),
        rotate: lunge(-8, { at: 75, out: 175, hold: 115, spring: SPRINGS.home, ease: "out", backWithin: 440 }),
        opacity: keys([[0, 1], [60, 1], [95, 0.78], [200, 1], [DURATION, 1]], "out"),
      },
      DURATION
    );

    ctx.track(
      "left-tick-low",
      {
        x: sum(
          lunge(-36, { at: 110, out: 175, hold: 110, spring: SPRINGS.home, ease: "out", backWithin: 440 }),
          lunge(-24, { at: 600, out: 230, hold: 240, spring: SPRINGS.home, ease: "inOut", backWithin: 420 })
        ),
        y: sum(
          lunge(14, { at: 110, out: 175, hold: 110, spring: SPRINGS.home, ease: "out", backWithin: 440 }),
          lunge(10, { at: 600, out: 230, hold: 240, spring: SPRINGS.home, ease: "inOut", backWithin: 420 })
        ),
        rotate: lunge(12, { at: 110, out: 175, hold: 110, spring: SPRINGS.home, ease: "out", backWithin: 440 }),
        opacity: keys([[0, 1], [95, 1], [130, 0.78], [235, 1], [DURATION, 1]], "out"),
      },
      DURATION
    );

    // Beat 1->2 (180ms lag listening tilt -> 460ms curved inward reply arc -> smooth return home):
    // Right cuffed hand listens attentively at 180ms, then sweeps boldly upward & inward along a
    // graceful curved arc(), holds a warm reply breath, and glides home along a softer lower return arc.
    const rightOut = arc(-34, -84, { bow: 30, at: 460, dur: 360, ease: "soft" });
    const rightReturn = arc(34, 84, { bow: -16, at: 1060, dur: 480, spring: SPRINGS.home, within: 580 });

    const rightTracks = {
      x: sum(rightOut.x, rightReturn.x),
      y: sum(
        lunge(-14, { at: 180, out: 160, hold: 80, spring: SPRINGS.home, ease: "soft", backWithin: 260 }),
        rightOut.y,
        rightReturn.y
      ),
      rotate: sum(
        followThrough(-2.6, { at: 90, lag: 90, freq: 1.9, zeta: 0.78, within: 360 }),
        lunge(-3.4, { at: 460, out: 280, hold: 290, spring: SPRINGS.home, ease: "out", backWithin: 540 }),
        followThrough(2.6, { at: 980, lag: 70, freq: 1.9, zeta: 0.9, within: 560 })
      ),
    };

    ctx.track("right-chat", rightTracks, DURATION);

    // Beat 2 progressive left-to-right reply lines (parent: "right-chat", constant full brush weight L-33).
    ctx.sweepReveal("reply-line-1", {
      axis: "width",
      from: 0,
      to: 282,
      delay: 485,
      duration: 420,
      ease: "draw",
      retractFirst: true,
    });

    ctx.sweepReveal("reply-line-2", {
      axis: "width",
      from: 0,
      to: 198,
      delay: 635,
      duration: 380,
      ease: "draw",
      retractFirst: true,
    });

    // Beat 1->2 central spark ticks: lift up-right early at 40ms/65ms in sympathetic clearance
    // ahead of the rising left speech bubble (>=22u air gap), then bloom radially outward on
    // Beat 2 (490ms & 535ms) as the right bubble replies before gliding smoothly home.
    ctx.track(
      "spark-top",
      {
        x: sum(
          lunge(22, { at: 40, out: 180, hold: 260, spring: SPRINGS.home, ease: "out", backWithin: 440 }),
          lunge(12, { at: 490, out: 185, hold: 280, spring: SPRINGS.home, ease: "out", backWithin: 520 })
        ),
        y: sum(
          lunge(-56, { at: 40, out: 180, hold: 260, spring: SPRINGS.home, ease: "out", backWithin: 440 }),
          lunge(-62, { at: 490, out: 185, hold: 280, spring: SPRINGS.home, ease: "out", backWithin: 520 })
        ),
        rotate: sum(
          lunge(6, { at: 40, out: 180, hold: 260, spring: SPRINGS.home, ease: "out", backWithin: 440 }),
          lunge(10, { at: 490, out: 185, hold: 280, spring: SPRINGS.home, ease: "out", backWithin: 520 })
        ),
        opacity: keys([[0, 1], [30, 1], [65, 0.84], [175, 1], [470, 1], [505, 0.78], [615, 1], [DURATION, 1]], "out"),
      },
      DURATION
    );

    ctx.track(
      "spark-right",
      {
        x: sum(
          lunge(34, { at: 65, out: 180, hold: 280, spring: SPRINGS.home, ease: "out", backWithin: 440 }),
          lunge(54, { at: 535, out: 185, hold: 265, spring: SPRINGS.home, ease: "out", backWithin: 500 })
        ),
        y: sum(
          lunge(-42, { at: 65, out: 180, hold: 280, spring: SPRINGS.home, ease: "out", backWithin: 440 }),
          lunge(-48, { at: 535, out: 185, hold: 265, spring: SPRINGS.home, ease: "out", backWithin: 500 })
        ),
        rotate: sum(
          lunge(9, { at: 65, out: 180, hold: 280, spring: SPRINGS.home, ease: "out", backWithin: 440 }),
          lunge(16, { at: 535, out: 185, hold: 265, spring: SPRINGS.home, ease: "out", backWithin: 500 })
        ),
        opacity: keys([[0, 1], [55, 1], [90, 0.84], [200, 1], [515, 1], [550, 0.76], [660, 1], [DURATION, 1]], "out"),
      },
      DURATION
    );
  },
};
