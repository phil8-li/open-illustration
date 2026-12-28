import { bend, carried, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { followChain, inkStroke } from "../../../../animation/engine/cinema-fx.mjs";
import { clamp01, loopBeat, smooth } from "../../../../animation/engine/physics.mjs";
import { extractIslandHole } from "../../../../animation/engine/svg-rig.mjs";

const arcPoints = (cx, cy, r, degStart, degEnd, steps = 10) =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const a = ((degStart + ((degEnd - degStart) * i) / steps) * Math.PI) / 180;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });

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

    // Strict sequential staging: F2 ONLY desk bell chimes sharply (200..1120 ms); hand waits still until 1060 ms!
    const bellRot = flow([
      [0, 0],
      [200, 0],
      [420, -17.0],
      [640, 9.0],
      [840, -3.5],
      [1000, 1.0],
      [1120, 0],
      [DURATION, 0],
    ]);
    move(ctx, "bell", { rotate: bellRot });

    if (clapperMover) {
      const clapperRot = flow([
        [0, 0],
        [240, 0],
        [460, 24.0],
        [700, -13.0],
        [900, 4.5],
        [1040, -1.2],
        [1100, 0],
        [DURATION, 0],
      ]);
      move(ctx, clapperMover, { rotate: clapperRot });
    }

    // One restrained <=5u acoustic pulse on the rim ticks for the single ring (done well before hand lifts).
    move(ctx, "bell-tick-low", {
      x: (ms) => loopBeat(ms, { at: 280, out: 140, hold: 80, back: 360, amp: -4.8, easeOut: "soft", easeBack: "cinematic" }),
      y: (ms) => loopBeat(ms, { at: 280, out: 140, hold: 80, back: 360, amp: -2.2, easeOut: "soft", easeBack: "cinematic" }),
    });
    move(ctx, "bell-tick-high", {
      x: (ms) => loopBeat(ms, { at: 330, out: 140, hold: 80, back: 360, amp: -3.6, easeOut: "soft", easeBack: "cinematic" }),
      y: (ms) => loopBeat(ms, { at: 330, out: 140, hold: 80, back: 360, amp: -4.4, easeOut: "soft", easeBack: "cinematic" }),
    });

    // Tray gives subtly (+5u) right as the hand lifts the card free (once bell is already quiet, well before 68%).
    move(ctx, "base", {
      y: (ms) => loopBeat(ms, { at: 1120, out: 180, hold: 120, back: 460, amp: 5.0, easeOut: "soft", easeBack: "cinematic" }),
    });

    // Hand stays 100% STILL until 1060 ms, then lifts card HIGH (-116u) into quiet F5-F6 reading ma (bell === 0), then smooth settle.
    const cardX = flow([
      [0, 0],
      [1060, 0],
      [1960, 34],
      [2460, 36],
      [2940, 32],
      [3660, 11],
      [4280, 0],
      [DURATION, 0],
    ]);
    const cardY = flow([
      [0, 0],
      [1060, 0],
      [1960, -112],
      [2460, -116],
      [2940, -108],
      [3660, -38],
      [4280, 0],
      [DURATION, 0],
    ]);
    const cardRot = flow([
      [0, 0],
      [1060, 0],
      [1920, 7.0],
      [2440, 7.5],
      [2940, 6.6],
      [3660, 2.0],
      [4280, 0],
      [DURATION, 0],
    ]);

    move(ctx, "card-and-hand", { x: cardX, y: cardY, rotate: cardRot });

    // Richer paper drape (0.78), articulated wrist bend (-14 deg), and cuff follow-through (well-damped, zeta >= 0.78).
    const [, paperLagY] = followChain(cardY, { joints: 2, lag: 60, freq: 2.3, zeta: 0.78, duration: DURATION, fade: 220 });
    const [, cuffLagY] = followChain(cardY, { joints: 2, lag: 72, freq: 2.1, zeta: 0.82, duration: DURATION, fade: 220 });
    const wristLead = flow([
      [0, 0],
      [1060, 0],
      [1540, -30],
      [2380, -10],
      [2920, 20],
      [3760, 6],
      [4280, 0],
      [DURATION, 0],
    ]);
    const wristFlex = flow([
      [0, 0],
      [1060, 0],
      [1540, -14],
      [2380, -4],
      [2960, 8.5],
      [3760, 2.5],
      [4280, 0],
      [DURATION, 0],
    ]);

    bend(stage, ctx, "card-and-hand", [
      ...carried([1020, 290], { rotate: wristFlex }, (x) => smooth((x - 950) / 140)),
      {
        amount: (ms) => paperLagY(ms) * 0.78,
        shape: (x, y) => {
          const left = clamp01((950 - x) / 420);
          const low = clamp01((y - 310) / 360);
          const w = left * left * (0.35 + 0.65 * low);
          return w > 0 ? [w * -0.3, w * 0.9] : [0, 0];
        },
      },
      {
        amount: (ms) => cuffLagY(ms) * 0.48 + wristLead(ms),
        shape: (x) => {
          const w = clamp01((x - 1035) / 240);
          return w > 0 ? [0, w * w * 0.75] : [0, 0];
        },
      },
    ]);

    // Two bold fude-weight acoustic chime arcs flanking the bell dome (220..900 ms), clear of handle and ticks.
    if (stage.svg?.ownerDocument && stage.layers) {
      inkStroke(stage, ctx, {
        points: arcPoints(245, 700, 152, -112, -150),
        widths: [3.5, 14, 15, 3.5],
        at: 220,
        dur: 240,
        hold: 180,
        fadeDur: 240,
        settle: 140,
        duration: DURATION,
      });
      inkStroke(stage, ctx, {
        points: arcPoints(295, 680, 135, -56, -14),
        widths: [3.5, 14, 15, 3.5],
        at: 320,
        dur: 240,
        hold: 180,
        fadeDur: 240,
        settle: 140,
        duration: DURATION,
      });
    }
  },
};
