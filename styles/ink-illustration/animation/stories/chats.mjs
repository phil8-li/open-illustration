import {
  EASES,
  clamp01,
  keys,
  loopArc,
  loopBeat,
  sum,
} from "../../../../animation/engine/physics.mjs";
import { mountOccluder } from "../../../../animation/engine/svg-rig.mjs";

const DURATION = 4800;

const LEFT_PIVOT = [255, 700];
const RIGHT_PIVOT = [1155, 760];

// Midline contour of the foreground left speech bubble (#0) so as the two bubbles part and meet
// during the conversational exchange, the left bubble stays 100% opaque in both light and dark
// themes while hiding the right bubble's continuation arc completely at t=0 and t=DURATION.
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
    "All moving elements exist in the brush-pen artwork: two cuffed hands with overlapping speech bubbles, three individual typing dots, two bold reply lines, three left emphasis ticks, and two central spark ticks. A moving theme-neutral occluder on the foreground left bubble and skeletal parent chains keep the parting wedge, inward exchange, and acknowledging nod 100% crisp in both themes.",
  means:
    "Two hesitant hands draw slightly apart opening a slim breathing space, then the left hand offers its thought in a generous inward scoop as its three dots ripple in cadence; the right hand answers along a rising lower arc with sweeping reply lines and flaring sparks before both settle warmly home.",
  says:
    "Left and right hands ease apart in brief hesitation, then the left offers its thought along a warm scoop with rippling dots and the right answers underneath with sweeping reply lines and flaring sparks before a quiet acknowledging nod brings both back to rest.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; both cuffed hands, speech bubbles, dots, reply lines, and spark ticks stay clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Exact resting composition — two overlapping speech bubbles, three expectant dots, and a two-line reply.",
    },
    {
      at: 520,
      label: "Left wrist withdraws slightly outward and upward; the right hand notices 110 ms later and yields outward.",
    },
    {
      at: 1120,
      label: "A slim breathing wedge of white opens between the nearest contours as the first dot stirs expectantly.",
    },
    {
      at: 1840,
      label: "The left hand offers its thought in a generous inward scoop; dots #5, #6, and #4 crest in 110 ms cadence.",
    },
    {
      at: 2540,
      label: "The answer arrives — the right bubble sweeps up beneath the left with sweeping reply lines and flaring central sparks.",
    },
    {
      at: 3540,
      label: "The right wrist settles through a gentle overshoot while the left hand gives a warm acknowledging nod.",
    },
    {
      at: 4800,
      label: "Exact original overlap, grips, dots, reply lines, and emphasis ticks restored in calm stillness.",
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
    const occ = mountOccluder(stage, {
      name: "chats-left",
      targets: [{ layer: "back" }],
      pivot: LEFT_PIVOT,
      polygon: LEFT_BUBBLE_OCCLUDER,
    });
    const maskMover = occ?.mover ?? null;

    // -------------------------------------------------------------------------
    // Left bubble & hand (0..4560 ms):
    // - Act I (0..1120 ms): hesitant outward withdrawal (-44u, -14u, -2.2 deg)
    // - Act II (1120..2480 ms): warm inward offering scoop (+16u, -70u, +4.0 deg)
    // - Act III (2480..4560 ms): yields gently as right answers, gives one warm
    //   acknowledging nod (+14u down, +2.2 deg -> -0.9 deg -> 0), settles home.
    // -------------------------------------------------------------------------
    const leftWithdraw = loopArc(-44, -14, {
      bow: -10,
      returnBow: 6,
      at: 0,
      out: 780,
      hold: 300,
      back: 680,
      easeOut: "cinematic",
      easeBack: "cinematic",
    });
    const leftOffer = loopArc(16, -68, {
      bow: -22,
      returnBow: 14,
      at: 1120,
      out: 740,
      hold: 420,
      back: 1120,
      easeOut: "soft",
      easeBack: "cinematic",
    });
    const leftNodY = (ms) =>
      loopBeat(ms, { at: 3220, out: 360, hold: 120, back: 780, amp: 15, easeOut: "soft", easeBack: "cinematic" });
    const leftTracks = {
      x: sum(leftWithdraw.x, leftOffer.x),
      y: sum(leftWithdraw.y, leftOffer.y, leftNodY),
      rotate: keys(
        [
          [0, 0],
          [820, -2.4],
          [1160, -1.8],
          [1920, 4.0],
          [2420, 2.8],
          [3120, -1.6],
          [3640, 2.2],
          [4140, -0.7],
          [4560, 0],
          [DURATION, 0],
        ],
        "cinematic"
      ),
    };

    ctx.track("left-chat", leftTracks, DURATION);
    if (maskMover) ctx.track(maskMover, leftTracks, DURATION);

    // Three typing dots (parent: "left-chat"): subtle expectant lift in Act I,
    // then crisp conversational wave across Act II (108 ms stagger), steady opacity 1.
    const dotSpecs = [
      { name: "dot-1", preAt: 760, waveAt: 1460 },
      { name: "dot-2", preAt: 870, waveAt: 1568 },
      { name: "dot-3", preAt: 980, waveAt: 1676 },
    ];
    for (const d of dotSpecs) {
      ctx.track(
        d.name,
        {
          y: sum(
            (ms) => loopBeat(ms, { at: d.preAt, out: 170, hold: 40, back: 240, amp: -7, easeOut: "cinematic", easeBack: "cinematic" }),
            (ms) => loopBeat(ms, { at: d.waveAt, out: 190, hold: 70, back: 360, amp: -21, easeOut: "soft", easeBack: "cinematic" }),
            (ms) => loopBeat(ms, { at: d.waveAt + 1880, out: 180, hold: 40, back: 340, amp: -6, easeOut: "cinematic", easeBack: "cinematic" })
          ),
        },
        DURATION
      );
    }

    // Left emphasis ticks: gentle inward relaxation during Act I, warm staggered fan on offering.
    const leftTickTrack = ({ dx, dy, rot, at }) => ({
      x: sum(
        (ms) => loopBeat(ms, { at: 140, out: 640, hold: 240, back: 360, amp: -dx * 0.24, easeOut: "cinematic", easeBack: "cinematic" }),
        (ms) => loopBeat(ms, { at, out: 420, hold: 460, back: 1020, amp: dx, easeOut: "soft", easeBack: "cinematic" })
      ),
      y: sum(
        (ms) => loopBeat(ms, { at: 140, out: 640, hold: 240, back: 360, amp: -dy * 0.24, easeOut: "cinematic", easeBack: "cinematic" }),
        (ms) => loopBeat(ms, { at, out: 420, hold: 460, back: 1020, amp: dy, easeOut: "soft", easeBack: "cinematic" })
      ),
      rotate: (ms) => loopBeat(ms, { at, out: 420, hold: 460, back: 1020, amp: rot, easeOut: "soft", easeBack: "cinematic" }),
    });

    ctx.track("left-tick-top", leftTickTrack({ dx: -20, dy: -22, rot: -6.0, at: 1280 }), DURATION);
    ctx.track("left-tick-mid", leftTickTrack({ dx: -22, dy: -7, rot: -3.8, at: 1355 }), DURATION);
    ctx.track("left-tick-low", leftTickTrack({ dx: -19, dy: 9, rot: 4.8, at: 1430 }), DURATION);

    // -------------------------------------------------------------------------
    // Right bubble & hand (110..4560 ms):
    // - Act I (110..1280 ms): notices 110ms after left and eases outward (+32u, +12u, +2.0 deg)
    // - Act II (1780..3250 ms): sweeps up and inward beneath left (-38u, -78u, -4.0 deg)
    // - Act III (3150..4560 ms): returns along a calm lower arc with a subtle 1.3 deg overshoot.
    // -------------------------------------------------------------------------
    const rightWithdraw = loopArc(32, 12, {
      bow: 8,
      returnBow: -6,
      at: 110,
      out: 760,
      hold: 360,
      back: 680,
      easeOut: "cinematic",
      easeBack: "cinematic",
    });
    const rightAnswer = loopArc(-38, -78, {
      bow: 26,
      returnBow: -18,
      at: 1780,
      out: 780,
      hold: 540,
      back: 1320,
      easeOut: "soft",
      easeBack: "cinematic",
    });
    const rightTracks = {
      x: sum(rightWithdraw.x, rightAnswer.x),
      y: sum(rightWithdraw.y, rightAnswer.y),
      rotate: keys(
        [
          [0, 0],
          [110, 0],
          [920, 2.0],
          [1480, 1.4],
          [2560, -4.0],
          [3140, -3.2],
          [3820, 1.3],
          [4280, -0.4],
          [4580, 0],
          [DURATION, 0],
        ],
        "cinematic"
      ),
    };

    ctx.track("right-chat", rightTracks, DURATION);

    // Reply lines: full width at t=0 and t=DURATION; as the right answer sweeps in (1920..2860ms),
    // both lines do a crisp left-to-right brush sweep plus a tiny differential baseline settle.
    const makeReplySweep = (startMs, retractMs, drawMs) => (u) => {
      const ms = u * DURATION;
      if (ms <= startMs || ms >= startMs + retractMs + drawMs) return 1;
      if (ms < startMs + retractMs) {
        return 1 - EASES.inOut((ms - startMs) / retractMs);
      }
      return EASES.draw(clamp01((ms - startMs - retractMs) / drawMs));
    };

    ctx.sweepReveal("reply-line-1", {
      axis: "width",
      from: 0,
      to: 282,
      delay: 0,
      duration: DURATION,
      retractFirst: false,
      ease: makeReplySweep(1880, 150, 560),
    });
    ctx.sweepReveal("reply-line-2", {
      axis: "width",
      from: 0,
      to: 198,
      delay: 0,
      duration: DURATION,
      retractFirst: false,
      ease: makeReplySweep(2040, 150, 520),
    });

    ctx.track(
      "reply-line-1",
      {
        y: (ms) => loopBeat(ms, { at: 2680, out: 280, hold: 120, back: 620, amp: 2.2, easeOut: "soft", easeBack: "cinematic" }),
      },
      DURATION
    );
    ctx.track(
      "reply-line-2",
      {
        y: (ms) => loopBeat(ms, { at: 2780, out: 280, hold: 120, back: 640, amp: 2.8, easeOut: "soft", easeBack: "cinematic" }),
      },
      DURATION
    );

    // Central meeting sparks flare joyfully as the reply arrives, settling last.
    ctx.track(
      "spark-top",
      {
        x: (ms) => loopBeat(ms, { at: 2260, out: 360, hold: 520, back: 1320, amp: 19, easeOut: "soft", easeBack: "cinematic" }),
        y: (ms) => loopBeat(ms, { at: 2260, out: 360, hold: 520, back: 1320, amp: -28, easeOut: "soft", easeBack: "cinematic" }),
        rotate: (ms) => loopBeat(ms, { at: 2260, out: 360, hold: 520, back: 1320, amp: 7.0, easeOut: "soft", easeBack: "cinematic" }),
      },
      DURATION
    );
    ctx.track(
      "spark-right",
      {
        x: (ms) => loopBeat(ms, { at: 2360, out: 360, hold: 500, back: 1320, amp: 25, easeOut: "soft", easeBack: "cinematic" }),
        y: (ms) => loopBeat(ms, { at: 2360, out: 360, hold: 500, back: 1320, amp: -22, easeOut: "soft", easeBack: "cinematic" }),
        rotate: (ms) => loopBeat(ms, { at: 2360, out: 360, hold: 500, back: 1320, amp: 9.0, easeOut: "soft", easeBack: "cinematic" }),
      },
      DURATION
    );
  },
};
