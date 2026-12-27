import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { followChain, mountContactShadow, particles } from "../../../../animation/engine/cinema-fx.mjs";
import { clamp01, loopArc, loopBeat, loopEnvelope, sum } from "../../../../animation/engine/physics.mjs";
import { extractIslandHole } from "../../../../animation/engine/svg-rig.mjs";

const DURATION = 5000;

const BELL_RIM_PIVOT = [238, 852];
const CLAPPER_PIVOT = [278, 700];
const CARD_PIVOT = [790, 510];
const TRAY_PIVOT = [720, 820];

/**
 * Couples an upper-left card tick to the moving card corner around `CARD_PIVOT`
 * including parent tray `(baseX, baseY, baseRot)`, plus staggered outward bloom.
 */
function coupledCardTick(pivot, cardX, cardY, cardRot, baseX, baseY, { bloomX, bloomY, tiltDeg, at, hold = 820, back = 1120 }) {
  const rx = pivot[0] - CARD_PIVOT[0];
  const ry = pivot[1] - CARD_PIVOT[1];
  const bx = (ms) => loopBeat(ms, { at, out: 340, hold, back, amp: bloomX, easeOut: "soft", easeBack: "cinematic" });
  const by = (ms) => loopBeat(ms, { at, out: 340, hold, back, amp: bloomY, easeOut: "soft", easeBack: "cinematic" });
  const bt = (ms) => loopBeat(ms, { at, out: 340, hold, back, amp: tiltDeg, easeOut: "soft", easeBack: "cinematic" });
  return {
    x: (ms) => {
      const rad = (cardRot(ms) * Math.PI) / 180;
      return baseX(ms) + cardX(ms) + rx * (Math.cos(rad) - 1) - ry * Math.sin(rad) + bx(ms);
    },
    y: (ms) => {
      const rad = (cardRot(ms) * Math.PI) / 180;
      return baseY(ms) + cardY(ms) + rx * Math.sin(rad) + ry * (Math.cos(rad) - 1) + by(ms);
    },
    rotate: (ms) => cardRot(ms) * 0.45 + bt(ms),
  };
}

export default {
  key: "ink/notifications",
  style: "ink",
  name: "notifications",
  id: "A10",
  title: "Pick up an update",
  src: "artwork/notifications-v3.svg",
  format: "compact",
  rung: 2,
  rungWhy:
    "Drives the existing desk bell, inner clapper, inbox tray, flexing paper update card, cuffed hand, and accent ticks with paper curvature and sleeve drag, plus temporary expanding monochrome acoustic chime rings and bell base contact strokes during the ring.",
  means:
    "A hand tugs an update sheet that catches in the tray and nudges the adjacent desk bell; the bell tips into a crisp physical chime with expanding acoustic rings, startling the cuffed hand into sweeping the flexing card high along a generous curved arc before freezing in amused pause and guiding it carefully home.",
  says:
    "A tugged update nudges the inbox into the desk bell, waking a crisp physical chime with expanding acoustic ink rings that cues the cuffed hand to sweep the flexing card high along a wide arc, pause in startled hold, and guide it cleanly back into the slot.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the desk bell, inbox tray, and dotted-headline update card stay clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Update sheet seated in the inbox tray beside the quiet desk bell at exact rest.",
    },
    {
      at: 540,
      label: "Quiet snag — fingertips tug the update down-left, tipping the inbox tray toward the bell rim.",
    },
    {
      at: 1040,
      label: "DING! — tray bumps the brass bell, rocking it off its base as the clapper strikes and acoustic rings expand.",
    },
    {
      at: 1860,
      label: "Startled sweep — cued by the chime, the cuffed hand whips the flexing card high along a generous upward arc.",
    },
    {
      at: 2560,
      label: "Comedic freeze — the hand holds dead-still in midair while the sheet corner trembles and the bell rings down.",
    },
    {
      at: 3880,
      label: "Careful reseat — wrist guides the update along a wider inward crescent back into the front reading slot.",
    },
    {
      at: 5000,
      label: "Complete source composition restored — card, tray, cuffed hand, desk bell, clapper, and ticks at exact rest.",
    },
  ],
  rig: {
    basePivot: TRAY_PIVOT,
    actors: [
      { name: "bell", islands: [1, 13, 14, 15, 24, 28], pivot: BELL_RIM_PIVOT, layer: "front" },
      { name: "bell-tick-low", islands: [10], pivot: [195, 696], layer: "front" },
      { name: "bell-tick-high", islands: [11], pivot: [224, 668], layer: "front" },
      { name: "card-tick-low", islands: [12], pivot: [518, 452], layer: "front" },
      { name: "card-tick-mid", islands: [6], pivot: [538, 412], layer: "front" },
      { name: "card-tick-top", islands: [9], pivot: [572, 390], layer: "front" },
    ],
    cuts: [
      {
        name: "card-and-hand",
        parent: "base",
        fromIsland: 0,
        polygon: [
          [524, 0],
          [1448, 0],
          [1448, 520],
          [1020, 520],
          [982, 600],
          [978, 642],
          [975, 660],
          [973, 700],
          [968, 714],
          [952, 712],
          [534, 670],
          [514, 668],
          [519, 646],
          [525, 616],
          [529, 590],
          [534, 425],
        ],
        baseExcludePolygon: [
          [524, 0],
          [1448, 0],
          [1448, 520],
          [1020, 520],
          [986, 600],
          [982, 640],
          [975, 646],
          [975, 656],
          [979, 662],
          [977, 700],
          [973, 704],
          [970, 722],
          [952, 718],
          [952, 712],
          [534, 670],
          [532, 674],
          [512, 673],
          [516, 664],
          [521, 646],
          [526, 616],
          [530, 590],
          [534, 425],
        ],
        slotClip: [
          [0, 0],
          [1448, 0],
          [1448, 775],
          [964, 723],
          [512, 674],
          [0, 619],
        ],
        includeIslands: [2, 3, 4, 8, 7, 21, 22, 29, 34],
        attachPaths: [
          { d: "M 521 654 L 468 954", strokeWidth: 15 },
          { d: "M 965 700 L 931 980", strokeWidth: 16 },
          { d: "M 584 702 L 896 732", strokeWidth: 16 },
          { d: "M 575 758 L 788 778", strokeWidth: 16 },
        ],
        pivot: CARD_PIVOT,
        layer: "front",
      },
    ],
    extras: [],
  },
  animate(stage, ctx) {
    restUncut(stage, ctx);
    const clapperMover = extractIslandHole(stage, {
      actor: "bell",
      island: 1,
      expectedBounds: [230, 800, 295, 860],
      minSize: [28, 28],
      pivot: CLAPPER_PIVOT,
      name: "clapper",
    });

    // -------------------------------------------------------------------------
    // Act I (0..1120 ms): Update snags inside the tray, nudging the inbox left
    // and tipping slightly until its left wall kisses the desk bell at 1020 ms.
    // -------------------------------------------------------------------------
    const baseX = flow([
      [0, 0],
      [420, -10],
      [980, -21],
      [1120, -19],
      [1580, 2.5],
      [2040, 0],
      [DURATION, 0],
    ]);
    const baseY = sum(
      (ms) => loopBeat(ms, { at: 180, out: 620, hold: 220, back: 460, amp: 3.4, easeOut: "cinematic", easeBack: "cinematic" }),
      (ms) => loopBeat(ms, { at: 1120, out: 180, hold: 60, back: 460, amp: 5.5, easeOut: "soft", easeBack: "cinematic" }),
      (ms) => loopBeat(ms, { at: 4060, out: 240, hold: 80, back: 460, amp: 4.6, easeOut: "soft", easeBack: "cinematic" })
    );
    const baseRot = flow([
      [0, 0],
      [960, -1.6],
      [1180, 0.9],
      [1640, 0],
      [DURATION, 0],
    ]);
    move(ctx, "base", { x: baseX, y: baseY, rotate: baseRot });

    // -------------------------------------------------------------------------
    // Physical bell chime (1010..4220 ms): asymmetric diminishing rocking on
    // grounded left rim pivot, with the inner clapper lagging 80 ms inside.
    // -------------------------------------------------------------------------
    const bellRot = flow([
      [0, 0],
      [1010, 0],
      [1210, -16.5],
      [1530, 10.8],
      [1890, -6.8],
      [2280, 3.8],
      [2720, -2.0],
      [3180, 0.9],
      [3720, -0.3],
      [4160, 0],
      [DURATION, 0],
    ]);
    move(ctx, "bell", { rotate: bellRot });

    if (clapperMover) {
      const clapperRot = flow([
        [0, 0],
        [1080, 0],
        [1300, 21.5],
        [1630, -15.5],
        [2000, 10.2],
        [2400, -5.8],
        [2840, 3.0],
        [3320, -1.4],
        [3860, 0.5],
        [4320, 0],
        [DURATION, 0],
      ]);
      move(ctx, clapperMover, { rotate: clapperRot });
    }

    // Two existing rim acoustic ticks answer primary DING and softer second strike.
    move(ctx, "bell-tick-low", {
      x: sum(
        (ms) => loopBeat(ms, { at: 1030, out: 180, hold: 120, back: 460, amp: -30, easeOut: "soft", easeBack: "cinematic" }),
        (ms) => loopBeat(ms, { at: 1860, out: 180, hold: 80, back: 440, amp: -14, easeOut: "soft", easeBack: "cinematic" })
      ),
      y: sum(
        (ms) => loopBeat(ms, { at: 1030, out: 180, hold: 120, back: 460, amp: -13, easeOut: "soft", easeBack: "cinematic" }),
        (ms) => loopBeat(ms, { at: 1860, out: 180, hold: 80, back: 440, amp: -6, easeOut: "soft", easeBack: "cinematic" })
      ),
      rotate: (ms) => loopBeat(ms, { at: 1030, out: 180, hold: 120, back: 480, amp: -9.5, easeOut: "soft", easeBack: "cinematic" }),
    });

    move(ctx, "bell-tick-high", {
      x: sum(
        (ms) => loopBeat(ms, { at: 1090, out: 180, hold: 120, back: 460, amp: -22, easeOut: "soft", easeBack: "cinematic" }),
        (ms) => loopBeat(ms, { at: 1920, out: 180, hold: 80, back: 440, amp: -11, easeOut: "soft", easeBack: "cinematic" })
      ),
      y: sum(
        (ms) => loopBeat(ms, { at: 1090, out: 180, hold: 120, back: 460, amp: -26, easeOut: "soft", easeBack: "cinematic" }),
        (ms) => loopBeat(ms, { at: 1920, out: 180, hold: 80, back: 440, amp: -12, easeOut: "soft", easeBack: "cinematic" })
      ),
      rotate: (ms) => loopBeat(ms, { at: 1090, out: 180, hold: 120, back: 480, amp: -10.5, easeOut: "soft", easeBack: "cinematic" }),
    });

    // -------------------------------------------------------------------------
    // Hero Update Card & Cuffed Hand (0..4800 ms):
    // - Act I (0..1080 ms): tug down-left (-18u, +28u, -3.4 deg) building tension
    // - Act II (1080..2940 ms): cued by DING, whips high along generous curved arc
    //   (+62u, -174u, bow -36, +11.4 deg), then FREEZES still (2220..2860 ms) while
    //   paper corner and cuff continue their delayed secondary settle!
    // - Act III (2860..4780 ms): careful guided return along wider inward crescent
    //   (returnBow +42) into soft seating cushion (+9u) and exact rest.
    // -------------------------------------------------------------------------
    const antX = (ms) => loopBeat(ms, { at: 0, out: 580, hold: 280, back: 280, amp: -18, easeOut: "cinematic", easeBack: "cinematic" });
    const antY = (ms) => loopBeat(ms, { at: 0, out: 580, hold: 280, back: 280, amp: 28, easeOut: "cinematic", easeBack: "cinematic" });
    const liftArc = loopArc(62, -174, {
      bow: -36,
      returnBow: 42,
      at: 1080,
      out: 1040,
      hold: 740,
      back: 1620,
      easeOut: "soft",
      easeBack: "cinematic",
    });
    const seatDipY = (ms) =>
      loopBeat(ms, { at: 4040, out: 220, hold: 60, back: 460, amp: 9.5, easeOut: "soft", easeBack: "cinematic" });

    const cardX = sum(antX, liftArc.x);
    const cardY = sum(antY, liftArc.y, seatDipY);
    const cardRot = flow([
      [0, 0],
      [620, -3.4],
      [1060, -2.6],
      [2120, 11.4],
      [2840, 11.4],
      [3880, -2.6],
      [4380, 1.0],
      [4780, 0],
      [DURATION, 0],
    ]);

    move(ctx, "card-and-hand", { x: cardX, y: cardY, rotate: cardRot });

    // Living paper flex (lower-left corner lags the upper-right pinch) + delayed sleeve cuff drag!
    const [paperLagY, paperWhipY] = followChain(cardY, { joints: 2, lag: 58, freq: 2.7, zeta: 0.36, duration: DURATION, fade: 220 });
    const [, cuffLagY] = followChain(cardY, { joints: 2, lag: 72, freq: 2.4, zeta: 0.44, duration: DURATION, fade: 220 });

    bend(stage, ctx, "card-and-hand", [
      {
        amount: (ms) => paperLagY(ms) * 0.24 + paperWhipY(ms) * 0.16,
        shape: (x, y) => {
          // Paper sheet interior & lower-left corner flex; zero at fingertip pinch (x >= 960, y < 410).
          const left = clamp01((950 - x) / 420);
          const low = clamp01((y - 310) / 360);
          const w = left * left * (0.35 + 0.65 * low);
          return w > 0 ? [w * -0.35, w * 1.0] : [0, 0];
        },
      },
      {
        amount: (ms) => cuffLagY(ms) * 0.28,
        shape: (x) => {
          const w = clamp01((x - 1045) / 230);
          return w > 0 ? [0, w * w * 0.85] : [0, 0];
        },
      },
    ]);

    // Three update-corner ticks ride the lifted card and fan outward in crisp 68 ms stagger.
    move(
      ctx,
      "card-tick-low",
      coupledCardTick([518, 452], cardX, cardY, cardRot, baseX, baseY, {
        bloomX: -26,
        bloomY: -6,
        tiltDeg: -7.5,
        at: 1460,
      })
    );
    move(
      ctx,
      "card-tick-mid",
      coupledCardTick([538, 412], cardX, cardY, cardRot, baseX, baseY, {
        bloomX: -22,
        bloomY: -20,
        tiltDeg: -8.5,
        at: 1528,
      })
    );
    move(
      ctx,
      "card-tick-top",
      coupledCardTick([572, 390], cardX, cardY, cardRot, baseX, baseY, {
        bloomX: -8,
        bloomY: -26,
        tiltDeg: -6.5,
        at: 1596,
      })
    );

    // Living ink accents: expanding acoustic chime rings around the bell + grounded bell contact shadow.
    if (stage.svg?.ownerDocument) {
      particles(stage, ctx, {
        preset: "chime",
        origin: [266, 658],
        spread: [24, 24],
        count: 3,
        birth: 1030,
        life: 920,
        duration: DURATION,
        seed: 10,
      });
      particles(stage, ctx, {
        preset: "chime",
        origin: [262, 650],
        spread: [14, 14],
        count: 2,
        birth: 1860,
        life: 720,
        duration: DURATION,
        seed: 21,
      });
      mountContactShadow(stage, ctx, {
        at: [272, 876],
        width: 170,
        strokes: 2,
        lift: (ms) => clamp01(Math.abs(bellRot(ms)) / 20),
        travel: (ms) => -bellRot(ms) * 1.1,
        show: (ms) => loopEnvelope(ms, 880, 4220, 220, 320) * 0.78,
        duration: DURATION,
      });
    }
  },
};
