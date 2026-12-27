import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { followChain, smear } from "../../../../animation/engine/cinema-fx.mjs";
import { EASES, clamp01, loopBeat, sum } from "../../../../animation/engine/physics.mjs";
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
    "Drives an asymmetric conversational comedy on the existing hands, overlapping speech bubbles, typing dots, sweeping reply lines, and spark ticks with elastic volume-preserving bubble contour bend, sleeve cloth drag, and brief dry-brush gesture smear lines during fast conversational scoops.",
  means:
    "A shy left bubble gathers breath while an eager right bubble leans in; both speak at once, gently compressing on contact and recoiling into an awkward gap before the right politely lowers to make room, letting the left scoop upward with a playful dot wave and earn a warm sweeping reply.",
  says:
    "Shy left and eager right bubbles interrupt each other with a soft elastic bump and recoil, then right yields politely so left scoops upward with a playful dot ripple and subtle gesture smear before earning a warm sweeping reply.",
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
      label: "Asymmetric intent — shy left bubble pulls back to inhale while eager right leans forward immediately.",
    },
    {
      at: 1120,
      label: "Oops, both at once — bubbles meet gently and compress elastically before recoiling apart.",
    },
    {
      at: 1680,
      label: "Awkward negative space — left retreats far back while right pauses halfway, realizing it interrupted.",
    },
    {
      at: 2140,
      label: "After you — right lowers politely to make room as the first ellipsis dot lifts expectantly.",
    },
    {
      at: 2680,
      label: "Warm delivery — left scoops high with a buoyant traveling dot wave and a crisp dry-brush gesture smear.",
    },
    {
      at: 3420,
      label: "Receptive reply — right sweeps up underneath with fresh brush-drawn reply lines and flaring central sparks.",
    },
    {
      at: 4800,
      label: "Comfortable connection — exact original overlap, grips, dots, reply lines, and ticks restored at rest.",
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

    // -------------------------------------------------------------------------
    // Left bubble (thoughtful, shy, scooping arcs) vs Right bubble (eager, crisp).
    // Act I (0..1880 ms): Left inhales (-32u), right darts in (-42u), both bump
    //   at 1120 ms and recoil into an awkward negative-space gap (1660 ms).
    // Act II (1880..3360 ms): Right yields downward (+42u, +50u), left delivers
    //   a generous upward scoop (+32u, -92u, +8.4 deg) with playful dot wave.
    // Act III (3060..4620 ms): Right answers warmly up-inward (-48u, -84u),
    //   left gives a warm acknowledging nod, both settle cleanly to rest.
    // -------------------------------------------------------------------------
    const leftX = flow([
      [0, 0],
      [540, -32],
      [1100, 22],
      [1640, -82],
      [1920, -76],
      [2260, -36],
      [2760, 32],
      [3220, 22],
      [3860, -14],
      [4320, 6],
      [4600, 0],
      [DURATION, 0],
    ]);
    const leftY = flow([
      [0, 0],
      [540, 14],
      [1100, -30],
      [1640, 22],
      [1940, 24],
      [2260, 6],
      [2760, -92],
      [3240, -64],
      [3760, 18],
      [4260, -4],
      [4600, 0],
      [DURATION, 0],
    ]);
    const leftRot = flow([
      [0, 0],
      [560, -3.6],
      [1110, 5.2],
      [1660, -7.8],
      [1940, -7.2],
      [2780, 8.4],
      [3280, 4.6],
      [3820, 2.8],
      [4260, -0.9],
      [4600, 0],
      [DURATION, 0],
    ]);
    const leftTracks = { x: leftX, y: leftY, rotate: leftRot };

    move(ctx, "left-chat", leftTracks);
    if (maskMover) move(ctx, maskMover, leftTracks);

    const rightX = flow([
      [0, 0],
      [460, -24],
      [1090, -44],
      [1580, 56],
      [1880, 54],
      [2340, 44],
      [2860, 24],
      [3460, -48],
      [3920, -32],
      [4340, 8],
      [4620, 0],
      [DURATION, 0],
    ]);
    const rightY = flow([
      [0, 0],
      [460, -16],
      [1090, -28],
      [1580, 22],
      [1880, 26],
      [2340, 52],
      [2860, 32],
      [3460, -86],
      [3920, -52],
      [4340, 8],
      [4620, 0],
      [DURATION, 0],
    ]);
    const rightRot = flow([
      [0, 0],
      [480, -3.8],
      [1100, -6.6],
      [1600, 5.4],
      [1900, 5.2],
      [2360, 7.2],
      [2920, 2.8],
      [3480, -7.4],
      [3960, -3.2],
      [4360, 1.4],
      [4620, 0],
      [DURATION, 0],
    ]);
    move(ctx, "right-chat", { x: rightX, y: rightY, rotate: rightRot });

    // Elastic contour compression at the 1120 ms gentle collision + delayed sleeve drag.
    const bumpSquash = (ms) =>
      loopBeat(ms, { at: 960, out: 170, hold: 50, back: 280, amp: 1, easeOut: "soft", easeBack: "cinematic" });
    const [, leftCuffLag] = followChain(leftX, { joints: 2, lag: 60, freq: 2.5, zeta: 0.42, duration: DURATION, fade: 220 });
    const [, rightCuffLag] = followChain(rightX, { joints: 2, lag: 45, freq: 3.1, zeta: 0.48, duration: DURATION, fade: 220 });

    bend(
      stage,
      ctx,
      "left-chat",
      [
        {
          amount: bumpSquash,
          shape: (x, y) => {
            if (y > 580) return [0, 0];
            const face = clamp01((x - 530) / 250);
            const vert = (y - 380) / 190;
            return [-22 * face * face, 12 * vert * (0.4 + 0.6 * face)];
          },
        },
        {
          amount: (ms) => leftCuffLag(ms) * 0.28,
          shape: (_x, y) => {
            const w = clamp01((y - 610) / 240);
            return w > 0 ? [w * w, w * w * 0.35] : [0, 0];
          },
        },
      ],
      occ?.poly ? [occ.poly] : []
    );

    bend(stage, ctx, "right-chat", [
      {
        amount: bumpSquash,
        shape: (x, y) => {
          if (y > 670) return [0, 0];
          const face = clamp01((945 - x) / 250);
          const vert = (y - 510) / 180;
          return [20 * face * face, 10 * vert * (0.4 + 0.6 * face)];
        },
      },
      {
        amount: (ms) => rightCuffLag(ms) * 0.25,
        shape: (_x, y) => {
          const w = clamp01((y - 670) / 220);
          return w > 0 ? [w * w, w * w * 0.3] : [0, 0];
        },
      },
    ]);

    // Three typing dots: shy tighten during uncertainty, then joyful traveling wave on delivery!
    const dotSpecs = [
      { name: "dot-1", preAt: 1960, waveAt: 2340, shiftX: 12 },
      { name: "dot-2", preAt: 2050, waveAt: 2435, shiftX: 0 },
      { name: "dot-3", preAt: 2140, waveAt: 2530, shiftX: -12 },
    ];
    for (const d of dotSpecs) {
      const waveUp = (ms) =>
        loopBeat(ms, { at: d.waveAt, out: 170, hold: 70, back: 340, amp: 1, easeOut: "soft", easeBack: "cinematic" });
      move(ctx, d.name, {
        x: (ms) =>
          loopBeat(ms, { at: 1200, out: 360, hold: 320, back: 360, amp: d.shiftX, easeOut: "cinematic", easeBack: "cinematic" }),
        y: sum(
          (ms) => loopBeat(ms, { at: 1200, out: 340, hold: 340, back: 340, amp: 8, easeOut: "cinematic", easeBack: "cinematic" }),
          (ms) => loopBeat(ms, { at: d.preAt, out: 150, hold: 40, back: 220, amp: -9, easeOut: "soft", easeBack: "cinematic" }),
          (ms) => -30 * waveUp(ms)
        ),
        scaleY: (ms) => 1 + 0.2 * waveUp(ms),
      });
    }

    // Left emphasis ticks: draw inward on recoil, then fan warmly on delivery.
    const leftTickTrack = ({ dx, dy, rot, at }) => ({
      x: sum(
        (ms) => loopBeat(ms, { at: 1120, out: 460, hold: 260, back: 360, amp: -dx * 0.35, easeOut: "cinematic", easeBack: "cinematic" }),
        (ms) => loopBeat(ms, { at, out: 340, hold: 420, back: 940, amp: dx, easeOut: "soft", easeBack: "cinematic" })
      ),
      y: sum(
        (ms) => loopBeat(ms, { at: 1120, out: 460, hold: 260, back: 360, amp: -dy * 0.35, easeOut: "cinematic", easeBack: "cinematic" }),
        (ms) => loopBeat(ms, { at, out: 340, hold: 420, back: 940, amp: dy, easeOut: "soft", easeBack: "cinematic" })
      ),
      rotate: (ms) => loopBeat(ms, { at, out: 340, hold: 420, back: 940, amp: rot, easeOut: "soft", easeBack: "cinematic" }),
    });

    move(ctx, "left-tick-top", leftTickTrack({ dx: -28, dy: -30, rot: -9.0, at: 2340 }));
    move(ctx, "left-tick-mid", leftTickTrack({ dx: -30, dy: -9, rot: -5.5, at: 2410 }));
    move(ctx, "left-tick-low", leftTickTrack({ dx: -26, dy: 13, rot: 7.5, at: 2480 }));

    // Reply lines: crisp left-to-right brush sweep as the right answer sweeps up underneath.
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
      ease: makeReplySweep(2820, 140, 520),
    });
    ctx.sweepReveal("reply-line-2", {
      axis: "width",
      from: 0,
      to: 198,
      delay: 0,
      duration: DURATION,
      retractFirst: false,
      ease: makeReplySweep(2980, 140, 480),
    });

    move(ctx, "reply-line-1", {
      rotate: (ms) => loopBeat(ms, { at: 960, out: 220, hold: 340, back: 420, amp: 3.5, easeOut: "soft", easeBack: "cinematic" }),
      y: (ms) => loopBeat(ms, { at: 3420, out: 240, hold: 120, back: 560, amp: 3.0, easeOut: "soft", easeBack: "cinematic" }),
    });
    move(ctx, "reply-line-2", {
      rotate: (ms) => loopBeat(ms, { at: 960, out: 220, hold: 340, back: 420, amp: 2.2, easeOut: "soft", easeBack: "cinematic" }),
      y: (ms) => loopBeat(ms, { at: 3520, out: 240, hold: 120, back: 560, amp: 3.6, easeOut: "soft", easeBack: "cinematic" }),
    });

    // Central meeting sparks flare joyfully when the reply lands.
    move(ctx, "spark-top", {
      x: (ms) => loopBeat(ms, { at: 3180, out: 280, hold: 420, back: 820, amp: 26, easeOut: "soft", easeBack: "cinematic" }),
      y: (ms) => loopBeat(ms, { at: 3180, out: 280, hold: 420, back: 820, amp: -36, easeOut: "soft", easeBack: "cinematic" }),
      rotate: (ms) => loopBeat(ms, { at: 3180, out: 280, hold: 420, back: 820, amp: 10.5, easeOut: "soft", easeBack: "cinematic" }),
    });
    move(ctx, "spark-right", {
      x: (ms) => loopBeat(ms, { at: 3260, out: 280, hold: 400, back: 820, amp: 34, easeOut: "soft", easeBack: "cinematic" }),
      y: (ms) => loopBeat(ms, { at: 3260, out: 280, hold: 400, back: 820, amp: -28, easeOut: "soft", easeBack: "cinematic" }),
      rotate: (ms) => loopBeat(ms, { at: 3260, out: 280, hold: 400, back: 820, amp: 12.5, easeOut: "soft", easeBack: "cinematic" }),
    });

    // Subtle dry-brush gesture smear during the left bubble's buoyant delivery scoop & right answer sweep.
    if (stage.svg?.ownerDocument) {
      smear(stage, ctx, {
        of: (ms) => [540 + leftX(ms), 220 + leftY(ms)],
        at: 2240,
        dur: 620,
        bristles: 3,
        threshold: 0.22,
        colorOpacity: 0.72,
        duration: DURATION,
      });
      smear(stage, ctx, {
        of: (ms) => [945 + rightX(ms), 375 + rightY(ms)],
        at: 2940,
        dur: 620,
        bristles: 3,
        threshold: 0.22,
        colorOpacity: 0.72,
        duration: DURATION,
      });
    }
  },
};
