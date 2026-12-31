import test from 'node:test';
import assert from 'node:assert/strict';
import { createCharacter, bendAlong } from '../animation/engine/character.mjs';
import { examples, characterSvg } from '../scripts/characters.mjs';
import { bounds, crossings, flatten, inside } from '../scripts/scene-compiler/geometry.mjs';
import { ringDistance } from '../scripts/scene-compiler/quality/geometry-check.mjs';
import sharp from 'sharp';

const distance = ([x,y],[u,v]) => Math.hypot(x-u,y-v);
for (const master of examples) {
  test(`${master.name}: one outline, eight distinct poses, fixed feet and grip`, async () => {
    const rig = createCharacter(master);
    const images = new Set();
    assert.deepEqual(Object.keys(master.poses), ['rest','look','reach','carry','push','walk','jump','sit']);
    for (const [name,control] of Object.entries(master.poses)) {
      const result = rig.pose(control);
      const outlines = id => flatten(result.parts.find(part => part.id === id).ink,.01);
      for (const part of master.parts.filter(p => p.middle)) {
        const [a,b] = part.bone;
        const length = part.length ?? distance(master.joints[a],master.joints[b]);
        const ratio = distance(result.joints[a],result.joints[b])/length;
        assert.ok(ratio <= 1.05, `${name}: ${part.id} extended to ${ratio*100}%`);
        if (part.middle === 'elbow') assert.deepEqual(crossings(outlines(part.id)),[],`Folded sleeve: ${name}`);
      }
      for (const foot of master.plants) {
        if (control.targets?.[foot]) continue;
        assert.ok(distance(result.joints[foot],master.joints[foot]) <= 1, `${name}: ${foot}`);
        const shoe = outlines(master.parts.find(p => p.pin === foot).id);
        const toe = master.joints[foot];
        const slip = inside(toe,shoe) ? 0 : Math.min(...shoe.map(r => ringDistance(r,[toe]).gap));
        assert.ok(slip <= 1, `${name}: ${foot} ink ${slip} pt off ground pin`);
      }
      if (name === 'carry' || name === 'push') {
        assert.ok(distance(result.objectGrip,result.joints.grip) <= 1, name);
        assert.ok(distance(result.objectGrips.wrist,result.joints.wrist) <= 1, name);
        const object = outlines(master.parts.find(p => p.when === name).id);
        for (const id of master.name === 'person' ? ['hand','farHand'] : ['claw','leftArm']) {
          const hand = outlines(id);
          const gap = Math.min(...hand.flatMap(r => object.map(q => ringDistance(r,q).gap)));
          assert.ok(gap <= 1, `${name}: ${id} is ${gap} pt away from actual object ink`);
        }
      }
      const svg = characterSvg(master,control);
      assert.match(svg,/fill="currentColor"/);
      assert.doesNotMatch(svg,/NaN|undefined|Infinity|opacity=/);
      const rings = flatten(svg.match(/ d="([^"]+)"/)[1],.015);
      assert.deepEqual(crossings(rings), [], name);
      const [l,t,r,b] = bounds(rings);
      assert.ok(l > 0 && t > 0 && r < master.width && b < master.height,`${name}: ${l},${t},${r},${b}`);
      images.add((await sharp(Buffer.from(svg)).raw().toBuffer()).toString('base64'));
    }
    assert.equal(images.size,8);
    assert.deepEqual(rig.pose({}),rig.pose());
    for (let i = 0; i <= 60; i++) {
      const f = Math.sin(Math.PI * i / 60);
      const pose = rig.pose({ lean:10*f, breath:.05*f, squash:.12*f, shift:[12*f,-3*f], object:'carry', targets:{grip:[141-10*f,85-27*f]} });
      for (const id of master.plants) assert.deepEqual(pose.joints[id],master.joints[id]);
      assert.ok(distance(pose.objectGrip,pose.joints.grip)<1e-8);
    }
  });
}

test('bend is distributed along the full length, blink and alternate views do not fade', () => {
  assert.deepEqual(bendAlong([0,0],[0,0],[10,0],[1,2],[21,2],4),[1,2]);
  assert.deepEqual(bendAlong([5,0],[0,0],[10,0],[1,2],[21,2],4),[11,6]);
  assert.deepEqual(bendAlong([10,0],[0,0],[10,0],[1,2],[21,2],4),[21,2]);
  const master = structuredClone(examples[0]);
  const eye = master.parts.find(p => p.id === 'eye');
  eye.fastView = {ink:'M90 20L91 20L91 21Z'};
  const rig = createCharacter(master);
  const getEye = controls => rig.pose(controls).parts.find(p => p.id === 'eye').ink;
  assert.notEqual(getEye({blink:1}),getEye({}));
  assert.notEqual(getEye({look:[2,1]}),getEye({}));
  assert.equal(getEye({speed:0}),getEye({}));
  assert.notEqual(getEye({speed:2}),getEye({}));
  assert.throws(() => rig.pose({targets:{unknown:[1,2]}}), /unknown/);
});
