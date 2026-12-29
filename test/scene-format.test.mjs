import assert from "node:assert/strict";
import test from "node:test";
import { compile } from "../scripts/scene-compiler/compiler.mjs";
import { SceneError } from "../scripts/scene-compiler/errors.mjs";
import { checkFormat } from "../scripts/scene-compiler/format.mjs";

const valid = () => ({
  version: 1, name: "demo", family: "compact", seed: 7, duration: 4200,
  parts: {
    page: { use: "sheet", at: [724, 543], size: [320, 420], tilt: -5, depth: 1 },
  },
  motion: {
    page: { y: [[0, 0], [1200, -30, "out"], [4200, 0, "inOut"]] },
  },
});

const failsWith = (fn, code, pathRe) => {
  assert.throws(fn, (err) => {
    assert.ok(err instanceof SceneError, `expected SceneError, got ${err}`);
    assert.equal(err.code, code, `expected ${code}, got ${err.code}: ${err.message}`);
    if (pathRe) assert.match(err.path, pathRe);
    return true;
  });
};

test("format rejects wrong version, unknown family, unknown fields, and bad duration", () => {
  failsWith(() => checkFormat({ ...valid(), version: 2 }), "BAD_VERSION", /^version$/);
  failsWith(() => checkFormat({ ...valid(), family: "poster" }), "UNKNOWN_FAMILY", /^family$/);
  failsWith(() => checkFormat({ ...valid(), bogus: 1 }), "UNKNOWN_FIELD", /^bogus$/);
  failsWith(() => checkFormat({ ...valid(), duration: 2000 }), "DURATION_OUT_OF_RANGE", /^duration$/);
  failsWith(() => checkFormat({ ...valid(), family: "micro-spot", duration: 4000 }), "DURATION_OUT_OF_RANGE", /^duration$/);
  failsWith(() => checkFormat({ ...valid(), seed: 1.5 }), "NOT_FINITE", /^seed$/);
});

test("format rejects unknown parts, duplicate depths, open loops, out-of-range hand scale, and cyclic parents", () => {
  const s1 = valid(); s1.parts.x = { use: "rocket", at: [500, 500], depth: 2 };
  failsWith(() => checkFormat(s1), "UNKNOWN_PART", /parts\.x\.use/);

  const s2 = valid(); s2.parts.b = { use: "card", at: [700, 500], depth: 1 };
  failsWith(() => checkFormat(s2), "DUPLICATE_DEPTH", /parts\.b\.depth/);

  const s3 = valid();
  s3.parts.c = { use: "custom", at: [700, 500], depth: 2, strokes: [], fills: ["M 0 0 L 10 0 L 10 10"], silhouette: "M 0 0 L 10 10" };
  failsWith(() => checkFormat(s3), "OPEN_LOOP", /parts\.c\.fills\[0\]/);

  const s4 = valid(); s4.parts.h = { use: "hand", grip: "pinch-above", at: [700, 500], depth: 2, scale: 1.4 };
  failsWith(() => checkFormat(s4), "SCALE_OUT_OF_RANGE", /parts\.h\.scale/);

  const s5 = valid();
  s5.parts.page.parent = "other";
  s5.parts.other = { use: "card", at: [700, 500], depth: 2, parent: "page" };
  failsWith(() => checkFormat(s5), "CYCLIC_PARENT", /parts\.page\.parent/);

  const s6 = valid(); s6.parts.page.parent = "ghost";
  failsWith(() => checkFormat(s6), "UNKNOWN_PARENT", /parts\.page\.parent/);
});

test("format rejects open-loop keyframes, non-increasing times, bad eases, and collects multiple errors", () => {
  const s1 = valid(); s1.motion.page.y = [[0, 0], [1000, -20], [4200, -5]];
  failsWith(() => checkFormat(s1), "BAD_KEYFRAMES", /motion\.page\.y/);

  const s2 = valid(); s2.motion.page.y = [[0, 0], [2000, -20], [1500, -10], [4200, 0]];
  failsWith(() => checkFormat(s2), "BAD_KEYFRAMES", /motion\.page\.y\[2\]/);

  const s3 = valid(); s3.motion.page.y = [[0, 0], [1200, -20, "elastic"], [4200, 0]];
  failsWith(() => checkFormat(s3), "BAD_KEYFRAMES", /motion\.page\.y\[1\]/);

  const multi = valid();
  multi.family = "giant";
  multi.parts.h = { use: "hand", grip: "pinch-above", at: [700, 500], depth: 1, scale: 2 };
  assert.throws(() => checkFormat(multi), (err) => {
    assert.ok(err instanceof SceneError);
    assert.ok(err.errors.length >= 3, `expected >=3 collected errors, got ${err.errors.length}`);
    return true;
  });
});

test("compiler reports missing anchor, too many layers, and out-of-frame bounds", () => {
  const s1 = valid();
  s1.parts.h = { use: "hand", grip: "pinch-above", depth: 2 };
  s1.contacts = [{ hold: "h.grip", on: "page.nonexistent" }];
  failsWith(() => compile(s1), "MISSING_ANCHOR", /contacts\[0\]\.on/);

  const s2 = valid();
  for (let i = 2; i <= 15; i++) s2.parts[`p${i}`] = { use: "tick", at: [200 + i * 40, 500], size: [60, 60], depth: i };
  failsWith(() => compile(s2), "TOO_MANY_LAYERS", /^parts$/);

  const s3 = valid(); s3.parts.page.at = [1440, 543];
  failsWith(() => compile(s3), "OUT_OF_FRAME", /^parts$/);
});
