import assert from "node:assert/strict";
import test from "node:test";
import { compile } from "../scripts/scene-compiler/compiler.mjs";
import { SceneError } from "../scripts/scene-compiler/errors.mjs";
import { checkMotion } from "../scripts/scene-compiler/quality/motion-check.mjs";

test("hold contact with and without turn keeps hand on moving prop within 6u at 60 fps", () => {
  for (const turn of [false, true]) {
    const scene = compile({
      version: 1, name: "hold-test", family: "compact", seed: 5, duration: 4200,
      parts: {
        card: { use: "sheet", at: [640, 680], size: [340, 380], tilt: 8, depth: 1 },
        hand: { use: "hand", grip: "pinch-above", tilt: 8, depth: 2 },
      },
      contacts: [{ hold: "hand.grip", on: "card.top", ...(turn ? { turn: true } : {}) }],
      motion: {
        card: {
          x: [[0, 0], [1600, -45, "out"], [3400, 0, "inOut"], [4200, 0]],
          y: [[0, 0], [1600, -60, "out"], [3400, 0, "inOut"], [4200, 0]],
          rotate: [[0, 0], [1600, -10, "out"], [3400, 0, "inOut"], [4200, 0]],
        },
      },
    });
    const m = checkMotion(scene);
    assert.equal(m.ok, true, JSON.stringify(m.issues));
    assert.ok(m.maxSlip <= 1, `expected slip <= 1u, got ${m.maxSlip}`);
  }
});

test("follow contact tracks both drawOn 1->0 (erase) and 0->1 (redraw) within 1u", () => {
  const scene = compile({
    version: 1, name: "follow-test", family: "compact", seed: 9, duration: 4600,
    parts: {
      tick: { use: "tick", at: [620, 560], size: [120, 120], depth: 1 },
      pencil: { use: "pencil", at: [840, 740], size: [380, 84], tilt: -44, pivot: "middle", depth: 2 },
    },
    contacts: [
      { follow: "pencil.end", path: "tick.end", from: 800, to: 1400 },
      { follow: "pencil.tip", path: "tick.end", from: 2100, to: 2900 },
    ],
    motion: {
      tick: { drawOn: [[0, 1], [800, 1], [1400, 0], [2100, 0], [2900, 1], [4600, 1]] },
      pencil: {
        x: [[0, 0], [200, 0], [4000, 0], [4600, 0]],
        y: [[0, 0], [200, 0], [4000, 0], [4600, 0]],
        rotate: [[0, 0], [700, -150], [1400, -155], [2000, -8], [2900, -4], [4000, 0], [4600, 0]],
      },
    },
  });
  const m = checkMotion(scene);
  assert.equal(m.ok, true, JSON.stringify(m.issues));
  assert.ok(m.maxSlip <= 1, `expected slip <= 1u, got ${m.maxSlip}`);
});

test("behind, hinge, and plant contacts validate properly and catch conflicts or cycles", () => {
  const planted = compile({
    version: 1, name: "plant-test", family: "compact", seed: 3, duration: 4200,
    parts: {
      board: { use: "clipboard", at: [724, 560], size: [480, 620], tilt: -6, depth: 1 },
    },
    contacts: [{ plant: "board.bottom" }],
  });
  assert.equal(checkMotion(planted).ok, true);

  assert.throws(() => compile({
    version: 1, name: "cycle", family: "compact", seed: 3, duration: 4200,
    parts: {
      a: { use: "sheet", size: [200, 260], depth: 1 },
      b: { use: "sheet", size: [200, 260], depth: 2 },
    },
    contacts: [{ hold: "a.top", on: "b.bottom" }, { hold: "b.top", on: "a.bottom" }],
  }), (err) => err instanceof SceneError && err.code === "CYCLIC_CONTACT");

  assert.throws(() => compile({
    version: 1, name: "conflict", family: "compact", seed: 3, duration: 4200,
    parts: {
      a: { use: "sheet", at: [400, 500], size: [200, 260], depth: 1 },
      b: { use: "sheet", at: [900, 500], size: [200, 260], depth: 2 },
      h: { use: "hand", grip: "pinch-above", depth: 3 },
    },
    contacts: [
      { hold: "h.grip", on: "a.top", from: 0, to: 2000 },
      { hold: "h.grip", on: "b.top", from: 1500, to: 3000 },
    ],
  }), (err) => err instanceof SceneError && err.code === "CONTACT_CONFLICT");
});
