import { arc, followThrough, go, paperDrag, sum, wave } from "../../../../animation/engine/physics.mjs";

const DURATION = 1680;
const PLANE_PIVOT = [202, 151];
const LEFT_GRIP = [70, 180];
const RIGHT_GRIP = [312, 84];
const CARD_PIVOT = [268, 176];
const CORNER_FOLD_PIVOT = [292, 35];

function rotPt(pt, piv, deg) {
  const rad = (deg * Math.PI) / 180;
  const vx = pt[0] - piv[0];
  const vy = pt[1] - piv[1];
  return [
    piv[0] + vx * Math.cos(rad) - vy * Math.sin(rad),
    piv[1] + vx * Math.sin(rad) + vy * Math.cos(rad),
  ];
}

export default {
  key: "filled/welcome",
  style: "filled",
  name: "welcome",
  id: "F01",
  title: "Welcome",
  src: "archive/welcome.svg",
  format: "filled",
  rung: 1,
  rungWhy:
    "Rung 1 acts exclusively with the composition's existing semantic layers (L-31): both opening hands sweep along gentle curved arcs locked to their fingertip grip contacts as the brochure unfolds with smooth weight and settling breath, and the first contribution card glides along an airy arc with paper-drag tilt into the lower-right panel.",
  means:
    "Two welcoming hands unfolding a folded shared working plane along opposing curved arcs while the first contribution card glides with airy paper drag into crisp alignment on the lower-right panel.",
  says:
    "Left hand leads along a curved arc with the right hand answering 110 ms later to unfold the brochure with a gentle settling breath, then the first contribution card floats along a curved arc with subtle paper flutter into the lower-right panel.",
  trigger: "hover",
  holds: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the shared working plane, welcoming hands, and first contribution stay legible with motion off.",
  beats: [
    {
      at: 0,
      label: "Left hand leads outward along a gentle curved arc from its fingertip grip, initiating the brochure unfold (0–48%)",
    },
    {
      at: 110,
      label: "Right hand answers 110 ms later in warm organic counterpoint as the folded brochure opens with smooth weight and settling breath",
    },
    {
      at: 440,
      label: "First contribution card lifts along a graceful curved arc with airy paperDrag tilt and settles crisply into the lower-right panel (26–92%)",
    },
  ],
  rig: {
    layers: {
      "shared-working-plane": {
        pivot: PLANE_PIVOT,
        subActors: [
          // Index 6: top-right curled corner flap relaxes smoothly against the cream edge as the right hand opens the brochure.
          { name: "corner-curl", indices: [6], pivot: CORNER_FOLD_PIVOT },
        ],
      },
      "left-opening-hand": { pivot: LEFT_GRIP },
      "right-opening-hand": { pivot: RIGHT_GRIP },
      "first-contribution": { pivot: CARD_PIVOT },
    },
  },
  animate(_stage, ctx) {
    // Beat 1 (0–810 ms, 0–48%): Left hand opens first along a gentle curved arc with smooth weight and subtle breath settle (L-43).
    const leftArc = arc(-19.5, 0, { bow: 5.5, at: 0, dur: 810, ease: "soft" });
    const leftLift = go(-8.8, { at: 0, dur: 830, ease: "soft" });
    const leftBreathX = wave({ amp: -0.55, period: 820, at: 660, dur: 820, fadeIn: 200, fadeOut: 400 });

    // Beat 2 (110–950 ms, 7–57%): Right hand answers 110 ms later in warm organic counterpoint.
    const rightArc = arc(6.2, 0, { bow: 4.5, at: 110, dur: 840, ease: "soft" });
    const rightLift = go(-8.0, { at: 110, dur: 860, ease: "soft" });
    const rightBreathX = wave({ amp: 0.45, period: 820, at: 720, dur: 800, fadeIn: 200, fadeOut: 380 });

    const leftEdgeX = sum(leftArc.x, leftBreathX);
    const rightEdgeX = sum(rightArc.x, rightBreathX);

    // Weighted brochure vertical lift + calm settling breath (phased softly so the brochure never dips back toward rest).
    const planeBreathY = wave({ amp: -0.85, period: 860, at: 680, dur: 820, fadeIn: 200, fadeOut: 400 });
    const planeY = (ms) =>
      0.55 * (leftArc.y(ms) + leftLift(ms)) +
      0.45 * (rightArc.y(ms) + rightLift(ms)) +
      planeBreathY(ms);

    // Natural leveling tilt + subtle stagger-induced sway as left lifts ahead of right, then settles calmly.
    const planeBaseRot = go(2.5, { at: 0, dur: 880, ease: "soft" });
    const planeBreathRot = wave({ amp: 0.45, period: 860, at: 680, dur: 820, fadeIn: 200, fadeOut: 400 });
    const planeRot = (ms) => {
      const staggerTilt = ((rightArc.y(ms) + rightLift(ms)) - (leftArc.y(ms) + leftLift(ms))) * 0.14;
      return planeBaseRot(ms) + staggerTilt + planeBreathRot(ms);
    };

    // Exact affine lock so both hands' fingertip grips stay continuously welded to the brochure edges on every frame.
    const gripSpan = RIGHT_GRIP[0] - LEFT_GRIP[0];
    const leftOffset = LEFT_GRIP[0] - PLANE_PIVOT[0];

    const planeScaleX = (ms) => 1 + (rightEdgeX(ms) - leftEdgeX(ms)) / gripSpan;
    const planeX = (ms) => leftEdgeX(ms) - leftOffset * (planeScaleX(ms) - 1);

    const planePoint = (pt, ms) => {
      const scaled = [PLANE_PIVOT[0] + (pt[0] - PLANE_PIVOT[0]) * planeScaleX(ms), pt[1]];
      const rotated = rotPt(scaled, PLANE_PIVOT, planeRot(ms));
      return [rotated[0] + planeX(ms), rotated[1] + planeY(ms)];
    };

    ctx.track(
      "shared-working-plane",
      {
        x: planeX,
        y: planeY,
        rotate: planeRot,
        scaleX: planeScaleX,
      },
      DURATION
    );

    // Top-right curled corner counter-scales cleanly and settles with soft paperDrag flutter.
    const cornerFlatten = go(0.75, { from: 1, at: 130, dur: 860, ease: "soft" });
    ctx.track(
      "corner-curl",
      {
        scaleX: (ms) => (1 / planeScaleX(ms)) * cornerFlatten(ms),
        rotate: paperDrag(4.8, {
          dragDeg: -2.2,
          at: 160,
          dur: 1120,
          spring: { freq: 1.3, zeta: 0.74 },
          flutterAmp: 1.4,
          flutterPeriod: 420,
        }),
      },
      DURATION
    );

    // Left hand: sweeps outward on its curved grip arc with natural wrist articulation & delayed follow-through.
    ctx.track(
      "left-opening-hand",
      {
        x: (ms) => planePoint(LEFT_GRIP, ms)[0] - LEFT_GRIP[0],
        y: (ms) => planePoint(LEFT_GRIP, ms)[1] - LEFT_GRIP[1],
        rotate: sum(
          go(-10.8, { at: 0, dur: 810, ease: "soft" }),
          followThrough(-1.8, { at: 320, lag: 110, freq: 1.15, zeta: 0.7, within: 940 })
        ),
      },
      DURATION
    );

    // Right hand: answers 110 ms later in warm organic counterpoint with full cream sleeve cuff cleanly inside the viewBox.
    ctx.track(
      "right-opening-hand",
      {
        x: (ms) => planePoint(RIGHT_GRIP, ms)[0] - RIGHT_GRIP[0],
        y: (ms) => planePoint(RIGHT_GRIP, ms)[1] - RIGHT_GRIP[1],
        rotate: sum(
          go(-3.6, { at: 110, dur: 840, ease: "soft" }),
          followThrough(-1.1, { at: 440, lag: 110, freq: 1.18, zeta: 0.72, within: 920 })
        ),
      },
      DURATION
    );

    // Beat 3 (440–1560 ms, 26–93%): First contribution card floats along a graceful curved arc with airy paperDrag tilt and settles crisply into the lower-right panel (L-52).
    const cardArc = arc(-10.5, -5.0, { bow: 11.5, at: 440, dur: 980, ease: "soft" });
    const cardRot = paperDrag(-5.8, {
      dragDeg: 8.0,
      at: 440,
      dur: 1120,
      spring: { freq: 1.28, zeta: 0.68 },
      flutterAmp: 2.3,
      flutterPeriod: 370,
    });

    ctx.track(
      "first-contribution",
      {
        x: sum((ms) => planePoint(CARD_PIVOT, ms)[0] - CARD_PIVOT[0], cardArc.x),
        y: sum((ms) => planePoint(CARD_PIVOT, ms)[1] - CARD_PIVOT[1], cardArc.y),
        rotate: sum(planeRot, cardRot),
      },
      DURATION
    );
  },
};
