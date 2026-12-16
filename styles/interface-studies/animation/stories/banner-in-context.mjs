import { go, keys, settle } from "../../../../animation/engine/physics.mjs";

const DURATION = 1420;
const SVG_NS = "http://www.w3.org/2000/svg";
// Screen-viewport clip top just below the phone's top status bezel (speaker pill y = 94..103):
// leaves 41 viewBox units of clean white status bezel below the speaker pill while
// staying clear of both the rest banner top (y = 150) and feed-1's spring cushion peak (y ~ 149).
const VIEWPORT_TOP_Y = 144;
let viewportClipUid = 0;

function mountScreenViewportClip(stage) {
  const phoneClip = stage.svg?.querySelector?.("clipPath");
  const clipGroup = stage.svg?.querySelector?.("g[clip-path]");
  if (!phoneClip || !clipGroup || !phoneClip.parentElement) return;
  if (stage.svg.querySelector('clipPath[data-viewport-clip="true"]')) return;

  const doc = stage.svg.ownerDocument;
  if (!doc) return;

  const viewportId = `oi-study-viewport-${++viewportClipUid}`;
  const viewportClip = doc.createElementNS(SVG_NS, "clipPath");
  viewportClip.setAttribute("id", viewportId);
  viewportClip.setAttribute("data-viewport-clip", "true");

  const rect = doc.createElementNS(SVG_NS, "rect");
  rect.setAttribute("x", "611");
  rect.setAttribute("y", String(VIEWPORT_TOP_Y));
  rect.setAttribute("width", "378");
  rect.setAttribute("height", String(834 - VIEWPORT_TOP_Y));
  viewportClip.append(rect);
  phoneClip.parentElement.insertBefore(viewportClip, clipGroup);

  const holder = doc.createElementNS(SVG_NS, "g");
  holder.setAttribute("clip-path", `url(#${viewportId})`);
  while (clipGroup.firstChild) holder.append(clipGroup.firstChild);
  clipGroup.append(holder);
}

export default {
  key: "study/banner-in-context",
  style: "study",
  name: "banner-in-context",
  id: "S01",
  title: "Banner in context",
  src: "banner-in-context.svg",
  format: "study",
  rung: 1,
  rungWhy:
    "Rung 1 acts exclusively with the existing UI layers inside the clipped phone viewport (L-31): authentic mobile touch-dismiss physics start with a subtle tactile press on the banner and close mark, glide the banner cleanly upward behind the status bezel, and reflow both feed cards upward 130 units on staggered iOS springs.",
  means:
    "An in-app mobile banner resting above two feed cards inside a phone frame: a tactile dismiss tap lifts the banner away while both feed cards reflow upward with native mobile spring inertia.",
  says:
    "A subtle tactile tap presses the banner before it glides smoothly upward and dissolves out, while feed-1 and feed-2 reflow up 130 units 75 ms apart on staggered native mobile springs through ~90%.",
  trigger: "hover",
  holds: true,
  duration: DURATION,
  reducedMotion:
    "Static SVG fallback with no transforms; the in-app banner sitting above the first feed item stays clear with motion off.",
  beats: [
    {
      at: 0,
      label: "Subtle tactile press response registers on the banner and close mark (0–240 ms)",
    },
    {
      at: 120,
      label: "In-app banner glides smoothly upward behind the status bezel and dissolves out along a calm ease-out curve (120–760 ms)",
    },
    {
      at: 180,
      label: "First feed card glides smoothly up 130 units with natural iOS spring deceleration; second feed card follows 75 ms later on a slightly softer spring through ~90% (L-52)",
    },
  ],
  rig: {
    // Exact element indices inside <g clip-path="url(#phone)"> (16 child elements total):
    // [0..4]: banner bg, accent bar, title, body 1, body 2
    // [5]: close ×
    // [6..11]: feed-1 avatar, author, sub, media card, caption 1, caption 2
    // [12..15]: feed-2 avatar, author, sub, media card
    groups: [
      { name: "banner-body", indices: [0, 1, 2, 3, 4], pivot: [800, 198] },
      { name: "banner-close", indices: [5], pivot: [938, 186] },
      { name: "feed-1", indices: [6, 7, 8, 9, 10, 11], pivot: [800, 424] },
      { name: "feed-2", indices: [12, 13, 14, 15], pivot: [800, 722] },
    ],
  },
  animate(stage, ctx) {
    // Mount screen-viewport clip below the phone's top speaker pill so the dismissing
    // banner glides cleanly behind the status bezel and never crosses the speaker bar.
    mountScreenViewportClip(stage);

    // Shared dismissal glide (120–760 ms): calm ease-out upward exit behind the status bezel.
    const bannerGlideY = go(-134, { at: 120, dur: 640, ease: "soft" });
    const bannerOpacity = keys(
      [
        [0, 1],
        [90, 0.88],
        [150, 0.88],
        [360, 0.48],
        [590, 0],
        [DURATION, 0],
      ],
      "out"
    );

    // Beat 1 (0–240 ms) + Beat 2 (120–760 ms): Subtle tactile press-in scale on the banner, then smooth upward dismiss.
    const bannerPressScale = keys(
      [
        [0, 1],
        [95, 0.968],
        [240, 0.992],
        [560, 0.978],
        [DURATION, 0.978],
      ],
      "inOut"
    );

    ctx.track(
      "banner-body",
      {
        y: bannerGlideY,
        scaleX: bannerPressScale,
        scaleY: bannerPressScale,
        opacity: bannerOpacity,
      },
      DURATION
    );

    // Close × registers crisp native tap feedback during 0–220 ms while riding the exact banner glide out.
    const closeTapScale = keys(
      [
        [0, 1],
        [85, 0.78],
        [210, 1],
        [DURATION, 1],
      ],
      "inOut"
    );
    const closeOpacity = keys(
      [
        [0, 1],
        [85, 0.48],
        [180, 0.82],
        [360, 0.42],
        [560, 0],
        [DURATION, 0],
      ],
      "out"
    );

    ctx.track(
      "banner-close",
      {
        y: bannerGlideY,
        scaleX: closeTapScale,
        scaleY: closeTapScale,
        opacity: closeOpacity,
      },
      DURATION
    );

    // Beat 3a (180–1170 ms, L-52): feed-1 glides smoothly up 130 units with natural native iOS spring deceleration.
    ctx.track(
      "feed-1",
      {
        y: settle(-130, {
          from: 0,
          at: 180,
          spring: { freq: 0.95, zeta: 0.83 },
          within: 990,
        }),
      },
      DURATION
    );

    // Beat 3b (255–1295 ms): feed-2 follows 75 ms later on a slightly softer spring for authentic mobile inertia through ~91%.
    ctx.track(
      "feed-2",
      {
        y: settle(-130, {
          from: 0,
          at: 255,
          spring: { freq: 0.8, zeta: 0.83 },
          within: 1040,
        }),
      },
      DURATION
    );
  },
};
