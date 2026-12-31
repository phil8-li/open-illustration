/** Rebuild two films beside the released work, never through the legacy registrar. */
import { mkdir, writeFile } from 'node:fs/promises';
import { compile, toSvg } from '../compiler.mjs';
import { writeKeys } from '../motion.mjs';
import { approachScale } from '../../../animation/engine/interruptible.mjs';
import { checkQuietMotion } from '../quality/quiet-motion-check.mjs';
import done from '../../../styles/quiet-ink/scenes/quiet-all-done.mjs';
import search from '../../../styles/quiet-ink/scenes/quiet-search.mjs';

// The brush determines topology. Only then map its rest outline, including
// every dry slit, onto a matching bend target. Source paths use M/L/C pairs.
function deform(d, fn) {
  return d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_,x,y) => fn(+x,+y).map(v => Math.round(v*10)/10).join(' '));
}
export function remake(program) {
  const scene = compile(program, {engine:'gesture'});
  const { motion, contacts, still } = scene;
  motion.loop = false;
  for (const part of motion.parts) {
    if (!Object.hasOwn(program.meta.deformations,part.id)) continue;
    const [px,py] = part.pivot;
    const { approach, curl, bend } = program.meta.deformations[part.id];
    // v1 bend keys are integer indices. Sample the logarithmic approach at
    // five distances and reverse the indices on the withdrawal.
    const count = approach ? 4 : 1;
    const steps = [];
    for (let i = 0; i < bend.length; i++) {
      const [ms,value] = bend[i];
      if (i && value !== bend[i-1][1]) {
        const [prev] = bend[i-1];
        for (let n = 1; n < count; n++) steps.push([prev+(ms-prev)*n/count,value ? n : count-n,'linear']);
      }
      steps.push([ms,value*count,approach ? 'linear' : 'soft']);
    }
    part.tracks.bend = writeKeys(steps);
    const warp = progress => (x,y) => {
      // Only the free corner approaches. Convert its logarithmic distance
      // to displacement; the fixed edge and grip stay exactly in place.
      const amount = approach ? (approachScale(...approach,progress)-1)/(approachScale(...approach,1)-1) : progress;
      // Quadratic load towards the free edge. Both position and slope stay
      // fixed where the sheet first bends, well below the pencil contact.
      const weight = curl.corner ? Math.max(0,(x-y-px+py-curl.origin)/curl.length)**2 : Math.max(0,(y-py)/curl.length)**2;
      return [x+curl.dx*weight*amount,y+curl.dy*weight*amount];
    };
    part.bend = Array.from({length:count},(_,i) => {
      const map = warp((i+1)/count);
      return { ink:deform(part.ink,map), ...(part.hide && { hide:deform(part.hide,map) }) };
    });
  }
  const report = checkQuietMotion(motion, { contacts, deliveryWidth:program.meta.frameWidth,links:program.meta.links });
  if (!report.ok) throw new Error(JSON.stringify(report.issues));
  return { motion, contacts, svg:toSvg(still), report };
}

export const programs = [search,done];
if (import.meta.main) {
  const root = new URL('../../../styles/quiet-ink/',import.meta.url);
  for (const dir of ['motion','remakes']) await mkdir(new URL(dir,root),{recursive:true});
  for (const program of programs) {
    const { motion, svg, report } = remake(program());
    await writeFile(new URL(`motion/${motion.name}.json`,root),JSON.stringify(motion)+'\n');
    await writeFile(new URL(`remakes/${motion.name}.svg`,root),svg);
    console.log(motion.name, report);
  }
}
