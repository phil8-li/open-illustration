/** Render the actual layered film, inclusive of its two master-still endpoints. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import sharp from 'sharp';
import { renderReferenceSvg } from './scene-compiler/exporters/reference.mjs';
import { assertValidMotion } from './scene-compiler/exporters/motion-schema.mjs';

const styles = new URL('../styles/', import.meta.url);
const text = name => readFileSync(new URL(name, styles), 'utf8');
export function loadFilm(name) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)) throw new Error('Expected a kebab-case scene name');
  const set = ['quiet-ink', 'ink-illustration'].find(s => existsSync(new URL(`${s}/motion/${name}.json`, styles)));
  if (!set) throw new Error(`No layered film named ${name}`);
  const motion = assertValidMotion(JSON.parse(text(`${set}/motion/${name}.json`)));
  const path = set === 'ink-illustration' ? JSON.parse(text(`${set}/catalog.json`))[name].src
    : ['page','sheet','card','remakes'].map(kind => `${kind}/${name}.svg`).find(p => existsSync(new URL(`${set}/${p}`, styles)));
  if (!path) throw new Error(`No still found for ${name}`);
  const still = text(`${set}/${path}`);
  const width = set === 'ink-illustration' ? (motion.format === 'micro-spot' ? 64 : 224) : path.startsWith('sheet/') ? 176 : 220;
  return { motion, still, width };
}

export async function motionStrip(name, out) {
  const { motion, still, width } = loadFilm(name);
  const height = Math.round(width * motion.height / motion.width);
  const frames = [], images = [];
  for (let index = 0; index < 24; index++) {
    const ms = Math.round(index * motion.durationMs / 23);
    const delta = index ? ms - frames.at(-1).ms : 0;
    frames.push({ index, ms, delta });
    const source = index === 0 || index === 23 ? still : renderReferenceSvg(motion, ms);
    const svg = source.replace(/<svg\b[^>]*>/, tag => tag.replace(/\s(?:width|height)="[^"]*"/g, '').slice(0,-1) + ` width="${width}" height="${height}">`);
    const input = await sharp(Buffer.from(svg)).png().toBuffer();
    images.push({ input, left: (index % 6)*(width+1), top: Math.floor(index/6)*(height+1) });
  }
  mkdirSync(out, { recursive:true });
  const stem = join(out, name);
  await sharp({ create: { width:6*width+5, height:4*height+3, channels:3, background:'white' } })
    .composite(images).png().toFile(`${stem}.png`);
  writeFileSync(`${stem}.json`, JSON.stringify({ name, width, height, frames }, null, 2) + '\n');
  return stem;
}

if (import.meta.main) {
  const { values:{ out }, positionals } = parseArgs({ allowPositionals:true, options:{ out:{ type:'string', default:'.local/strips' } } });
  if (positionals.length !== 1) throw new Error('Usage: npm run motion:strip -- <scene> [--out directory]');
  const stem = await motionStrip(positionals[0], out);
  console.log(`24 frames: ${stem}.png, ${stem}.json`);
}
