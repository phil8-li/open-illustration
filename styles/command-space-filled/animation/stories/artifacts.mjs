import { arc, followThrough, go, paperDrag, sum } from "../../../../animation/engine/physics.mjs";

const DURATION = 1720;
const WRIST_PIVOT = [342, 42];
const FRONT_PIVOT = [210, 200];
const BACK_PIVOT = [136, 206];

export default {
  key: "filled/artifacts",
  style: "filled",
  name: "artifacts",
  id: "F03",
  title: "Artifacts",
  src: "archive/artifacts.svg",
  format: "filled",
  rung: 1,
  rungWhy:
    "Rung 1 acts exclusively with the existing semantic layers (L-31): the gathering hand lifts up-left immediately along a smooth curved human arc with natural wrist articulation, drawing the gripped front sheet (with its coupled curled corner) up and out with airy paperDrag flutter while the back sheet fans wider in delayed counterpoint with both bottoms and left walls strictly inside the folio pocket.",
  means:
    "A gathering hand drawing the front sheet smoothly up-left from a dark green folio while the back sheet fans wider in delayed counterpoint inside the folio walls.",
  says:
    "The gathering hand lifts smoothly up-left along a natural human arc with wrist articulation while keeping a solid fingertip grip on the front sheet as it rises with airy paper flutter and the back sheet fans wider in delayed counterpoint through 94% strictly inside the folio pocket.",
  trigger: "hover",
  holds: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the gathering hand and receiving folio with its tucked sheets stay clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Gathering hand lifts smoothly up-left along a natural human arc with fuller wrist articulation keeping the sleeve cuff safely framed (0–56%, wrist settle through 96%)",
    },
    {
      at: 45,
      label: "Gripped front sheet (with coupled corner fold) rises with the fingertips and settles with extended airy paperDrag flutter while staying tucked in the pocket (3–83%)",
    },
    {
      at: 420,
      label: "Back sheet answers by fanning in delayed organic counterpoint through 94–98%, strictly inside the folio left wall and pocket lip",
    },
  ],
  rig: {
    layers: {
      "receiving-folio": {
        pivot: [184, 210],
        subActors: [
          // Index 2: back inner paper sheet — left-shifted pocket pivot keeps left edge strictly inside the folio wall and lip on every frame.
          { name: "back-sheet", indices: [2], pivot: BACK_PIVOT },
          // Indices 3 & 4: front inner paper sheet + coupled curled corner move together seamlessly.
          { name: "front-sheet", indices: [3, 4], pivot: FRONT_PIVOT },
        ],
      },
      "gathering-hand": { pivot: WRIST_PIVOT },
    },
  },
  animate(_stage, ctx) {
    // Beat 1 (0–960 ms lift, wrist follow-through through 1650 ms / 96%): Gathering hand lifts immediately up-left (L-43) with fuller wrist rotation (+15.5 deg total) so fingertips keep full height and grip while the purple sleeve cuff stays safely inside the top of the 400x300 viewBox (y >= +4.7 px).
    const handArc = arc(-24, -12, { bow: -2, at: 0, dur: 960, ease: "soft" });
    const handRotMain = go(13.0, { at: 0, dur: 960, ease: "soft" });
    const handWristSettle = followThrough(2.5, { at: 460, lag: 110, freq: 1.05, zeta: 0.64, within: 1080 });

    ctx.track(
      "gathering-hand",
      {
        x: handArc.x,
        y: handArc.y,
        rotate: sum(handRotMain, handWristSettle),
      },
      DURATION
    );

    // Subtle grounded folio lean in answer to the upward draw, keeping both sheets nested seamlessly inside the pocket.
    ctx.track(
      "receiving-folio",
      {
        x: followThrough(-3.2, { at: 180, lag: 90, freq: 0.95, zeta: 0.78, within: 1100 }),
        y: followThrough(-4.2, { at: 180, lag: 90, freq: 0.95, zeta: 0.76, within: 1100 }),
        rotate: followThrough(-2.6, { at: 180, lag: 100, freq: 0.95, zeta: 0.74, within: 1120 }),
      },
      DURATION
    );

    // Beat 2 (45–1425 ms, 3–83%): Gripped front sheet (with coupled curled corner) rises smoothly with the pinching fingertips (~10 px overlap) and settles with extended airy paperDrag flutter past 72%, bottoms deeply tucked behind the front green lip.
    const frontArc = arc(-10, -30, { bow: -3, at: 45, dur: 960, ease: "soft" });
    const frontRot = paperDrag(-8.5, {
      dragDeg: 4.5,
      at: 45,
      dur: 1380,
      spring: { freq: 1.15, zeta: 0.64 },
      flutterAmp: 2.2,
      flutterPeriod: 390,
    });

    ctx.track(
      "front-sheet",
      {
        x: frontArc.x,
        y: frontArc.y,
        rotate: frontRot,
      },
      DURATION
    );

    // Beat 3 (420–1680 ms, 24–98%): Back sheet fans clearly in delayed organic counterpoint through ~94–98%, curving gently right/upward (bow > 0 with dx < 0) around left-shifted BACK_PIVOT so its left edge stays strictly inside both the folio outer wall and front pocket lip on every frame.
    const backArc = arc(-3, -26, { bow: 3, at: 420, dur: 1180, ease: "soft" });
    const backRot = paperDrag(-8.5, {
      dragDeg: 4.0,
      at: 420,
      dur: 1260,
      spring: { freq: 1.12, zeta: 0.62 },
      flutterAmp: 1.8,
      flutterPeriod: 420,
    });

    ctx.track(
      "back-sheet",
      {
        x: backArc.x,
        y: backArc.y,
        rotate: backRot,
      },
      DURATION
    );
  },
};
