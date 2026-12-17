import { arc, followThrough, go, paperDrag, sum } from "../../../../animation/engine/physics.mjs";

const DURATION = 1480;

export default {
  key: "filled/first-project",
  style: "filled",
  name: "first-project",
  id: "F02",
  title: "First project",
  src: "archive/first-project.svg",
  format: "filled",
  rung: 1,
  rungWhy:
    "Rung 1 acts solely with the composition's existing vector layers (L-31): the offering hand sweeps along a graceful curved human arc with delayed wrist follow-through as the pinched contribution card trails with airy paperDrag into flush contact, cushioning the working plane and its curled top-right corner smoothly through 88%.",
  means:
    "An offering hand sweeping along a curved placement arc to set the first project contribution card onto an open folded working plane that cushions organically with a gentle curled-corner settle.",
  says:
    "The offering hand sweeps along a graceful curved arc with natural wrist follow-through as the card trails lightly into contact, triggering a soft organic cushion and curled-corner settle across the working plane through 88%.",
  trigger: "hover",
  holds: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the offering hand, contribution card, and folded working plane stay clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Offering hand sweeps along a graceful upward-bowed placement arc, carrying the colored contribution card across onto the working plane (0–58%)",
    },
    {
      at: 120,
      label: "Contribution card trails lightly against air resistance at the thumb pinch and settles flush with delicate paperDrag flutter",
    },
    {
      at: 380,
      label: "Working plane cushions softly beneath the placement while the curled top-right corner relaxes with an organic settle through 88% (L-52)",
    },
  ],
  rig: {
    layers: {
      "working-plane": {
        pivot: [200, 160],
        subActors: [
          // Index 2: curled top-right green corner pivots right along its diagonal crease [316, 102] for a soft seam-safe settle.
          { name: "curled-corner", indices: [2], pivot: [316, 102] },
        ],
      },
      // Hand, thumb, cuff, and offered card move together, with the card articulating around the exact thumb pinch [186, 132].
      "giving-hand": {
        pivot: [78, 232],
        subActors: [
          { name: "offered-card", indices: [1, 2], pivot: [186, 132] },
        ],
      },
    },
  },
  animate(_stage, ctx) {
    // Beat 1 (0..860ms): Offering hand sweeps along a smooth curved human arc with delayed wrist follow-through.
    const handArc = arc(32.5, 8.5, { bow: 15, at: 0, dur: 860, ease: "inOut" });
    const handRotMain = go(5.0, { at: 0, dur: 840, ease: "inOut" });
    const handWristFollow = followThrough(1.9, { at: 460, lag: 95, freq: 1.2, zeta: 0.78, within: 820 });

    ctx.track(
      "giving-hand",
      {
        x: handArc.x,
        y: handArc.y,
        rotate: sum(handRotMain, handWristFollow),
      },
      DURATION
    );

    // Beat 2 (110..1200ms): Contribution card trails against air resistance around thumb pinch [186, 132]
    // and settles flush before the plane finishes cushioning.
    ctx.track(
      "offered-card",
      {
        rotate: paperDrag(3.9, {
          dragDeg: -5.2,
          at: 110,
          dur: 1090,
          spring: { freq: 1.32, zeta: 0.78 },
          flutterAmp: 1.4,
          flutterPeriod: 400,
        }),
      },
      DURATION
    );

    // Beat 3 (430..1400ms): Working plane cushions organically AFTER the card begins landing
    // (removing artificial post-settle wave drift so the plane lands and rests cleanly).
    const planeCushionX = followThrough(3.2, { at: 430, lag: 75, freq: 1.05, zeta: 0.84, within: 940 });
    const planeCushionY = followThrough(9.8, { at: 430, lag: 75, freq: 1.02, zeta: 0.82, within: 940 });
    const planeCushionRot = followThrough(2.4, { at: 430, lag: 90, freq: 1.05, zeta: 0.82, within: 940 });

    ctx.track(
      "working-plane",
      {
        x: planeCushionX,
        y: planeCushionY,
        rotate: planeCushionRot,
      },
      DURATION
    );

    // Curled top-right corner subtly flexes inward with the paper cushion and settles cleanly.
    ctx.track(
      "curled-corner",
      {
        rotate: paperDrag(-1.8, {
          dragDeg: -2.0,
          at: 520,
          dur: 880,
          spring: { freq: 1.3, zeta: 0.8 },
          flutterAmp: 0.8,
          flutterPeriod: 400,
        }),
      },
      DURATION
    );
  },
};
