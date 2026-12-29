import assert from "node:assert/strict";
import test from "node:test";
import note, { variants } from "../scripts/scene-compiler/proofs/add-note-micro.mjs";
import notifications, { variant as chime } from "../scripts/scene-compiler/proofs/notifications.mjs";
import chats, { variant as reply } from "../scripts/scene-compiler/proofs/chats.mjs";
import { bounds, flatten, inside } from "../scripts/scene-compiler/geometry.mjs";

const strokes = scene => Object.values(scene.parts).flatMap(part => part.strokes ?? []);

test("ten note variations change the drawing, not just the brush seed", () => {
  const drafts = [note(), ...variants.map(params => note(params))];
  assert.equal(drafts.length, 11);
  for (const draft of drafts) {
    assert.equal(draft.family, "micro-spot");
    const pencil = draft.parts.pencil;
    const line = draft.parts.mark;
    assert.deepEqual(pencil.anchors.tip, line.anchors.end);
    assert.deepEqual(flatten(line.strokes[0].d)[0].at(-1), pencil.anchors.tip);
    assert.ok(strokes(draft).every(s => s.d.startsWith("M") && !/NaN|Infinity/.test(s.d)));
  }
  const paths = drafts.map(draft => strokes(draft).map(s => s.d).join("\n"));
  assert.equal(new Set(paths).size, drafts.length);
});

test("compact variants reshape both main and accent marks, not the hand cuts", () => {
  for (const [draw, options, actor, accent, hand] of [
    [notifications, chime, "tray", "chime", "pinch"],
    [chats, reply, "voice", "sound", "left-hand"],
  ]) {
    const a = draw().parts, b = draw(options).parts;
    assert.notDeepEqual(a[actor].strokes.map(s => s.d), b[actor].strokes.map(s => s.d));
    assert.notDeepEqual(a[accent].strokes.map(s => s.d), b[accent].strokes.map(s => s.d));
    assert.deepEqual(a[hand].fills, b[hand].fills);
  }
});

test("the three studies expose individual named strokes to either brush", () => {
  for (const draw of [note, notifications, chats]) {
    const scene = draw();
    assert.deepEqual(draw(), scene);
    assert.ok(strokes(scene).some(s => s.tooth?.length));
    assert.ok(strokes(scene).filter(s => new Set(s.width).size > 2).length >= 2);
    assert.equal(scene.version, 1);
    assert.ok(scene.name.length > 0);
    for (const { kind, a, b } of scene.contacts) {
      assert.ok(scene.parts[a.part] && scene.parts[b.part]);
      assert.deepEqual(a.at, b.at);
      if (kind === "behind") assert.ok(scene.parts[a.part].depth < scene.parts[b.part].depth);
    }
    for (const part of Object.values(scene.parts)) {
      const names = (part.strokes ?? []).map(s => s.name);
      assert.ok(names.every(Boolean));
      assert.equal(names.length, new Set(names).size);
    }
  }
});

test("hand cuts include cuffs but not the card or speech bubble contours", () => {
  for (const [scene, name, sleeve, palm, paper, expected] of [
    [notifications(), "pinch", [1100, 230], [950, 300], [755, 420], [791, 135, 1299, 467]],
    [chats(), "left-hand", [279, 620], [355, 594], [500, 560], [145, 497, 467, 857]],
    [chats(), "right-hand", [1190, 726], [1080, 692], [920, 680], [965, 615, 1300, 907]],
  ]) {
    const hand = scene.parts[name];
    const shape = flatten(hand.fills[0]);
    assert.ok(inside(sleeve, shape), name);
    assert.ok(!inside(palm, shape), name);
    assert.ok(!inside(paper, shape), name);
    bounds(shape).forEach((v, i) => assert.ok(Math.abs(v - expected[i]) < 5, `${name} bound ${i}: ${v}`));
  }
});
