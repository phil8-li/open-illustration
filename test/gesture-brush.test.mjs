import assert from 'node:assert/strict';
import test from 'node:test';
import { createBrush } from '../scripts/scene-compiler/brush.mjs';
import { compile } from '../scripts/scene-compiler/compiler.mjs';
import { crossings, flatten, inside } from '../scripts/scene-compiler/geometry.mjs';
import { measureGold } from '../scripts/scene-compiler/measure-gold.mjs';
import data from '../scripts/scene-compiler/data/gold-stroke-measurements.json' with {type:'json'};

test('seven measurements reproduce directly from the reviewed vectors', () => {
  assert.deepEqual(Object.keys(data.masters), ['A01','A04','A09','A10','A11','A19','A20']);
  assert.deepEqual(measureGold(), data);
});

test('turn pressure, early dry edge, no random centerline or width noise', () => {
  const stroke = { name:'sweep', d:'M100 100L400 100Q450 100 450 150L450 430', width:18, tooth:[.27] };
  const make = seed => createBrush({ engine:'gesture', seed }).stroke(stroke);
  const result = make(1), rows = result.profile;
  assert.equal(result.d, make(902).d);
  assert.equal(result.source, 'gesture');
  assert.equal(crossings(result.ink).length, 0);
  assert.ok(result.texture.length > 0);
  const width = r => r.left + r.right;
  const travel = rows.find(r => r.t > .2);
  const turn = rows.filter(r => r.t > .46 && r.t < .55);
  assert.ok(Math.max(...turn.map(width)) > width(travel) * 1.15);
  assert.ok(width(rows.at(-1)) < width(travel) && width(rows[0]) < width(travel));
  assert.ok(rows.some(r => r.left > r.right) && rows.some(r => r.right > r.left));
  assert.notEqual(rows.at(-1).left, rows.at(-1).right);
});

test('open contour removes only the requested closing stretch; a closed gesture keeps its counter', () => {
  const brush = createBrush({ engine:'gesture' });
  const path = { name:'lip', d:'M200 100L400 100L400 300L200 300Z' };
  const closed = brush.stroke(path), open = brush.stroke({ ...path, open: .08 });
  assert.ok(inside([200,130], closed.ink) && !inside([200,130], open.ink));
  assert.ok(inside([200,220], open.ink));
  assert.ok(!inside([300,200], closed.ink));
});

test('breathing gap cuts real transparency in the master and moving silhouette', () => {
  const fill = (depth,d) => ({use:'custom', at:[0,0], fills:[d], depth});
  const program = { version:1, name:'cross', family:'compact', seed:42, duration:4200, parts:{
    far:fill(1,'M200 400L900 400L900 440L200 440Z'),
    near:fill(2,'M500 200L530 200L530 700L500 700Z'),
  } };
  const result = compile(program, { engine:'gesture', breathingGap:{near:22} });
  const shape = flatten(result.still), mask = flatten(result.motion.parts[1].hide);
  assert.equal(inside([496,420],shape),false);
  assert.equal(inside([477,420],shape),true);
  assert.equal(inside([501,420],shape),true);
  assert.equal(inside([496,420],mask),true);
  assert.equal(inside([477,420],mask),false);
  assert.throws(() => compile(program,{breathingGap:{near:-1}}),RangeError);
  assert.throws(() => compile(program,{breathingGap:8}),TypeError);
  program.parts.near.silhouette = false;
  assert.equal(compile(program,{breathingGap:{near:22}}).motion.parts[1].hide,undefined);
});

test('blind rows contain six distinct examples per route, matched by family, at 1x and 3x', async t => {
  const { blindRow } = await import('../scripts/build-brush-blind-row.mjs');
  const { mkdtemp, readFile, readdir, rm } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const sharp = (await import('sharp')).default;
  const out = await mkdtemp(join(tmpdir(),'gesture-'));
  t.after(() => rm(out,{recursive:true,force:true}));
  await blindRow(out, 107);
  const { answers } = JSON.parse(await readFile(join(out,'answer-key.json')));
  assert.equal(answers.length, 12);
  assert.equal(new Set(answers.map(r => r.name)).size, 12);
  for (const route of ['gesture','GOLD']) {
    const rows = answers.filter(item => item.source === route);
    assert.equal(new Set(rows.map(r => r.name)).size, 6);
    assert.equal(rows.filter(r => r.family === 'micro-spot').length, 2);
  }
  assert.deepEqual((await readdir(join(out,'blind'))).sort(), ['row-1x.png','row-3x.png']);
  for (const k of [1,3]) {
    const image = await sharp(join(out,'blind',`row-${k}x.png`)).metadata();
    assert.deepEqual([image.width,image.height],[914*k,516*k]);
  }
  await assert.rejects(blindRow(out),/empty output/);
});

test('other engines reject a gesture-only opening; a closed width profile blends its seam', () => {
  const line = { name:'join', d:'M300 170C380 40 720 283 690 450C660 700 338 780 286 516Q237 329 300 170Z', width:[14,18,25,40] };
  for (const engine of ['harvested','synthetic']) {
    assert.throws(() => createBrush({engine}).stroke({...line,open:.05}), /gesture/);
  }
  const profile = createBrush({engine:'gesture'}).stroke(line).profile;
  const load = r => r.left + r.right;
  assert.ok(Math.abs(load(profile[0])-load(profile.at(-1))) < 1);
});

test('all five scene programs pass geometry and style; a gap targets one real layer, never a weave patch or accent', async () => {
  const { checkGeometry } = await import('../scripts/scene-compiler/quality/geometry-check.mjs');
  const { styleMeter } = await import('../scripts/scene-compiler/quality/style-meter.mjs');
  for (const name of ['search','missing-page','all-done','invite-micro','add-link-micro']) {
    const program = (await import(`../styles/ink-illustration/scenes/${name}.mjs`)).default();
    const draw = breathingGap => compile(program, { engine:'gesture', breathingGap });
    const scene = draw();
    assert.deepEqual(checkGeometry(scene).issues, [], name);
    assert.deepEqual(styleMeter({family:scene.family,d:scene.still}).issues, [], name);
    if (name === 'search') {
      const separated = draw({find:22});
      assert.notEqual(separated.still,scene.still);
      assert.deepEqual(checkGeometry(separated).issues, []);
    }
    if (name === 'add-link-micro') assert.deepEqual(draw({'ringB:front':42, marks:42}).motion, scene.motion);
  }
});
