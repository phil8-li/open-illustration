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

    // Bold conversational turn-taking with strict sequential staging and listening ma pause at F4.
    // Turn 1 (220..1600 ms): Left speaks (+46u, -34u, +8 deg); Right stays STILL listening!
    // Pause (1600..1900 ms): quiet listening beat covering F4 (1728 ms).
    // Turn 2 (1900..3120 ms): Right replies (-48u, -36u, -8.5 deg); Left yields softly (-20u, +14u, -3.5 deg).
    // Return (3120..4120 ms): strictly monotonic to exact rest.
    const leftX = flow([
      [0, 0],
      [220, 0],
      [780, 46],
      [1260, 46],
      [1600, 0],
      [1920, 0],
      [2420, -20],
      [2980, -20],
      [3640, -6],
      [4040, 0],
      [DURATION, 0],
    ]);
    const leftY = flow([
      [0, 0],
      [220, 0],
      [780, -34],
      [1260, -34],
      [1600, 0],
      [1920, 0],
      [2420, 14],
      [2980, 14],
      [3640, 4],
      [4040, 0],
      [DURATION, 0],
    ]);
    const leftRot = flow([
      [0, 0],
      [240, 0],
      [800, 8],
      [1260, 8],
      [1600, 0],
      [1920, 0],
      [2440, -3.5],
      [2980, -3.5],
      [3640, -1],
      [4040, 0],
      [DURATION, 0],
    ]);
    const leftTracks = { x: leftX, y: leftY, rotate: leftRot };

    move(ctx, "left-chat", leftTracks);
    if (maskMover) move(ctx, maskMover, leftTracks);

    const rightX = flow([
      [0, 0],
      [1900, 0],
      [2420, -48],
      [3120, -48],
      [3760, -12],
      [4120, 0],
      [DURATION, 0],
    ]);
    const rightY = flow([
      [0, 0],
      [1900, 0],
      [2420, -36],
      [3120, -36],
      [3760, -9],
      [4120, 0],
      [DURATION, 0],
    ]);
    const rightRot = flow([
      [0, 0],
      [1900, 0],
      [2440, -8.5],
      [3120, -8.5],
      [3760, -2.2],
      [4120, 0],
      [DURATION, 0],
    ]);
    move(ctx, "right-chat", { x: rightX, y: rightY, rotate: rightRot });

    // Articulated wrists & damped sleeve cuff drag (bubbles stay crisp).
    const [, leftCuffLag] = followChain(leftX, { joints: 2, lag: 60, freq: 2.3, zeta: 0.76, duration: DURATION, fade: 220 });
    const [, rightCuffLag] = followChain(rightX, { joints: 2, lag: 56, freq: 2.4, zeta: 0.76, duration: DURATION, fade: 220 });
    const leftWristBend = flow([
      [0, 0],
      [220, 0],
      [740, -6.5],
      [1260, -4],
      [1600, 0],
      [1960, 0],
      [2440, 5.5],
      [2980, 4],
      [3660, 1],
      [4040, 0],
      [DURATION, 0],
    ]);
    const rightWristBend = flow([
      [0, 0],
      [1900, 0],
      [2440, 6.5],
      [3120, 4.5],
      [3780, 1.2],
      [4120, 0],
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

    // Three typing dots: bold staggered vertical ripple across F2-F3 during Left's turn, zero scaling.
    const dotSpecs = [
      { name: "dot-1", at: 480 },
      { name: "dot-2", at: 680 },
      { name: "dot-3", at: 880 },
    ];
    for (const d of dotSpecs) {
      move(ctx, d.name, {
        y: (ms) => loopBeat(ms, { at: d.at, out: 180, hold: 80, back: 300, amp: -34, easeOut: "soft", easeBack: "cinematic" }),
      });
    }

    // Left ticks give a single restrained <=4u breath during Left's turn; central sparks stay quietly at rest.
    move(ctx, "left-tick-top", {
      x: (ms) => loopBeat(ms, { at: 760, out: 240, hold: 180, back: 420, amp: -3.5, easeOut: "soft", easeBack: "cinematic" }),
      y: (ms) => loopBeat(ms, { at: 760, out: 240, hold: 180, back: 420, amp: -3.5, easeOut: "soft", easeBack: "cinematic" }),
    });
    move(ctx, "left-tick-mid", {
      x: (ms) => loopBeat(ms, { at: 810, out: 240, hold: 180, back: 420, amp: -4.0, easeOut: "soft", easeBack: "cinematic" }),
    });
    move(ctx, "left-tick-low", {
      x: (ms) => loopBeat(ms, { at: 860, out: 240, hold: 180, back: 420, amp: -3.2, easeOut: "soft", easeBack: "cinematic" }),
      y: (ms) => loopBeat(ms, { at: 860, out: 240, hold: 180, back: 420, amp: 2.0, easeOut: "soft", easeBack: "cinematic" }),
    });

    // Reply lines: clear completely by 440 ms (< F2=576 ms) so F2-F4 are cleanly blank,
    // then sweep left-to-right sequentially (line 1: 1940..2360 ms, line 2: 2180..2680 ms) into F6 ma.
    const replyOpacity = flow([
      [0, 1],
      [180, 1],
      [440, 0],
      [1900, 0],
      [1940, 1],
      [DURATION, 1],
    ]);
    move(ctx, "reply-line-1", { opacity: replyOpacity });
    move(ctx, "reply-line-2", { opacity: replyOpacity });

    const makeReplyWrite = (startMs, endMs) => (u) => {
      const ms = u * DURATION;
      if (ms <= 440) return 1;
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
      ease: makeReplyWrite(1940, 2360),
    });
    ctx.sweepReveal("reply-line-2", {
      axis: "width",
      from: 0,
      to: 198,
      delay: 0,
      duration: DURATION,
      retractFirst: false,
      ease: makeReplyWrite(2180, 2680),
    });
  },
};
