import { arc, followThrough, go, paperDrag, sum } from "../../../../animation/engine/physics.mjs";

const DURATION = 1520;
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
    // Beat 1 (0..860ms lift, wrist settle through 1420ms): Gathering hand lifts smoothly up-left
    // while keeping its fingertip pinch tightly coupled to the rising front sheet (zero floating finger gap).
    const handArc = arc(-18, -16, { bow: -2, at: 0, dur: 860, ease: "inOut" });
    const handRotMain = go(10.5, { at: 0, dur: 860, ease: "inOut" });
    const handWristSettle = followThrough(1.8, { at: 440, lag: 95, freq: 1.25, zeta: 0.82, within: 880 });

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
        x: followThrough(-2.8, { at: 160, lag: 80, freq: 1.1, zeta: 0.85, within: 920 }),
        y: followThrough(-3.6, { at: 160, lag: 80, freq: 1.1, zeta: 0.84, within: 920 }),
        rotate: followThrough(-2.2, { at: 160, lag: 90, freq: 1.1, zeta: 0.82, within: 940 }),
      },
      DURATION
    );

    // Beat 2 (35..1240ms): Gripped front sheet stays locked under the pinching fingertips with calm
    // paperDrag settle (no over-extended multi-cycle spring tail).
    const frontArc = arc(-12, -26, { bow: -2.5, at: 35, dur: 860, ease: "inOut" });
    const frontRot = paperDrag(-7.2, {
      dragDeg: 3.6,
      at: 35,
      dur: 1180,
      spring: { freq: 1.25, zeta: 0.78 },
      flutterAmp: 1.4,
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

    // Beat 3 (340..1440ms): Back sheet fans cleanly in delayed counterpoint inside the folio pocket.
    const backArc = arc(-3, -24, { bow: 2.5, at: 340, dur: 980, ease: "inOut" });
    const backRot = paperDrag(-7.8, {
      dragDeg: 3.2,
      at: 340,
      dur: 1080,
      spring: { freq: 1.22, zeta: 0.78 },
      flutterAmp: 1.2,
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
