import { arc, followThrough, go, paperDrag, sum, wave } from "../../../../animation/engine/physics.mjs";

const DURATION = 1740;
const PLANE_PIVOT = [202, 151];
const LEFT_GRIP = [70, 180];
const RIGHT_GRIP = [308, 82];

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
  key: "filled/team",
  style: "filled",
  name: "team",
  id: "F04",
  title: "Team",
  src: "archive/team.svg",
  format: "filled",
  rung: 1,
  rungWhy:
    "Rung 1 acts exclusively with the composition's existing semantic layers (L-31): both hands unfold the shared brochure along graceful opposing arcs while keeping full sleeve cuffs unclipped and cascading the three colored workspace panels 1-2-3 with gentle parallel elevation and airy paperDrag settle inside crisp printed margins across 24–94%.",
  means:
    "Two collaborative hands unfolding a shared brochure along opposing curved arcs while three colored workspace panels pop in a staggered 1-2-3 cascade into crisp parallel elevation inside balanced printed margins.",
  says:
    "Left and right hands unfold the shared brochure along opposing curved arcs as the three workspace panels cascade left, top-right, and bottom-right along leftward-clearing pop arcs with airy paper flutter into crisp parallel alignment through 94%.",
  trigger: "hover",
  holds: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the shared working plane, colored panels, and collaborative hands stay clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Left hand leads outward along a graceful curved arc from its fingertip grip, initiating the brochure unfold (0–52%)",
    },
    {
      at: 120,
      label: "Right hand answers along an opposing curved arc (7–58%), pulling the brochure open cleanly with both cuffs framed",
    },
    {
      at: 420,
      label: "Three colored workspace panels cascade 1-2-3 (left -> top-right -> bottom-right) along leftward-clearing pop arcs with airy paperDrag flutter into crisp parallel margins through 94% (L-52)",
    },
  ],
  rig: {
    layers: {
      "shared-working-plane": {
        pivot: PLANE_PIVOT,
        subActors: [
          // Indices 3, 4, 5 are the three stroked workspace panels resting on the folded paper sheet.
          { name: "panel-left", indices: [3], pivot: [110, 177] },
          { name: "panel-top-right", indices: [4], pivot: [252, 103] },
          { name: "panel-bottom-right", indices: [5], pivot: [270, 170] },
          // Index 6: top-right curled corner fold inside the plane group — flattens smoothly as both hands open the brochure.
          { name: "corner-curl", indices: [6], pivot: [292, 35] },
        ],
      },
      // Pivots sit at each hand's fingertip grip contact on the paper edge so wrist curl stays locked to the brochure (L-18).
      "left-opening-hand": { pivot: LEFT_GRIP },
      "right-opening-hand": { pivot: RIGHT_GRIP },
    },
  },
  animate(_stage, ctx) {
    // Beat 1 & 2 (0–1010 ms, 0–58%): Opposing curved arcs unfold the shared brochure smoothly with slight settling breath (L-43).
    const leftArc = arc(-19.5, 0, { bow: 5.5, at: 0, dur: 890, ease: "soft" });
    const leftLift = go(-8.0, { at: 0, dur: 900, ease: "soft" });
    const leftBreathX = wave({ amp: -0.45, period: 840, at: 720, dur: 820, fadeIn: 200, fadeOut: 400 });

    const rightArc = arc(6.5, 0, { bow: 4.5, at: 120, dur: 890, ease: "soft" });
    const rightLift = go(-7.5, { at: 120, dur: 900, ease: "soft" });
    const rightBreathX = wave({ amp: 0.4, period: 840, at: 760, dur: 800, fadeIn: 200, fadeOut: 400 });

    const leftEdgeX = sum(leftArc.x, leftBreathX);
    const rightEdgeX = sum(rightArc.x, rightBreathX);

    const planeBreathY = wave({ amp: -0.75, period: 860, at: 740, dur: 820, fadeIn: 200, fadeOut: 400 });
    const planeY = (ms) =>
      0.55 * (leftArc.y(ms) + leftLift(ms)) +
      0.45 * (rightArc.y(ms) + rightLift(ms)) +
      planeBreathY(ms);

    const planeBaseRot = go(2.0, { at: 0, dur: 940, ease: "soft" });
    const planeBreathRot = wave({ amp: 0.4, period: 860, at: 740, dur: 820, fadeIn: 200, fadeOut: 400 });
    const planeRot = (ms) => {
      const staggerTilt = ((rightArc.y(ms) + rightLift(ms)) - (leftArc.y(ms) + leftLift(ms))) * 0.13;
      return planeBaseRot(ms) + staggerTilt + planeBreathRot(ms);
    };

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

    // Top-right corner curl relaxes smoothly against the opened sheet without scissoring above the peach finger.
    const cornerFlatten = go(0.74, { from: 1, at: 120, dur: 880, ease: "soft" });
    ctx.track(
      "corner-curl",
      {
        scaleX: (ms) => (1 / planeScaleX(ms)) * cornerFlatten(ms),
        rotate: paperDrag(4.6, {
          dragDeg: -2.0,
          at: 140,
          dur: 1080,
          spring: { freq: 1.3, zeta: 0.74 },
          flutterAmp: 1.2,
          flutterPeriod: 420,
        }),
      },
      DURATION
    );

    // Left opening hand stays welded to its fingertip grip with organic wrist follow-through.
    ctx.track(
      "left-opening-hand",
      {
        x: (ms) => planePoint(LEFT_GRIP, ms)[0] - LEFT_GRIP[0],
        y: (ms) => planePoint(LEFT_GRIP, ms)[1] - LEFT_GRIP[1],
        rotate: sum(
          go(-10.8, { at: 0, dur: 890, ease: "soft" }),
          followThrough(-1.5, { at: 360, lag: 110, freq: 1.15, zeta: 0.7, within: 920 })
        ),
      },
      DURATION
    );

    // Right opening hand answers in collaborative counterpoint with full sleeve cuff safely inside the right margin.
    ctx.track(
      "right-opening-hand",
      {
        x: (ms) => planePoint(RIGHT_GRIP, ms)[0] - RIGHT_GRIP[0],
        y: (ms) => planePoint(RIGHT_GRIP, ms)[1] - RIGHT_GRIP[1],
        rotate: sum(
          go(-4.0, { at: 120, dur: 890, ease: "soft" }),
          followThrough(-1.0, { at: 460, lag: 110, freq: 1.18, zeta: 0.72, within: 900 })
        ),
      },
      DURATION
    );

    // Beat 3 (420–1630 ms, 24–94%, L-52): Three printed workspace panels pop in a staggered 1-2-3 cascade along leftward-clearing arcs with airy paperDrag flutter, settling into crisp parallel elevation (0 deg) with balanced brochure margins and >=4px clearance from the right fingertips.
    const leftPanelArc = arc(-1.0, -3.6, {
      bow: -2.4,
      at: 420,
      dur: 820,
      spring: { freq: 1.24, zeta: 0.68 },
      within: 840,
    });
    const leftPanelPop = wave({
      amp: -2.4,
      period: 1680,
      at: 420,
      dur: 840,
      fadeIn: 0,
      fadeOut: 140,
    });
    ctx.track(
      "panel-left",
      {
        x: leftPanelArc.x,
        y: sum(leftPanelArc.y, leftPanelPop),
        rotate: paperDrag(0, {
          dragDeg: -2.0,
          at: 420,
          dur: 880,
          spring: { freq: 1.24, zeta: 0.68 },
          flutterAmp: 1.0,
          flutterPeriod: 360,
        }),
      },
      DURATION
    );

    // Negative bow arcs LEFT away from right-opening-hand's tan fingertips (keeping >=4px clearance throughout).
    const topRightArc = arc(-2.2, -3.6, {
      bow: -3.5,
      at: 580,
      dur: 820,
      spring: { freq: 1.2, zeta: 0.68 },
      within: 840,
    });
    const topRightPop = wave({
      amp: -3.1,
      period: 1680,
      at: 580,
      dur: 840,
      fadeIn: 0,
      fadeOut: 140,
    });
    ctx.track(
      "panel-top-right",
      {
        x: topRightArc.x,
        y: sum(topRightArc.y, topRightPop),
        rotate: paperDrag(0, {
          dragDeg: -2.0,
          at: 580,
          dur: 880,
          spring: { freq: 1.2, zeta: 0.68 },
          flutterAmp: 1.0,
          flutterPeriod: 380,
        }),
      },
      DURATION
    );

    // Matches panel-top-right's settled offset (-2.2, -3.6) and 0 deg rotation so the right-page column and gutter stay razor-aligned.
    const bottomRightArc = arc(-2.2, -3.6, {
      bow: -3.2,
      at: 770,
      dur: 820,
      spring: { freq: 1.16, zeta: 0.68 },
      within: 840,
    });
    const bottomRightPop = wave({
      amp: -2.9,
      period: 1680,
      at: 770,
      dur: 840,
      fadeIn: 0,
      fadeOut: 140,
    });
    ctx.track(
      "panel-bottom-right",
      {
        x: bottomRightArc.x,
        y: sum(bottomRightArc.y, bottomRightPop),
        rotate: paperDrag(0, {
          dragDeg: -1.9,
          at: 770,
          dur: 860,
          spring: { freq: 1.16, zeta: 0.68 },
          flutterAmp: 0.95,
          flutterPeriod: 390,
        }),
      },
      DURATION
    );
  },
};
