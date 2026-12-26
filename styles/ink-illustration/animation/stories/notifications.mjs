import {
  SPRINGS,
  poisedArc,
  lunge,
  swing,
  settle,
} from "../../../../animation/engine/physics.mjs";
import { extractIslandHole } from "../../../../animation/engine/svg-rig.mjs";

const DURATION = 1240;

const BELL_PIVOT = [316, 558];
const CLAPPER_PIVOT = [278, 700];
const CARD_PIVOT = [790, 510];
const TRAY_PIVOT = [720, 820];

const TICK_BLOOM = { freq: 1.25, zeta: 0.92 };

/**
 * Couples an upper-left card tick rigidly to the rising card corner around `CARD_PIVOT`
 * INCLUDING the parent tray's vertical relief cushion `baseY(ms)`, then adds a restrained,
 * near-critical outward radial bloom (~14–16u, steady opacity 1).
 */
function coupledCardTick(pivot, cardX, cardY, cardRot, baseY, { bloomX, bloomY, tiltDeg, at, within = 820 }) {
  const rx = pivot[0] - CARD_PIVOT[0];
  const ry = pivot[1] - CARD_PIVOT[1];
  const bx = settle(bloomX, { from: 0, at, spring: TICK_BLOOM, within });
  const by = settle(bloomY, { from: 0, at, spring: TICK_BLOOM, within });
  const bt = settle(tiltDeg, { from: 0, at, spring: TICK_BLOOM, within });
  return {
    x: (ms) => {
      const rad = (cardRot(ms) * Math.PI) / 180;
      return cardX(ms) + rx * (Math.cos(rad) - 1) - ry * Math.sin(rad) + bx(ms);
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
    "All moving elements exist in the brush-pen artwork: the grounded handbell shell with its validated inner clapper, quiet acoustic sound ticks, cuffed hand with the dotted-headline update card, three corner-coupled lift ticks, and the cushioned inbox tray. Rest-hidden lower card walls and continuation text lines tucked below the tray rim slotClip keep the hero lift completely seam-free.",
  means:
    "Handbell beside an inbox tray: one calm, grounded chime from the bell cues the cuffed hand to lift the dotted-headline update card high out of the tray along a smooth curved arc, then settle into a poised reading presentation hold.",
  says:
    "Grounded handbell gives one refined chime with quiet rim-hugging acoustic ticks, cueing the cuffed hand to lift the dotted-headline update card high out of the cushioned inbox tray along a progress-coupled curved arc and settle cleanly into a poised reading hold.",
  trigger: "hover",
  holds: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the handbell, inbox tray, and dotted-headline update card stay clear with motion off.",
  beats: [
    { at: 0, label: "Grounded handbell cue (0–33%): inner clapper leads (-9.0°) inside the bell mouth, driving one refined 8° damped chime while two quiet acoustic ticks breathe beside the rim" },
    { at: 150, label: "Poised hero pickup (12–74%): cued by the chime, the cuffed hand lifts the update card high along a progress-coupled curved arc (near-critical zeta 0.92) as the tray cushions softly" },
    { at: 260, label: "Reading-angle presentation & calm closure (21–92%): card settles into a +7.2° reading tilt with full tray-coupled corner ticks blooming ~14–16u into poised stillness" },
  ],
  rig: {
    basePivot: TRAY_PIVOT,
    actors: [
      { name: "bell", islands: [1, 13, 14, 15, 24, 28], pivot: BELL_PIVOT, layer: "front" },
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
    // Validated clapper hole extraction (never falls back to guessing an unrelated subpath)
    const clapperMover = extractIslandHole(stage, {
      actor: "bell",
      island: 1,
      expectedBounds: [230, 800, 295, 860],
      minSize: [28, 28],
      pivot: CLAPPER_PIVOT,
      name: "clapper",
    });

    // Beat 1a (0..380 ms): Calm, grounded bell cue. Inner clapper leads (-9.0°) inside the bell mouth.
    if (clapperMover) {
      ctx.track(
        clapperMover,
        {
          rotate: swing({ peak: -9.0, period: 380, decay: 0.2, cycles: 1.0, at: 0 }),
        },
        DURATION
      );
    }

    // Beat 1b (18..410 ms): Grounded handbell gives ONE refined 8.0° damped chime from its crown pivot.
    ctx.track(
      "bell",
      {
        x: lunge(-2.4, { at: 18, out: 105, hold: 50, spring: SPRINGS.home, ease: "soft", backWithin: 240 }),
        y: lunge(-1.8, { at: 18, out: 105, hold: 50, spring: SPRINGS.home, ease: "soft", backWithin: 240 }),
        rotate: swing({ peak: 8.0, period: 390, decay: 0.18, cycles: 1.0, at: 18 }),
      },
      DURATION
    );

    // Beat 1c (24..400 ms): Quiet rim-hugging acoustic ticks (~13–14u radial breath, steady opacity 1).
    ctx.track(
      "bell-tick-low",
      {
        x: lunge(-12.5, { at: 24, out: 95, hold: 35, spring: SPRINGS.home, ease: "soft", backWithin: 240 }),
        y: lunge(-4.8, { at: 24, out: 95, hold: 35, spring: SPRINGS.home, ease: "soft", backWithin: 240 }),
        rotate: lunge(-3.2, { at: 24, out: 95, hold: 35, spring: SPRINGS.home, ease: "soft", backWithin: 240 }),
      },
      DURATION
    );
    ctx.track(
      "bell-tick-high",
      {
        x: lunge(-9.5, { at: 32, out: 95, hold: 35, spring: SPRINGS.home, ease: "soft", backWithin: 240 }),
        y: lunge(-10.0, { at: 32, out: 95, hold: 35, spring: SPRINGS.home, ease: "soft", backWithin: 240 }),
        rotate: lunge(-3.8, { at: 32, out: 95, hold: 35, spring: SPRINGS.home, ease: "soft", backWithin: 240 }),
      },
      DURATION
    );

    // Beat 2a (170..620 ms): Subtle 2.2u relief cushion on the inbox tray as the card slides free.
    const baseY = lunge(2.2, { at: 170, out: 130, hold: 30, spring: SPRINGS.home, ease: "soft", backWithin: 290 });
    ctx.track("base", { y: baseY }, DURATION);

    // Beat 2b (150..1080 ms): Progress-coupled poised arc pickup + delayed reading-angle presentation tilt
    // (lift leads at 150 ms; reading tilt trails by 110 ms at 260 ms so pickup and presentation feel organic).
    const liftArc = poisedArc(44, -166, { bow: -10, at: 150, spring: SPRINGS.poised, within: 880 });
    const cardRot = settle(7.2, { from: 0, at: 260, spring: { freq: 1.15, zeta: 0.92 }, within: 880 });
    ctx.track(
      "card-and-hand",
      {
        x: liftArc.x,
        y: liftArc.y,
        rotate: cardRot,
      },
      DURATION
    );

    // Beat 2c (210..1090 ms): Three card lift ticks coupled to the FULL card world transform (including baseY).
    ctx.track(
      "card-tick-low",
      coupledCardTick([518, 452], liftArc.x, liftArc.y, cardRot, baseY, {
        bloomX: -14,
        bloomY: -3,
        tiltDeg: -3.2,
        at: 210,
      }),
      DURATION
    );
    ctx.track(
      "card-tick-mid",
      coupledCardTick([538, 412], liftArc.x, liftArc.y, cardRot, baseY, {
        bloomX: -12,
        bloomY: -11,
        tiltDeg: -4.0,
        at: 230,
      }),
      DURATION
    );
    ctx.track(
      "card-tick-top",
      coupledCardTick([572, 390], liftArc.x, liftArc.y, cardRot, baseY, {
        bloomX: -4.5,
        bloomY: -15,
        tiltDeg: -2.8,
        at: 250,
      }),
      DURATION
    );
  },
};
