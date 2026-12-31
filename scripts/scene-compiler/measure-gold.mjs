/** Recompute directly from the seven traced GOLD vectors. Never reads draft art. */
import { readFileSync, writeFileSync } from 'node:fs';
import { harvest } from './harvest-strokes.mjs';
import { styleMeter } from './quality/style-meter.mjs';

const median = values => {
  const sorted = values.toSorted((a,b) => a-b), n = sorted.length;
  return n ? Number(((sorted[(n-1)>>1] + sorted[n>>1]) / 2).toFixed(4)) : null;
};
export function measureGold() {
  const root = new URL('../../styles/ink-illustration/', import.meta.url);
  const catalog = JSON.parse(readFileSync(new URL('catalog.json',root)));
  const masters = {};
  for (const [name, { file, sha256, strokes }] of Object.entries(harvest()).sort(([a],[b]) => catalog[a].id.localeCompare(catalog[b].id))) {
    const d = readFileSync(new URL(file, root),'utf8').match(/ d="([^"]+)"/)[1];
    const family = name.endsWith('-micro') ? 'micro-spot' : 'compact';
    const { p10,p50,p90,p98,widthChange } = styleMeter({d,family}).metrics;
    const slits = strokes.flatMap(s => s.slits);
    const balance = strokes.flatMap(s => s.edges.map(([l,r]) => Math.abs(l-r)/(l+r)));
    masters[catalog[name].id] = { name, sha256, family, p10, p50, p90, p98, widthChange,
      segments: strokes.length, medianLength: median(strokes.map(s => s.length)),
      medianImbalance: median(balance), slits: slits.length, medianSlitRatio: median(slits.map(s => s[3])) };
  }
  const fit = {};
  for (const family of ['compact','micro-spot']) {
    const sample = Object.values(masters).filter(m => m.family === family);
    const property = fn => median(sample.map(fn).filter(v => v != null));
    fit[family] = { load:property(m => m.p50), light:property(m => m.p10/m.p50),
      swell:property(m => m.p90/m.p50), drag:property(m => m.widthChange), slit:property(m => m.medianSlitRatio) };
  }
  return { units:'1448 × 1086 source units; paired edge widths with narrow slits closed',
    method:'Scan every 4 units. widthChange: upper quartile of fractional change over 40 units. Segments exclude junctions; imbalance = |L−R|/(L+R). Fit: median per family, not a distribution.',
    masters, fit };
}
if (import.meta.main) writeFileSync(new URL('data/gold-stroke-measurements.json', import.meta.url), JSON.stringify(measureGold(), null, 2)+'\n');
