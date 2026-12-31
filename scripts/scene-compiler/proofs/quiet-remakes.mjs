/** Rebuild two films beside the released work, never through the legacy registrar. */
import { mkdir, writeFile } from 'node:fs/promises';
import { compile, toSvg } from '../compiler.mjs';
import { writeKeys } from '../motion.mjs';
import { difference, flatten, toPath } from '../geometry.mjs';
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
  // The hand and torch share the same transform at every instant. Trim the
  // barrel behind the fingers once instead of masking the entire page, which
  // can change browser coverage far beyond the grip on a moving frame.
  if (program.meta.rigidGrip) {
    const torch = motion.parts.find(p => p.id === 'torch');
    const hand = motion.parts.find(p => p.id === 'hand');
    if (hand.parent !== torch.id || Object.keys(hand.tracks).length) throw new Error('Expected a fixed grip');
    torch.ink = toPath(difference(flatten(torch.ink),flatten(hand.hide)));
    delete hand.hide;
  }
  // The board and sheet are one moving actor. The board stays rigid while
  // the loose corner lifts toward us, with no slip at the clip or the mark.
  if (program.meta.curl) {
    const { approach, bend } = program.meta.curl;
    const board = motion.parts.find(p => p.id === 'board');
    const sheet = motion.parts.find(p => p.id === 'sheet');
    motion.parts = motion.parts.filter(p => p !== sheet);
    const [px,py] = sheet.pivot;
    const lift = approachScale(...approach,.5)-1;
    const corner = deform(sheet.ink,(x,y) => {
      const weight = Math.max(0,(y-py)/340)**2;
      return [x+(x-px)*lift*weight,y-610*lift*weight];
    });
    board.bend = [{ink:board.ink+' '+corner}];
    board.ink += ' '+sheet.ink;
    board.tracks.bend = writeKeys(bend);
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
