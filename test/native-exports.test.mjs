import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp,readFile,rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import sharp from 'sharp';
import { exportFilm } from '../scripts/export-film.mjs';
import { loadFilm } from '../scripts/motion-strip.mjs';
import { checkNativeFrames } from '../scripts/verify-native.mjs';

test('transparent export, numeric tracks and outlines come from the same master',async t => {
  const out = await mkdtemp(join(tmpdir(),'quiet-film-'));
  t.after(() => rm(out,{recursive:true,force:true}));
  const {motion,still} = loadFilm('quiet-search');
  const report = await exportFilm('quiet-search',out,{fps:12,video:false});
  const read = name => readFile(join(out,name),'utf8');
  assert.equal(await read('still.svg'),still);
  assert.deepEqual(JSON.parse(await read('motion.json')),motion);
  const image = sharp(join(out,'still@3x.png'));
  const { width,height,hasAlpha } = await image.metadata();
  assert.deepEqual([width,height,hasAlpha],[660,495,true]);
  assert.equal((await image.extractChannel('alpha').raw().toBuffer())[0],0);
  assert.ok(report.svgBytes < 60000 && report.storyGzipBytes < 40000);
  const rows = (await read('poses.csv')).trim().split('\n').slice(1).map(row => row.split(',').map(Number));
  assert.ok(rows.every(row => row.length === 11 && row.every(Number.isFinite)));
  assert.equal(rows.length,49*motion.parts.length);
  assert.deepEqual(rows.slice(0,motion.parts.length).map(r=>r.slice(1)),rows.slice(-motion.parts.length).map(r=>r.slice(1)));
  assert.deepEqual(JSON.parse(await read('outlines.json')).parts,motion.parts.map(({tracks,...p})=>p));
  await assert.rejects(() => exportFilm('quiet-search',out,{fps:12,video:'mp4'}),RangeError);
});

test('native gate rejects frozen pictures, even when their frames individually clear tolerance', () => {
  const rest = Buffer.from([255,255,0,0]), changed = Buffer.from([255,254,1,0]);
  const real = [rest,changed,rest];
  assert.throws(() => checkNativeFrames(real,real.map(()=>rest)),/Still only/);
  assert.throws(() => checkNativeFrames(real,[rest,Buffer.from([200,200,0,0]),rest]),/ink differs/);
  assert.deepEqual(checkNativeFrames(real,real),[0,0,0]);
});
