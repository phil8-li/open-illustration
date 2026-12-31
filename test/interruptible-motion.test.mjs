import assert from 'node:assert/strict';
import test from 'node:test';
import { Node } from './fixtures/cinema-fixture.mjs';
import { createInterruptibleStory, approachScale } from '../animation/engine/interruptible.mjs';
import { poseAt } from '../animation/engine/motion-player.mjs';
import { checkQuietMotion } from '../scripts/scene-compiler/quality/quiet-motion-check.mjs';
import { prng } from '../scripts/scene-compiler/brush.mjs';

const ease = [.38, 0, .52, 1];
const keys = (base, value, lag = 0) => [[0,base],[100+lag,base],[440+lag,value,...ease],[880+lag,base,...ease],[1000,base]];
const motion = {
  version: 1, name: 'press', format: 'compact', width: 100, height: 75, durationMs: 1000, loop: false,
  parts: [
    { id: 'tool', pivot: [20,20], ink: 'M20 20L26 21L26 26Z', tracks: { x: keys(0,12), rotate: keys(0,10) } },
    { id: 'paper', pivot: [35,25], ink: 'M35 25L41 21L41 26Z', bend: [{ ink: 'M35 25L42 22L42 28Z' }],
      tracks: { bend: keys(0,1,50), opacity: keys(1,.7,50) } },
  ],
};

function assertInterruptions(scene) {
  const random = prng(101), story = createInterruptibleStory(scene);
  const numbers = poses => [...poses.values()].flatMap(p => [...p.matrix, p.opacity, p.draw, p.bend]);
  for (let i = 0; i < 50; i++) {
    const ms = random() * scene.durationMs, exit = story.beginExit(ms);
    const before = story.pose(ms);
    assert.deepEqual(before, poseAt(scene, ms));
    assert.deepEqual(exit.pose(0), before);
    assert.deepEqual(exit.pose(exit.durationMs), story.pose(0));
    assert.deepEqual(exit.pose(exit.durationMs + 1), story.pose(0));
    // Compare one-sided world velocities, including the translation caused by rotation.
    const h = .001, p = numbers(before), left = numbers(story.pose(ms-h)), right = numbers(exit.pose(h));
    const nearEnd = numbers(exit.pose(exit.durationMs - h)), rest = numbers(story.pose(0));
    for (const [j, value] of p.entries()) {
      assert.ok(Math.abs((right[j] - value) - (value - left[j])) / h < .001, `velocity at ${ms}, channel ${j}`);
      assert.ok(Math.abs(nearEnd[j] - rest[j]) / h < .001, `arrival at ${ms}, channel ${j}`);
    }
  }
}

test('50 exits preserve exact poses, velocities, masks and bends', () => assertInterruptions(motion));
test('perspective interpolates log distance, not scale', () => {
  assert.equal(approachScale(4, 1, .5), 2);
  assert.throws(() => approachScale(0, 1, 1), RangeError);
});

function host(reduced = false) {
  const svg = new Node('svg'), base = new Node('g');
  svg.append(base);
  const slot = new Node('div'), root = new Node('main');
  root.append(slot); slot.append(svg);
  base.append(new Node('path'));
  base.contains = node => base.all().includes(node);
  let frame, observer, change, hidden, changes;
  const watched = new Map();
  const view = {
    MutationObserver: class {
      constructor(fn) { changes = fn; }
      observe(node, options) { watched.set(node,options); }
      disconnect() { changes = undefined; watched.clear(); }
    },
    IntersectionObserver: class {
      constructor(fn) { observer = fn; }
      observe() {} disconnect() { observer = undefined; }
    },
    matchMedia: () => ({ matches: reduced, addEventListener(_, fn) { change = fn; }, removeEventListener() { change = undefined; } }),
    requestAnimationFrame(fn) { frame = fn; return 0; }, cancelAnimationFrame() { frame = undefined; },
  };
  svg.ownerDocument = { ...svg.ownerDocument, defaultView: view,
    addEventListener(_, fn) { hidden = fn; }, removeEventListener() { hidden = undefined; } };
  return { svg, base, see: value => observer?.([{ isIntersecting: value }]),
    tick(ms) { const fn = frame; frame = undefined; fn?.(ms); },
    reduce: () => change?.({ matches: true }),
    slot, root,
    notify(target, removedNodes = []) {
      const attribute = target.tagName === 'path';
      const options = watched.get(attribute ? base : target);
      assert.ok(attribute ? options?.subtree && options.attributeFilter.includes('d') : options?.childList);
      changes([{ type:attribute ? 'attributes' : 'childList', target, removedNodes }]);
    },
    idle(source = base) { assert.ok(!frame && !observer && !changes && !change && !hidden); assert.deepEqual(svg.children, [source]); assert.notEqual(base.style.display, 'none'); },
  };
}

for (const change of ['replace still','edit path','remove container']) {
  test(`host wins before another frame: ${change}`, () => {
    const h = host();
    createInterruptibleStory(motion).mount(h.svg,h.base);
    h.see(true); h.tick(20); h.tick(330);
    let current = h.base;
    assert.equal(h.base.style.display, 'none');
    if (change === 'replace still') {
      h.base.remove(); current = new Node('path'); h.svg.append(current);
      h.notify(h.svg,[h.base]);
    } else if (change === 'edit path') {
      h.base.firstChild.setAttribute('d','M1 2L3 4Z');
      h.notify(h.base.firstChild);
      assert.equal(h.base.firstChild.getAttribute('d'),'M1 2L3 4Z');
    } else {
      h.slot.remove(); h.notify(h.root,[h.slot]);
    }
    h.idle(current);
  });
}

// Inspect what was painted, not what the evaluator or a tween spy says it painted.
function checkPlayback(play) {
  const h = host();
  const control = play(h.svg, h.base);
  h.see(true); h.tick(0); h.tick(440);
  const tool = h.svg.querySelector('[data-mover="tool"]');
  const paper = h.svg.querySelector('[data-mover="paper"]');
  assert.ok(tool?.getAttribute('transform')?.startsWith('matrix('), 'tool did not turn');
  assert.notEqual(paper.querySelector('path').getAttribute('d'), motion.parts[1].ink);
  assert.ok(Number(paper.getAttribute('opacity')) < 1);
  const atExit = tool.getAttribute('transform');
  control.exit();
  assert.equal(tool.getAttribute('transform'), atExit);
  h.tick(460); h.tick(1460); h.idle();
}

test('only real part changes pass the host playback contract', () => {
  assert.throws(() => checkPlayback(svg => { svg.style.transform = 'translateX(4px) scale(.8)'; svg.style.opacity = '.4'; }), /tool did not turn/);
  checkPlayback((svg, base) => createInterruptibleStory(motion).mount(svg, base));
});

test('first sight only; covered, offscreen, finished, reduced and detached runs leave only the still', () => {
  for (const mode of ['covered', 'offscreen', 'finished', 'reduced', 'detached']) {
    const h = host(), run = createInterruptibleStory(motion).mount(h.svg, h.base);
    h.see(false); h.tick(40); assert.equal(h.svg.children.length, 1);
    h.see(true); h.tick(50); h.tick(400); assert.equal(h.base.style.display, 'none');
    if (mode === 'covered') run.setCovered(true);
    if (mode === 'offscreen') h.see(false);
    if (mode === 'finished') h.tick(1050);
    if (mode === 'reduced') h.reduce();
    if (mode === 'detached') run.detach();
    h.see(true); h.tick(1250); h.idle();
  }
  const h = host(true);
  createInterruptibleStory(motion).mount(h.svg, h.base); h.idle();
  const still = createInterruptibleStory(motion, { reducedMotion: true });
  assert.deepEqual(still.pose(440), still.pose(0));
  assert.deepEqual(still.beginExit(440).pose(0), still.pose(0));
});

test('motion guard samples physical contacts, facial crossings and timing, not just metadata', () => {
  const inspect = (code, alter, options) => {
    const scene = structuredClone(motion); alter?.(...scene.parts);
    const { issues } = checkQuietMotion(scene, options);
    assert.ok(issues.some(issue => issue.code === code), `${code}: ${JSON.stringify(issues)}`);
  };
  assert.deepEqual(checkQuietMotion(motion).issues, []);
  const a = { part: 'tool', at: [20,20] };
  inspect('foot-slide', null, { contacts: [{ kind:'plant', a }] });
  inspect('lost-contact', null, { contacts: [{ kind:'hold', a, b:{ part:'paper', at:[20,20] } }] });
  inspect('face-crossing', null, { faces: [{ part:'paper', box:[33,19,37,24], avoid:['tool'] }] });
  inspect('sudden-step', tool => { tool.tracks.x[2][0] = 101; });
  inspect('open-seam', tool => { tool.tracks.rotate.at(-1)[1] = 1; });
  inspect('stagger', (_,p) => { p.tracks = { bend: keys(0,1,10) }; });
  inspect('entrance-only', (a,b) => { b.tracks = {}; b.parent = a.id; });
  inspect('entrance-only', (a,b) => { a.tracks = b.tracks = { x: keys(0,5), opacity: keys(1,.5) }; });
});

test('an impact can start well after preparation, but not without a link', () => {
  const late = structuredClone(motion);
  late.parts[1].tracks = { bend: [[0,0],[450,0],[640,1,...ease],[930,0,...ease],[1000,0]] };
  assert.equal(checkQuietMotion(late).ok, false);
  assert.equal(checkQuietMotion(late,{links:[{cause:'tool',answer:'paper',at:400,until:880}]}).ok, true);
});

test('the two remakes rebuild exactly, pass the gate and exit at 50 moments each', async () => {
  const { remake, programs } = await import('../scripts/scene-compiler/proofs/quiet-remakes.mjs');
  const { loadFilm } = await import('../scripts/motion-strip.mjs');
  const { flatten, crossings } = await import('../scripts/scene-compiler/geometry.mjs');
  for (const program of programs) {
    const {motion, svg, report} = remake(program());
    const saved = loadFilm(motion.name);
    assert.equal(saved.still,svg);
    assert.deepEqual(saved.motion,motion);
    assert.deepEqual(crossings(flatten(svg.match(/ d="([^"]+)"/)[1])),[]);
    assert.ok(report.ok && report.maxSlip < 1);
    assert.equal(motion.loop,false);
    assertInterruptions(motion);
  }
});

test('a motion strip includes both still frames and an unambiguous 24-frame clock', async t => {
  const { motionStrip } = await import('../scripts/motion-strip.mjs');
  const { mkdtemp, readFile, rm } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const sharp = (await import('sharp')).default;
  const out = await mkdtemp(join(tmpdir(),'motion-'));
  t.after(() => rm(out,{recursive:true,force:true}));
  const stem = await motionStrip('quiet-search',out);
  const {width,height,frames} = JSON.parse(await readFile(`${stem}.json`));
  assert.equal(frames.length,24);
  let elapsed = 0;
  for (const [i, frame] of frames.entries()) {
    elapsed += frame.delta;
    assert.equal(frame.index,i); assert.equal(frame.ms,elapsed);
  }
  assert.equal(elapsed,4000);
  const cell = (col,row) => sharp(`${stem}.png`).extract({left:col*(width+1),top:row*(height+1),width,height}).raw().toBuffer();
  assert.deepEqual(await cell(0,0),await cell(5,3));
  assert.notDeepEqual(await cell(0,0),await cell(4,1));
});

test('exclusive create cards take turns; a hidden waiting card owns no frame', async () => {
  const options = {exclusiveGroup:Symbol('create')};
  const [a,b,c] = [host(),host(),host()];
  for (const h of [a,b,c]) {
    createInterruptibleStory(motion,options).mount(h.svg,h.base);
    h.see(true); h.tick(0); h.tick(400);
  }
  assert.equal(a.base.style.display,'none');
  for (const h of [b,c]) assert.equal(h.svg.children.length,1);
  b.see(false);
  a.tick(1001); await Promise.resolve(); a.idle();
  b.tick(1300); assert.equal(b.svg.children.length,1);
  c.tick(1001); c.tick(1401); assert.equal(c.base.style.display,'none');
  b.see(true); assert.equal(b.svg.children.length,1);
  c.see(false); await Promise.resolve(); c.idle();
  b.tick(1500); b.tick(1800); assert.equal(b.base.style.display,'none');
  b.tick(2500); b.idle();
});

test('faulty cards release the group during startup and during painting', async () => {
  for (const fault of ['start','paint']) {
    const a = host(), b = host(), options = {exclusiveGroup:Symbol('cards')};
    const bad = structuredClone(motion);
    if (fault === 'start') bad.parts = null;
    else bad.parts[0].parent = 'missing';
    createInterruptibleStory(bad, options).mount(a.svg,a.base);
    createInterruptibleStory(motion, options).mount(b.svg,b.base);
    assert.throws(() => { a.see(true); b.see(true); a.tick(0); }, TypeError);
    a.idle(); b.see(true); await Promise.resolve();
    b.tick(50); b.tick(460); assert.equal(b.base.style.display,'none');
    b.tick(1060); b.idle();
  }
});

test('compiler duration override does not relax the default or a different call', async () => {
  const { compile } = await import('../scripts/scene-compiler/compiler.mjs');
  const program = {version:1,name:'sample',seed:1,family:'compact',duration:1000,
    parts:{sheet:{use:'sheet',at:[700,520],depth:1}}};
  assert.throws(()=>compile(program),/duration/i);
  assert.equal(compile(program,{durationRange:[900,1300]}).motion.durationMs,1000);
  assert.throws(()=>compile(program,{durationRange:[2500,5000]}),/duration/i);
  assert.throws(()=>compile(program,{durationRange:[1300,900]}),RangeError);
  assert.throws(()=>compile(program),/duration/i);
});
