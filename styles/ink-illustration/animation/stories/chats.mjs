import { bend, carried, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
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

    // Bold conversational turn-taking with strict handoff pause and monotonic return.
    // Turn 1 (220..1700 ms): Left speaks (+36u, -28u, +6.5 deg) while Right yields (+26u, +20u, +4 deg).
    // Pause (1700..1940 ms): quiet beat before Right answers.
    // Turn 2 (1940..3200 ms): Right replies (-38u, -30u, -7 deg) while Left yields (-24u, +16u, -4 deg).
    // Return (3200..4180 ms): Left then Right ease straight back to rest with zero overshoot.
    const leftX = flow([
      [0, 0],
      [220, 0],
      [860, 36],
      [1340, 36],
      [1700, 0],
      [1960, 0],
      [2480, -24],
      [2960, -24],
      [3680, -7],
      [4060, 0],
      [DURATION, 0],
    ]);
    const leftY = flow([
      [0, 0],
      [220, 0],
      [860, -28],
      [1340, -28],
      [1700, 0],
      [1960, 0],
      [2480, 16],
      [2960, 16],
      [3680, 5],
      [4060, 0],
      [DURATION, 0],
    ]);
    const leftRot = flow([
      [0, 0],
      [240, 0],
      [880, 6.5],
      [1340, 6.5],
      [1700, 0],
      [1960, 0],
      [2500, -4],
      [2960, -4],
      [3680, -1.1],
      [4060, 0],
      [DURATION, 0],
    ]);
    const leftTracks = { x: leftX, y: leftY, rotate: leftRot };

    move(ctx, "left-chat", leftTracks);
    if (maskMover) move(ctx, maskMover, leftTracks);

    const rightX = flow([
      [0, 0],
      [340, 0],
      [900, 26],
      [1380, 26],
      [1740, 0],
      [1940, 0],
      [2480, -38],
      [3040, -38],
      [3820, -11],
      [4180, 0],
      [DURATION, 0],
    ]);
    const rightY = flow([
      [0, 0],
      [340, 0],
      [900, 20],
      [1380, 20],
      [1740, 0],
      [1940, 0],
      [2480, -30],
      [3040, -30],
      [3820, -9],
      [4180, 0],
      [DURATION, 0],
    ]);
    const rightRot = flow([
      [0, 0],
      [360, 0],
      [920, 4],
      [1380, 4],
      [1740, 0],
      [1940, 0],
      [2500, -7],
      [3040, -7],
      [3820, -2],
      [4180, 0],
      [DURATION, 0],
    ]);
    move(ctx, "right-chat", { x: rightX, y: rightY, rotate: rightRot });

    // Articulated wrists & damped sleeve cuff drag (bubbles stay crisp).
    const [, leftCuffLag] = followChain(leftX, { joints: 2, lag: 60, freq: 2.3, zeta: 0.76, duration: DURATION, fade: 220 });
    const [, rightCuffLag] = followChain(rightX, { joints: 2, lag: 56, freq: 2.4, zeta: 0.76, duration: DURATION, fade: 220 });
    const leftWristBend = flow([
      [0, 0],
      [220, 0],
      [780, -6],
      [1340, -4],
      [1700, 0],
      [2040, 0],
      [2500, 5.5],
      [2960, 4],
      [3700, 1],
      [4060, 0],
      [DURATION, 0],
    ]);
    const rightWristBend = flow([
      [0, 0],
      [340, 0],
      [880, -5],
      [1380, -3.5],
      [1740, 0],
      [1980, 0],
      [2500, 6],
      [3040, 4.5],
      [3820, 1.2],
      [4180, 0],
      [DURATION, 0],
    ]);

    bend(
      stage,
      ctx,
      "left-chat",
      [
        ...carried([395, 650], { rotate: leftWristBend }, (_x, y) => clamp01((y - 600) / 140)),
        {
          amount: (ms) => leftCuffLag(ms) * 0.58,
          shape: (_x, y) => {
            const w = clamp01((y - 610) / 240);
            return w > 0 ? [w * w, w * w * 0.3] : [0, 0];
          },
        },
      ],
      occ?.poly ? [occ.poly] : []
    );

    bend(stage, ctx, "right-chat", [
      ...carried([1060, 705], { rotate: rightWristBend }, (_x, y) => clamp01((y - 650) / 140)),
      {
        amount: (ms) => rightCuffLag(ms) * 0.58,
        shape: (_x, y) => {
          const w = clamp01((y - 670) / 220);
          return w > 0 ? [w * w, w * w * 0.28] : [0, 0];
        },
      },
    ]);

    // Three typing dots: bold staggered vertical ripple during Left's turn, zero scaling.
    const dotSpecs = [
      { name: "dot-1", at: 620 },
      { name: "dot-2", at: 800 },
      { name: "dot-3", at: 980 },
    ];
    for (const d of dotSpecs) {
      move(ctx, d.name, {
        y: (ms) => loopBeat(ms, { at: d.at, out: 180, hold: 80, back: 300, amp: -24, easeOut: "soft", easeBack: "cinematic" }),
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

    // Reply lines: fade both out cleanly together during Left's turn, reset sweep hidden at opacity 0,
    // then sweep left-to-right sequentially (line 1: 1960..2440 ms, line 2: 2240..2720 ms). Zero orphaned dot!
    const replyOpacity = flow([
      [0, 1],
      [260, 1],
      [620, 0],
      [1920, 0],
      [1980, 1],
      [DURATION, 1],
    ]);
    move(ctx, "reply-line-1", { opacity: replyOpacity });
    move(ctx, "reply-line-2", { opacity: replyOpacity });

    const makeReplyWrite = (startMs, endMs) => (u) => {
      const ms = u * DURATION;
      if (ms <= 620) return 1;
      if (ms < startMs) return 0;
      if (ms >= endMs) return 1;
      return EASES.draw(clamp01((ms - startMs) / (endMs - startMs)));
    };

    ctx.sweepReveal("reply-line-1", {
      axis: "width",
      from: 0,
      to: 282,
      delay: 0,
      duration: DURATION,
      retractFirst: false,
      ease: makeReplyWrite(1960, 2440),
    });
    ctx.sweepReveal("reply-line-2", {
      axis: "width",
      from: 0,
      to: 198,
      delay: 0,
      duration: DURATION,
      retractFirst: false,
      ease: makeReplyWrite(2240, 2720),
    });
  },
};
