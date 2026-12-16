import { arc, followThrough, go, paperDrag, sum, wave } from "../../../../animation/engine/physics.mjs";

const DURATION = 1680;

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
    // Beat 1 (0–975 ms, 0–58%): Offering hand sweeps along a graceful curved human arc with realistic delayed wrist follow-through (L-43).
    const handArc = arc(32.5, 8.5, { bow: 16, at: 0, dur: 975, ease: "soft" });
    const handRotMain = go(5.0, { at: 0, dur: 940, ease: "soft" });
    const handWristFollow = followThrough(2.1, { at: 500, lag: 110, freq: 1.05, zeta: 0.68, within: 920 });

    ctx.track(
      "giving-hand",
      {
        x: handArc.x,
        y: handArc.y,
        rotate: sum(handRotMain, handWristFollow),
      },
      DURATION
    );

    // Beat 2 (120–1340 ms): Contribution card trails against air resistance around the exact thumb pinch [186, 132] and settles flush with delicate flutter.
    ctx.track(
      "offered-card",
      {
        rotate: paperDrag(3.9, {
          dragDeg: -5.6,
          at: 120,
          dur: 1220,
          spring: { freq: 1.24, zeta: 0.7 },
          flutterAmp: 1.8,
          flutterPeriod: 410,
        }),
      },
      DURATION
    );

    // Beat 3 (380–1520 ms, 23–90%, L-52): Working plane cushions organically beneath the arriving card with a soft settling breath through 88%.
    const planeCushionX = followThrough(3.5, { at: 360, lag: 80, freq: 0.9, zeta: 0.76, within: 1080 });
    const planeCushionY = sum(
      followThrough(10.8, { at: 360, lag: 80, freq: 0.88, zeta: 0.72, within: 1080 }),
      wave({ amp: 1.2, period: 760, at: 800, dur: 740, fadeIn: 180, fadeOut: 360 })
    );
    const planeCushionRot = followThrough(2.7, { at: 360, lag: 95, freq: 0.92, zeta: 0.7, within: 1080 });

    ctx.track(
      "working-plane",
      {
        x: planeCushionX,
        y: planeCushionY,
        rotate: planeCushionRot,
      },
      DURATION
    );

    // Curled top-right corner subtly flexes inward with the paper cushion and settles softly (negative/inward angle keeps crease 100% seam-free).
    ctx.track(
      "curled-corner",
      {
        rotate: paperDrag(-1.9, {
          dragDeg: -2.3,
          at: 500,
          dur: 1040,
          spring: { freq: 1.22, zeta: 0.72 },
          flutterAmp: 1.0,
          flutterPeriod: 410,
        }),
      },
      DURATION
    );
  },
};
