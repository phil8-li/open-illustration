import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";

import { playMotion, poseAt } from "../animation/engine/motion-player.mjs";
import { Node } from "./fixtures/cinema-fixture.mjs";
import { renderReferenceSvg } from "../scripts/scene-compiler/exporters/reference.mjs";

function makeSampleMotion() {
  return {
    version: 1,
    name: "sample-m2",
    format: "micro-spot",
    width: 200,
    height: 150,
    durationMs: 1000,
    loop: true,
    parts: [
      {
        id: "bg",
        pivot: [100, 75],
        ink: "M 80 10 L 120 10 L 120 140 L 80 140 Z",
        tracks: {},
      },
      {
        id: "arm",
        pivot: [100, 75],
        ink: "",
        tracks: {
          x: [[0, 0], [500, 20, 0.42, 0, 0.58, 1], [1000, 0]],
          rotate: [[0, 0], [500, 90], [1000, 0]],
          opacity: [[0, 1], [500, 0.25], [1000, 1]],
        },
      },
      {
        id: "ring:front",
        parent: "arm",
        pivot: [100, 75],
        ink: "M 60 55 L 140 55 L 140 95 L 60 95 Z M 70 65 L 130 65 L 130 85 L 70 85 Z",
        hide: "M 65 60 L 135 60 L 135 90 L 65 90 Z",
        draw: { d: "M 55 75 L 145 75", width: 50 },
        bend: [
          {
            ink: "M 60 45 L 140 45 L 140 105 L 60 105 Z M 70 55 L 130 55 L 130 95 L 70 95 Z",
            hide: "M 65 50 L 135 50 L 135 100 L 65 100 Z",
          },
        ],
        tracks: {
          drawOn: [[0, 1], [250, 0], [750, 1], [1000, 1]],
          bend: [[0, 0], [500, 1, 0, 0, 1, 1], [1000, 0]],
        },
      },
    ],
  };
}

function makeFakeStage() {
  const doc = {
    createElementNS(_ns, tag) {
      return new Node(tag);
    },
  };
  const svg = new Node("svg");
  svg.ownerDocument = doc;
  const defs = new Node("defs");
  const root = new Node("g");
  const base = new Node("g");
  base.setAttribute("data-layer-order", "base");
  root.append(base);
  svg.append(defs, root);
  return { svg, defs, root, uid: "u7", width: 200, height: 150, layers: { base }, actors: new Map(), extras: new Map(), reveals: new Map() };
}

test("poseAt composes parent position/rotation but NOT parent opacity, with arriving cubic-bezier", () => {
  const motion = makeSampleMotion();
  const f0 = poseAt(motion, 0);
  const f250 = poseAt(motion, 250);
  const f500 = poseAt(motion, 500);
  const fEnd = poseAt(motion, 1000);

  assert.deepEqual(f0.get("ring:front").matrix, [1, 0, 0, 1, 0, 0]);
  assert.deepEqual(fEnd.get("ring:front").matrix, [1, 0, 0, 1, 0, 0]);

  // At 500ms: arm moved +20x and rotated 90deg around (100,75). (140,75) -> (120,115).
  const m = f500.get("ring:front").matrix;
  const x = m[0] * 140 + m[2] * 75 + m[4];
  const y = m[1] * 140 + m[3] * 75 + m[5];
  assert.ok(Math.hypot(x - 120, y - 115) < 1e-6);

  // Parent opacity is 0.25 at 500ms, child opacity MUST remain 1 (motion.schema.json contract).
  assert.ok(Math.abs(f500.get("arm").opacity - 0.25) < 1e-6);
  assert.equal(f500.get("ring:front").opacity, 1);

  // Draw & bend sampling.
  assert.equal(f250.get("ring:front").draw, 0);
  assert.equal(f500.get("ring:front").draw, 0.5);
  assert.equal(f500.get("ring:front").bend, 1);
  assert.equal(f250.get("ring:front").bend, 0.5);
});

test("poseAt applies cubic-bezier handles to the segment arriving at that keyframe", () => {
  const motion = {
    version: 1,
    name: "ease-dir",
    format: "micro-spot",
    width: 100,
    height: 75,
    durationMs: 1000,
    loop: true,
    parts: [
      {
        id: "p",
        pivot: [0, 0],
        ink: "M 0 0 L 1 1 Z",
        tracks: {
          // Arriving at t=500 with slow-start ease-in [0.8, 0, 1, 1] -> at t=250 value < 50.
          // Arriving at t=1000 linearly -> at t=750 value == 50.
          x: [[0, 0], [500, 100, 0.8, 0, 1, 1], [1000, 0]],
        },
      },
    ],
  };
  const q1 = poseAt(motion, 250).get("p").matrix[4];
  const q3 = poseAt(motion, 750).get("p").matrix[4];
  assert.ok(q1 < 25, `expected ease-in arriving at 500 to give x(250) < 25, got ${q1}`);
  assert.ok(Math.abs(q3 - 50) < 1e-4, `expected linear arriving at 1000 to give x(750) == 50, got ${q3}`);
});

test("playMotion toggles base vs layers at rest, nests luminance masks, uses zero WAAPI, and pushes ctx.moves", () => {
  const motion = makeSampleMotion();
  const stage = makeFakeStage();
  const tweens = [];
  const moves = [];
  const ctx = { story: { duration: 1000 }, moves, tween: (t) => (tweens.push(t), t) };

  playMotion(stage, ctx, motion);
  assert.equal(tweens.length, 1);
  assert.ok(moves.length >= 2);
  for (const [mover, tracks] of moves) {
    assert.ok(mover.getAttribute("data-mover"), "mover must carry data-mover");
    assert.equal(typeof tracks.x, "function");
    assert.equal(typeof tracks.y, "function");
    assert.equal(typeof tracks.rotate, "function");
  }

  // Mask IDs must start with stage.uid.
  const masks = stage.defs.children.filter((n) => n.tagName === "mask");
  assert.ok(masks.length >= 2, "expected occlusion mask and drawOn reveal mask");
  for (const m of masks) assert.ok(m.getAttribute("id").startsWith("u7-"), m.getAttribute("id"));

  const layers = stage.root.children.find((n) => n.getAttribute("data-motion-layers") === "sample-m2");
  assert.ok(layers);

  // At rest (0 and duration), base still is shown and layers hidden.
  tweens[0].onUpdate(0, 0);
  assert.equal(stage.layers.base.style.display, "");
  assert.equal(layers.style.display, "none");

  // Mid-motion (500ms), base hidden, layers shown, mover transformed, bend interpolated.
  tweens[0].onUpdate(0.5, 500);
  assert.equal(stage.layers.base.style.display, "none");
  assert.equal(layers.style.display, "");
  const allNodes = layers.all();
  const ringMover = allNodes.find((n) => n.getAttribute("data-mover") === "ring:front");
  assert.ok(ringMover.getAttribute("transform"), "ring mover must be transformed at 500ms");
  assert.notEqual(ringMover.children[0].getAttribute("d"), motion.parts[2].ink, "ring ink must bend at 500ms");

  // Return to rest (1000ms): base shown, layers hidden, AND all hidden layer attributes reset to exact rest.
  tweens[0].onUpdate(1, 1000);
  assert.equal(stage.layers.base.style.display, "");
  assert.equal(layers.style.display, "none");
  assert.equal(ringMover.getAttribute("transform"), null, "transform must be cleared at rest");
  assert.equal(ringMover.getAttribute("opacity"), null, "opacity must be cleared at rest");
  assert.equal(ringMover.children[0].getAttribute("d"), motion.parts[2].ink, "bent ink d must reset at rest");
  assert.equal(ringMover.children[0].getAttribute("mask"), null, "drawOn mask must be cleared at rest");
  assert.equal(ringMover.children[0].getAttribute("visibility"), null, "visibility must be cleared at rest");
  const armMover = allNodes.find((n) => n.getAttribute("data-mover") === "arm");
  assert.equal(armMover.getAttribute("transform"), null, "arm transform must be cleared at rest");
  assert.equal(armMover.getAttribute("opacity"), null, "arm opacity must be cleared at rest");
});

test("playMotion handles missing ctx.moves and headless dry-run stage (no ownerDocument)", () => {
  const motion = makeSampleMotion();
  const tweens = [];
  assert.doesNotThrow(() => playMotion({ svg: {} }, { story: { duration: 1000 }, tween: (t) => (tweens.push(t), t) }, motion));
  assert.equal(tweens.length, 1);
  assert.doesNotThrow(() => tweens[0].onUpdate(0.5, 500));
});

test("independent reference renderer matches poseAt occlusion pixels and transparent background", async () => {
  const motion = makeSampleMotion();
  const stillD = "M 80 10 L 120 10 L 120 140 L 80 140 Z";
  const svg0 = renderReferenceSvg(motion, 0, stillD);
  assert.ok(svg0.includes(stillD));
  const svg500 = renderReferenceSvg(motion, 500, stillD);
  const { data, info } = await sharp(Buffer.from(svg500)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const a = (x, y) => data[(y * info.width + x) * 4 + 3];
  assert.equal(a(5, 5), 0, "background must be transparent");
  assert.ok(a(100, 20) > 200, "top of bg bar visible");
  assert.equal(a(115, 75), 0, "bg bar erased inside moved hide silhouette");
});

test("playMotion handles backmost part with hide and bend hide without crashing", () => {
  const motion = {
    version: 1,
    name: "backmost-hide-bend",
    format: "micro-spot",
    width: 100,
    height: 75,
    durationMs: 1000,
    loop: true,
    parts: [
      {
        id: "first",
        pivot: [50, 37.5],
        ink: "M 10 10 L 90 10 L 90 60 L 10 60 Z",
        hide: "M 20 20 L 80 20 L 80 50 L 20 50 Z",
        bend: [{ ink: "M 10 15 L 90 15 L 90 65 L 10 65 Z", hide: "M 20 25 L 80 25 L 80 55 L 20 55 Z" }],
        tracks: { bend: [[0, 0], [500, 1], [1000, 0]] },
      },
    ],
  };
  const stage = makeFakeStage();
  let update;
  playMotion(stage, { story: { duration: 1000 }, tween: ({ onUpdate }) => (update = onUpdate) }, motion);
  assert.doesNotThrow(() => update(0.5, 500));
  assert.doesNotThrow(() => update(1, 1000));
});
