import { bend, flow, move, restUncut } from "../../../../animation/engine/cinema.mjs";
import { followChain, mountContactShadow, smear } from "../../../../animation/engine/cinema-fx.mjs";
import { clamp01, loopArc, loopBeat, loopEnvelope, sum } from "../../../../animation/engine/physics.mjs";
import { mountOccluder, mountSelfArtMask } from "../../../../animation/engine/svg-rig.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";
const DURATION = 5000;

const FOLDER_PIVOT = [755, 625];
const BOOKMARK_PIVOT = [504, 412];
const STACK_PIVOT = [540, 880];

const FRONT_FOLDER_OCCLUDER = [
  [365, 456],
  [460, 441],
  [485, 405],
  [538, 405],
  [556, 426],
  [746, 384],
  [768, 336],
  [875, 316],
  [930, 440],
  [1036, 868],
  [1022, 882],
  [452, 956],
  [434, 944],
  [365, 476],
];

const MIDDLE_FOLDER_CONTINUATIONS = [
  { d: "M 712 380 L 784 806 Q 786 822 768 825 L 420 872", width: 19 },
];

const RIBBON_OCCLUDER = [
  [468, 414],
  [542, 410],
  [562, 534],
  [525, 504],
  [486, 540],
];

function appendMiddleFolderContinuations(stage) {
  const doc = stage.svg?.ownerDocument;
  const baseInner = stage.frames?.get?.("base")?.inner ?? stage.actors?.get?.("base")?.firstElementChild;
  if (!doc || !baseInner || baseInner.querySelector("[data-mid-folder-ext]")) return;
  for (const seg of MIDDLE_FOLDER_CONTINUATIONS) {
    const p = doc.createElementNS(SVG_NS, "path");
    p.setAttribute("data-mid-folder-ext", "true");
    p.setAttribute("d", seg.d);
    p.setAttribute("fill", "none");
    p.setAttribute("stroke", "currentColor");
    p.setAttribute("stroke-width", String(seg.width));
    p.setAttribute("stroke-linecap", "round");
    p.setAttribute("stroke-linejoin", "round");
    baseInner.append(p);
  }
}

/** Couple a tab emphasis tick rigidly to the moving front folder + staggered outward breath. */
function coupledTabTick(pivot, fx, fy, frot, { bloomX, bloomY, tiltDeg, at, regripAt }) {
  const rx = pivot[0] - FOLDER_PIVOT[0];
  const ry = pivot[1] - FOLDER_PIVOT[1];
  const bx = sum(
    (ms) => loopBeat(ms, { at: regripAt, out: 220, hold: 100, back: 300, amp: bloomX * 0.5, easeOut: "soft", easeBack: "cinematic" }),
    (ms) => loopBeat(ms, { at, out: 440, hold: 740, back: 1120, amp: bloomX, easeOut: "soft", easeBack: "cinematic" })
  );
  const by = sum(
    (ms) => loopBeat(ms, { at: regripAt, out: 220, hold: 100, back: 300, amp: bloomY * 0.5, easeOut: "soft", easeBack: "cinematic" }),
    (ms) => loopBeat(ms, { at, out: 440, hold: 740, back: 1120, amp: bloomY, easeOut: "soft", easeBack: "cinematic" })
  );
  const bt = (ms) =>
    loopBeat(ms, { at, out: 440, hold: 740, back: 1120, amp: tiltDeg, easeOut: "soft", easeBack: "cinematic" });
  return {
    x: (ms) => {
      const rad = (frot(ms) * Math.PI) / 180;
      return fx(ms) + rx * (Math.cos(rad) - 1) - ry * Math.sin(rad) + bx(ms);
    },
    y: (ms) => {
      const rad = (frot(ms) * Math.PI) / 180;
      return fy(ms) + rx * Math.sin(rad) + ry * (Math.cos(rad) - 1) + by(ms);
    },
    rotate: (ms) => frot(ms) * 0.4 + bt(ms),
  };
}

export default {
  key: "ink/recents",
  style: "ink",
  name: "recents",
  id: "A12",
  title: "Pick up where you left off",
  src: "artwork/recents-v3.svg",
  format: "compact",
  rung: 2,
  rungWhy:
    "Drives the existing three-folder stack, bookmarked front cover, cuffed hand, notched silk ribbon, and tab ticks with cardstock planar flex, multi-joint traveling silk ribbon wave deformation, rear-folder friction recoil, plus subtle grounded contact shadow strokes and a brief extraction smear.",
  means:
    "A hand pauses in warm recognition on its bookmarked folder, draws the cover cleanly out of the stack along a bold diagonal while the rear folders fan back from friction and the silk bookmark trails in a traveling wave, holds a quiet moment of rediscovery, then guides the cover home bottom-edge first.",
  says:
    "Hand recognizes its bookmarked folder and draws it diagonally out of the fanning stack as the silk bookmark ribbon ripples in a delayed traveling wave, pauses in quiet rediscovery, and seats the cover back home bottom-edge first.",
  trigger: "hover+click",
  holds: false,
  loop: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the three-folder stack, notched ribbon bookmark, and returning hand stay clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Three-folder stack, notched silk bookmark, tab, and cuffed hand registered exactly to rest.",
    },
    {
      at: 560,
      label: "Recognition — fingertips settle down-left onto the tab as the stack shifts slightly under friction.",
    },
    {
      at: 1120,
      label: "Firm regrip — thumb seats onto the bookmark tab and both accent strokes perk ahead of breakout.",
    },
    {
      at: 1960,
      label: "Found it — cover extracts boldly upward and rightward while rear folders slip free and the silk ribbon trails behind.",
    },
    {
      at: 2680,
      label: "Quiet rediscovery — hand holds still at full reveal while the silk ribbon curls forward in a traveling wave.",
    },
    {
      at: 3820,
      label: "Bottom-first seating — cover glides home along a shallower lower arc as the stack closes gently around it.",
    },
    {
      at: 5000,
      label: "Original folder spacing, label, ribbon notch, tab grip, and all brush marks restored in complete stillness.",
    },
  ],
  rig: {
    basePivot: STACK_PIVOT,
    actors: [
      { name: "tab-tick-left", islands: [6], pivot: [744, 269], layer: "front" },
      { name: "tab-tick-right", islands: [7], pivot: [782, 244], layer: "front" },
    ],
    cuts: [
      {
        name: "front-folder",
        fromIsland: 0,
        polygon: [
          [840, 0],
          [1448, 0],
          [1448, 1086],
          [410, 1086],
          [424, 965],
          [420, 882],
          [420, 864],
          [352, 480],
          [354, 448],
          [432, 434],
          [452, 386],
          [536, 378],
          [562, 404],
          [712, 378],
          [736, 374],
          [754, 330],
          [770, 314],
          [840, 295],
          [840, 0],
          [558, 416],
          [458, 416],
          [466, 560],
          [576, 560],
          [558, 416],
        ],
        baseExcludePolygon: [
          [840, 0],
          [1448, 0],
          [1448, 1086],
          [410, 1086],
          [424, 965],
          [420, 882],
          [420, 864],
          [352, 480],
          [354, 448],
          [432, 434],
          [452, 386],
          [536, 378],
          [562, 404],
          [712, 378],
          [736, 374],
          [754, 330],
          [770, 314],
          [840, 295],
        ],
        includeIslands: [
          1, 2, 3, 4, 5, 9, 11, 12, 13, 14, 18, 19, 20, 22, 25, 27, 28, 29, 30, 32, 33, 34, 35, 37, 38,
        ],
        attachPaths: [
          { d: "M 464 441 L 556 425", strokeWidth: 16 },
        ],
        pivot: FOLDER_PIVOT,
        layer: "front",
      },
      {
        name: "bookmark-ribbon",
        fromIsland: 0,
        maskOutFromBase: false,
        parent: "front-folder",
        polygon: [
          [458, 416],
          [558, 416],
          [576, 560],
          [466, 560],
        ],
        attachPaths: [
          { d: "M 472 426 L 468 402", strokeWidth: 14 },
          { d: "M 541 422 L 537 398", strokeWidth: 14 },
        ],
        pivot: BOOKMARK_PIVOT,
        layer: "front",
      },
    ],
    extras: [],
  },
  animate(stage, ctx) {
    restUncut(stage, ctx);
    appendMiddleFolderContinuations(stage);
    const folderOcc = mountOccluder(stage, {
      name: "front-folder-over-stack",
      targets: [{ layer: "base" }],
      pivot: FOLDER_PIVOT,
      polygon: FRONT_FOLDER_OCCLUDER,
    });
    const ribbonOcc = mountSelfArtMask(stage, "front-folder", {
      name: "ribbon-over-rim",
      pivot: BOOKMARK_PIVOT,
      polygon: RIBBON_OCCLUDER,
    });

    // -------------------------------------------------------------------------
    // Rear folder stack (base): reacts to cardstock friction — initially tugs
    // slightly with the front folder, slips free and fans back, then closes softly.
    // -------------------------------------------------------------------------
    const baseRot = flow([
      [0, 0],
      [620, -0.9],
      [1480, 1.8],
      [2180, -3.2],
      [3080, -2.4],
      [4140, 0.9],
      [4720, 0],
      [DURATION, 0],
    ]);
    const baseX = flow([
      [0, 0],
      [1460, 10],
      [2220, -16],
      [3100, -12],
      [4160, 4],
      [4720, 0],
      [DURATION, 0],
    ]);
    move(ctx, "base", { x: baseX, rotate: baseRot });

    // -------------------------------------------------------------------------
    // Front folder + hand (0..4760 ms):
    // - Act I (0..1120 ms): recognition softening (-18u, +18u, -3.2 deg) & regrip
    // - Act II (1120..3060 ms): bold diagonal extraction (+104u, -138u, bow +34,
    //   +11.2 deg turn, +4.5% perspective approach) into a quiet recognition hold
    // - Act III (3060..4760 ms): shallower lower return (returnBow -36), seating
    //   bottom-edge first (-3.6 deg roll) into exact rest.
    // -------------------------------------------------------------------------
    const antX = (ms) => loopBeat(ms, { at: 0, out: 580, hold: 220, back: 340, amp: -16, easeOut: "cinematic", easeBack: "cinematic" });
    const antY = (ms) => loopBeat(ms, { at: 0, out: 580, hold: 220, back: 340, amp: 16, easeOut: "cinematic", easeBack: "cinematic" });
    const extractArc = loopArc(94, -126, {
      bow: 30,
      returnBow: -32,
      at: 1100,
      out: 1240,
      hold: 680,
      back: 1580,
      easeOut: "soft",
      easeBack: "cinematic",
    });

    const folderX = sum(antX, extractArc.x);
    const folderY = sum(antY, extractArc.y);
    const folderRot = flow([
      [0, 0],
      [580, -3.2],
      [1140, -1.2],
      [2460, 11.2],
      [3040, 11.0],
      [4020, -3.6],
      [4460, 0.8],
      [4760, 0],
      [DURATION, 0],
    ]);
    const approach = (ms) =>
      loopBeat(ms, { at: 1240, out: 1120, hold: 640, back: 1480, amp: 0.045, easeOut: "soft", easeBack: "cinematic" });

    const folderTracks = {
      x: folderX,
      y: folderY,
      rotate: folderRot,
      scaleX: (ms) => 1 + approach(ms),
      scaleY: (ms) => 1 + approach(ms),
    };
    move(ctx, "front-folder", folderTracks);
    if (folderOcc?.mover) move(ctx, folderOcc.mover, folderTracks);

    // Cardstock planar flex (lower-left corner lags the upper-right tab grip) + sleeve cuff drag.
    const [, cardLagX] = followChain(folderX, { joints: 2, lag: 54, freq: 2.8, zeta: 0.44, duration: DURATION, fade: 220 });
    const [, cardLagY] = followChain(folderY, { joints: 2, lag: 60, freq: 2.6, zeta: 0.44, duration: DURATION, fade: 220 });
    bend(
      stage,
      ctx,
      "front-folder",
      [
        {
          amount: (ms) => cardLagX(ms) * 0.24,
          shape: (x, y) => {
            const w = clamp01((760 - x) / 360) * clamp01((y - 460) / 440);
            return w > 0 ? [w * w * 0.9, w * w * 0.35] : [0, 0];
          },
        },
        {
          amount: (ms) => cardLagY(ms) * 0.24,
          shape: (x) => {
            const w = clamp01((x - 1060) / 220);
            return w > 0 ? [0, w * w * 0.85] : [0, 0];
          },
        },
      ],
      folderOcc?.poly ? [folderOcc.poly] : []
    );

    // -------------------------------------------------------------------------
    // Silky bookmark ribbon (parent: "front-folder"):
    // 3-joint followChain behind folder acceleration drives BOTH the root swing
    // AND a true traveling S-wave curvature down to the split-notch tip, giving
    // the ribbon graceful secondary life while the hand pauses in recognition!
    // -------------------------------------------------------------------------
    const ribbonDriver = (ms) => folderX(ms) * 0.36 - folderY(ms) * 0.22 + folderRot(ms) * 2.2;
    const [ribRoot, ribMid, ribTip] = followChain(ribbonDriver, {
      joints: 3,
      lag: 62,
      freq: 2.05,
      zeta: 0.33,
      duration: DURATION,
      fade: 240,
    });
    const ribbonTracks = {
      rotate: (ms) => Math.max(-28, Math.min(32, -ribRoot(ms) * 0.72)),
    };
    move(ctx, "bookmark-ribbon", ribbonTracks);
    if (ribbonOcc?.mover) move(ctx, ribbonOcc.mover, ribbonTracks);

    bend(
      stage,
      ctx,
      "bookmark-ribbon",
      [
        {
          amount: (ms) => -ribMid(ms) * 0.55,
          shape: (_x, y) => {
            const u = clamp01((y - 420) / 132);
            return u > 0 ? [u * u * 1.15, -u * u * 0.22] : [0, 0];
          },
        },
        {
          amount: (ms) => -ribTip(ms) * 0.65,
          shape: (_x, y) => {
            const u = clamp01((y - 455) / 100);
            return u > 0 ? [u * u * u * 1.4, -u * u * 0.18] : [0, 0];
          },
        },
      ],
      ribbonOcc?.poly ? [ribbonOcc.poly] : []
    );

    // Tab emphasis ticks perk on regrip and fan warmly during presentation.
    move(
      ctx,
      "tab-tick-left",
      coupledTabTick([744, 269], folderX, folderY, folderRot, {
        bloomX: -20,
        bloomY: -20,
        tiltDeg: -6.8,
        regripAt: 920,
        at: 1480,
      })
    );
    move(
      ctx,
      "tab-tick-right",
      coupledTabTick([782, 244], folderX, folderY, folderRot, {
        bloomX: 22,
        bloomY: -22,
        tiltDeg: 6.8,
        regripAt: 990,
        at: 1550,
      })
    );

    // Subtle grounded shadow under the folder stack + brief ribbon trailing smear at peak pull.
    if (stage.svg?.ownerDocument) {
      mountContactShadow(stage, ctx, {
        at: [665, 964],
        width: 310,
        strokes: 2,
        lift: (ms) => clamp01(-folderY(ms) / 220),
        travel: (ms) => folderX(ms) * 0.28,
        show: (ms) => loopEnvelope(ms, 240, 4660, 280, 320) * 0.68,
        duration: DURATION,
      });
      smear(stage, ctx, {
        of: (ms) => [515 + folderX(ms), 530 + folderY(ms)],
        at: 1280,
        dur: 860,
        bristles: 2,
        threshold: 0.24,
        colorOpacity: 0.65,
        duration: DURATION,
      });
    }
  },
};
