import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { styleMeter } from "../scripts/scene-compiler/quality/style-meter.mjs";

const style = new URL("../styles/ink-illustration/", import.meta.url);
const read = (file) => readFileSync(new URL(file, style), "utf8");
const catalog = JSON.parse(read("catalog.json"));

// Independent positives and pressure readings: GOLD Ink Grammar §§2–3. Source
// contours have less detail than their PNGs; compare to the table, not a snapshot
// of the program's own output. A different sampling grid costs a few source units.
const compact = [[7, 13], [11, 17], [23, 43], [30, 75]];
const references = {
  A19: [14, 17, 23, 29], A20: [16, 24, 32, 38],
  A01: compact, A04: compact, A09: compact, A10: compact, A11: compact,
};
for (const [id, ranges] of Object.entries(references)) {
  test(`style accepts the reviewed ${id} and measures its pressure`, () => {
    const { src } = Object.values(catalog).find(item => item.id === id);
    const d = read(src).match(/<path\b[^>]*\sd="([^"]+)"/)[1];
    const family = ranges === compact ? "compact" : "micro-spot";
    const { ok, issues, metrics } = styleMeter({ d, family });
    assert.ok(ok, JSON.stringify(issues));
    for (const [i, key] of ["p10", "p50", "p90", "p98"].entries()) {
      const [lo, hi] = Array.isArray(ranges[i]) ? ranges[i] : [ranges[i], ranges[i]];
      const tolerance = [2, 2, 3, 5][i];
      assert.ok(metrics[key] >= lo - tolerance && metrics[key] <= hi + tolerance, `${id} ${key}: ${metrics[key]}`);
    }
    assert.ok(metrics.frameWidth > .59 && metrics.frameWidth < .81);
    assert.ok(metrics.frameHeight > .66 && metrics.frameHeight < .79);
    assert.ok(metrics.inkShare > .11 && metrics.inkShare < .23);
    assert.ok(metrics.widthChange > 0 && metrics.mirror < 1);
    assert.ok(metrics.texturePlaces.length > 0);
    assert.ok(metrics.smallestGap > 0);
  });
}

const ring = points => `M${points.map(p => p.join(" ")).join("L")}Z`;
const box = (x, y, w, h) => ring([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);
const slit = (x, y) => ring([[x, y], [x + 22, y - 2], [x + 68, y], [x + 32, y + 3]]);
const border = (x, y) => box(x, y, 1010, 756) + box(x + 18, y + 18, 974, 720);
const wobble = (x, y) => {
  const edge = Array.from({ length: 91 }, (_, i) => [x + i * 11, y + (i % 2) * 8]);
  return ring([...edge, ...edge.reverse().map(([u, v]) => [u, v + 21])]);
};

// No part names, brush settings, flags or hints enter the meter. These drawings
// can have more than one defect: require the particular fault being tested.
const controls = [
  ["constant width", "constant-width", (x, y) => border(x, y) + box(x + 110, y + 130, 315, 18)],
  ["perfect mirror", "perfect-mirror", (x, y) => border(x, y) + box(x + 360, y + 126, 290, 35)],
  ["nervous wobble", "nervous-wobble", (x, y) => border(x, y) + wobble(x + 9, y + 280)],
  ["engraving lines", "engraving-lines", (x, y) => border(x, y) + Array.from({ length: 8 },
    (_, i) => box(x + 90, y + 79 + i * 15, 625 - i * 2, 4)).join("")],
  ["repeated texture", "repeated-texture", (x, y) => border(x, y) + slit(x + 96, y + 9) + slit(x + 582, y + 747)],
  ["all solid", "all-solid", (x, y) => box(x, y, 985, 758)],
  ["too small", "too-small", (x, y) => box(x + 401, y + 300, 115, 119)],
  ["clipped", "clipped", (x, y) => border(x - 250, y)],
];
for (const [description, code, draw] of controls) {
  test(`style identifies ${description} even off center`, () => {
    for (const [x, y] of [[219, 165], [186.25, 138.5]]) {
      const result = styleMeter({ d: draw(x, y), family: "compact" });
      assert.equal(result.ok, false);
      const issue = result.issues.find(issue => issue.code === code);
      assert.ok(issue, JSON.stringify(result.issues));
      assert.equal(issue.at.length, 2);
      assert.ok(issue.at.every(Number.isFinite));
    }
  });
}

test("a repeated tooth cannot hide by turning, changing winding and moving its seam", () => {
  const d = border(185, 160) + slit(350, 169) + ring([[194, 671], [197, 635], [194, 603], [192, 625]]);
  const { issues } = styleMeter({ d, family: "compact" });
  assert.ok(issues.some(issue => issue.code === "repeated-texture"));
});

test("pressure closes tooth, but ink and texture see the missing ink", () => {
  const ribbon = box(215, 500, 1012, 26);
  const measure = d => styleMeter({ d, family: "micro-spot" }).metrics;
  const full = measure(ribbon);
  const dry = measure(ribbon + slit(335, 513) + slit(540, 511) + slit(813, 515));
  for (const key of ["p10", "p50", "p90", "p98"]) {
    assert.equal(dry[key], full[key]);
    assert.ok(Math.abs(dry[key] - 26) < 1);
  }
  assert.ok(dry.inkShare < full.inkShare);
  assert.equal(full.texturePlaces.length, 0);
  assert.ok(dry.texturePlaces.length > 0);
});

test("the measured air gap is independent of stroke width and dry slits", () => {
  const d = box(160, 210, 910, 24) + slit(250, 222) + box(205, 268, 880, 19);
  const result = styleMeter({ d, family: "micro-spot" });
  assert.equal(result.metrics.smallestGap, 34);
});
