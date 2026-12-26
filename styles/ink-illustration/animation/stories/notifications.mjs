import {
  keys,
  loopArc,
  loopBeat,
  loopPendulum,
  sum,
} from "../../../../animation/engine/physics.mjs";
import { extractIslandHole } from "../../../../animation/engine/svg-rig.mjs";

const DURATION = 5000;

// Grounded desk-bell rim contact pivot so the metal shell rocks authentically on its base
// without floating, while the extracted inner clapper swings freely inside the bell mouth.
const BELL_RIM_PIVOT = [238, 852];
const CLAPPER_PIVOT = [278, 700];
const CARD_PIVOT = [790, 510];
const TRAY_PIVOT = [720, 820];

/**
 * Couples an upper-left card tick rigidly to the moving card corner around `CARD_PIVOT`
 * INCLUDING the parent tray's `(baseX, baseY)` displacement, then adds a staggered outward bloom.
 */
function coupledCardTick(pivot, cardX, cardY, cardRot, baseX, baseY, { bloomX, bloomY, tiltDeg, at, hold = 920, back = 1150 }) {
  const rx = pivot[0] - CARD_PIVOT[0];
  const ry = pivot[1] - CARD_PIVOT[1];
  const bx = (ms) => loopBeat(ms, { at, out: 480, hold, back, amp: bloomX, easeOut: "soft", easeBack: "cinematic" });
  const by = (ms) => loopBeat(ms, { at, out: 480, hold, back, amp: bloomY, easeOut: "soft", easeBack: "cinematic" });
  const bt = (ms) => loopBeat(ms, { at, out: 480, hold, back, amp: tiltDeg, easeOut: "soft", easeBack: "cinematic" });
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
  rung: 1,
  rungWhy:
    "All moving elements exist in the brush-pen artwork: the grounded desk bell with its validated inner clapper, two rim acoustic ticks, the inbox tray, the cuffed hand with the dotted-headline update card, and three corner-coupled page accents. Rest-hidden lower card walls and text continuations tucked below the tray rim slotClip keep the full 3-act pickup and guided reseating seam-free.",
  means:
    "A hand eases an update slightly down to separate it from the stack, gently nudging the inbox against the adjacent desk bell; the bell answers with a bright grounded ring while the hand lifts the update high into clear space, holds it readable, then guides it along a wider inward arc back into the front reading slot.",
  says:
    "A small downward press nudges the inbox tray into the desk bell, waking one bright grounded chime as the cuffed hand lifts the update card high along an upward-right arc, holds it proudly readable, and guides it along a wider inward crescent back into the front slot.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the desk bell, inbox tray, and dotted-headline update card stay clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Waiting update, hand already pinched at its edge, and quiet desk bell beside the inbox at exact source registration.",
    },
    {
      at: 600,
      label: "The hand eases the card down-left to separate it from the stack; the loaded tray makes a gentle leftward nudge.",
    },
    {
      at: 1150,
      label: "A soft rim kiss wakes the desk bell — the shell rocks cleanly on its base while the inner clapper trails into a bright ring.",
    },
    {
      at: 2050,
      label: "The update clears the stack along an upward-right arc; three existing page accents open in a crisp traveling sequence.",
    },
    {
      at: 2850,
      label: "The hand holds the update proudly tilted in open space while the bell finishes a smaller answering swing.",
    },
    {
      at: 3950,
      label: "Guiding along a wider inward crescent, the wrist seats the update smoothly into the front reading slot with a soft cushion.",
    },
    {
      at: 5000,
      label: "Complete source composition restored — card, inbox tray, cuffed hand, desk bell, clapper, and all accents at exact rest.",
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
    const clapperMover = extractIslandHole(stage, {
      actor: "bell",
      island: 1,
      expectedBounds: [230, 800, 295, 860],
      minSize: [28, 28],
      pivot: CLAPPER_PIVOT,
      name: "clapper",
    });

    // -------------------------------------------------------------------------
    // Act I (0..1150 ms): Card eases down-left to break friction, gently nudging
    // the inbox tray leftward until its left wall kisses the desk bell's rim.
    // -------------------------------------------------------------------------
    const baseX = (ms) =>
      loopBeat(ms, { at: 180, out: 760, hold: 180, back: 780, amp: -13.5, easeOut: "cinematic", easeBack: "cinematic" });
    const baseY = sum(
      (ms) => loopBeat(ms, { at: 180, out: 640, hold: 240, back: 620, amp: 2.4, easeOut: "cinematic", easeBack: "cinematic" }),
      (ms) => loopBeat(ms, { at: 1260, out: 340, hold: 80, back: 620, amp: 3.0, easeOut: "soft", easeBack: "cinematic" }),
      (ms) => loopBeat(ms, { at: 4060, out: 280, hold: 80, back: 460, amp: 3.2, easeOut: "soft", easeBack: "cinematic" })
    );
    ctx.track("base", { x: baseX, y: baseY }, DURATION);

    // -------------------------------------------------------------------------
    // Act I->II->III Bell phrase (980..3950 ms):
    // Grounded rim contact tips the bell away (-7.8 deg) on its left base pivot,
    // returning through gravity with one smaller answering swing; clapper trails
    // by 90 ms inside the bell mouth.
    // -------------------------------------------------------------------------
    ctx.track(
      "bell",
      {
        rotate: (ms) => loopPendulum(ms, { peak: -7.6, period: 760, decay: 0.42, at: 980, dur: 2950 }),
      },
      DURATION
    );

    if (clapperMover) {
      ctx.track(
        clapperMover,
        {
          rotate: (ms) => loopPendulum(ms, { peak: 10.5, period: 720, decay: 0.46, at: 1070, dur: 3050 }),
        },
        DURATION
      );
    }

    // Two rim acoustic ticks answer the primary ring and echo faintly on the second swing.
    ctx.track(
      "bell-tick-low",
      {
        x: sum(
          (ms) => loopBeat(ms, { at: 1040, out: 260, hold: 140, back: 520, amp: -19, easeOut: "soft", easeBack: "cinematic" }),
          (ms) => loopBeat(ms, { at: 2020, out: 240, hold: 80, back: 480, amp: -8, easeOut: "soft", easeBack: "cinematic" })
        ),
        y: sum(
          (ms) => loopBeat(ms, { at: 1040, out: 260, hold: 140, back: 520, amp: -8, easeOut: "soft", easeBack: "cinematic" }),
          (ms) => loopBeat(ms, { at: 2020, out: 240, hold: 80, back: 480, amp: -3, easeOut: "soft", easeBack: "cinematic" })
        ),
        rotate: (ms) => loopBeat(ms, { at: 1040, out: 260, hold: 140, back: 540, amp: -5.2, easeOut: "soft", easeBack: "cinematic" }),
      },
      DURATION
    );

    ctx.track(
      "bell-tick-high",
      {
        x: sum(
          (ms) => loopBeat(ms, { at: 1110, out: 260, hold: 140, back: 520, amp: -14, easeOut: "soft", easeBack: "cinematic" }),
          (ms) => loopBeat(ms, { at: 2090, out: 240, hold: 80, back: 480, amp: -6, easeOut: "soft", easeBack: "cinematic" })
        ),
        y: sum(
          (ms) => loopBeat(ms, { at: 1110, out: 260, hold: 140, back: 520, amp: -16, easeOut: "soft", easeBack: "cinematic" }),
          (ms) => loopBeat(ms, { at: 2090, out: 240, hold: 80, back: 480, amp: -7, easeOut: "soft", easeBack: "cinematic" })
        ),
        rotate: (ms) => loopBeat(ms, { at: 1110, out: 260, hold: 140, back: 540, amp: -5.8, easeOut: "soft", easeBack: "cinematic" }),
      },
      DURATION
    );

    // -------------------------------------------------------------------------
    // Hero Update Card & Hand (0..4780 ms):
    // - Act I (0..1150 ms): gentle downward-left press (-12u, +22u, -2.0 deg)
    // - Act II (1120..3150 ms): bold upward-right arc (+48u, -158u, bow -22) into a
    //   proud +7.4 deg reading presentation hold (lagged 115 ms behind lift)
    // - Act III (3150..4780 ms): wider inward crescent return (returnBow +32),
    //   gentle seating cushion (+7u at 4180ms), settling to exact (0, 0, 0) by 4800ms.
    // -------------------------------------------------------------------------
    const antX = (ms) => loopBeat(ms, { at: 0, out: 640, hold: 240, back: 360, amp: -14, easeOut: "cinematic", easeBack: "cinematic" });
    const antY = (ms) => loopBeat(ms, { at: 0, out: 640, hold: 240, back: 360, amp: 22, easeOut: "cinematic", easeBack: "cinematic" });
    const liftArc = loopArc(48, -158, {
      bow: -22,
      returnBow: 34,
      at: 1100,
      out: 1220,
      hold: 740,
      back: 1420,
      easeOut: "soft",
      easeBack: "cinematic",
    });
    const seatDipY = (ms) =>
      loopBeat(ms, { at: 4040, out: 240, hold: 60, back: 440, amp: 7.5, easeOut: "soft", easeBack: "cinematic" });

    const cardX = sum(antX, liftArc.x);
    const cardY = sum(antY, liftArc.y, seatDipY);
    const cardRot = keys(
      [
        [0, 0],
        [680, -2.2],
        [1180, -1.2],
        [2420, 7.6],
        [3080, 7.2],
        [3920, -1.6],
        [4360, 0.7],
        [4780, 0],
        [DURATION, 0],
      ],
      "cinematic"
    );

    ctx.track("card-and-hand", { x: cardX, y: cardY, rotate: cardRot }, DURATION);

    // Three update-corner page accents: rigidly coupled to card + tray world motion,
    // blooming outward in a crisp 75 ms traveling sequence as the update clears the tray.
    ctx.track(
      "card-tick-low",
      coupledCardTick([518, 452], cardX, cardY, cardRot, baseX, baseY, {
        bloomX: -18,
        bloomY: -4,
        tiltDeg: -4.2,
        at: 1580,
      }),
      DURATION
    );
    ctx.track(
      "card-tick-mid",
      coupledCardTick([538, 412], cardX, cardY, cardRot, baseX, baseY, {
        bloomX: -15,
        bloomY: -14,
        tiltDeg: -5.0,
        at: 1655,
      }),
      DURATION
    );
    ctx.track(
      "card-tick-top",
      coupledCardTick([572, 390], cardX, cardY, cardRot, baseX, baseY, {
        bloomX: -6,
        bloomY: -19,
        tiltDeg: -3.6,
        at: 1730,
      }),
      DURATION
    );
  },
};
