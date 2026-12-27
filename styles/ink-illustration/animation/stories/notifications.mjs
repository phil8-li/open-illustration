import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { followChain, mountContactShadow, particles } from "../../../../animation/engine/cinema-fx.mjs";
import { clamp01, loopBeat, loopEnvelope } from "../../../../animation/engine/physics.mjs";
import { extractIslandHole } from "../../../../animation/engine/svg-rig.mjs";

const DURATION = 5000;

const BELL_RIM_PIVOT = [238, 852];
const CLAPPER_PIVOT = [278, 700];
const CARD_PIVOT = [790, 510];
const TRAY_PIVOT = [720, 820];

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
    "Drives one clean ring of the desk bell and inner clapper with a single expanding acoustic ring, followed by a wrist-led lift of the update card into a poised, gently living hold and one soft placement back into the inbox.",
  means:
    "The desk bell sounds one clear chime; cued by the ring, the cuffed hand lifts the update card wrist-first into a steady readable hold before guiding it softly back into the tray.",
  says:
    "The desk bell rings once with a quiet acoustic chime; the hand lifts the update card wrist-first into a poised readable hold and lowers it softly back into the tray.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the desk bell, inbox tray, and dotted-headline update card stay clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Update sheet seated in the inbox tray beside the quiet desk bell at rest.",
    },
    {
      at: 340,
      label: "One clean ring — the bell rocks softly on its rim as the clapper strikes and a single chime ring expands.",
    },
    {
      at: 1120,
      label: "Wrist-first lift — cued by the ring, the cuffed hand draws the card smoothly up from the tray.",
    },
    {
      at: 2150,
      label: "Readable hold — the hand holds the card aloft with a slight living breath while the bell settles.",
    },
    {
      at: 2960,
      label: "Soft placement — wrist guides the update straight back into the reading slot without bounce.",
    },
    {
      at: 5000,
      label: "Card, tray, cuffed hand, desk bell, and marks restored in complete stillness.",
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

    // One clean physical bell ring (320..2480 ms), completely damped well before 65%.
    const bellRot = flow([
      [0, 0],
      [320, 0],
      [540, -9.8],
      [880, 5.4],
      [1240, -2.6],
      [1620, 1.0],
      [2040, -0.3],
      [2460, 0],
      [DURATION, 0],
    ]);
    move(ctx, "bell", { rotate: bellRot });

    if (clapperMover) {
      const clapperRot = flow([
        [0, 0],
        [380, 0],
        [620, 12.8],
        [960, -7.2],
        [1340, 3.4],
        [1740, -1.3],
        [2160, 0.35],
        [2580, 0],
        [DURATION, 0],
      ]);
      move(ctx, clapperMover, { rotate: clapperRot });
    }

    // One restrained <=5u acoustic pulse on the rim ticks for the single ring (no second chime).
    move(ctx, "bell-tick-low", {
      x: (ms) => loopBeat(ms, { at: 360, out: 160, hold: 100, back: 440, amp: -4.8, easeOut: "soft", easeBack: "cinematic" }),
      y: (ms) => loopBeat(ms, { at: 360, out: 160, hold: 100, back: 440, amp: -2.2, easeOut: "soft", easeBack: "cinematic" }),
    });
    move(ctx, "bell-tick-high", {
      x: (ms) => loopBeat(ms, { at: 410, out: 160, hold: 100, back: 440, amp: -3.6, easeOut: "soft", easeBack: "cinematic" }),
      y: (ms) => loopBeat(ms, { at: 410, out: 160, hold: 100, back: 440, amp: -4.4, easeOut: "soft", easeBack: "cinematic" }),
    });

    // Cued by the bell, hand lifts the card wrist-first into a poised, gently living hold, then lowers softly.
    const cardX = flow([
      [0, 0],
      [880, 0],
      [1940, 34],
      [2440, 36],
      [2880, 32],
      [3660, 12],
      [4280, 0],
      [DURATION, 0],
    ]);
    const cardY = flow([
      [0, 0],
      [880, 0],
      [1940, -112],
      [2440, -116],
      [2880, -108],
      [3660, -40],
      [4280, 0],
      [DURATION, 0],
    ]);
    const cardRot = flow([
      [0, 0],
      [840, 0],
      [1880, 6.8],
      [2420, 7.2],
      [2880, 6.5],
      [3660, 2.2],
      [4280, 0],
      [DURATION, 0],
    ]);

    move(ctx, "card-and-hand", { x: cardX, y: cardY, rotate: cardRot });

    // Subtle paper flex + wrist-led cuff follow-through (well-damped, zeta >= 0.78).
    const [, paperLagY] = followChain(cardY, { joints: 2, lag: 60, freq: 2.3, zeta: 0.78, duration: DURATION, fade: 220 });
    const [, cuffLagY] = followChain(cardY, { joints: 2, lag: 72, freq: 2.1, zeta: 0.82, duration: DURATION, fade: 220 });
    const wristLead = flow([
      [0, 0],
      [760, 0],
      [1480, -12],
      [2340, -4],
      [2860, 8],
      [3760, 3],
      [4300, 0],
      [DURATION, 0],
    ]);

    bend(stage, ctx, "card-and-hand", [
      {
        amount: (ms) => paperLagY(ms) * 0.14,
        shape: (x, y) => {
          const left = clamp01((950 - x) / 420);
          const low = clamp01((y - 310) / 360);
          const w = left * left * (0.35 + 0.65 * low);
          return w > 0 ? [w * -0.3, w * 0.9] : [0, 0];
        },
      },
      {
        amount: (ms) => cuffLagY(ms) * 0.14 + wristLead(ms),
        shape: (x) => {
          const w = clamp01((x - 1035) / 240);
          return w > 0 ? [0, w * w * 0.75] : [0, 0];
        },
      },
    ]);

    // Card corner ticks stay quietly at rest (no cheering bloom).

    // One acoustic chime ring around the bell + grounded bell contact shadow.
    if (stage.svg?.ownerDocument) {
      particles(stage, ctx, {
        preset: "chime",
        origin: [266, 658],
        spread: [18, 18],
        count: 2,
        birth: 360,
        life: 840,
        duration: DURATION,
        seed: 10,
      });
      mountContactShadow(stage, ctx, {
        at: [272, 876],
        width: 165,
        strokes: 2,
        lift: (ms) => clamp01(Math.abs(bellRot(ms)) / 20),
        travel: (ms) => -bellRot(ms) * 1.0,
        show: (ms) => loopEnvelope(ms, 280, 2560, 180, 280) * 0.68,
        duration: DURATION,
      });
    }
  },
};
