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

const CODECS = {
  mov: ['-c:v','qtrle','-pix_fmt','argb'],
  webm: ['-c:v','libvpx-vp9','-pix_fmt','yuva420p','-auto-alt-ref','0','-b:v','0','-crf','30','-deadline','realtime'],
};

async function movie(path, frames, width, height, fps, format = 'mov') {
  const codec = CODECS[format];
  if (!codec) throw new RangeError(`Unknown video format "${format}" (use mov or webm)`);
  const encoder = spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgba',
    '-video_size',`${width}x${height}`,'-framerate',String(fps),'-i','pipe:0','-an',...codec,path],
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
  const formats = video === false ? [] : video === true || video === 'mov' ? ['mov'] : video === 'webm' ? ['webm'] : video === 'both' ? ['mov','webm'] : null;
  if (!formats) throw new RangeError(`Unknown video option "${video}" (use mov, webm, both, or false)`);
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
  const videos = [];
  if (formats.length) {
    const rawFrames = [];
    for (let i=0;i<frames;i++) {
      const source = !i || i===frames-1 ? still : renderReferenceSvg(motion,ms(i));
      rawFrames.push(await raster(source,width,height).raw().toBuffer());
    }
    for (const fmt of formats) {
      const file = `story.${fmt}`;
      await movie(join(out,file),rawFrames,width,height,fps,fmt);
      videos.push(file);
    }
  }
  const report = { name,svgBytes,storyGzipBytes,width,height,fps,frames,video:videos.length<=1?(videos[0]??null):videos };
  await save('delivery.json',JSON.stringify(report,null,2)+'\n');
  return report;
}
if (import.meta.main) {
  const { values,positionals } = parseArgs({ allowPositionals:true, options:{out:{type:'string'},fps:{type:'string',default:'30'},video:{type:'string',default:'mov'},'no-video':{type:'boolean'}} });
  if (positionals.length !== 1) throw new Error('Usage: npm run film:export -- <scene> [--out dir] [--fps n] [--video mov|webm|both] [--no-video]');
  const [name] = positionals;
  console.log(await exportFilm(name,values.out ?? join('.local','exports',name),{ fps:Number(values.fps),video:values['no-video']?false:values.video }));
}
