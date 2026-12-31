/** Portable delivery from the same named master and motion file as motion:strip. */
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { parseArgs } from 'node:util';
import { gzipSync } from 'node:zlib';
import sharp from 'sharp';
import { loadFilm } from './motion-strip.mjs';
import { poseAt } from '../animation/engine/motion-player.mjs';
import { renderReferenceSvg } from './scene-compiler/exporters/reference.mjs';

function raster(source,width,height) {
  const svg = source.replace(/<svg\b[^>]*>/,tag=>tag.replace(/\s(?:width|height)="[^"]*"/g,'').slice(0,-1)+` width="${width}" height="${height}">`);
  return sharp(Buffer.from(svg)).ensureAlpha();
}

async function movie(path, frames, width, height, fps) {
  const encoder = spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgba',
    '-video_size',`${width}x${height}`,'-framerate',String(fps),'-i','pipe:0','-an','-c:v','qtrle','-pix_fmt','argb',path],
    {stdio:['pipe','ignore','inherit']});
  const ended = new Promise((resolve,reject) => {
    encoder.once('error',reject);
    encoder.once('close',code => code === 0 ? resolve() : reject(new Error(`Video encoder exited ${code}`)));
  });
  try { await Promise.all([ended,pipeline(Readable.from(frames),encoder.stdin)]); }
  finally { if (encoder.exitCode === null) encoder.kill(); }
}

export async function exportFilm(name,out,{ fps = 30,video = true } = {}) {
  if (!Number.isInteger(fps) || fps < 1 || fps > 120) throw new RangeError('Expected 1–120 whole frames per second');
  const {motion,still,width:delivery} = loadFilm(name);
  const width = delivery*3, height = Math.round(width*motion.height/motion.width);
  const payload = JSON.stringify(motion)+'\n';
  const frames = Math.max(2,Math.round(motion.durationMs*fps/1000));
  const ms = i => motion.durationMs*i/frames;
  const svgBytes = Buffer.byteLength(still), storyGzipBytes = gzipSync(payload).length;
  if (svgBytes >= 60000 || storyGzipBytes >= 40000) throw new Error(`Check delivery budgets: SVG ${svgBytes} B; motion ${storyGzipBytes} B gzipped`);
  const outlines = {width:motion.width,height:motion.height,parts:motion.parts.map(({tracks,...p})=>p)};
  const table = ['ms,part,a,b,c,d,tx,ty,opacity,draw,bend'];
  for (let i=0;i<=frames;i++) {
    const poses = poseAt(motion,ms(i));
    for (const [index,p] of motion.parts.entries()) {
      const pose = poses.get(p.id);
      table.push([ms(i),index,...pose.matrix,pose.opacity,pose.draw,pose.bend].map(n=>Number(n.toFixed(8))).join(','));
    }
  }
  await mkdir(out,{recursive:true});
  const save = (file,data) => writeFile(join(out,file),data);
  await Promise.all([save('still.svg',still),save('motion.json',payload),save('outlines.json',JSON.stringify(outlines)+'\n'),
    save('poses.csv',table.join('\n')+'\n'),raster(still,width,height).png().toFile(join(out,'still@3x.png'))]);
  if (video) {
    async function* render() {
      for (let i=0;i<frames;i++) {
        const source = !i || i===frames-1 ? still : renderReferenceSvg(motion,ms(i));
        yield await raster(source,width,height).raw().toBuffer();
      }
    }
    await movie(join(out,'story.mov'),render(),width,height,fps);
  }
  const report = { name,svgBytes,storyGzipBytes,width,height,fps,frames,video:video?'story.mov':null };
  await save('delivery.json',JSON.stringify(report,null,2)+'\n');
  return report;
}
if (import.meta.main) {
  const { values,positionals } = parseArgs({ allowPositionals:true, options:{out:{type:'string'},fps:{type:'string',default:'30'},'no-video':{type:'boolean'}} });
  if (positionals.length !== 1) throw new Error('Usage: npm run film:export -- <scene> [--out dir] [--fps n] [--no-video]');
  const [name] = positionals;
  console.log(await exportFilm(name,values.out ?? join('.local','exports',name),{ fps:Number(values.fps),video:!values['no-video'] }));
}
