#!/usr/bin/env node
// Package G: Icon match checker.
//
// Compares a picture against its paired interface icon and/or recipe.icons.pairs
// metadata on what must agree: silhouette, side of tail or tab, and number of
// repeated marks (e.g. dots inside a speech bubble or short interior bars).
//
// Usage:
//   npm run set:icons -- quiet-ink --icons /path/to/icons/svg
//   node scripts/set/check-icon-match.mjs --file pic.svg --icon-file icon.svg [--checks tailSide,repeatedMarks] [--json]
//   node scripts/set/check-icon-match.mjs --file pic.svg --tail-side left --repeated-marks 3 [--json]
//
// Options:
//   --icons <dir>           Folder of SVG icons (<dir>/<slug>.svg or <dir>/svg/<slug>.svg)
//   --recipe <path>         Explicit recipe.json path
//   --scan                  Scan page/, sheet/, spot/ directly even when catalog.json exists
//   --file <svg>            Check a single picture SVG directly
//   --icon-file <svg>       Paired icon SVG for --file
//   --checks <list>         Comma-separated traits to enforce: silhouette,tailSide,tabSide,repeatedMarks
//   --tail-side <side>      Expected tail side (left|right|none) override
//   --tab-side <side>       Expected tab side (left|right|top|none) override
//   --repeated-marks <n>    Expected repeated interior mark count override
//   --silhouette <name>     Expected silhouette label override
//   --json                  Emit machine-readable JSON output

import { existsSync, readFileSync } from "node:fs";
import { basename, extname, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import {
  discoverPictures,
  getSharp,
  loadIconPairs,
  loadRecipe,
  resolveIconFile,
  resolveRecipePath,
  resolveSetDir,
} from "./check-set.mjs";

const RASTER_SIZE = 160;
const ASYM_THRESHOLD = 0.14;

function prepareSvg(svgText, width, height) {
  let out = svgText.replace(/<\?xml[\s\S]*?\?>/gi, "").replace(/\bcurrentColor\b/gi, "#000000");
  out = out.replace(/<svg\b([^>]*)>/i, (_, attrs) => {
    const cleaned = attrs
      .replace(/(?<=^|\s)width\s*=\s*["'][^"']*["']/gi, "")
      .replace(/(?<=^|\s)height\s*=\s*["'][^"']*["']/gi, "")
      .trim();
    return `<svg width="${width}" height="${height}"${cleaned ? " " + cleaned : ""}>`;
  });
  return Buffer.from(out, "utf8");
}

function parseAspect(svgText) {
  const m = svgText.match(/\bviewBox\s*=\s*["']([^"']+)["']/i);
  if (m) {
    const p = m[1].trim().split(/[\s,]+/).map(Number);
    if (p.length === 4 && p[2] > 0 && p[3] > 0) return p[2] / p[3];
  }
  return 1;
}

function connectedComponents(ink, W, H) {
  const labels = new Int32Array(W * H);
  const q = new Int32Array(W * H);
  const comps = [];
  let next = 0;
  for (let i = 0; i < W * H; i += 1) {
    if (!ink[i] || labels[i]) continue;
    const L = ++next;
    let h = 0;
    let t = 0;
    q[t++] = i;
    labels[i] = L;
    let area = 0;
    let x0 = W;
    let x1 = 0;
    let y0 = H;
    let y1 = 0;
    let sx = 0;
    let sy = 0;
    while (h < t) {
      const cur = q[h++];
      area += 1;
      const x = cur % W;
      const y = (cur / W) | 0;
      sx += x + 0.5;
      sy += y + 0.5;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      for (let dy = -1; dy <= 1; dy += 1) {
        const ny = y + dy;
        if (ny < 0 || ny >= H) continue;
        const row = ny * W;
        for (let dx = -1; dx <= 1; dx += 1) {
          if (!dx && !dy) continue;
          const nx = x + dx;
          if (nx < 0 || nx >= W) continue;
          const ni = row + nx;
          if (ink[ni] && !labels[ni]) {
            labels[ni] = L;
            q[t++] = ni;
          }
        }
      }
    }
    const w = x1 - x0 + 1;
    const hh = y1 - y0 + 1;
    comps.push({ label: L, area, x0, x1, y0, y1, w, h: hh, cx: sx / area, cy: sy / area, fill: area / (w * hh) });
  }
  return comps;
}

/**
 * Measure geometric icon-match traits directly from an SVG's rendered pixels.
 * Returns aspectClass, tailSide, tabSide, repeatedDots, repeatedLines, and repeatedMarks.
 */
export async function measureSvgTraits(svgText) {
  const sharp = getSharp();
  const aspect = parseAspect(svgText);
  const W = aspect >= 1 ? RASTER_SIZE : Math.max(32, Math.round(RASTER_SIZE * aspect));
  const H = aspect >= 1 ? Math.max(32, Math.round(RASTER_SIZE / aspect)) : RASTER_SIZE;
  const buf = prepareSvg(svgText, W, H);
  const { data } = await sharp(buf, { density: 72, limitInputPixels: false })
    .resize(W, H, { fit: "fill" })
    .ensureAlpha()
    .extractChannel(3)
    .raw()
    .toBuffer({ resolveWithObject: true });

  const ink = new Uint8Array(W * H);
  let x0 = W;
  let x1 = -1;
  let y0 = H;
  let y1 = -1;
  let totalInk = 0;
  for (let y = 0; y < H; y += 1) {
    const row = y * W;
    for (let x = 0; x < W; x += 1) {
      if (data[row + x] >= 96) {
        ink[row + x] = 1;
        totalInk += 1;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (totalInk === 0) {
    return { empty: true, aspect: 1, aspectClass: "square", tailSide: "none", tabSide: "none", repeatedDots: 0, repeatedLines: 0, repeatedMarks: 0 };
  }

  const bw = x1 - x0 + 1;
  const bh = y1 - y0 + 1;
  const inkAspect = bw / bh;
  const aspectClass = inkAspect > 1.25 ? "wide" : inkAspect < 0.8 ? "tall" : "square";

  // Find connected components first so tail/tab asymmetry is measured strictly on the
  // primary enclosing component (not a second object like a pencil or plane beside it).
  const comps = connectedComponents(ink, W, H);
  const bboxArea = bw * bh;
  const minSpeck = Math.max(4, Math.floor(bboxArea * 0.0005));
  const realComps = comps.filter((c) => c.area >= minSpeck);
  realComps.sort((a, b) => b.w * b.h - a.w * a.h || b.area - a.area);
  const outer = realComps[0] ?? { label: 0, x0, x1, y0, y1, w: bw, h: bh, area: totalInk };

  // Build label lookup so we only accumulate pixels belonging to `outer` (ignoring external props).
  const labelMap = new Int32Array(W * H);
  if (outer.label) {
    const q = new Int32Array(W * H);
    let seed = -1;
    for (let y = outer.y0; y <= outer.y1 && seed === -1; y += 1) {
      const row = y * W;
      for (let x = outer.x0; x <= outer.x1; x += 1) {
        if (!ink[row + x]) continue;
        // Verify this pixel belongs to the outer component by quick flood check of its area.
        const visited = [];
        let h = 0;
        let t = 0;
        const start = row + x;
        q[t++] = start;
        labelMap[start] = -1;
        while (h < t) {
          const cur = q[h++];
          visited.push(cur);
          const cx = cur % W;
          const cy = (cur / W) | 0;
          for (let dy = -1; dy <= 1; dy += 1) {
            const ny = cy + dy;
            if (ny < 0 || ny >= H) continue;
            const nr = ny * W;
            for (let dx = -1; dx <= 1; dx += 1) {
              if (!dx && !dy) continue;
              const nx = cx + dx;
              if (nx < 0 || nx >= W) continue;
              const ni = nr + nx;
              if (ink[ni] && labelMap[ni] === 0) {
                labelMap[ni] = -1;
                q[t++] = ni;
              }
            }
          }
        }
        if (visited.length === outer.area) {
          for (const v of visited) labelMap[v] = outer.label;
          seed = start;
          break;
        }
      }
    }
  }
  const isOuter = (idx) => (outer.label ? labelMap[idx] === outer.label : ink[idx] === 1);

  const obw = outer.w;
  const obh = outer.h;
  const midX = (outer.x0 + outer.x1) / 2;
  const leftCut = outer.x0 + obw * 0.42;
  const rightCut = outer.x1 - obw * 0.42;

  // Detect any substantial separate external object sitting outside `outer`'s bbox.
  const externalComps = realComps.slice(1).filter((c) => {
    const inside =
      c.x0 >= outer.x0 - obw * 0.05 &&
      c.x1 <= outer.x1 + obw * 0.05 &&
      c.y0 >= outer.y0 - obh * 0.05 &&
      c.y1 <= outer.y1 + obh * 0.05;
    return !inside && c.area >= outer.area * 0.15;
  });

  // 1. Tail side (bottom corner/protrusion asymmetry on the primary component only).
  const botCut = outer.y1 - Math.max(3, Math.floor(obh * 0.22));
  let bl = 0;
  let br = 0;
  for (let y = botCut; y <= outer.y1; y += 1) {
    const wy = (y - botCut + 1) / (outer.y1 - botCut + 1);
    const wy2 = wy * wy;
    const row = y * W;
    for (let x = outer.x0; x <= outer.x1; x += 1) {
      if (!isOuter(row + x)) continue;
      if (x <= leftCut) bl += wy2 * ((midX - x) / (obw / 2));
      else if (x >= rightCut) br += wy2 * ((x - midX) / (obw / 2));
    }
  }
  const tailAsym = bl + br > 0 ? (br - bl) / (bl + br) : 0;
  const hasBottomExternal = externalComps.some((c) => c.y1 >= botCut - obh * 0.1);
  const tailSide =
    tailAsym < -ASYM_THRESHOLD
      ? "left"
      : tailAsym > ASYM_THRESHOLD
        ? "right"
        : hasBottomExternal
          ? "cant-tell"
          : "none";

  // 2. Tab side (top corner/protrusion asymmetry on the primary component only).
  const topCut = outer.y0 + Math.max(3, Math.floor(obh * 0.22));
  let tl = 0;
  let tr = 0;
  for (let y = outer.y0; y <= topCut; y += 1) {
    const wy = (topCut - y + 1) / (topCut - outer.y0 + 1);
    const wy2 = wy * wy;
    const row = y * W;
    for (let x = outer.x0; x <= outer.x1; x += 1) {
      if (!isOuter(row + x)) continue;
      if (x <= leftCut) tl += wy2 * ((midX - x) / (obw / 2));
      else if (x >= rightCut) tr += wy2 * ((x - midX) / (obw / 2));
    }
  }
  const tabAsym = tl + tr > 0 ? (tr - tl) / (tl + tr) : 0;
  const hasTopExternal = externalComps.some((c) => c.y0 <= topCut + obh * 0.1);
  const tabSide =
    tabAsym < -ASYM_THRESHOLD
      ? "left"
      : tabAsym > ASYM_THRESHOLD
        ? "right"
        : hasTopExternal
          ? "cant-tell"
          : "none";

  // 3. Repeated interior marks (dots and short horizontal bars inside the primary enclosing shape).
  let repeatedDots = 0;
  let repeatedLines = 0;
  if (outer && realComps.length >= 2) {
    const inner = realComps.slice(1).filter((c) => {
      const marginX = outer.w * 0.04;
      const marginY = outer.h * 0.04;
      return (
        c.x0 >= outer.x0 + marginX &&
        c.x1 <= outer.x1 - marginX &&
        c.y0 >= outer.y0 + marginY &&
        c.y1 <= outer.y1 - marginY
      );
    });

    const dots = inner.filter((c) => {
      const r = c.w / c.h;
      const share = c.area / (outer.w * outer.h);
      return r >= 0.45 && r <= 2.2 && c.fill >= 0.4 && share <= 0.08 && Math.max(c.w, c.h) <= Math.min(outer.w, outer.h) * 0.35;
    });
    // Group similar-size dots that lie roughly on the same row (e.g. speech bubble ellipsis).
    if (dots.length > 0) {
      dots.sort((a, b) => a.cy - b.cy || a.cx - b.cx);
      let bestRow = 0;
      for (const seed of dots) {
        const tolY = Math.max(6, seed.h * 1.4, outer.h * 0.14);
        const rowGroup = dots.filter(
          (d) =>
            Math.abs(d.cy - seed.cy) <= tolY &&
            Math.max(d.area, seed.area) / Math.max(1, Math.min(d.area, seed.area)) <= 3.5
        );
        if (rowGroup.length > bestRow) bestRow = rowGroup.length;
      }
      repeatedDots = bestRow;
    }

    const lines = inner.filter((c) => {
      const r = c.w / c.h;
      return r >= 2.2 && c.h <= outer.h * 0.25 && c.w >= outer.w * 0.12;
    });
    if (lines.length > 0) {
      lines.sort((a, b) => a.cy - b.cy);
      // Count stacked horizontal lines of similar thickness.
      let bestStack = 0;
      for (const seed of lines) {
        const group = lines.filter((l) => Math.max(l.h, seed.h) / Math.max(1, Math.min(l.h, seed.h)) <= 2.5);
        if (group.length > bestStack) bestStack = group.length;
      }
      repeatedLines = bestStack;
    }
  }

  // Prefer dots if present (or if multiple dots), otherwise lines.
  const repeatedMarks = repeatedDots > 0 ? repeatedDots : repeatedLines;

  return {
    empty: false,
    aspect: Math.round(inkAspect * 100) / 100,
    aspectClass,
    tailSide,
    tailAsym: Math.round(tailAsym * 100) / 100,
    tabSide,
    tabAsym: Math.round(tabAsym * 100) / 100,
    repeatedDots,
    repeatedLines,
    repeatedMarks,
    components: realComps.length,
    externalProps: externalComps.length,
  };
}

export async function checkIconMatch({
  pictureSvg,
  iconSvg = null,
  expected = {},
  pictureLabel = "picture",
  iconLabel = "icon",
} = {}) {
  const pic = await measureSvgTraits(pictureSvg);
  const ico = iconSvg ? await measureSvgTraits(iconSvg) : null;

  const activeChecks = new Set(expected.checks ?? []);
  if (expected.tailSide !== undefined) activeChecks.add("tailSide");
  if (expected.tabSide !== undefined) activeChecks.add("tabSide");
  if (expected.repeatedMarks !== undefined) activeChecks.add("repeatedMarks");
  if (expected.silhouette !== undefined && ico) activeChecks.add("silhouette");
  if (activeChecks.size === 0 && ico) {
    if (ico.tailSide === "left" || ico.tailSide === "right") activeChecks.add("tailSide");
    if (ico.tabSide === "left" || ico.tabSide === "right") activeChecks.add("tabSide");
    if (ico.repeatedMarks > 0) activeChecks.add("repeatedMarks");
  }

  const findings = [];
  const checklist = [];
  const eyeChecks = [];

  if (activeChecks.has("tailSide")) {
    const targetTail = expected.tailSide ?? ico?.tailSide ?? null;
    if (targetTail === "cant-tell") {
      eyeChecks.push({
        trait: "tailSide",
        expected: "cant-tell",
        actual: pic.tailSide,
        reason: `Could not isolate tail side on ${iconLabel}; verify by eye.`,
      });
    } else if (targetTail) {
      if (pic.tailSide === "cant-tell") {
        eyeChecks.push({
          trait: "tailSide",
          expected: targetTail,
          actual: "cant-tell",
          reason: `Could not isolate tail side (asym ${pic.tailAsym}, ${pic.externalProps} external prop(s)); verify by eye or pass isolated subject part.`,
        });
      } else {
        checklist.push({ trait: "tailSide", expected: targetTail, actual: pic.tailSide, source: "pixels" });
        if (pic.tailSide !== targetTail) {
          findings.push({
            code: "ICON_TAIL_SIDE",
            trait: "tailSide",
            message: `${pictureLabel} tail is on the ${pic.tailSide} side (asym ${pic.tailAsym}), expected ${targetTail} to match ${iconLabel}.`,
            fix: `Flip or redraw the tail on the ${targetTail} side so ${pictureLabel} agrees with ${iconLabel}.`,
            expected: targetTail,
            actual: pic.tailSide,
          });
        }
      }
    }
  }

  if (activeChecks.has("tabSide")) {
    const targetTab = expected.tabSide ?? ico?.tabSide ?? null;
    if (targetTab === "cant-tell") {
      eyeChecks.push({
        trait: "tabSide",
        expected: "cant-tell",
        actual: pic.tabSide,
        reason: `Could not isolate tab side on ${iconLabel}; verify by eye.`,
      });
    } else if (targetTab && targetTab !== "top") {
      if (pic.tabSide === "cant-tell") {
        eyeChecks.push({
          trait: "tabSide",
          expected: targetTab,
          actual: "cant-tell",
          reason: `Could not isolate tab side (asym ${pic.tabAsym}, ${pic.externalProps} external prop(s)); verify by eye or pass isolated subject part.`,
        });
      } else {
        checklist.push({ trait: "tabSide", expected: targetTab, actual: pic.tabSide, source: "pixels" });
        if (pic.tabSide !== targetTab) {
          findings.push({
            code: "ICON_TAB_SIDE",
            trait: "tabSide",
            message: `${pictureLabel} tab is on the ${pic.tabSide} side (asym ${pic.tabAsym}), expected ${targetTab} to match ${iconLabel}.`,
            fix: `Move the tab to the ${targetTab} side so ${pictureLabel} agrees with ${iconLabel}.`,
            expected: targetTab,
            actual: pic.tabSide,
          });
        }
      }
    }
  }

  if (activeChecks.has("repeatedMarks")) {
    const targetMarks = expected.repeatedMarks !== undefined ? expected.repeatedMarks : ico?.repeatedMarks ?? null;
    if (targetMarks !== null) {
      const actualMarks =
        ico && ico.repeatedDots > 0 && ico.repeatedLines === 0
          ? pic.repeatedDots
          : ico && ico.repeatedLines > 0 && ico.repeatedDots === 0
            ? pic.repeatedLines
            : pic.repeatedMarks;
      checklist.push({ trait: "repeatedMarks", expected: targetMarks, actual: actualMarks, source: "pixels" });
      if (actualMarks !== targetMarks) {
        const diff = targetMarks - actualMarks;
        const action = diff > 0 ? `Add ${diff}` : `Remove ${Math.abs(diff)}`;
        findings.push({
          code: "ICON_REPEATED_MARKS",
          trait: "repeatedMarks",
          message: `${pictureLabel} has ${actualMarks} repeated interior mark(s), expected ${targetMarks} to match ${iconLabel}.`,
          fix: `${action} repeated mark(s) (dots or lines) inside ${pictureLabel} so the count (${targetMarks}) matches ${iconLabel}.`,
          expected: targetMarks,
          actual: actualMarks,
        });
      }
    }
  }

  // G2: semantic silhouette cannot be proved by bounding-box proportions alone.
  // Keep it out of the automated pass count unless explicit actualSilhouette metadata disagrees.
  if (activeChecks.has("silhouette") || expected.silhouette) {
    const targetLabel = expected.silhouette ?? (ico ? `${ico.aspectClass} (${ico.aspect})` : null);
    if (expected.actualSilhouette && expected.silhouette) {
      checklist.push({ trait: "silhouette", expected: expected.silhouette, actual: expected.actualSilhouette, source: "metadata" });
      if (expected.actualSilhouette !== expected.silhouette) {
        findings.push({
          code: "ICON_SILHOUETTE",
          trait: "silhouette",
          message: `${pictureLabel} declares silhouette "${expected.actualSilhouette}", expected "${expected.silhouette}".`,
          fix: `Align the primary silhouette of ${pictureLabel} with "${expected.silhouette}" or update its paired icon.`,
          expected: expected.silhouette,
          actual: expected.actualSilhouette,
        });
      }
    } else if (targetLabel) {
      eyeChecks.push({
        trait: "silhouette",
        expected: targetLabel,
        actual: `${pic.aspectClass} (${pic.aspect})`,
        reason: "Shape is not compared from pixels alone; verify silhouette by eye.",
      });
    }
  }

  const automatedCount = checklist.length;
  return {
    ok: findings.length === 0,
    status: findings.length > 0 ? "miss" : automatedCount === 0 ? "check-by-eye" : "ok",
    automatedChecks: automatedCount,
    picture: pic,
    icon: ico,
    checklist,
    eyeChecks,
    findings,
  };
}

export async function checkSetIcons(setInput, { iconsDir = null, recipePath = null, scan = false } = {}) {
  const setDir = resolveSetDir(setInput);
  if (!existsSync(setDir)) throw new Error(`Set directory does not exist: ${setInput}`);
  const resolvedRecipe = resolveRecipePath(setDir, recipePath);
  const recipe = loadRecipe(resolvedRecipe);
  const pairs = loadIconPairs(setDir, recipe);
  const { source, items } = discoverPictures(setDir, recipe, { scan });
  const resolvedIconsDir = iconsDir ? resolve(iconsDir) : null;

  const results = [];
  for (const item of items) {
    if (!item.exists) continue;
    const key = `${item.kind}/${item.name}`;
    const pair = pairs[key] ?? (item.icon ? { icon: item.icon } : null);
    if (!pair) continue;
    const slug = pair.icon ?? pair.fallbackIcon;
    if (!slug) {
      results.push({ id: item.id, key, icon: null, skipped: true, reason: pair.note || "No paired icon", ok: true, findings: [], checklist: [] });
      continue;
    }
    const iconFile = resolveIconFile(resolvedIconsDir, slug);
    const picSvg = readFileSync(item.file, "utf8");
    const iconSvg = iconFile ? readFileSync(iconFile, "utf8") : null;
    const res = await checkIconMatch({
      pictureSvg: picSvg,
      iconSvg,
      expected: pair,
      pictureLabel: key,
      iconLabel: `icon "${slug}"`,
    });
    results.push({
      id: item.id,
      key,
      icon: slug,
      iconFound: Boolean(iconFile),
      ok: res.ok,
      status: res.status,
      automatedChecks: res.automatedChecks,
      picture: res.picture,
      iconTraits: res.icon,
      checklist: res.checklist,
      eyeChecks: res.eyeChecks,
      findings: res.findings,
    });
  }

  const failed = results.filter((r) => !r.ok).length;
  const passed = results.filter((r) => r.ok && !r.skipped && r.status === "ok").length;
  const eyeOnly = results.filter((r) => r.ok && !r.skipped && r.status === "check-by-eye").length;
  return {
    set: recipe.name,
    source,
    ok: failed === 0,
    summary: { total: results.length, passed, eyeOnly, failed },
    results,
  };
}

function parseCliArgs(argv) {
  const opts = {
    setInput: null,
    iconsDir: null,
    recipePath: null,
    scan: false,
    file: null,
    iconFile: null,
    checks: null,
    tailSide: undefined,
    tabSide: undefined,
    repeatedMarks: undefined,
    silhouette: undefined,
    json: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--help" || a === "-h") opts.help = true;
    else if (a === "--json") opts.json = true;
    else if (a === "--scan") opts.scan = true;
    else if (a === "--icons" && argv[i + 1]) opts.iconsDir = argv[++i];
    else if (a === "--recipe" && argv[i + 1]) opts.recipePath = argv[++i];
    else if (a === "--file" && argv[i + 1]) opts.file = argv[++i];
    else if (a === "--icon-file" && argv[i + 1]) opts.iconFile = argv[++i];
    else if (a === "--checks" && argv[i + 1]) opts.checks = argv[++i].split(",").map((s) => s.trim()).filter(Boolean);
    else if (a === "--tail-side" && argv[i + 1]) opts.tailSide = argv[++i];
    else if (a === "--tab-side" && argv[i + 1]) opts.tabSide = argv[++i];
    else if (a === "--repeated-marks" && argv[i + 1]) opts.repeatedMarks = Number(argv[++i]);
    else if (a === "--silhouette" && argv[i + 1]) opts.silhouette = argv[++i];
    else if (a.startsWith("-")) throw new Error(`Unknown option: ${a}`);
    else if (!opts.setInput) opts.setInput = a;
    else throw new Error(`Unexpected argument: ${a}`);
  }
  return opts;
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    const opts = parseCliArgs(process.argv.slice(2));
    if (opts.help || (!opts.setInput && !opts.file)) {
      console.log(
        "Usage: node scripts/set/check-icon-match.mjs <set-dir-or-name> --icons <dir> [--scan] [--json]\n       node scripts/set/check-icon-match.mjs --file <pic.svg> [--icon-file <icon.svg>] [--checks tailSide,tabSide,repeatedMarks,silhouette] [--tail-side left|right|none] [--repeated-marks N] [--json]"
      );
      process.exit(opts.help ? 0 : 2);
    }
    if (opts.file) {
      const picSvg = readFileSync(resolve(opts.file), "utf8");
      const iconSvg = opts.iconFile ? readFileSync(resolve(opts.iconFile), "utf8") : null;
      const res = await checkIconMatch({
        pictureSvg: picSvg,
        iconSvg,
        expected: {
          checks: opts.checks ?? undefined,
          tailSide: opts.tailSide,
          tabSide: opts.tabSide,
          repeatedMarks: opts.repeatedMarks,
          silhouette: opts.silhouette,
        },
        pictureLabel: basename(opts.file, extname(opts.file)),
        iconLabel: opts.iconFile ? basename(opts.iconFile, extname(opts.iconFile)) : "expected spec",
      });
      if (opts.json) console.log(JSON.stringify(res, null, 2));
      else {
        const badge = !res.ok ? "MISS" : res.status === "check-by-eye" ? "eye " : "ok  ";
        console.log(`${badge} ${basename(opts.file)}  tail=${res.picture.tailSide} tab=${res.picture.tabSide} marks=${res.picture.repeatedMarks} (dots=${res.picture.repeatedDots}, lines=${res.picture.repeatedLines})`);
        for (const f of res.findings) {
          console.log(`  [${f.code}] ${f.message}`);
          console.log(`    Fix: ${f.fix}`);
        }
      }
      process.exit(res.ok ? 0 : 1);
    }
    const report = await checkSetIcons(opts.setInput, opts);
    if (opts.json) console.log(JSON.stringify(report, null, 2));
    else if (report.results.length === 0) {
      console.log(`No paired pictures found for "${report.set}" (source: ${report.source}).`);
    } else {
      for (const r of report.results) {
        if (r.skipped) {
          console.log(`skip  ${r.key.padEnd(22)} (${r.reason})`);
          continue;
        }
        const badge = !r.ok ? "MISS" : r.status === "check-by-eye" ? "eye " : "ok  ";
        const traits = r.checklist.map((c) => `${c.trait}:${c.actual}=${c.expected}`).join(" ");
        const eyes = (r.eyeChecks ?? []).map((e) => `eye:${e.trait}(${e.expected})`).join(" ");
        const detail = [traits, eyes].filter(Boolean).join("  ");
        console.log(`${badge}  ${r.key.padEnd(22)} icon=${r.icon}  ${detail || "check by eye"}`);
        for (const f of r.findings) {
          console.log(`      [${f.code}] ${f.message}`);
          console.log(`        Fix: ${f.fix}`);
        }
      }
      console.log(
        `\nChecked ${report.summary.total} paired picture(s): ${report.summary.passed} passed, ${report.summary.eyeOnly} check-by-eye, ${report.summary.failed} failed.`
      );
    }
    process.exit(report.ok ? 0 : 1);
  } catch (err) {
    console.error(err.message || String(err));
    process.exit(2);
  }
}
