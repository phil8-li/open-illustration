// Rebuild studies use no finished artwork except the reviewed grip cuts.
// Keep the originals and the answer key outside the anonymous review folder.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createBrush, hashSeed } from '../brush.mjs'
import { area, difference, flatten, intersection, toPath, union } from '../geometry.mjs'
import { composeStill, checkGeometry } from '../quality/geometry-check.mjs'
import { styleMeter } from '../quality/style-meter.mjs'
import { reviewPack } from '../quality/review-pack.mjs'
import note, { variants } from './add-note-micro.mjs'
import notifications, { variant as card } from './notifications.mjs'
import chats, { variant as bubbles } from './chats.mjs'

export function renderStudy({name,seed,family,parts},engine) {
  const brush = createBrush({engine,excludeScene:name})
  const texture=[], inkSources=[]
  const layers = Object.entries(parts).map(([id,part]) => {
    const shapes = (part.fills ?? []).map(d => flatten(d))
    texture.push(...(part.texture ?? []))
    for (const stroke of part.strokes ?? []) {
      const result = brush.stroke(stroke,{family,seed:hashSeed(seed,`${id}.${stroke.name}`)})
      shapes.push(result.ink)
      texture.push(...result.texture)
      inkSources.push(result.source)
    }
    return {id,depth:part.depth,accent:part.accent,silhouette:part.silhouette,ink:toPath(union(...shapes))}
  }).sort((a,b) => a.depth-b.depth)
  const d=composeStill(layers)
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1448" height="1086" viewBox="0 0 1448 1086"><g id="ink" fill="currentColor"><path fill-rule="evenodd" d="${d}"/></g></svg>`
  return {d,svg,texture,layers,inkSources}
}

export function overlap(original,generated,skip=[]) {
  const mask=union(...skip.map(d => flatten(d)))
  const [a,b]=[original,generated].map(d => difference(flatten(d,.1),mask))
  const ink = rings => rings.reduce((n,r)=>n+area(r),0)
  const shared=ink(intersection(a,b))
  return shared/(ink(a)+ink(b)-shared)
}

export function assess(scene,engine,reference) {
  const study=renderStudy(scene,engine)
  const {d,layers,texture}=study, {family,contacts,overlaps}=scene
  const style=styleMeter({d,family})
  const geometry=checkGeometry({d,family,layers,texture,contacts,overlaps})
  const cuts=Object.values(scene.parts).filter(p=>p.clip).map(p=>toPath([p.clip],0))
  const iou=reference && overlap(reference,d,cuts)
  const report={name:scene.name,engine,family,iou,style,geometry}
  return {study,report}
}

export function studies() {
  const root=new URL('../../../styles/ink-illustration/',import.meta.url)
  const catalog=JSON.parse(readFileSync(new URL('catalog.json',root)))
  const reviewed = name=>({
    name,source:'reviewed',family:name.endsWith('-micro')?'micro-spot':'compact',
    svg:readFileSync(new URL(catalog[name].src,root),'utf8'),
  })
  const gate=['add-note-micro','first-project-micro','notifications','chats','sign-in','artifacts'].map(reviewed)
  const micro=[...gate.slice(0,2),...['loading-micro','load-error-micro','offline-micro'].map(reviewed)]
  const compact=gate.slice(2)
  const day=[gate[0]], reports=[], redraws=[]
  for (const scene of [note(),notifications(),chats(),...variants.map(args=>note(args)),notifications(card),chats(bubbles)]) {
    const {name,family}=scene
    const original=gate.find(x=>x.name===name && x.source==='reviewed')
    const reference=original.svg.match(/ d="([^"]+)"/)[1]
    for (const engine of ['synthetic','harvested']) {
      const {study,report}=assess(scene,engine,reference)
      const index=reports.filter(r=>r.engine===engine && r.scene===name).length
      const label=index ? `${name}-${index}` : name
      const item={name:label,family,source:engine,svg:study.svg}
      reports.push({...report,name:label,scene:name})
      redraws.push(item)
      if (!index) gate.push(item)
      if (family==='micro-spot') day.push(item)
    }
  }
  // The extra micro references hide the count of submitted studies. They
  // are neither pressure calibration data nor part of the GOLD baseline.
  const packs={}
  for (const brush of ['harvested','synthetic']) {
    const items=redraws.filter(x=>x.source===brush)
    const notes=items.filter(x=>x.family==='micro-spot')
    packs[`micro-${brush}`]=[...micro,...notes.slice(0,5)]
    packs[`compact-${brush}`]=[...compact,...items.filter(x=>x.family==='compact')]
    if (brush==='harvested') packs['day1-add-note']=[...micro,...notes.slice(1)]
  }
  return {reports,gate,day,packs}
}

if (import.meta.main) {
  const [out,s='41']=process.argv.slice(2), seed=Number(s)
  if (!out || !Number.isSafeInteger(seed)) throw new TypeError('Usage: node scripts/scene-compiler/proofs/brush-gate.mjs output-dir [seed]')
  const {reports,packs}=studies()
  for (const report of reports) {
    const {name,engine,iou,style,geometry}=report
    console.log(`${name} ${engine}: IoU ${(iou*100).toFixed(2)}%, minimum gap ${geometry.minGap?.toFixed(2)}u`)
    if (!style.ok || !geometry.ok) throw new Error(JSON.stringify([...style.issues,...geometry.issues]))
  }
  for (const [name,items] of Object.entries(packs)) {
    await reviewPack({items,out:join(out,name),seed:hashSeed(seed,name)})
  }
  writeFileSync(join(out,'gate-measurements.json'),JSON.stringify(reports,null,2)+'\n')
}
