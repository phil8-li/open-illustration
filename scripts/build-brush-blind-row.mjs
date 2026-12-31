/** Give judges only blind/*.png. Keep answer-key.json outside that folder until both have voted. */
import { randomInt } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import sharp from 'sharp';
import { prng } from './scene-compiler/brush.mjs';
import { compile, toSvg } from './scene-compiler/compiler.mjs';
import { renderStudy } from './scene-compiler/proofs/brush-gate.mjs';
import chats from './scene-compiler/proofs/chats.mjs';
import notice from './scene-compiler/proofs/notifications.mjs';
import note from './scene-compiler/proofs/add-note-micro.mjs';

const style = new URL('../styles/ink-illustration/', import.meta.url);
const text = file => readFile(new URL(file,style),'utf8');
const familyOf = name => name.endsWith('-micro') ? 'micro-spot' : 'compact';
export async function blindItems(seed) {
  const catalog = JSON.parse(await text('catalog.json'));
  const items = [];
  for (const name of ['artifacts','sign-in','chats','notifications','first-project-micro','add-note-micro']) {
    items.push({ source:'GOLD', name, family:familyOf(name), svg:await text(catalog[name].src) });
  }
  // These are pressure studies. As with the existing brush gate, hands are
  // reviewed grip cuts; not every part in a compiled picture is a stroke.
  for (const scene of [chats(), notice(), note()]) {
    items.push({ source:'gesture', name:scene.name, family:scene.family, svg:renderStudy(scene,'gesture').svg });
  }
  for (const name of ['search','missing-page','invite-micro']) {
    const program = (await import(new URL(`scenes/${name}.mjs`,style))).default();
    const { still, family } = compile(program, { engine:'gesture' });
    items.push({ source:'gesture', name, family, svg:toSvg(still) });
  }
  const random = prng(seed);
  for (let i=items.length-1; i>0; i--) {
    const j = Math.floor(random()*(i+1));
    [items[i],items[j]] = [items[j],items[i]];
  }
  return items.map((item,i) => ({ ...item, id:i+1 }));
}

async function sheet(items, scale) {
  const w = 224*scale, h = 168*scale, gutter = 6*scale;
  const cells = await Promise.all(items.map(async ({ svg, family },i) => {
    const width = (family === 'compact' ? 224 : 64)*scale, height = width*.75;
    // Same rasterizer and polarity; no filenames, captions or metadata. Read
    // left to right and then top to bottom. Do not enlarge micro spots to fit.
    const source = svg.replace(/<svg\b[^>]*>/, `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 1448 1086">`);
    const input = await sharp(Buffer.from(source)).png().toBuffer();
    return { input, left:(i%4)*(w+gutter)+(w-width)/2, top:Math.floor(i/4)*(h+gutter)+(h-height)/2 };
  }));
  return sharp({ create:{ width:4*w+3*gutter, height:3*h+2*gutter, channels:3, background:'white' } })
    .composite(cells).png().toBuffer();
}

export async function blindRow(out, seed = randomInt(2**32)) {
  if (!Number.isInteger(seed) || seed < 0 || seed >= 2**32) throw new RangeError('Use an unsigned 32-bit seed');
  await mkdir(out,{recursive:true});
  if ((await readdir(out)).length) throw new Error('Use an empty output directory so old answers cannot leak');
  const items = await blindItems(seed);
  await mkdir(join(out,'blind'));
  for (const scale of [1,3]) await writeFile(join(out,'blind',`row-${scale}x.png`), await sheet(items,scale));
  const answers = items.map(({ id, name, source, family }) => ({ id, name, source, family }));
  await writeFile(join(out,'answer-key.json'), JSON.stringify({ seed, answers },null,2)+'\n');
}
if (import.meta.main) {
  const { values:{ out, seed } } = parseArgs({options:{ out:{type:'string',default:'.local/brush-row'}, seed:{type:'string'} }});
  await blindRow(out,seed === undefined ? undefined : Number(seed));
  console.log(`Share only ${join(out,'blind')}. Number the cells 1–12 in reading order.`);
}
