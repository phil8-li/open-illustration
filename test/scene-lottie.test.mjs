import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

import {
  LOTTIE_MAX_GZIP_BYTES,
  LOTTIE_VERSION,
  LOTTIE_TONES,
  LOTTIE_REQUIRED_FEATURES,
  svgPathToLottieSubpaths,
  compileLottie,
  recolorLottie,
} from "../scripts/scene-compiler/exporters/lottie.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const LOTTIE_SRC = path.join(ROOT, "scripts/scene-compiler/exporters/lottie.mjs");

function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
}

function sampleMotion() {
  return {
    version: 1,
    name: "lottie-sample",
    format: "compact",
    width: 1448,
    height: 1086,
    durationMs: 1600,
    loop: true,
    parts: [
      { id: "bg", pivot: [724, 543], ink: "M 550 120 L 900 120 L 900 960 L 550 960 Z", hide: "M 550 120 L 900 120 L 900 960 L 550 960 Z", tracks: {} },
      {
        id: "arm",
        pivot: [724, 543],
        ink: "",
        tracks: {
          x: [[0, 0], [800, 120, 0.42, 0, 0.58, 1], [1600, 0, 0.2, 0, 0.2, 1]],
          y: [[0, 0], [600, -40], [1600, 0]],
          rotate: [[0, 0], [800, 28, 0.3, 0, 0.2, 1], [1600, 0]],
          opacity: [[0, 1], [800, 0.2], [1600, 1]],
        },
      },
      {
        id: "ring",
        parent: "arm",
        pivot: [724, 543],
        ink: "M 420 400 L 1020 400 L 1020 680 L 420 680 Z M 480 460 L 960 460 L 960 620 L 480 620 Z",
        hide: "M 450 430 L 990 430 L 990 650 L 450 650 Z",
        bend: [
          {
            ink: "M 420 350 L 1020 350 L 1020 730 L 420 730 Z M 480 410 L 960 410 L 960 670 L 480 670 Z",
            hide: "M 450 380 L 990 380 L 990 700 L 450 700 Z",
          },
        ],
        tracks: {
          bend: [[0, 0], [800, 1, 0.4, 0, 0.2, 1], [1600, 0]],
          opacity: [[0, 1], [800, 0.6], [1600, 1]],
        },
      },
      {
        id: "tick",
        pivot: [250, 300],
        ink: "M 160 280 L 340 280 L 340 340 L 160 340 Z",
        draw: { d: "M 150 310 L 350 310", width: 20 },
        tracks: {
          drawOn: [[0, 1], [400, 0], [1000, 1, 0.3, 0, 0.2, 1], [1600, 1]],
        },
      },
    ],
  };
}

test("lottie exporter constants, feature list, and independence from motion-player", () => {
  assert.equal(LOTTIE_MAX_GZIP_BYTES, 20000);
  assert.equal(typeof LOTTIE_VERSION, "string");
  assert.equal(LOTTIE_TONES.ink, "#262c28");
  assert.equal(LOTTIE_TONES["light-ink"], "#f4ecde");
  assert.ok(Array.isArray(LOTTIE_REQUIRED_FEATURES) && LOTTIE_REQUIRED_FEATURES.length >= 10);
  for (const feat of ["shape-layers", "evenodd-fill", "split-position", "layer-parenting", "precompositions", "alpha-matte", "alpha-inverted-matte", "trim-paths", "animated-path-morph"]) {
    assert.ok(LOTTIE_REQUIRED_FEATURES.includes(feat), `missing feature ${feat}`);
  }
  const src = stripComments(fs.readFileSync(LOTTIE_SRC, "utf8"));
  assert.doesNotMatch(src, /motion-player/, "lottie.mjs must not import motion-player.mjs");
});

test("svgPathToLottieSubpaths converts supported commands, handles S/T reflection strictly, and rejects invalid paths", () => {
  assert.deepEqual(svgPathToLottieSubpaths(""), []);
  const rect = svgPathToLottieSubpaths("M 10 20 H 50 V 60 L 10 60 Z");
  assert.equal(rect.length, 1);
  assert.equal(rect[0].c, true);
  assert.equal(rect[0].v.length, 4);

  // Relative commands and cubic/quadratic curves
  const rel = svgPathToLottieSubpaths("m 0 0 c 10 0 20 10 30 10 s 20 10 30 0 q 10 -10 20 0 t 20 0");
  assert.equal(rel.length, 1);
  assert.equal(rel[0].v.length, 5);
  // S reflects cubic control point (20,10) across (30,10) -> (40,10), relative out-tangent [10, 0]
  assert.deepEqual(rel[0].o[1], [10, 0]);
  // T reflects quadratic control point (70,0) across (80,10) -> (90,20); cubic c1 = 80 + 2/3*10 = 86.7, 10 + 2/3*10 = 16.7
  assert.deepEqual(rel[0].o[3], [6.7, 6.7]);

  // S after Q must NOT reflect the quadratic control point (SVG spec: use current point)
  const qThenS = svgPathToLottieSubpaths("M 0 0 Q 0 30 30 30 S 60 0 90 0");
  assert.deepEqual(qThenS[0].o[1], [0, 0]);

  // T after C must NOT reflect the cubic control point (SVG spec: use current point)
  const cThenT = svgPathToLottieSubpaths("M 0 0 C 0 30 30 60 60 60 T 90 60");
  assert.deepEqual(cThenT[0].o[1], [0, 0]);

  // Reject unsupported arcs, glued decimals, non-M start, wrong arities
  for (const bad of ["M 0 0 A 10 10 0 0 1 20 20", "M 1.2.3 4", "L 10 10", "M 0 0 C 1 2 3"]) {
    assert.throws(() => svgPathToLottieSubpaths(bad), /Invalid SVG path/i, `expected rejection for ${bad}`);
  }
});

test("compileLottie validates inputs and emits valid layers, null parents, mattes, and exclusive op+1", () => {
  assert.throws(() => compileLottie({ version: 2 }));
  assert.throws(() => compileLottie(sampleMotion(), { tone: "neon" }));
  assert.throws(() => compileLottie(sampleMotion(), { color: "not-a-hex" }));
  assert.throws(() => compileLottie(sampleMotion(), { fps: 0 }));
  assert.throws(() => compileLottie(sampleMotion(), { fps: Number.NaN }));

  const m = sampleMotion();
  const lottie = compileLottie(m, { fps: 60, checkBudget: true });
  assert.equal(lottie.v, LOTTIE_VERSION);
  assert.equal(lottie.fr, 60);
  assert.equal(lottie.ip, 0);
  assert.equal(lottie.op, 96);
  assert.equal(lottie.w, 1448);
  assert.equal(lottie.h, 1086);
  assert.equal(lottie.nm, "lottie-sample");

  const gz = gzipSync(Buffer.from(JSON.stringify(lottie), "utf8"), { level: 9 }).length;
  assert.ok(gz <= LOTTIE_MAX_GZIP_BYTES, `expected <= 20000 B, got ${gz}`);

  // Only one precomp (ring's hide over bg). Backmost bg.hide must NOT create an empty precomp.
  assert.equal(lottie.assets.length, 1);
  assert.equal(lottie.assets[0].id, "c0");
  // Every precomp includes a transparent full-canvas bounds layer so SVG alpha masks anchor at [0, 0, W, H]
  // (avoids lottie-web 5.13.0 SVG renderer objectBoundingBox subpixel blur).
  for (const asset of lottie.assets) {
    const bounds = asset.layers.find((l) => l.nm === "bounds");
    assert.ok(bounds, `precomp ${asset.id} missing transparent full-canvas bounds layer`);
    assert.equal(bounds.ty, 4);
    assert.equal(bounds.op, 97);
    const items = bounds.shapes[0].it;
    const rc = items.find((it) => it.ty === "rc");
    const fl = items.find((it) => it.ty === "fl");
    assert.deepEqual(rc.p.k, [724, 543]);
    assert.deepEqual(rc.s.k, [1448, 1086]);
    assert.equal(fl.o.k, 0);
    assert.notEqual(fl.nm, "ink");
  }

  // Every layer in root and precomps uses op = compOp + 1 so seeking to end frame renders.
  for (const layers of [lottie.layers, ...lottie.assets.map((a) => a.layers)]) {
    for (const layer of layers) assert.equal(layer.op, 97, `layer ${layer.nm} op must be 97`);
    // Track matte adjacency: every layer with tt (1 or 2) must sit directly below its matte layer, and tp === matte.ind === layer.ind - 1.
    for (let i = 0; i < layers.length; i++) {
      const layer = layers[i];
      if (layer.tt === 1 || layer.tt === 2) {
        assert.ok(i > 0, `matte consumer ${layer.nm} cannot be first layer`);
        const matte = layers[i - 1];
        assert.equal(matte.td, 1, `layer above ${layer.nm} must be track matte (td: 1)`);
        assert.equal(layer.tp, matte.ind, `${layer.nm}.tp must match matte.ind`);
        assert.equal(matte.ind, layer.ind - 1, `matte.ind must equal ${layer.nm}.ind - 1 for canvas renderer`);
      }
    }
    // Null parent layers (ty: 3) sit at the bottom and keep opacity constant at 100 (parent does not carry opacity).
    let seenNull = false;
    for (const layer of layers) {
      if (layer.ty === 3) {
        seenNull = true;
        assert.deepEqual(layer.ks.o, { a: 0, k: 100 }, `null parent ${layer.nm} must not carry opacity`);
      } else {
        assert.equal(seenNull, false, `non-null layer ${layer.nm} appeared below a null layer`);
      }
    }
  }

  // Split position and arriving cubic-bezier mapping on arm null parent
  const armNull = lottie.layers.find((l) => l.nm === "n:arm");
  assert.ok(armNull);
  assert.equal(armNull.ks.p.s, true);
  assert.deepEqual(armNull.ks.p.x.k[0].o, { x: [0.42], y: [0] });
  assert.deepEqual(armNull.ks.p.x.k[0].i, { x: [0.58], y: [1] });

  // Hide matte carries ring's own opacity
  const hideLayer = lottie.layers.find((l) => l.nm === "h:ring");
  assert.ok(hideLayer);
  assert.equal(hideLayer.ks.o.a, 1);

  // Bend morph keyframes on ring (2 subpaths -> 2 animated sh items)
  const ringLayer = lottie.layers.find((l) => l.nm === "ring");
  const ringPaths = ringLayer.shapes[0].it.filter((it) => it.ty === "sh");
  assert.equal(ringPaths.length, 2);
  assert.equal(ringPaths[0].ks.a, 1);
  assert.deepEqual(ringPaths[0].ks.k[0].o, { x: 0.4, y: 0 });
  assert.deepEqual(ringPaths[0].ks.k[0].i, { x: 0.2, y: 1 });
  const ringFill = ringLayer.shapes[0].it.find((it) => it.ty === "fl");
  assert.equal(ringFill.r, 2, "ink fill must use even-odd rule (r: 2)");

  // drawOn matte includes trim path, round caps/joins, 0-opacity hold at drawOn=0, and full bypass rect at drawOn=1
  const drawMatte = lottie.layers.find((l) => l.nm === "d:tick");
  assert.ok(drawMatte);
  const stroke = drawMatte.shapes[0].it.find((it) => it.ty === "st");
  const trim = drawMatte.shapes[0].it.find((it) => it.ty === "tm");
  assert.equal(stroke.lc, 2);
  assert.equal(stroke.lj, 2);
  assert.equal(stroke.w.k, 20);
  assert.equal(stroke.o.a, 1);
  assert.ok(stroke.o.k.some((k) => k.s[0] === 0), "drawOn stroke must hide at 0 to avoid round-cap dot");
  assert.equal(trim.e.a, 1);
  const fullGroup = drawMatte.shapes.find((g) => g.nm === "full");
  assert.ok(fullGroup, "drawOn matte must include full-canvas bypass rect for drawOn >= 0.9999");
});

test("compileLottie handles multi-hide stacking, unchanged hide during bend, closing-vertex compaction, and budget enforcement", () => {
  // Closing vertex dropped only when all morph variants repeat v[0]
  const m = {
    version: 1,
    name: "multi-hide",
    format: "micro-spot",
    width: 200,
    height: 150,
    durationMs: 1000,
    loop: true,
    parts: [
      { id: "a", pivot: [50, 50], ink: "M 10 10 L 50 10 L 50 50 L 10 10 Z", tracks: {} },
      {
        id: "b",
        pivot: [100, 75],
        ink: "M 20 20 L 80 20 L 80 80 L 20 20 Z",
        hide: "M 20 20 L 80 20 L 80 80 Z",
        bend: [{ ink: "M 20 20 L 90 20 L 90 80 L 30 30 Z" }], // last vertex differs from v[0] in variant 1
        tracks: { bend: [[0, 0], [500, 1], [1000, 0]] },
      },
      { id: "c", pivot: [120, 75], ink: "M 60 20 L 120 20 L 120 80 Z", hide: "M 60 20 L 120 20 L 120 80 Z", tracks: {} },
    ],
  };
  const out = compileLottie(m);
  // Two precomps for b.hide and c.hide
  assert.equal(out.assets.length, 2);
  // a's redundant closing vertex compacted from 4 -> 3
  const aLayer = out.assets[0].layers.find((l) => l.nm === "a");
  assert.equal(aLayer.shapes[0].it[0].ks.k.v.length, 3);
  // b's closing vertex preserved (4) because morph variant 1 does not repeat v[0]
  const bLayer = out.assets[1].layers.find((l) => l.nm === "b");
  assert.equal(bLayer.shapes[0].it[0].ks.k[0].s[0].v.length, 4);
  assert.equal(bLayer.shapes[0].it[0].ks.k[1].s[0].v.length, 4);
  // b's hide is unchanged by bend -> static shape (a: 0)
  const bHide = out.assets[1].layers.find((l) => l.nm === "h:b");
  assert.equal(bHide.shapes[0].it[0].ks.a, 0);

  // Budget enforcement with a large pseudo-random incompressible path
  let segs = "M 0 0";
  let x = 1;
  for (let i = 0; i < 6000; i++) {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    const px = ((x % 14000) / 10).toFixed(1);
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    const py = ((x % 10000) / 10).toFixed(1);
    segs += ` L ${px} ${py}`;
  }
  const huge = {
    version: 1,
    name: "huge",
    format: "canvas",
    width: 1448,
    height: 1086,
    durationMs: 1000,
    loop: true,
    parts: [{ id: "p", pivot: [0, 0], ink: segs + " Z", tracks: {} }],
  };
  assert.throws(() => compileLottie(huge, { checkBudget: true }), /limit 20000 B/);
});

test("recolorLottie returns a deep copy, updates only ink fills (including precomps), and validates arguments", () => {
  const dark = compileLottie(sampleMotion(), { tone: "ink" });
  const before = JSON.stringify(dark);
  const light = recolorLottie(dark, "#f4ecde");
  assert.equal(JSON.stringify(dark), before, "recolorLottie must not mutate input");

  const expected = compileLottie(sampleMotion(), { tone: "light-ink" });
  assert.deepEqual(light, expected);

  // Verify precomp bg ink changed, while hide matte stayed [0,0,0,1] and bypass rect stayed [1,1,1,1]
  const bgFill = light.assets[0].layers.find((l) => l.nm === "bg").shapes[0].it.find((it) => it.ty === "fl");
  assert.deepEqual(bgFill.c.k, [0.957, 0.925, 0.871, 1]);
  const hideFill = light.layers.find((l) => l.nm === "h:ring").shapes[0].it.find((it) => it.ty === "fl");
  assert.deepEqual(hideFill.c.k, [0, 0, 0, 1]);
  const boundsFill = light.assets[0].layers.find((l) => l.nm === "bounds").shapes[0].it.find((it) => it.ty === "fl");
  assert.deepEqual(boundsFill.c.k, [0, 0, 0, 1]);
  assert.deepEqual(boundsFill.o, { a: 0, k: 0 });
  const fullFill = light.layers.find((l) => l.nm === "d:tick").shapes.find((g) => g.nm === "full").it.find((it) => it.ty === "fl");
  assert.deepEqual(fullFill.c.k, [1, 1, 1, 1]);

  // 3-digit hex supported
  const white = recolorLottie(dark, "#fff");
  const wFill = white.layers.find((l) => l.nm === "tick").shapes[0].it.find((it) => it.ty === "fl");
  assert.deepEqual(wFill.c.k, [1, 1, 1, 1]);

  assert.throws(() => recolorLottie(null, "#000"));
  assert.throws(() => recolorLottie(dark, "red"));
});
