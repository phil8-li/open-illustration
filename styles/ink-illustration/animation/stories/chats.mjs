import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { followChain } from "../../../../animation/engine/cinema-fx.mjs";
import { EASES, clamp01, loopBeat } from "../../../../animation/engine/physics.mjs";
import { mountOccluder } from "../../../../animation/engine/svg-rig.mjs";

const DURATION = 4800;

const LEFT_PIVOT = [255, 700];
const RIGHT_PIVOT = [1155, 760];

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
  rung: 2,
  rungWhy:
    "Drives poised turn-taking leans on the two cuffed hands and overlapping speech bubbles, a gentle staggered lift across the three typing dots, a brush-drawn reveal on the reply lines, and lightly damped sleeve cloth drag.",
  means:
    "Two speech bubbles converse in calm turns: the left leans in while the right yields and listens, a quiet pause passes between them, then the right leans forward to draw its reply before both ease back to rest.",
  says:
    "The left bubble leans in with a light dot ripple while the right yields calmly; after a beat, the right leans forward to sweep in its reply and both settle home.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; both cuffed hands, speech bubbles, dots, reply lines, and spark ticks stay clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Two overlapping speech bubbles, three dots, and a two-line reply at rest.",
    },
    {
      at: 420,
      label: "Left takes the floor — left bubble leans in gently while right yields quietly to listen.",
    },
    {
      at: 960,
      label: "Typing beat — three ellipsis dots lift in a soft left-to-right ripple.",
    },
    {
      at: 1760,
      label: "Turn handoff — left settles back, leaving a quiet pause before the answer.",
    },
    {
      at: 2100,
      label: "Right replies — right bubble leans in as both reply lines draw across cleanly while left listens.",
    },
    {
      at: 3200,
      label: "Calm settle — both bubbles ease home in staggered order without overshoot.",
    },
    {
      at: 4800,
      label: "Exact resting overlap, grips, dots, and reply lines restored.",
    },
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
    restUncut(stage, ctx);
    const occ = mountOccluder(stage, {
      name: "chats-left",
      targets: [{ layer: "back" }],
      pivot: LEFT_PIVOT,
      polygon: LEFT_BUBBLE_OCCLUDER,
    });
    const maskMover = occ?.mover ?? null;

    // Calm conversational turn-taking (leans of 10-18u; strict turn handoff; monotonic return).
    // Turn 1 (240..1760 ms): Left leans forward/up (+14u, -12u) while Right yields calmly (+10u, +8u).
    // Pause (1760..1940 ms): brief quiet beat before Right answers.
    // Turn 2 (1940..3120 ms): Right leans in (-16u, -14u) to deliver reply while Left yields (-10u, +6u).
    // Return (3120..4200 ms): Left then Right ease straight back to rest with zero overshoot.
    const leftX = flow([
      [0, 0],
      [240, 0],
      [920, 14],
      [1380, 14],
      [1780, 0],
      [2040, 0],
      [2540, -10],
      [2960, -10],
      [3680, -3.5],
      [4060, 0],
      [DURATION, 0],
    ]);
    const leftY = flow([
      [0, 0],
      [240, 0],
      [920, -12],
      [1380, -12],
      [1780, 0],
      [2040, 0],
      [2540, 6],
      [2960, 6],
      [3680, 2],
      [4060, 0],
      [DURATION, 0],
    ]);
    const leftRot = flow([
      [0, 0],
      [260, 0],
      [940, 2.4],
      [1380, 2.4],
      [1780, 0],
      [2040, 0],
      [2560, -1.4],
      [2960, -1.4],
      [3680, -0.4],
      [4060, 0],
      [DURATION, 0],
    ]);
    const leftTracks = { x: leftX, y: leftY, rotate: leftRot };

    move(ctx, "left-chat", leftTracks);
    if (maskMover) move(ctx, maskMover, leftTracks);

    const rightX = flow([
      [0, 0],
      [360, 0],
      [960, 10],
      [1420, 10],
      [1820, 0],
      [1980, 0],
      [2520, -16],
      [3040, -16],
      [3820, -5],
      [4200, 0],
      [DURATION, 0],
    ]);
    const rightY = flow([
      [0, 0],
      [360, 0],
      [960, 8],
      [1420, 8],
      [1820, 0],
      [1980, 0],
      [2520, -14],
      [3040, -14],
      [3820, -4.5],
      [4200, 0],
      [DURATION, 0],
    ]);
    const rightRot = flow([
      [0, 0],
      [380, 0],
      [980, 1.4],
      [1420, 1.4],
      [1820, 0],
      [1980, 0],
      [2540, -2.6],
      [3040, -2.6],
      [3820, -0.7],
      [4200, 0],
      [DURATION, 0],
    ]);
    move(ctx, "right-chat", { x: rightX, y: rightY, rotate: rightRot });

    // Subtle, well-damped sleeve cuff drag only (no bubble collision squash).
    const [, leftCuffLag] = followChain(leftX, { joints: 2, lag: 60, freq: 2.3, zeta: 0.78, duration: DURATION, fade: 220 });
    const [, rightCuffLag] = followChain(rightX, { joints: 2, lag: 55, freq: 2.5, zeta: 0.8, duration: DURATION, fade: 220 });

    bend(
      stage,
      ctx,
      "left-chat",
      [
        {
          amount: (ms) => leftCuffLag(ms) * 0.18,
          shape: (_x, y) => {
            const w = clamp01((y - 610) / 240);
            return w > 0 ? [w * w, w * w * 0.3] : [0, 0];
          },
        },
      ],
      occ?.poly ? [occ.poly] : []
    );

    bend(stage, ctx, "right-chat", [
      {
        amount: (ms) => rightCuffLag(ms) * 0.18,
        shape: (_x, y) => {
          const w = clamp01((y - 670) / 220);
          return w > 0 ? [w * w, w * w * 0.28] : [0, 0];
        },
      },
    ]);

    // Three typing dots: soft staggered vertical ripple during Left's turn, zero scaling.
    const dotSpecs = [
      { name: "dot-1", at: 720 },
      { name: "dot-2", at: 850 },
      { name: "dot-3", at: 980 },
    ];
    for (const d of dotSpecs) {
      move(ctx, d.name, {
        y: (ms) => loopBeat(ms, { at: d.at, out: 180, hold: 80, back: 300, amp: -8, easeOut: "soft", easeBack: "cinematic" }),
      });
    }

    // Left ticks give a single restrained <=4u breath during Left's turn; central sparks stay quietly at rest.
    move(ctx, "left-tick-top", {
      x: (ms) => loopBeat(ms, { at: 860, out: 260, hold: 200, back: 460, amp: -3.5, easeOut: "soft", easeBack: "cinematic" }),
      y: (ms) => loopBeat(ms, { at: 860, out: 260, hold: 200, back: 460, amp: -3.5, easeOut: "soft", easeBack: "cinematic" }),
    });
    move(ctx, "left-tick-mid", {
      x: (ms) => loopBeat(ms, { at: 910, out: 260, hold: 200, back: 460, amp: -4.0, easeOut: "soft", easeBack: "cinematic" }),
    });
    move(ctx, "left-tick-low", {
      x: (ms) => loopBeat(ms, { at: 960, out: 260, hold: 200, back: 460, amp: -3.2, easeOut: "soft", easeBack: "cinematic" }),
      y: (ms) => loopBeat(ms, { at: 960, out: 260, hold: 200, back: 460, amp: 2.0, easeOut: "soft", easeBack: "cinematic" }),
    });

    // Reply lines: clean left-to-right brush sweep during Right's turn (finishing before 65%).
    const makeReplySweep = (startMs, retractMs, drawMs) => (u) => {
      const ms = u * DURATION;
      if (ms <= startMs || ms >= startMs + retractMs + drawMs) return 1;
      if (ms < startMs + retractMs) return 1 - EASES.inOut((ms - startMs) / retractMs);
      return EASES.draw(clamp01((ms - startMs - retractMs) / drawMs));
    };

    ctx.sweepReveal("reply-line-1", {
      axis: "width",
      from: 0,
      to: 282,
      delay: 0,
      duration: DURATION,
      retractFirst: false,
      ease: makeReplySweep(2140, 140, 520),
    });
    ctx.sweepReveal("reply-line-2", {
      axis: "width",
      from: 0,
      to: 198,
      delay: 0,
      duration: DURATION,
      retractFirst: false,
      ease: makeReplySweep(2300, 140, 480),
    });
  },
};
