/** Cross-platform acceptance check. This is NOT the device frame-time test. */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import sharp from 'sharp';
import { poseAt } from '../animation/engine/motion-player.mjs';
import { loadFilm } from './motion-strip.mjs';
import { renderReferenceSvg } from './scene-compiler/exporters/reference.mjs';
import { launchChrome, VERIFY_WIDTH as width, VERIFY_HEIGHT as height, MAX_INK_ERROR } from './scene-compiler/exporters/verify-exports.mjs';

const source = fileURLToPath(new URL('../swift/OpenIllustration/Sources/',import.meta.url));
function compile(dir) {
  const files = readdirSync(join(source,'OpenIllustration')).filter(n => n.endsWith('.swift')).sort().map(n => join(source,'OpenIllustration',n));
  const swift = args => execFileSync('swiftc', args, {stdio:'inherit'});
  swift(['-O','-module-name','OpenIllustration','-emit-module','-emit-library','-static','-emit-module-path',join(dir,'OpenIllustration.swiftmodule'),...files,'-o',join(dir,'libOpenIllustration.a')]);
  if (process.platform === 'linux') {
    const testSource = resolve(source,'../Tests/OpenIllustrationTests/StoryTests.swift');
    const tests = [...readFileSync(testSource,'utf8').matchAll(/func (test\w+)\(\)/g)].map(([,name]) => `("${name}",StoryTests.${name})`);
    if (!tests.length) throw new Error('No native tests found');
    writeFileSync(join(dir,'main.swift'),`import XCTest\nXCTMain([testCase([${tests.join(',') }])])\n`);
    swift(['-I',dir,'-L',dir,'-lOpenIllustration',testSource,join(dir,'main.swift'),'-o',join(dir,'NativeTests')]);
    execFileSync(join(dir,'NativeTests'),[],{stdio:'inherit'});
  }
  swift(['-O','-I',dir,'-L',dir,'-lOpenIllustration',join(source,'StorySample/main.swift'),'-o',join(dir,'StorySample')]);
}

// Test actual painted frames rather than accepting a pose stream on faith.
// Each native sample must independently reproduce the reference alpha AND
// the moving parts. A frozen image, entrance-only or global shift must fail.
export function inkError(expected, actual) {
  if (expected.length !== actual.length) throw new Error('Mismatched canvas sizes');
  let ink = 0, diff = 0;
  for (let i=0; i<actual.length; i++) { ink += expected[i]; diff += Math.abs(actual[i]-expected[i]); }
  if (!ink) throw new Error('No ink in the reference');
  return diff/ink;
}

export function checkNativeFrames(ref, frames) {
  const errors = frames.map((pixels,i) => inkError(ref[i],pixels));
  if (errors.some(v => v > MAX_INK_ERROR)) throw new Error(`Native ink differs by more than 1.5%: ${errors.map(x=>x.toFixed(5))}`);
  if (!frames[0].equals(frames.at(-1))) throw new Error('Open native seam');
  if (frames.every(frame => frame.equals(frames[0]))) throw new Error('Still only: play the layered film');
  return errors;
}

async function compare(name, out, bin, chrome) {
  const {motion,still} = loadFilm(name);
  const dest = join(out,name); mkdirSync(dest,{recursive:true});
  const json = join(dest,'motion.json'), svg = join(dest,'still.svg');
  writeFileSync(json,JSON.stringify(motion)); writeFileSync(svg,still);
  execFileSync(bin,[json,svg,dest,String(width),String(height)],{stdio:'inherit'});
  const ref = [], frames = [], web = [];
  if (chrome) await chrome.evalJs(`(async () => {
    const { playMotion } = await import('/animation/engine/motion-player.mjs');
    const host = document.getElementById('host');
    host.innerHTML = ${JSON.stringify(still)};
    const svg = host.firstElementChild, base = svg.querySelector('#ink') ?? svg.firstElementChild;
    const defs = document.createElementNS('http://www.w3.org/2000/svg','defs');
    svg.prepend(defs);
    playMotion({svg,defs,layers:{base}}, {tween({onUpdate}){window.seek = onUpdate;}}, ${JSON.stringify(motion)});
  })()`);
  let maxMatrixError = 0, maxTrackError = 0;
  for (let i=0; i<=4; i++) {
    const ms = motion.durationMs*i/4;
    const frame = i === 0 || i === 4 ? still : renderReferenceSvg(motion,ms);
    const source = frame.replace(/<svg\b[^>]*>/,tag=>tag.replace(/\s(?:width|height)="[^"]*"/g,'').slice(0,-1)+` width="${width}" height="${height}">`);
    const expected = await sharp(Buffer.from(source)).ensureAlpha().extractChannel('alpha').raw().toBuffer();
    const actual = readFileSync(join(dest,`${i}.alpha`));
    ref.push(expected); frames.push(actual);
    if (chrome) {
      await chrome.evalJs(`window.seek(${i/4},${ms})`);
      web.push(Buffer.from(await chrome.captureAlpha()));
    }
    const swift = JSON.parse(readFileSync(join(dest,`${i}.json`)));
    for (const [id,pose] of poseAt(motion,ms)) {
      const native = swift[id];
      for (const [j,v] of pose.matrix.entries()) maxMatrixError = Math.max(maxMatrixError,Math.abs(native.matrix[j]-v));
      for (const key of ['bend','draw','opacity']) maxTrackError = Math.max(maxTrackError,Math.abs(native[key]-pose[key]));
    }
    await sharp(actual,{raw:{width,height,channels:1}}).negate().png().toFile(join(dest,`${i}.png`));
  }
  if (!(maxMatrixError < .01 && maxTrackError < .0001)) throw new Error('Pose mismatch');
  const errors = checkNativeFrames(ref,frames);
  const browserErrors = chrome ? checkNativeFrames(web,frames) : undefined;
  return {name,errors,browserErrors,maxMatrixError,maxTrackError};
}

if (import.meta.main) {
  const {positionals,values:{out,browser}} = parseArgs({allowPositionals:true,options:{out:{type:'string',default:'.local/native'},browser:{type:'boolean'}}});
  const names = positionals.length ? positionals : ['quiet-search','quiet-all-done','search','missing-page','all-done','invite-micro','add-link-micro'];
  const build = mkdtempSync(join(tmpdir(),'ink-native-'));
  let chrome;
  try {
    compile(build);
    if (browser) chrome = await launchChrome();
    const rows = [];
    for (const name of names) {
      const row = await compare(name,resolve(out),join(build,'StorySample'),chrome);
      if (chrome) console.log(`${name} / browser`,row.browserErrors.map(x => `${(x*100).toFixed(3)}%`).join(' '));
      console.log(name,row.errors.map(x => `${(x*100).toFixed(3)}%`).join(' '));
      rows.push(row);
    }
    writeFileSync(join(out,'parity.json'),JSON.stringify({width,height,rows},null,2)+'\n');
  } finally { await chrome?.close(); rmSync(build,{recursive:true,force:true}); }
}
