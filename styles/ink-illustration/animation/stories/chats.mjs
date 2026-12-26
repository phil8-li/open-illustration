import { SPRINGS, arc, followThrough, hoist, lunge, sum } from "../../../../animation/engine/physics.mjs";
import { mountOccluder } from "../../../../animation/engine/svg-rig.mjs";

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
    // Use shared user-space occluder locked to left-chat so backLayer clips cleanly in light & dark themes
    const occ = mountOccluder(stage, {
      name: "chats-left",
      targets: [{ layer: "back" }],
      pivot: LEFT_PIVOT,
      polygon: LEFT_BUBBLE_OCCLUDER,
    });
    const maskMover = occ?.mover ?? null;

    // Beat 1 (0..480ms): Left cuffed hand gestures upward along a smooth C1 arc, yields gently
    // during Beat 2 (420..980ms), and settles back to exact 0.00% rest by 1500ms (89% of duration)
    // so the once-shot completes cleanly before DOM restoration.
    const leftOut = arc(-6, -74, { bow: -16, at: 0, dur: 340, ease: "inOut" });
    const leftYield = arc(-8, 84, { bow: -12, at: 420, dur: 400, ease: "inOut" });
    const leftHome = arc(14, -10, { bow: -6, at: 1020, dur: 460, ease: "inOut" });

    const leftTracks = {
      x: sum(leftOut.x, leftYield.x, leftHome.x),
      y: sum(leftOut.y, leftYield.y, leftHome.y),
      rotate: sum(
        hoist(3.6, { at: 0, out: 260, hold: 160, back: 380, easeOut: "inOut", easeBack: "inOut" }),
        hoist(-1.8, { at: 580, out: 220, hold: 180, back: 400, easeOut: "inOut", easeBack: "inOut" })
      ),
    };

    ctx.track("left-chat", leftTracks, DURATION);
    if (maskMover) ctx.track(maskMover, leftTracks, DURATION);

    // Beat 1 sequential conversation dots (parent: "left-chat"): keep all 3 dots 100% legible
    // at steady opacity: 1 (no blinking disappearance!) with a crisp staggered vertical ripple.
    const dotSpecs = [
      { name: "dot-1", at: 110 },
      { name: "dot-2", at: 195 },
      { name: "dot-3", at: 280 },
    ];
    for (const d of dotSpecs) {
      ctx.track(
        d.name,
        {
          y: hoist(-16, {
            at: d.at,
            out: 115,
            hold: 30,
            back: 185,
            easeOut: "inOut",
            easeBack: "inOut",
          }),
        },
        DURATION
      );
    }

    // Restrained left emphasis ticks at steady opacity: 1, returning cleanly to rest by 1480ms
    ctx.track(
      "left-tick-top",
      {
        x: hoist(-16, { at: 40, out: 180, hold: 140, back: 360, easeOut: "inOut", easeBack: "inOut" }),
        y: hoist(-18, { at: 40, out: 180, hold: 140, back: 360, easeOut: "inOut", easeBack: "inOut" }),
        rotate: hoist(-5, { at: 40, out: 180, hold: 140, back: 360, easeOut: "inOut", easeBack: "inOut" }),
      },
      DURATION
    );

    ctx.track(
      "left-tick-mid",
      {
        x: hoist(-18, { at: 80, out: 180, hold: 140, back: 360, easeOut: "inOut", easeBack: "inOut" }),
        y: hoist(-6, { at: 80, out: 180, hold: 140, back: 360, easeOut: "inOut", easeBack: "inOut" }),
        rotate: hoist(-3, { at: 80, out: 180, hold: 140, back: 360, easeOut: "inOut", easeBack: "inOut" }),
      },
      DURATION
    );

    ctx.track(
      "left-tick-low",
      {
        x: hoist(-16, { at: 120, out: 180, hold: 140, back: 360, easeOut: "inOut", easeBack: "inOut" }),
        y: hoist(7, { at: 120, out: 180, hold: 140, back: 360, easeOut: "inOut", easeBack: "inOut" }),
        rotate: hoist(4, { at: 120, out: 180, hold: 140, back: 360, easeOut: "inOut", easeBack: "inOut" }),
      },
      DURATION
    );

    // Beat 1->2 (180ms attentive listening tilt -> 430ms curved inward reply arc -> smooth return
    // reaching exact 0.00% rest by 1540ms = 92% of duration, eliminating any end discontinuity).
    const rightOut = arc(-32, -80, { bow: 26, at: 430, dur: 380, ease: "inOut" });
    const rightReturn = arc(32, 80, { bow: -14, at: 1040, dur: 490, ease: "inOut" });

    const rightTracks = {
      x: sum(rightOut.x, rightReturn.x),
      y: sum(
        hoist(-10, { at: 180, out: 150, hold: 60, back: 200, easeOut: "inOut", easeBack: "inOut" }),
        rightOut.y,
        rightReturn.y
      ),
      rotate: sum(
        hoist(-2.2, { at: 170, out: 160, hold: 80, back: 200, easeOut: "inOut", easeBack: "inOut" }),
        hoist(-3.4, { at: 440, out: 280, hold: 280, back: 460, easeOut: "inOut", easeBack: "inOut" })
      ),
    };

    ctx.track("right-chat", rightTracks, DURATION);

    // Beat 2 progressive left-to-right reply lines (parent: "right-chat", constant full brush weight).
    ctx.sweepReveal("reply-line-1", {
      axis: "width",
      from: 0,
      to: 282,
      delay: 460,
      duration: 400,
      ease: "draw",
      retractFirst: true,
    });

    ctx.sweepReveal("reply-line-2", {
      axis: "width",
      from: 0,
      to: 198,
      delay: 600,
      duration: 360,
      ease: "draw",
      retractFirst: true,
    });

    // Restrained central spark ticks at steady opacity: 1, finishing cleanly before 1540ms
    ctx.track(
      "spark-top",
      {
        x: hoist(16, { at: 470, out: 190, hold: 260, back: 440, easeOut: "inOut", easeBack: "inOut" }),
        y: hoist(-24, { at: 470, out: 190, hold: 260, back: 440, easeOut: "inOut", easeBack: "inOut" }),
        rotate: hoist(6, { at: 470, out: 190, hold: 260, back: 440, easeOut: "inOut", easeBack: "inOut" }),
      },
      DURATION
    );

    ctx.track(
      "spark-right",
      {
        x: hoist(22, { at: 520, out: 190, hold: 250, back: 440, easeOut: "inOut", easeBack: "inOut" }),
        y: hoist(-18, { at: 520, out: 190, hold: 250, back: 440, easeOut: "inOut", easeBack: "inOut" }),
        rotate: hoist(8, { at: 520, out: 190, hold: 250, back: 440, easeOut: "inOut", easeBack: "inOut" }),
      },
      DURATION
    );
  },
};
