import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { bounds, difference, flatten, inside, area } from "../scripts/scene-compiler/geometry.mjs";
import { harvestHands } from "../scripts/scene-compiler/harvest-hands.mjs";
import { GRIPS, hand } from "../scripts/scene-compiler/parts/hands.mjs";

const STYLE = new URL("../styles/ink-illustration/", import.meta.url);
const DATA = new URL("../scripts/scene-compiler/data/harvested-hands.json", import.meta.url);
const near = (a, b, tolerance = 0.5) => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) <= tolerance, `${a} is not near ${b}`);
const inkArea = (rings) => Math.abs(rings.reduce((sum, ring) => sum + area(ring), 0));

test("the hand library has five compact grips and is what the harvester writes", async () => {
  const stored = await readFile(DATA, "utf8");
  assert.equal(stored, await harvestHands(fileURLToPath(STYLE)));
  const { hands } = JSON.parse(stored);
  assert.ok(Object.values(hands).filter((h) => h.family === "compact").length >= 5);
  assert.deepEqual(GRIPS, Object.keys(hands));
});

test("every hand is ink of the master that it names, with nothing added", async () => {
  const { hands } = JSON.parse(await readFile(DATA, "utf8"));
  for (const [name, h] of Object.entries(hands)) {
    const master = await readFile(new URL(h.sourceFile, STYLE));
    assert.equal(createHash("sha256").update(master).digest("hex"), h.sourceSha256, name);
    const source = flatten(String(master).match(/ d="([^"]+)"/)[1], 0.05);
    const ink = flatten(h.ink, 0.05);
    const extra = difference(ink, source);
    assert.ok(inkArea(extra) < inkArea(ink) * 0.005, `${name} has ${inkArea(extra)} square units that its master does not`);
    assert.ok(inside(h.pivot, flatten(h.silhouette)), `${name}: the wrist is outside the silhouette`);
  }
});

test("a hand puts its grip on the requested point and turns with the held edge", () => {
  const at = [700, 500];
  for (const grip of GRIPS) {
    const plain = hand({ grip, at });
    near(plain.anchors.grip, at);
    const [l, t, r, b] = bounds(flatten(plain.ink));
    const flipped = hand({ grip, at, mirror: true });
    const [fl, ft, fr, fb] = bounds(flatten(flipped.ink));
    near([1400 - r, t], [fl, ft], 1);
    near([1400 - l, b], [fr, fb], 1);
    const turned = hand({ grip, at, angle: plain.edgeAngle + 90 });
    const [tl, tt, tr, tb] = bounds(flatten(turned.ink));
    near([tr - tl, tb - tt], [b - t, r - l], 90);
    assert.equal(turned.edgeAngle, plain.edgeAngle + 90);
  }
});

test("a hand refuses a scale that would change its line weight, and an unknown grip", () => {
  for (const scale of [0.79, 1.26, NaN]) assert.throws(() => hand({ grip: "pinch-above", at: [0, 0], scale }), { name: "SceneError", code: "SCALE_OUT_OF_BOUNDS" });
  for (const scale of [0.8, 1.25]) assert.equal(hand({ grip: "pinch-above", at: [0, 0], scale }).scale, scale);
  assert.throws(() => hand({ grip: "point", at: [0, 0] }), { name: "SceneError", code: "UNKNOWN_GRIP" });
});
