/** Pose proofs in reading order, one unchanged master per character. */
import { mkdir,writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { createCharacter } from '../animation/engine/character.mjs';
import person from '../styles/quiet-ink/characters/person.mjs';
import animal from '../styles/quiet-ink/characters/animal.mjs';
import { composeStill, crossings, flatten, toPath, union } from './scene-compiler/geometry.mjs';
import { transformPath } from './scene-compiler/transform.mjs';

export const examples = [person,animal];
export function characterSvg(master,controls) {
  const { width,height } = master;
  const { parts } = createCharacter(master).pose(controls);
  const scale = d => d && transformPath(d,[8,0,0,8,0,0]);
  const shape = composeStill(parts.map(({ink,hide}) => ({ink:scale(ink),silhouette:scale(hide)})));
  const rings = flatten(shape,.05);
  const clean = crossings(rings).length ? toPath(union(rings),.1) : shape;
  let d = transformPath(clean,[.125,0,0,.125,0,0]);
  const final = flatten(d,.015);
  if (crossings(final).length) {
    // Keep tiny intersections in point space precise instead of refitting
    // another curve across a sharp overlap at the shoulder.
    d = union(final).map(r => `M${r.map(p => p.join(' ')).join('L')}Z`).join(' ');
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><g id="ink" fill="currentColor"><path fill-rule="evenodd" d="${d}"/></g></svg>\n`;
}
if (import.meta.main) {
  const out = process.argv[2] ?? '.local/characters';
  await mkdir(out,{recursive:true});
  const cells = [];
  for (const master of examples) for (const [name,pose] of Object.entries(master.poses)) {
    const svg = characterSvg(master,pose);
    await writeFile(join(out,`${master.name}-${name}.svg`),svg);
    const input = await sharp(Buffer.from(svg),{density:144}).png().toBuffer();
    cells.push({ input, left:cells.length%4*440,top:Math.floor(cells.length/4)*330 });
  }
  await sharp({ create:{ width:1760,height:1320,channels:3,background:'white' } }).composite(cells).png().toFile(join(out,'poses.png'));
}
