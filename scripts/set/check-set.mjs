#!/usr/bin/env node
// Measure and validate every SVG picture in an illustration set against its recipe.json.
//
// Usage:
//   node scripts/set/check-set.mjs <set-dir-or-name> [recipe.json] [options]
//   npm run set:check -- quiet-ink
//
// Options:
//   --recipe <path>       Explicit recipe.json path (defaults to <set>/recipe.json, then styles/quiet-ink/recipe.json)
//   --file <svg>          Check a single SVG file instead of scanning the set (requires --kind or inferred folder name)
//   --kind <kind>         Restrict to one kind (page, sheet, spot) or set the kind for --file
//   --scan                Scan page/, sheet/, spot/ folders directly even when catalog.json exists
//   --icons <dir>         Optional folder of SVG icons to verify declared icon-pair availability
//   --strict-viewbox      Fail (instead of warn) when viewBox ratio matches but unit size differs from canonical viewBox
//   --style               Also compute advisory style-meter metrics (widthChange, mirror, engraving, wobble)
//   --require-non-empty   Exit 1 if zero SVG pictures are found
//   --json                Emit machine-readable JSON output
//
// Environment:
//   SHARP_FROM            Optional directory (with package.json) or module path to load `sharp` from.
//                         Falls back to the repository's devDependency `sharp`.

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, dirname, extname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const DEFAULT_RECIPE_PATH = resolve(REPO_ROOT, "styles/quiet-ink/recipe.json");
const K = 4; // pixels per pt for primary raster measurement
const RATIO_TOLERANCE = 0.005;
const FORBIDDEN_ELEMENTS = ["script", "image", "text", "tspan", "foreignObject", "iframe", "object", "embed"];
const DELIVERY_MAP_FIELDS = ["minDarkRetention", "maxDarkGrowth", "minPeakAlpha", "minComponentSurvival"];

let _sharp = null;
export function getSharp() {
  if (_sharp) return _sharp;
  if (process.env.SHARP_FROM) {
    const target = resolve(process.env.SHARP_FROM);
    const req =
      existsSync(target) && statSync(target).isDirectory()
        ? createRequire(join(target, "package.json"))
        : createRequire(target);
    _sharp = req("sharp");
    return _sharp;
  }
  try {
    _sharp = createRequire(join(REPO_ROOT, "package.json"))("sharp");
    return _sharp;
  } catch {
    _sharp = createRequire(join(process.cwd(), "package.json"))("sharp");
    return _sharp;
  }
}

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function isPair(v) {
  return Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === "number" && Number.isFinite(n));
}

const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const KEBAB_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function validateRecipe(recipe) {
  const errors = [];
  if (!isPlainObject(recipe)) return ["Recipe must be a JSON object."];
  if (recipe.version !== 1) errors.push(`recipe.version must be 1 (got ${JSON.stringify(recipe.version)}).`);
  if (typeof recipe.name !== "string" || !KEBAB_RE.test(recipe.name)) {
    errors.push(`recipe.name must be kebab-case (got ${JSON.stringify(recipe.name)}).`);
  }
  if (!isPair(recipe.centreWeights) || recipe.centreWeights.some((w) => w < 0 || w > 1)) {
    errors.push("recipe.centreWeights is required and must be a 2-number tuple in 0..1.");
  } else if (Math.abs(recipe.centreWeights[0] + recipe.centreWeights[1] - 1) > 1e-6) {
    errors.push(`recipe.centreWeights must sum to 1 (got ${recipe.centreWeights.join(" + ")}).`);
  }
  if (typeof recipe.edgeMargin !== "number" || !Number.isFinite(recipe.edgeMargin) || recipe.edgeMargin < 0) {
    errors.push("recipe.edgeMargin is required and must be a non-negative number.");
  }
  if (!isPlainObject(recipe.surfaces) || !Array.isArray(recipe.surfaces.light) || !Array.isArray(recipe.surfaces.dark)) {
    errors.push("recipe.surfaces is required and must contain light and dark arrays.");
  } else {
    for (const mode of ["light", "dark"]) {
      if (recipe.surfaces[mode].length === 0) errors.push(`recipe.surfaces.${mode} must be non-empty.`);
      for (const s of recipe.surfaces[mode]) {
        if (!isPlainObject(s) || !s.name || !HEX_RE.test(s.ink || "") || !HEX_RE.test(s.background || "")) {
          errors.push(`Invalid surface entry in recipe.surfaces.${mode}: expected { name, ink, background } with #rrggbb.`);
        }
      }
    }
    if (
      typeof recipe.surfaces.minContrast !== "number" ||
      recipe.surfaces.minContrast < 1 ||
      recipe.surfaces.minContrast > 21
    ) {
      errors.push("recipe.surfaces.minContrast is required and must be between 1 and 21.");
    }
  }
  if (!isPlainObject(recipe.delivery) || !Array.isArray(recipe.delivery.scales) || recipe.delivery.scales.length === 0) {
    errors.push("recipe.delivery is required and must contain a non-empty scales array of integers.");
  } else if (recipe.delivery.scales.some((s) => !Number.isInteger(s) || s < 1 || s > 8)) {
    errors.push("recipe.delivery.scales entries must be integers from 1 to 8.");
  } else {
    for (const field of DELIVERY_MAP_FIELDS) {
      const map = recipe.delivery[field];
      if (!isPlainObject(map)) {
        errors.push(`recipe.delivery.${field} is required.`);
        continue;
      }
      for (const s of recipe.delivery.scales) {
        if (typeof map[String(s)] !== "number" || !Number.isFinite(map[String(s)]) || map[String(s)] < 0) {
          errors.push(`recipe.delivery.${field}["${s}"] is required and must be a non-negative number.`);
        }
      }
    }
  }
  if (!isPlainObject(recipe.kinds)) {
    errors.push("recipe.kinds must be an object.");
  } else {
    for (const reqKind of ["page", "sheet", "spot"]) {
      if (!Object.hasOwn(recipe.kinds, reqKind)) errors.push(`recipe.kinds is missing required kind "${reqKind}".`);
    }
    for (const [kind, k] of Object.entries(recipe.kinds)) {
      if (!isPlainObject(k)) {
        errors.push(`recipe.kinds.${kind} must be an object.`);
        continue;
      }
      if (!isPair(k.frame) || k.frame[0] <= 0 || k.frame[1] <= 0) {
        errors.push(`recipe.kinds.${kind}.frame must be [width, height] > 0.`);
      }
      if (k.viewBox !== undefined) {
        if (!isPair(k.viewBox) || k.viewBox[0] <= 0 || k.viewBox[1] <= 0) {
          errors.push(`recipe.kinds.${kind}.viewBox must be [width, height] > 0.`);
        } else if (isPair(k.frame) && k.frame[0] > 0 && k.frame[1] > 0) {
          const r1 = k.viewBox[0] / k.viewBox[1];
          const r2 = k.frame[0] / k.frame[1];
          if (Math.abs(r1 - r2) / r2 > RATIO_TOLERANCE) {
            errors.push(`recipe.kinds.${kind}.viewBox aspect ratio does not match frame.`);
          }
        }
      }
      for (const field of ["inkHeight", "groundGap", "stroke", "seconds"]) {
        if (!isPair(k[field]) || k[field][0] > k[field][1] || k[field][0] < 0) {
          errors.push(`recipe.kinds.${kind}.${field} must be [min, max] with 0 <= min <= max.`);
        }
      }
      if (isPair(k.stroke) && k.stroke[0] <= 0) errors.push(`recipe.kinds.${kind}.stroke[0] must be > 0.`);
      if (!isPair(k.darkness) || k.darkness[0] < 0 || k.darkness[1] > 1 || k.darkness[0] > k.darkness[1]) {
        errors.push(`recipe.kinds.${kind}.darkness must be [min, max] in 0..1.`);
      }
      if (typeof k.centre !== "number" || k.centre < 0) errors.push(`recipe.kinds.${kind}.centre must be >= 0.`);
      if (!Number.isInteger(k.strokes) || k.strokes < 1) errors.push(`recipe.kinds.${kind}.strokes must be an integer >= 1.`);
      if (typeof k.minGap !== "number" || !Number.isFinite(k.minGap) || k.minGap < 0) {
        errors.push(`recipe.kinds.${kind}.minGap is required and must be >= 0.`);
      }
      if (typeof k.minComponentArea !== "number" || !Number.isFinite(k.minComponentArea) || k.minComponentArea < 0) {
        errors.push(`recipe.kinds.${kind}.minComponentArea is required and must be >= 0.`);
      }
    }
  }
  if (recipe.motionProfiles !== undefined) {
    if (!isPlainObject(recipe.motionProfiles)) errors.push("recipe.motionProfiles must be an object.");
    else {
      for (const [key, mp] of Object.entries(recipe.motionProfiles)) {
        if (!KEBAB_RE.test(key)) errors.push(`recipe.motionProfiles key "${key}" must be kebab-case.`);
        if (!isPlainObject(mp)) {
          errors.push(`recipe.motionProfiles.${key} must be an object.`);
          continue;
        }
        if (!isPair(mp.seconds) || mp.seconds[0] < 0 || mp.seconds[0] > mp.seconds[1]) {
          errors.push(`recipe.motionProfiles.${key}.seconds must be [min, max] with 0 <= min <= max.`);
        }
        if (
          !Array.isArray(mp.allowedIds) ||
          mp.allowedIds.length === 0 ||
          mp.allowedIds.some((id) => typeof id !== "string" || !/^[a-z0-9-]+\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id))
        ) {
          errors.push(`recipe.motionProfiles.${key}.allowedIds must be a non-empty array of "<prefix>/<name>" IDs.`);
        }
      }
    }
  }
  if (recipe.icons !== undefined) {
    if (!isPlainObject(recipe.icons)) errors.push("recipe.icons must be an object.");
    else if (recipe.icons.pairs !== undefined) {
      if (!isPlainObject(recipe.icons.pairs)) errors.push("recipe.icons.pairs must be an object.");
      else {
        for (const [key, p] of Object.entries(recipe.icons.pairs)) {
          if (!/^[a-z0-9-]+\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(key)) {
            errors.push(`recipe.icons.pairs key "${key}" must be "<kind>/<name>".`);
          }
          if (!isPlainObject(p) || !(p.icon === null || (typeof p.icon === "string" && KEBAB_RE.test(p.icon)))) {
            errors.push(`recipe.icons.pairs["${key}"].icon must be a kebab-case string or null.`);
          }
        }
      }
    }
  }
  return errors;
}

export function loadRecipe(recipePath = DEFAULT_RECIPE_PATH) {
  const abs = resolve(recipePath);
  const raw = readFileSync(abs, "utf8");
  const recipe = JSON.parse(raw);
  const errors = validateRecipe(recipe);
  if (errors.length) {
    const err = new Error(`Invalid recipe at ${abs}:\n- ${errors.join("\n- ")}`);
    err.code = "ERR_INVALID_RECIPE";
    throw err;
  }
  return recipe;
}

export function buildRules(recipe) {
  const centreWeights = recipe.centreWeights;
  const defaultEdge = recipe.edgeMargin;
  const surfaces = {
    minContrast: recipe.surfaces.minContrast,
    light: recipe.surfaces.light,
    dark: recipe.surfaces.dark,
  };
  const delivery = {
    scales: recipe.delivery.scales,
    minDarkRetention: recipe.delivery.minDarkRetention,
    maxDarkGrowth: recipe.delivery.maxDarkGrowth,
    minPeakAlpha: recipe.delivery.minPeakAlpha,
    minComponentSurvival: recipe.delivery.minComponentSurvival,
  };
  const rules = {};
  for (const [kind, r] of Object.entries(recipe.kinds)) {
    rules[kind] = {
      kind,
      w: r.frame[0],
      h: r.frame[1],
      frame: r.frame,
      viewBox: r.viewBox ?? null,
      height: r.inkHeight,
      bottom: r.groundGap,
      centre: r.centre,
      centreWeights,
      dark: r.darkness,
      stroke: r.stroke,
      strokes: r.strokes,
      minGap: r.minGap,
      minComponentArea: r.minComponentArea,
      edgeMargin: r.edgeMargin ?? defaultEdge,
      seconds: r.seconds,
      job: r.job ?? "",
      surfaces,
      delivery,
    };
  }
  return rules;
}

export function resolveSetDir(input) {
  if (!input) return null;
  const direct = resolve(input);
  if (existsSync(direct)) return direct;
  const underStyles = resolve(REPO_ROOT, "styles", input);
  if (existsSync(underStyles)) return underStyles;
  return direct;
}

export function resolveRecipePath(setDir, explicitRecipe) {
  if (explicitRecipe) return resolve(explicitRecipe);
  if (setDir) {
    const local = join(setDir, "recipe.json");
    if (existsSync(local)) return local;
  }
  return DEFAULT_RECIPE_PATH;
}

export function resolveIconFile(iconsDir, iconName) {
  if (!iconsDir || !iconName) return null;
  const candidates = [join(iconsDir, `${iconName}.svg`), join(iconsDir, "svg", `${iconName}.svg`)];
  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  return null;
}

export function loadIconPairs(setDir, recipe) {
  const pairs = { ...(recipe.icons?.pairs ?? {}) };
  if (setDir) {
    const override = join(setDir, "icons.json");
    if (existsSync(override)) {
      const parsed = JSON.parse(readFileSync(override, "utf8"));
      Object.assign(pairs, isPlainObject(parsed.pairs) ? parsed.pairs : parsed);
    }
  }
  return pairs;
}

/**
 * Discover SVG entries for a set.
 * When `catalog.json` exists and `scan` is false, reads strictly from `catalog.json`
 * (matching the set-as-a-thing contract so stray files are ignored and `remakes/*.svg`
 * can declare `kind: "page"`). Falls back to scanning `<kind>/*.svg` otherwise.
 */
export function discoverPictures(setDir, recipe, { scan = false, kindFilter = null } = {}) {
  const catalogPath = join(setDir, "catalog.json");
  const validKinds = new Set(Object.keys(recipe.kinds));
  const items = [];
  let source = "folder-scan";

  if (!scan && existsSync(catalogPath)) {
    source = "catalog.json";
    const catalog = JSON.parse(readFileSync(catalogPath, "utf8"));
    const entries = Array.isArray(catalog.entries)
      ? catalog.entries
      : Object.entries(isPlainObject(catalog.assets) ? catalog.assets : catalog).map(([name, val]) => ({
          name,
          ...val,
        }));
    const registeredSrcs = new Set();
    for (const entry of entries) {
      if (!isPlainObject(entry) || !entry.src || !entry.kind) continue;
      if (!validKinds.has(entry.kind)) continue;
      const normSrc = entry.src.replaceAll("\\", "/");
      registeredSrcs.add(normSrc);
      if (kindFilter && entry.kind !== kindFilter) continue;
      const abs = isAbsolute(entry.src) ? entry.src : resolve(setDir, entry.src);
      const name = entry.name || basename(entry.src, extname(entry.src));
      items.push({
        id: entry.id || `${recipe.idPrefix ?? recipe.name}/${name}`,
        name,
        kind: entry.kind,
        src: normSrc,
        file: abs,
        title: entry.title || null,
        description: entry.description || null,
        action: entry.action || null,
        icon: entry.icon ?? null,
        exists: existsSync(abs),
      });
    }
    items.sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name));
    const unregistered = [];
    const scanDirs = kindFilter ? (kindFilter === "page" ? ["page", "remakes"] : [kindFilter]) : [...validKinds, "remakes"];
    for (const sub of scanDirs) {
      const dir = join(setDir, sub);
      if (!existsSync(dir)) continue;
      for (const f of readdirSync(dir)
        .filter((n) => n.endsWith(".svg"))
        .sort()) {
        const rel = `${sub}/${f}`;
        if (!registeredSrcs.has(rel)) unregistered.push(rel);
      }
    }
    return { source, items, unregistered };
  }

  for (const kind of Object.keys(recipe.kinds)) {
    if (kindFilter && kind !== kindFilter) continue;
    const dir = join(setDir, kind);
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir)
      .filter((n) => n.endsWith(".svg"))
      .sort()) {
      const name = basename(f, ".svg");
      const abs = join(dir, f);
      items.push({
        id: `${recipe.idPrefix ?? recipe.name}/${name}`,
        name,
        kind,
        src: `${kind}/${f}`,
        file: abs,
        title: null,
        description: null,
        action: null,
        icon: null,
        exists: true,
      });
    }
  }
  return { source, items, unregistered: [] };
}

export function parseSvgHeader(svgText) {
  const tagMatch = svgText.match(/<svg\b([^>]*)>/i);
  if (!tagMatch) return null;
  const attrs = tagMatch[1];
  const getNum = (name) => {
    const m = attrs.match(new RegExp(`(?<=^|\\s)${name}\\s*=\\s*["']\\s*([+-]?(?:\\d+\\.?\\d*|\\.\\d+))(?:px)?\\s*["']`, "i"));
    return m ? Number(m[1]) : null;
  };
  const width = getNum("width");
  const height = getNum("height");
  const vbMatch = attrs.match(/\bviewBox\s*=\s*["']([^"']+)["']/i);
  let viewBox = null;
  if (vbMatch) {
    const parts = vbMatch[1].trim().split(/[\s,]+/).map(Number);
    if (parts.length === 4 && parts.every(Number.isFinite)) {
      viewBox = { minX: parts[0], minY: parts[1], width: parts[2], height: parts[3] };
    }
  }
  return { width, height, viewBox };
}

function stripNonRenderedSvg(svgText) {
  return svgText
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<\?[\s\S]*?\?>/g, "")
    .replace(/<(defs|mask|clipPath|title|desc|metadata|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "");
}

function isAllowedPaint(raw) {
  const v = String(raw).trim().toLowerCase().replace(/\s*!important\s*$/, "");
  if (!v) return true;
  if (["none", "transparent", "currentcolor", "inherit", "context-fill", "context-stroke"].includes(v)) return true;
  if (/^url\(\s*#/.test(v)) return true;
  return false;
}

export function inspectSvgMarkup(svgText) {
  const visible = stripNonRenderedSvg(svgText);
  const usesCurrentColor = /\bcurrentColor\b/i.test(svgText);
  const hardcoded = new Set();

  for (const m of visible.matchAll(/\b(fill|stroke|stop-color)\s*=\s*["']([^"']*)["']/gi)) {
    if (!isAllowedPaint(m[2])) hardcoded.add(`${m[1].toLowerCase()}=${m[2].trim()}`);
  }
  for (const m of visible.matchAll(/\bstyle\s*=\s*["']([^"']*)["']/gi)) {
    for (const decl of m[1].split(";")) {
      const idx = decl.indexOf(":");
      if (idx === -1) continue;
      const prop = decl.slice(0, idx).trim().toLowerCase();
      const val = decl.slice(idx + 1).trim();
      if ((prop === "fill" || prop === "stroke" || prop === "stop-color") && !isAllowedPaint(val)) {
        hardcoded.add(`${prop}:${val}`);
      }
    }
  }

  let elementCount = 0;
  let vectorMarks = 0;
  let subpathCount = 0;
  const shapeRe = /<(path|line|polyline|polygon|rect|circle|ellipse)\b([^>]*)\/?>/gi;
  for (const m of visible.matchAll(shapeRe)) {
    const tag = m[1].toLowerCase();
    const attrs = m[2];
    const fillMatch = attrs.match(/\bfill\s*=\s*["']([^"']*)["']/i);
    const strokeMatch = attrs.match(/\bstroke\s*=\s*["']([^"']*)["']/i);
    const fillVal = fillMatch ? fillMatch[1].trim().toLowerCase() : null;
    const strokeVal = strokeMatch ? strokeMatch[1].trim().toLowerCase() : null;
    if (fillVal === "none" && (!strokeVal || strokeVal === "none")) continue;
    elementCount += 1;
    if (tag === "path") {
      const dMatch = attrs.match(/\bd\s*=\s*["']([^"']*)["']/i);
      const sub = dMatch ? (dMatch[1].match(/[Mm]/g) || []).length : 1;
      subpathCount += sub;
      // For purely stroked open paths (fill="none" with a stroke), each M subpath is a stroke.
      if (fillVal === "none" && strokeVal && strokeVal !== "none") {
        vectorMarks += Math.max(1, sub);
      } else {
        vectorMarks += 1;
      }
    } else {
      vectorMarks += 1;
    }
  }

  const noComments = svgText.replace(/<!--[\s\S]*?-->/g, "");
  const forbiddenTags = new Set();
  const forbiddenRe = new RegExp(`<(${FORBIDDEN_ELEMENTS.join("|")})(?=[\\s/>])`, "gi");
  for (const m of noComments.matchAll(forbiddenRe)) forbiddenTags.add(m[1].toLowerCase());
  const eventHandlers = new Set();
  for (const m of noComments.matchAll(/\s(on[a-z]+)\s*=/gi)) eventHandlers.add(m[1].toLowerCase());
  const externalRefs = new Set();
  for (const m of noComments.matchAll(/\b(?:xlink:)?href\s*=\s*["']([^"']+)["']/gi)) {
    const val = m[1].trim();
    if (/^(?:https?:|data:|javascript:|\/\/)/i.test(val)) externalRefs.add(val.slice(0, 64));
  }

  return {
    usesCurrentColor,
    hardcodedColors: [...hardcoded].sort(),
    forbiddenTags: [...forbiddenTags].sort(),
    eventHandlers: [...eventHandlers].sort(),
    externalRefs: [...externalRefs].sort(),
    elementCount,
    vectorMarks,
    subpathCount,
  };
}

function prepareSvgForRaster(svgText, width, height, color = "#000000") {
  let out = svgText.replace(/<\?xml[\s\S]*?\?>/gi, "").replace(/\bcurrentColor\b/gi, color);
  out = out.replace(/<svg\b([^>]*)>/i, (_, attrs) => {
    const cleaned = attrs
      .replace(/(?<=^|\s)width\s*=\s*["'][^"']*["']/gi, "")
      .replace(/(?<=^|\s)height\s*=\s*["'][^"']*["']/gi, "")
      .trim();
    return `<svg width="${width}" height="${height}"${cleaned ? " " + cleaned : ""}>`;
  });
  return Buffer.from(out, "utf8");
}

function parseHexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function relLuminance([r, g, b]) {
  const lin = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrastRatio(rgbA, rgbB) {
  const la = relLuminance(rgbA);
  const lb = relLuminance(rgbB);
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

function rgbDist(r1, g1, b1, r2, g2, b2) {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function analyzeComponents(ink, W, H, scale, minComponentArea) {
  const total = W * H;
  const labels = new Int32Array(total);
  const q = new Int32Array(total);
  const minPx = minComponentArea * scale * scale;
  let nextLabel = 0;
  let allComponents = 0;
  const significant = [];
  const sigLabelSet = new Set();

  for (let i = 0; i < total; i += 1) {
    if (!ink[i] || labels[i]) continue;
    allComponents += 1;
    const label = ++nextLabel;
    let head = 0;
    let tail = 0;
    q[tail++] = i;
    labels[i] = label;
    let area = 0;
    let x0 = W;
    let x1 = 0;
    let y0 = H;
    let y1 = 0;
    const border = [];
    while (head < tail) {
      const cur = q[head++];
      area += 1;
      const x = cur % W;
      const y = (cur / W) | 0;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      let isBorder = false;
      for (let dy = -1; dy <= 1; dy += 1) {
        const ny = y + dy;
        if (ny < 0 || ny >= H) {
          isBorder = true;
          continue;
        }
        const row = ny * W;
        for (let dx = -1; dx <= 1; dx += 1) {
          if (!dx && !dy) continue;
          const nx = x + dx;
          if (nx < 0 || nx >= W) {
            isBorder = true;
            continue;
          }
          const ni = row + nx;
          if (!ink[ni]) {
            isBorder = true;
          } else if (!labels[ni]) {
            labels[ni] = label;
            q[tail++] = ni;
          }
        }
      }
      if (isBorder) border.push(x, y);
    }
    if (area >= minPx) {
      sigLabelSet.add(label);
      significant.push({
        label,
        areaPx: area,
        areaPt2: area / (scale * scale),
        x0,
        x1,
        y0,
        y1,
        border,
      });
    }
  }

  // Exact minimum Euclidean gap between distinct significant components via ring-tracked multi-source BFS.
  let minGap = null;
  let minGapAt = null;
  if (significant.length >= 2) {
    const owner = new Int32Array(total);
    const srcX = new Int16Array(total);
    const srcY = new Int16Array(total);
    const ring = new Uint16Array(total);
    let head = 0;
    let tail = 0;
    for (const comp of significant) {
      const b = comp.border;
      for (let k = 0; k < b.length; k += 2) {
        const x = b[k];
        const y = b[k + 1];
        const idx = y * W + x;
        owner[idx] = comp.label;
        srcX[idx] = x;
        srcY[idx] = y;
        ring[idx] = 0;
        q[tail++] = idx;
      }
    }
    let bestD2 = Infinity;
    let bestAt = null;
    while (head < tail) {
      const cur = q[head++];
      const r = ring[cur];
      if (bestD2 < Infinity && 2 * (r - 1) > Math.sqrt(bestD2) + 2) break;
      const x = cur % W;
      const y = (cur / W) | 0;
      const o = owner[cur];
      const sx = srcX[cur];
      const sy = srcY[cur];
      for (let dy = -1; dy <= 1; dy += 1) {
        const ny = y + dy;
        if (ny < 0 || ny >= H) continue;
        const row = ny * W;
        for (let dx = -1; dx <= 1; dx += 1) {
          if (!dx && !dy) continue;
          const nx = x + dx;
          if (nx < 0 || nx >= W) continue;
          const ni = row + nx;
          const no = owner[ni];
          if (no === 0) {
            // Traverse through background and through ignored sub-threshold specks.
            if (!ink[ni] || !sigLabelSet.has(labels[ni])) {
              owner[ni] = o;
              srcX[ni] = sx;
              srcY[ni] = sy;
              ring[ni] = r + 1;
              q[tail++] = ni;
            }
          } else if (no !== o) {
            const ddx = sx - srcX[ni];
            const ddy = sy - srcY[ni];
            const d2 = ddx * ddx + ddy * ddy;
            if (d2 < bestD2) {
              bestD2 = d2;
              bestAt = [
                Math.round(((sx + srcX[ni]) / (2 * scale)) * 10) / 10,
                Math.round(((sy + srcY[ni]) / (2 * scale)) * 10) / 10,
              ];
            }
          }
        }
      }
    }
    if (bestD2 < Infinity) {
      minGap = Math.max(0, (Math.sqrt(bestD2) - 1) / scale);
      minGapAt = bestAt;
    }
  }

  return { labels, allComponents, significant, minGap, minGapAt };
}

function countInteriorHoles(ink, W, H, scale, minHoleAreaPt2) {
  const total = W * H;
  const visited = new Uint8Array(total);
  const q = new Int32Array(total);
  let head = 0;
  let tail = 0;
  for (let x = 0; x < W; x += 1) {
    if (!ink[x]) {
      visited[x] = 1;
      q[tail++] = x;
    }
    const bi = (H - 1) * W + x;
    if (!ink[bi]) {
      visited[bi] = 1;
      q[tail++] = bi;
    }
  }
  for (let y = 1; y < H - 1; y += 1) {
    const li = y * W;
    if (!ink[li]) {
      visited[li] = 1;
      q[tail++] = li;
    }
    const ri = y * W + W - 1;
    if (!ink[ri]) {
      visited[ri] = 1;
      q[tail++] = ri;
    }
  }
  while (head < tail) {
    const cur = q[head++];
    const x = cur % W;
    const y = (cur / W) | 0;
    if (x > 0 && !ink[cur - 1] && !visited[cur - 1]) {
      visited[cur - 1] = 1;
      q[tail++] = cur - 1;
    }
    if (x + 1 < W && !ink[cur + 1] && !visited[cur + 1]) {
      visited[cur + 1] = 1;
      q[tail++] = cur + 1;
    }
    if (y > 0 && !ink[cur - W] && !visited[cur - W]) {
      visited[cur - W] = 1;
      q[tail++] = cur - W;
    }
    if (y + 1 < H && !ink[cur + W] && !visited[cur + W]) {
      visited[cur + W] = 1;
      q[tail++] = cur + W;
    }
  }
  const minPx = minHoleAreaPt2 * scale * scale;
  let holes = 0;
  let holesAll = 0;
  for (let i = 0; i < total; i += 1) {
    if (ink[i] || visited[i]) continue;
    holesAll += 1;
    let h = 0;
    let t = 0;
    let area = 0;
    q[t++] = i;
    visited[i] = 2;
    while (h < t) {
      const cur = q[h++];
      area += 1;
      const x = cur % W;
      const y = (cur / W) | 0;
      if (x > 0 && !ink[cur - 1] && !visited[cur - 1]) {
        visited[cur - 1] = 2;
        q[t++] = cur - 1;
      }
      if (x + 1 < W && !ink[cur + 1] && !visited[cur + 1]) {
        visited[cur + 1] = 2;
        q[t++] = cur + 1;
      }
      if (y > 0 && !ink[cur - W] && !visited[cur - W]) {
        visited[cur - W] = 2;
        q[t++] = cur - W;
      }
      if (y + 1 < H && !ink[cur + W] && !visited[cur + W]) {
        visited[cur + W] = 2;
        q[t++] = cur + W;
      }
    }
    if (area >= minPx) holes += 1;
  }
  return { holes, holesAll };
}

function labelConnected8(mask, W, H) {
  const total = W * H;
  const labels = new Int32Array(total);
  const q = new Int32Array(total);
  let next = 0;
  for (let i = 0; i < total; i += 1) {
    if (!mask[i] || labels[i]) continue;
    const L = ++next;
    let h = 0;
    let t = 0;
    q[t++] = i;
    labels[i] = L;
    while (h < t) {
      const cur = q[h++];
      const x = cur % W;
      const y = (cur / W) | 0;
      for (let dy = -1; dy <= 1; dy += 1) {
        const ny = y + dy;
        if (ny < 0 || ny >= H) continue;
        const row = ny * W;
        for (let dx = -1; dx <= 1; dx += 1) {
          if (!dx && !dy) continue;
          const nx = x + dx;
          if (nx < 0 || nx >= W) continue;
          const ni = row + nx;
          if (mask[ni] && !labels[ni]) {
            labels[ni] = L;
            q[t++] = ni;
          }
        }
      }
    }
  }
  return { labels, count: next };
}

async function rasterizeAlpha(sharp, svgText, W, H, color = "#000000") {
  const buf = prepareSvgForRaster(svgText, W, H, color);
  const { data } = await sharp(buf, { density: 72, limitInputPixels: false })
    .resize(W, H, { fit: "fill" })
    .ensureAlpha()
    .extractChannel(3)
    .raw()
    .toBuffer({ resolveWithObject: true });
  return data;
}

async function rasterizeOnBackground(sharp, svgText, W, H, inkHex, bgHex) {
  const buf = prepareSvgForRaster(svgText, W, H, inkHex);
  const { data } = await sharp(buf, { density: 72, limitInputPixels: false })
    .resize(W, H, { fit: "fill" })
    .flatten({ background: bgHex })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return data;
}

export async function measureBrushStyle(svgText, kind) {
  const pathMatch = svgText.match(/<path\b[^>]*\bd="([^"]+)"/i);
  if (!pathMatch) return null;
  try {
    const { styleMeter } = await import("../scene-compiler/quality/style-meter.mjs");
    const family = kind === "spot" ? "micro-spot" : "compact";
    const res = styleMeter({ d: pathMatch[1], family });
    return {
      widthChange: res.metrics.widthChange,
      mirror: res.metrics.mirror,
      engraving: res.metrics.engraving,
      wobble: res.metrics.wobble,
      p10u: res.metrics.p10,
      p50u: res.metrics.p50,
      p90u: res.metrics.p90,
      p98u: res.metrics.p98,
    };
  } catch {
    return null;
  }
}

export async function measure(file, rule, { includeStyle = false, svgText: providedSvg = null } = {}) {
  const sharp = getSharp();
  const svgText = providedSvg ?? readFileSync(file, "utf8");
  const header = parseSvgHeader(svgText);
  const markup = inspectSvgMarkup(svgText);

  const W = Math.round(rule.w * K);
  const H = Math.round(rule.h * K);
  const alpha4 = await rasterizeAlpha(sharp, svgText, W, H, "#000000");

  let x0 = W;
  let x1 = -1;
  let y0 = H;
  let y1 = -1;
  let n = 0;
  let sx = 0;
  let sy = 0;
  const ink = new Uint8Array(W * H);
  for (let y = 0; y < H; y += 1) {
    const row = y * W;
    for (let x = 0; x < W; x += 1) {
      const idx = row + x;
      if (alpha4[idx] >= 128) {
        ink[idx] = 1;
        n += 1;
        sx += x + 0.5;
        sy += y + 0.5;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }

  if (n === 0) {
    return {
      empty: true,
      header,
      markup,
      height: 0,
      width: 0,
      bottom: rule.h,
      top: rule.h,
      left: rule.w,
      right: rule.w,
      box: 0,
      mass: 0,
      centre: 0,
      dark: 0,
      stroke: 0,
      strokeP50: 0,
      strokeP85: 0,
      edge: 0,
      edgeSides: ["left", "right", "top", "bottom"],
      components: 0,
      allComponents: 0,
      holes: 0,
      holesAll: 0,
      strokes: markup.vectorMarks,
      minGap: null,
      minGapAt: null,
      polarity: null,
      delivery: [],
      style: null,
    };
  }

  // Stroke thickness: shortest run through sampled ink pixels across 4 directions,
  // using the 15th percentile so one solid black anchor shape does not hide the lines.
  const runs = [];
  const step = n > 4000 ? 37 : Math.max(1, Math.floor(n / 120));
  const at = (x, y) => x >= 0 && y >= 0 && x < W && y < H && ink[y * W + x];
  for (let i = 0, c = 0; i < ink.length; i += 1) {
    if (!ink[i] || c++ % step !== 0) continue;
    const X = i % W;
    const Y = (i / W) | 0;
    let best = 1e9;
    for (const [dx, dy, len] of [
      [1, 0, 1],
      [0, 1, 1],
      [1, 1, Math.SQRT2],
      [1, -1, Math.SQRT2],
    ]) {
      let a = 1;
      while (at(X + dx * a, Y + dy * a)) a += 1;
      let b = 1;
      while (at(X - dx * b, Y - dy * b)) b += 1;
      const run = (a + b - 1) * len;
      if (run < best) best = run;
    }
    runs.push(best / K);
  }
  runs.sort((a, b) => a - b);
  const stroke = runs[Math.min(runs.length - 1, Math.floor(runs.length * 0.15))];
  const strokeP50 = runs[Math.min(runs.length - 1, Math.floor(runs.length * 0.5))];
  const strokeP85 = runs[Math.min(runs.length - 1, Math.floor(runs.length * 0.85))];

  const left = x0 / K;
  const right = (W - 1 - x1) / K;
  const top = y0 / K;
  const bottom = rule.h - (y1 + 1) / K;
  const edge = Math.min(left, right, top, bottom);
  const edgeSides = [];
  if (left < rule.edgeMargin) edgeSides.push("left");
  if (right < rule.edgeMargin) edgeSides.push("right");
  if (top < rule.edgeMargin) edgeSides.push("top");
  if (bottom < rule.edgeMargin) edgeSides.push("bottom");

  const box = ((x0 + x1 + 1) / 2 - W / 2) / K;
  const mass = (sx / n - W / 2) / K;
  const [wb, wm] = rule.centreWeights;
  const centre = wb * box + wm * mass;
  const dark = n / (W * H);

  const compInfo = analyzeComponents(ink, W, H, K, rule.minComponentArea);
  const minHoleArea = rule.kind === "spot" ? 1.0 : 4.0;
  const holeInfo = countInteriorHoles(ink, W, H, K, minHoleArea);
  const strokes = Math.max(markup.vectorMarks, compInfo.significant.length);

  // Delivery size checks at configured scales (default 1x, 2x, 3x).
  const scales = rule.delivery.scales;
  const alphaByScale = new Map();
  const trackComps = compInfo.significant.filter((c) => {
    const spanW = (c.x1 - c.x0 + 1) / K;
    const spanH = (c.y1 - c.y0 + 1) / K;
    return c.areaPt2 >= Math.max(rule.minComponentArea * 2, 1.5) && Math.max(spanW, spanH) >= 2;
  });

  const delivery = [];
  for (const s of scales) {
    const Ws = Math.round(rule.w * s);
    const Hs = Math.round(rule.h * s);
    const as = await rasterizeAlpha(sharp, svgText, Ws, Hs, "#000000");
    alphaByScale.set(s, as);
    const maskS = new Uint8Array(Ws * Hs);
    let ns = 0;
    for (let i = 0; i < as.length; i += 1) {
      if (as[i] >= 128) {
        maskS[i] = 1;
        ns += 1;
      }
    }
    const darkS = ns / (Ws * Hs);
    const darkRatio = dark > 0 ? darkS / dark : 1;

    const minPeakThreshold = rule.delivery.minPeakAlpha[String(s)] ?? 90;
    const lblS = labelConnected8(maskS, Ws, Hs).labels;
    let vanished = 0;
    let minPeak = 255;
    const survivingLabels = new Set();
    for (const c of trackComps) {
      const sx0 = Math.max(0, Math.floor((c.x0 * s) / K));
      const sx1 = Math.min(Ws - 1, Math.floor((c.x1 * s) / K));
      const sy0 = Math.max(0, Math.floor((c.y0 * s) / K));
      const sy1 = Math.min(Hs - 1, Math.floor((c.y1 * s) / K));
      let peak = 0;
      let peakLabel = 0;
      let peakScore = -1;
      for (let yy = sy0; yy <= sy1; yy += 1) {
        const y4Start = Math.max(0, Math.floor((yy * K) / s));
        const y4End = Math.min(H - 1, Math.ceil(((yy + 1) * K) / s) - 1);
        const row = yy * Ws;
        for (let xx = sx0; xx <= sx1; xx += 1) {
          const x4Start = Math.max(0, Math.floor((xx * K) / s));
          const x4End = Math.min(W - 1, Math.ceil(((xx + 1) * K) / s) - 1);
          // Count 4x pixels belonging strictly to this component vs other components so an
          // enclosing hollow frame never steals a pixel from an unrelated component inside it.
          let own = 0;
          let other = 0;
          for (let y4 = y4Start; y4 <= y4End; y4 += 1) {
            const r4 = y4 * W;
            for (let x4 = x4Start; x4 <= x4End; x4 += 1) {
              const l4 = compInfo.labels[r4 + x4];
              if (l4 === c.label) own += 1;
              else if (l4 !== 0) other += 1;
            }
          }
          if (own === 0) continue;
          const av = as[row + xx];
          if (av > peak) peak = av;
          const lbl = lblS[row + xx];
          // Prefer pure-own pixels, then highest alpha and highest own coverage.
          const score = (other === 0 ? 1e6 : 0) + (lbl ? 1e5 : 0) + av * 100 + own;
          if (score > peakScore) {
            peakScore = score;
            peakLabel = lbl;
          }
        }
      }
      if (peak < minPeak) minPeak = peak;
      if (peak < minPeakThreshold) {
        vanished += 1;
      } else if (peakLabel) {
        survivingLabels.add(peakLabel);
      }
    }
    const trackedCount = trackComps.length;
    const survivalRatio = trackedCount >= 2 ? survivingLabels.size / trackedCount : 1;
    delivery.push({
      scale: s,
      width: Ws,
      height: Hs,
      dark: darkS,
      darkRatio,
      tracked: trackedCount,
      distinct: survivingLabels.size,
      survivalRatio,
      vanished,
      minPeak: trackedCount > 0 ? minPeak : 255,
    });
  }

  // Light & dark polarity verification at 2x (reusing 2x alpha when available).
  const W2 = Math.round(rule.w * 2);
  const H2 = Math.round(rule.h * 2);
  const refAlpha2 = alphaByScale.get(2) ?? (await rasterizeAlpha(sharp, svgText, W2, H2, "#000000"));
  let coreIndices = [];
  for (let i = 0; i < refAlpha2.length; i += 1) {
    if (refAlpha2[i] >= 200) coreIndices.push(i);
  }
  if (coreIndices.length < 4) {
    coreIndices = [];
    for (let i = 0; i < refAlpha2.length; i += 1) {
      if (refAlpha2[i] >= 64) coreIndices.push(i);
    }
  }
  if (coreIndices.length === 0) {
    let bestA = 0;
    for (let i = 0; i < refAlpha2.length; i += 1) if (refAlpha2[i] > bestA) bestA = refAlpha2[i];
    if (bestA > 0) {
      for (let i = 0; i < refAlpha2.length; i += 1) if (refAlpha2[i] === bestA) coreIndices.push(i);
    }
  }

  const allSurfaces = [
    ...rule.surfaces.light.map((s) => ({ ...s, mode: "light" })),
    ...rule.surfaces.dark.map((s) => ({ ...s, mode: "dark" })),
  ];
  const surfaceResults = [];
  const sampleStep = Math.max(1, Math.floor(coreIndices.length / 400));
  for (const s of allSurfaces) {
    const rgb = await rasterizeOnBackground(sharp, svgText, W2, H2, s.ink, s.background);
    const bg = parseHexRgb(s.background);
    const ratios = [];
    for (let k = 0; k < coreIndices.length; k += sampleStep) {
      const idx = coreIndices[k] * 3;
      ratios.push(contrastRatio([rgb[idx], rgb[idx + 1], rgb[idx + 2]], bg));
    }
    ratios.sort((a, b) => a - b);
    const medianContrast = ratios.length ? ratios[Math.floor(ratios.length / 2)] : 1;
    surfaceResults.push({
      name: s.name,
      mode: s.mode,
      ink: s.ink,
      background: s.background,
      medianContrast,
      _rgb: rgb,
      _bg: bg,
    });
  }

  // Compare light-white (or last light) vs dark-black (or last dark) to detect opaque white patches
  // and hardcoded dark fills that fail to invert when currentColor flips.
  const lightRef = surfaceResults.filter((s) => s.mode === "light").at(-1);
  const darkRef = surfaceResults.filter((s) => s.mode === "dark").at(-1);
  let whitePatchPixels = 0;
  let darkStuckPixels = 0;
  if (lightRef && darkRef) {
    const total2 = W2 * H2;
    const lRgb = lightRef._rgb;
    const dRgb = darkRef._rgb;
    const lBg = lightRef._bg;
    const dBg = darkRef._bg;
    for (let i = 0, j = 0; i < total2; i += 1, j += 3) {
      const ld = rgbDist(lRgb[j], lRgb[j + 1], lRgb[j + 2], lBg[0], lBg[1], lBg[2]);
      const dd = rgbDist(dRgb[j], dRgb[j + 1], dRgb[j + 2], dBg[0], dBg[1], dBg[2]);
      if (dd > 60 && ld <= 20) whitePatchPixels += 1;
      else if (ld > 60 && dd <= 20) darkStuckPixels += 1;
    }
  }
  const cleanSurfaces = surfaceResults.map(({ _rgb, _bg, ...rest }) => rest);

  let style = null;
  if (includeStyle) {
    style = await measureBrushStyle(svgText, rule.kind);
  }

  return {
    empty: false,
    header,
    markup,
    height: (y1 - y0 + 1) / K,
    width: (x1 - x0 + 1) / K,
    bottom,
    top,
    left,
    right,
    box,
    mass,
    centre,
    dark,
    stroke,
    strokeP50,
    strokeP85,
    edge,
    edgeSides,
    components: compInfo.significant.length,
    allComponents: compInfo.allComponents,
    holes: holeInfo.holes,
    holesAll: holeInfo.holesAll,
    strokes,
    minGap: compInfo.minGap,
    minGapAt: compInfo.minGapAt,
    polarity: {
      usesCurrentColor: markup.usesCurrentColor,
      hardcodedColors: markup.hardcodedColors,
      surfaces: cleanSurfaces,
      whitePatchPixels,
      whitePatchPct: (whitePatchPixels / (W2 * H2)) * 100,
      darkStuckPixels,
      darkStuckPct: (darkStuckPixels / (W2 * H2)) * 100,
    },
    delivery,
    style,
  };
}

function addFinding(list, severity, code, message, fix, measured, expected) {
  list.push({ severity, code, message, fix, measured, expected });
}

export async function checkPicture(
  file,
  rule,
  { strictViewBox = false, includeStyle = false, iconPair = null, iconsDir = null, svgText = null } = {}
) {
  const m = await measure(file, rule, { includeStyle, svgText });
  const findings = [];
  const warnings = [];
  const frameRatio = rule.w / rule.h;
  const vbHint = rule.viewBox ? `0 0 ${rule.viewBox[0]} ${rule.viewBox[1]}` : `0 0 ${rule.w} ${rule.h}`;

  // 0. Disallowed embedded SVG elements, external references, and inline event handlers.
  if (m.markup.forbiddenTags.length > 0) {
    addFinding(
      findings,
      "error",
      "FORBIDDEN_SVG_ELEMENT",
      `Disallowed SVG element(s) found: ${m.markup.forbiddenTags.map((t) => `<${t}>`).join(", ")}.`,
      `Remove all ${m.markup.forbiddenTags.map((t) => `<${t}>`).join(", ")} elements so the illustration contains only pure vector ink paths (no scripts, bitmaps, or text).`,
      m.markup.forbiddenTags,
      []
    );
  }
  if (m.markup.eventHandlers.length > 0) {
    addFinding(
      findings,
      "error",
      "FORBIDDEN_EVENT_HANDLER",
      `Inline event handler attribute(s) found: ${m.markup.eventHandlers.join(", ")}.`,
      "Remove all inline on* event handler attributes from the SVG.",
      m.markup.eventHandlers,
      []
    );
  }
  if (m.markup.externalRefs.length > 0) {
    addFinding(
      findings,
      "error",
      "FORBIDDEN_EXTERNAL_REF",
      `External or data href reference(s) found: ${m.markup.externalRefs.join(", ")}.`,
      "Remove external, data:, or javascript: href/xlink:href URLs; keep all ink self-contained as vector paths.",
      m.markup.externalRefs,
      []
    );
  }

  // 1. viewBox & aspect ratio (never silently letterbox).
  if (!m.header || !m.header.viewBox || m.header.viewBox.width <= 0 || m.header.viewBox.height <= 0) {
    addFinding(
      findings,
      "error",
      "BAD_VIEWBOX",
      "SVG is missing a valid viewBox attribute.",
      `Add viewBox="${vbHint}" (matching the ${rule.w}×${rule.h} pt ${rule.kind} aspect ratio) on the root <svg> element.`,
      m.header?.viewBox ?? null,
      vbHint
    );
  } else {
    const vb = m.header.viewBox;
    const vbRatio = vb.width / vb.height;
    if (Math.abs(vbRatio - frameRatio) / frameRatio > RATIO_TOLERANCE) {
      addFinding(
        findings,
        "error",
        "VIEWBOX_RATIO",
        `viewBox ${vb.width}×${vb.height} has ratio ${vbRatio.toFixed(3)}, expected ${frameRatio.toFixed(3)} for ${rule.kind} (${rule.w}×${rule.h} pt).`,
        `Redraw or reframe the artwork on a ${vbHint} viewBox so it matches the ${rule.w}×${rule.h} pt ${rule.kind} aspect ratio instead of letterboxing.`,
        vbRatio,
        frameRatio
      );
    } else if (
      rule.viewBox &&
      (vb.minX !== 0 || vb.minY !== 0 || vb.width !== rule.viewBox[0] || vb.height !== rule.viewBox[1])
    ) {
      const target = strictViewBox ? findings : warnings;
      addFinding(
        target,
        strictViewBox ? "error" : "warning",
        "VIEWBOX_UNITS",
        `viewBox is "${vb.minX} ${vb.minY} ${vb.width} ${vb.height}"; canonical ${rule.kind} viewBox is "${vbHint}".`,
        `Scale the SVG coordinates into viewBox="${vbHint}" so motion coordinates and unit conversions stay consistent across the set.`,
        [vb.minX, vb.minY, vb.width, vb.height],
        [0, 0, rule.viewBox[0], rule.viewBox[1]]
      );
    }
  }
  if (m.header?.width && m.header?.height) {
    const dimRatio = m.header.width / m.header.height;
    if (Math.abs(dimRatio - frameRatio) / frameRatio > RATIO_TOLERANCE) {
      addFinding(
        findings,
        "error",
        "DIMENSIONS_RATIO",
        `SVG width/height ${m.header.width}×${m.header.height} has ratio ${dimRatio.toFixed(3)}, expected ${frameRatio.toFixed(3)}.`,
        `Set root width="${rule.viewBox ? rule.viewBox[0] : rule.w}" height="${rule.viewBox ? rule.viewBox[1] : rule.h}" to match the ${rule.kind} aspect ratio.`,
        dimRatio,
        frameRatio
      );
    }
  }

  if (m.empty) {
    addFinding(
      findings,
      "error",
      "EMPTY_INK",
      "No visible ink pixels were rendered inside the frame.",
      `Draw visible paths using fill="currentColor" inside viewBox="${vbHint}" and ensure opacity is not 0.`,
      0,
      rule.dark
    );
    return { ok: false, metrics: m, findings, warnings };
  }

  // 2. Ink height.
  const [hMin, hMax] = rule.height;
  if (m.height < hMin) {
    const targetH = (hMin + hMax) / 2;
    const pct = ((targetH / m.height - 1) * 100).toFixed(0);
    addFinding(
      findings,
      "error",
      "INK_HEIGHT",
      `Ink height is ${m.height.toFixed(1)} pt, below ${hMin}–${hMax} pt for ${rule.kind}.`,
      `Scale the artwork up by roughly ${pct}% (to ${hMin}–${hMax} pt tall) so it shares the same visual height as neighbouring ${rule.kind} pictures.`,
      m.height,
      rule.height
    );
  } else if (m.height > hMax) {
    const targetH = (hMin + hMax) / 2;
    const pct = ((1 - targetH / m.height) * 100).toFixed(0);
    addFinding(
      findings,
      "error",
      "INK_HEIGHT",
      `Ink height is ${m.height.toFixed(1)} pt, above ${hMin}–${hMax} pt for ${rule.kind}.`,
      `Scale the artwork down by roughly ${pct}% (to ${hMin}–${hMax} pt tall) so it does not crowd the frame or jump above neighbouring ${rule.kind} pictures.`,
      m.height,
      rule.height
    );
  }

  // 3. Ground gap (bottom).
  const [bMin, bMax] = rule.bottom;
  if (m.bottom < bMin) {
    const shift = (bMin - m.bottom).toFixed(1);
    addFinding(
      findings,
      "error",
      "GROUND_GAP",
      `Ground gap is ${m.bottom.toFixed(1)} pt, below ${bMin}–${bMax} pt for ${rule.kind}.`,
      `Raise the artwork by at least ${shift} pt so its lowest ink rests on the shared ${bMin}–${bMax} pt ground line above the bottom edge.`,
      m.bottom,
      rule.bottom
    );
  } else if (m.bottom > bMax) {
    const shift = (m.bottom - bMax).toFixed(1);
    addFinding(
      findings,
      "error",
      "GROUND_GAP",
      `Ground gap is ${m.bottom.toFixed(1)} pt, above ${bMin}–${bMax} pt for ${rule.kind}.`,
      `Lower the artwork by at least ${shift} pt so it sits firmly on the shared ${bMin}–${bMax} pt ground line instead of floating.`,
      m.bottom,
      rule.bottom
    );
  }

  // 4. Horizontal centre (both bounding box and 60/40 box+mass weighted metric).
  if (Math.abs(m.box) > rule.centre) {
    const dir = m.box > 0 ? "left" : "right";
    const amt = Math.abs(m.box).toFixed(1);
    addFinding(
      findings,
      "error",
      "CENTRE_BOX",
      `Horizontal box centre is ${m.box >= 0 ? "+" : ""}${m.box.toFixed(1)} pt (limit ±${rule.centre} pt).`,
      `Shift the artwork about ${amt} pt to the ${dir} so its ink bounding box stays within ±${rule.centre} pt of the horizontal centre.`,
      m.box,
      [-rule.centre, rule.centre]
    );
  }
  if (Math.abs(m.centre) > rule.centre) {
    const dir = m.centre > 0 ? "left" : "right";
    const amt = Math.abs(m.centre).toFixed(1);
    const [wb, wm] = rule.centreWeights;
    addFinding(
      findings,
      "error",
      "CENTRE_WEIGHTED",
      `Weighted horizontal centre (${Math.round(wb * 100)}/${Math.round(wm * 100)} box+mass) is ${m.centre >= 0 ? "+" : ""}${m.centre.toFixed(1)} pt (limit ±${rule.centre} pt).`,
      `Shift the artwork about ${amt} pt to the ${dir} or rebalance heavy dark ink so the weighted visual centre stays within ±${rule.centre} pt.`,
      m.centre,
      [-rule.centre, rule.centre]
    );
  }

  // 5. Darkness.
  const [dMin, dMax] = rule.dark;
  if (m.dark < dMin) {
    addFinding(
      findings,
      "error",
      "DARKNESS",
      `Darkness is ${(m.dark * 100).toFixed(1)}%, below ${(dMin * 100).toFixed(0)}–${(dMax * 100).toFixed(0)}% for ${rule.kind}.`,
      `Thicken the primary strokes or add one solid black anchor shape until ink covers ${(dMin * 100).toFixed(0)}–${(dMax * 100).toFixed(0)}% of the frame.`,
      m.dark,
      rule.dark
    );
  } else if (m.dark > dMax) {
    addFinding(
      findings,
      "error",
      "DARKNESS",
      `Darkness is ${(m.dark * 100).toFixed(1)}%, above ${(dMin * 100).toFixed(0)}–${(dMax * 100).toFixed(0)}% for ${rule.kind}.`,
      `Open up solid fills into hollow shapes, thin the heaviest strokes, or remove secondary marks to restore quiet empty space under ${(dMax * 100).toFixed(0)}%.`,
      m.dark,
      rule.dark
    );
  }

  // 6. Stroke width range (15th percentile thin end).
  const [sMin, sMax] = rule.stroke;
  if (m.stroke < sMin) {
    addFinding(
      findings,
      "error",
      "STROKE_WIDTH",
      `Thin strokes measure ${m.stroke.toFixed(2)} pt (p15), below ${sMin}–${sMax} pt for ${rule.kind}.`,
      `Thicken the thinnest lines to at least ${sMin} pt at real size${rule.viewBox ? ` (about ${((sMin * rule.viewBox[0]) / rule.w).toFixed(1)} units in the ${rule.viewBox[0]}×${rule.viewBox[1]} viewBox)` : ""} so they stay crisp at 1x.`,
      m.stroke,
      rule.stroke
    );
  } else if (m.stroke > sMax) {
    addFinding(
      findings,
      "error",
      "STROKE_WIDTH",
      `Thin strokes measure ${m.stroke.toFixed(2)} pt (p15), above ${sMin}–${sMax} pt for ${rule.kind}.`,
      `Taper and lighten the thinner strokes down into the ${sMin}–${sMax} pt range so the drawing feels calm instead of chunky.`,
      m.stroke,
      rule.stroke
    );
  }

  // 7. Edge margin.
  if (m.edge < rule.edgeMargin) {
    const sides = m.edgeSides.length ? m.edgeSides.join(", ") : "frame";
    const needed = (rule.edgeMargin - m.edge).toFixed(1);
    addFinding(
      findings,
      "error",
      "EDGE_MARGIN",
      `Ink comes within ${m.edge.toFixed(2)} pt of the ${sides} edge (minimum ${rule.edgeMargin} pt).`,
      `Move or trim the drawing inward away from the ${sides} edge by at least ${needed} pt so anti-aliasing is never clipped.`,
      m.edge,
      rule.edgeMargin
    );
  }

  // 8. Stroke count (<= recipe.strokes).
  if (m.strokes > rule.strokes) {
    const over = m.strokes - rule.strokes;
    addFinding(
      findings,
      "error",
      "STROKE_COUNT",
      `Counted ${m.strokes} strokes/marks (${m.markup.vectorMarks} vector marks, ${m.components} ink components), exceeding the ${rule.strokes} limit for ${rule.kind}.`,
      `Remove at least ${over} secondary detail(s) or merge fragmented strokes into fewer, longer continuous brush gestures so the count stays at or below ${rule.strokes}.`,
      m.strokes,
      rule.strokes
    );
  }

  // 9. Smallest gap between non-touching ink components.
  if (m.minGap !== null && m.minGap < rule.minGap) {
    const where = m.minGapAt ? ` near (${m.minGapAt[0]}, ${m.minGapAt[1]}) pt` : "";
    const delta = (rule.minGap - m.minGap).toFixed(1);
    addFinding(
      findings,
      "error",
      "MIN_GAP",
      `Smallest gap between separate ink shapes is ${m.minGap.toFixed(2)} pt${where} (minimum ${rule.minGap} pt for ${rule.kind}).`,
      `Either join those two shapes cleanly or pull them apart by at least ${delta} pt${where} so they do not form a tight tangency at 1x.`,
      m.minGap,
      rule.minGap
    );
  }

  // 10. Light & dark polarity verification.
  if (!m.polarity.usesCurrentColor) {
    addFinding(
      findings,
      "error",
      "POLARITY_MISSING_CURRENT_COLOR",
      "SVG does not reference currentColor.",
      'Wrap the ink paths in <g id="ink" fill="currentColor"> so the picture automatically adapts to light and dark surfaces.',
      false,
      true
    );
  }
  if (m.polarity.hardcodedColors.length > 0) {
    addFinding(
      findings,
      "error",
      "POLARITY_HARDCODED",
      `Found hardcoded paint value(s): ${m.polarity.hardcodedColors.join(", ")}.`,
      'Replace hardcoded ink colors with currentColor and remove opaque white/background fills (use transparent interiors with fill-rule="evenodd").',
      m.polarity.hardcodedColors,
      "currentColor"
    );
  }
  const minContrast = rule.surfaces.minContrast;
  for (const s of m.polarity.surfaces) {
    if (s.medianContrast < minContrast) {
      addFinding(
        findings,
        "error",
        "POLARITY_CONTRAST",
        `Core ink contrast on ${s.name} (${s.background}) is ${s.medianContrast.toFixed(1)}:1 (minimum ${minContrast}:1).`,
        `Replace fixed or semi-transparent colors with full-opacity currentColor so ink stays legible on ${s.mode} surfaces like ${s.background}.`,
        s.medianContrast,
        minContrast
      );
    }
  }
  if (m.polarity.whitePatchPct > 0.2 && m.polarity.whitePatchPixels >= 10) {
    addFinding(
      findings,
      "error",
      "POLARITY_PATCH",
      `${m.polarity.whitePatchPct.toFixed(1)}% of pixels appear on dark backgrounds but vanish on white (opaque light patch).`,
      'Remove paper-colored or white cover patches and cut open interiors using transparent fill-rule="evenodd" paths (or true overlap masks).',
      m.polarity.whitePatchPct,
      0
    );
  }
  if (m.polarity.darkStuckPct > 0.2 && m.polarity.darkStuckPixels >= 10) {
    addFinding(
      findings,
      "error",
      "POLARITY_STUCK",
      `${m.polarity.darkStuckPct.toFixed(1)}% of pixels appear on white but disappear on dark backgrounds (fixed dark ink).`,
      'Replace fixed black/dark fills (or omitted default-black fills) with fill="currentColor" so they invert cleanly in dark mode.',
      m.polarity.darkStuckPct,
      0
    );
  }

  // 11. Delivery size checks at 1x, 2x, 3x.
  for (const d of m.delivery) {
    const key = String(d.scale);
    const minRet = rule.delivery.minDarkRetention[key];
    const maxGrow = rule.delivery.maxDarkGrowth[key];
    const minSurv = rule.delivery.minComponentSurvival[key];
    if (minRet !== undefined && d.darkRatio < minRet) {
      addFinding(
        findings,
        "error",
        "DELIVERY_VANISH",
        `At ${d.scale}x (${d.width}×${d.height} px), ink retains ${(d.darkRatio * 100).toFixed(0)}% of its 4x dark coverage (minimum ${(minRet * 100).toFixed(0)}%).`,
        `Thicken thin strokes toward the recipe's ${sMin}–${sMax} pt range so lines do not break up or vanish at ${d.scale}x.`,
        d.darkRatio,
        minRet
      );
    }
    if (d.vanished > 0) {
      addFinding(
        findings,
        "error",
        "DELIVERY_VANISH",
        `At ${d.scale}x (${d.width}×${d.height} px), ${d.vanished} ink mark(s) drop below visible opacity (lowest peak alpha ${d.minPeak}/255).`,
        `Thicken the faintest mark(s) or drop delicate hairlines so every shape remains crisp at ${d.scale}x.`,
        d.minPeak,
        rule.delivery.minPeakAlpha[key]
      );
    }
    if (maxGrow !== undefined && d.darkRatio > maxGrow) {
      addFinding(
        findings,
        "error",
        "DELIVERY_MUDDY",
        `At ${d.scale}x (${d.width}×${d.height} px), dark coverage swells to ${d.darkRatio.toFixed(2)}× the 4x reference (maximum ${maxGrow}×).`,
        `Open up tightly packed strokes and simplify crowded detail so the drawing does not bleed into mud at ${d.scale}x.`,
        d.darkRatio,
        maxGrow
      );
    }
    if (minSurv !== undefined && d.tracked >= 2 && d.vanished === 0 && d.survivalRatio < minSurv) {
      addFinding(
        findings,
        "error",
        "DELIVERY_MUDDY",
        `At ${d.scale}x (${d.width}×${d.height} px), ${d.tracked} separate ink shapes collapse into ${d.distinct} (${(d.survivalRatio * 100).toFixed(0)}%, minimum ${(minSurv * 100).toFixed(0)}%).`,
        `Increase spacing between neighbouring shapes (at least ${rule.minGap} pt) or fuse shapes that are meant to touch so they do not muddy together at ${d.scale}x.`,
        d.survivalRatio,
        minSurv
      );
    }
  }

  if (m.style && typeof m.style.mirror === "number" && m.style.mirror > 0.6) {
    addFinding(
      warnings,
      "warning",
      "MIRROR_SYMMETRY",
      `Advisory mirror overlap is ${m.style.mirror.toFixed(2)} (style guide ceiling 0.60).`,
      "Tilt or offset secondary marks slightly so the drawing feels hand-drawn rather than mirrored.",
      m.style.mirror,
      0.6
    );
  }

  // Optional paired icon availability check when --icons is provided.
  if (iconsDir && iconPair) {
    const slug = iconPair.icon || iconPair.fallbackIcon;
    if (slug && !resolveIconFile(iconsDir, slug)) {
      addFinding(
        warnings,
        "warning",
        "ICON_MISSING",
        `Paired icon "${slug}.svg" was not found under ${iconsDir}.`,
        `Add ${slug}.svg to the icons directory or update the icon pair in recipe.json.`,
        slug,
        iconsDir
      );
    }
  }

  return { ok: findings.length === 0, metrics: m, findings, warnings };
}

export async function checkSet(
  setInput,
  {
    recipePath = null,
    file = null,
    kind = null,
    scan = false,
    iconsDir = null,
    strictViewBox = false,
    includeStyle = false,
    failUnregistered = false,
  } = {}
) {
  const setDir = setInput ? resolveSetDir(setInput) : null;
  if (setDir && !existsSync(setDir) && !file) {
    const err = new Error(`Set directory does not exist: ${setInput}`);
    err.code = "ERR_USAGE";
    throw err;
  }
  const resolvedRecipe = resolveRecipePath(setDir, recipePath);
  const recipe = loadRecipe(resolvedRecipe);
  const rules = buildRules(recipe);
  if (kind && !Object.hasOwn(rules, kind)) {
    const err = new Error(`Unknown kind "${kind}". Valid kinds: ${Object.keys(rules).join(", ")}.`);
    err.code = "ERR_USAGE";
    throw err;
  }
  const iconPairs = loadIconPairs(setDir, recipe);
  const resolvedIconsDir = iconsDir ? resolve(iconsDir) : null;

  let source = "file";
  let items = [];
  let unregistered = [];
  if (file) {
    const abs = resolve(file);
    if (!existsSync(abs)) {
      const err = new Error(`SVG file does not exist: ${file}`);
      err.code = "ERR_USAGE";
      throw err;
    }
    const inferredKind = kind || basename(dirname(abs));
    if (!rules[inferredKind]) {
      const err = new Error(
        `Could not infer a valid kind for ${file}. Pass --kind <${Object.keys(rules).join("|")}>.`
      );
      err.code = "ERR_USAGE";
      throw err;
    }
    const name = basename(abs, extname(abs));
    items = [{ id: `${recipe.idPrefix ?? recipe.name}/${name}`, name, kind: inferredKind, src: basename(abs), file: abs, exists: true }];
  } else {
    const discovered = discoverPictures(setDir, recipe, { scan, kindFilter: kind });
    source = discovered.source;
    items = discovered.items;
    unregistered = discovered.unregistered ?? [];
  }

  const results = [];
  for (const item of items) {
    if (!item.exists) {
      results.push({
        id: item.id,
        kind: item.kind,
        name: item.name,
        src: item.src,
        ok: false,
        metrics: null,
        findings: [
          {
            severity: "error",
            code: "MISSING_FILE",
            message: `Catalog entry "${item.id}" points to missing file ${item.src}.`,
            fix: `Create ${item.src} or remove the entry from catalog.json.`,
            measured: null,
            expected: item.src,
          },
        ],
        warnings: [],
      });
      continue;
    }
    const pairKey = `${item.kind}/${item.name}`;
    const iconPair = iconPairs[pairKey] ?? (item.icon ? { icon: item.icon } : null);
    const res = await checkPicture(item.file, rules[item.kind], {
      strictViewBox,
      includeStyle,
      iconPair,
      iconsDir: resolvedIconsDir,
    });
    results.push({
      id: item.id,
      kind: item.kind,
      name: item.name,
      src: item.src,
      icon: iconPair?.icon ?? iconPair?.fallbackIcon ?? null,
      ok: res.ok,
      metrics: res.metrics,
      findings: res.findings,
      warnings: res.warnings,
    });
  }

  const passed = results.filter((r) => r.ok).length;
  const failed = results.length - passed;
  const unregisteredFailed = Boolean(failUnregistered && unregistered.length > 0);
  return {
    set: recipe.name,
    setDir,
    recipePath: resolvedRecipe,
    source,
    ok: failed === 0 && !unregisteredFailed,
    summary: { total: results.length, passed, failed, unregistered: unregistered.length },
    unregistered,
    results,
  };
}

function formatTable(report) {
  const lines = [];
  if (report.results.length === 0) {
    lines.push(
      `No SVG pictures found for set "${report.set}" (source: ${report.source}). Recipe is valid.`
    );
    if (report.unregistered?.length) {
      lines.push(
        `Unregistered SVG file(s) skipped (${report.unregistered.length}): ${report.unregistered.join(", ")}`
      );
      lines.push("  Tip: register them in catalog.json or pass --scan to inspect folders directly.");
    }
    return lines.join("\n");
  }
  const nameWidth = Math.max(18, ...report.results.map((r) => `${r.kind}/${r.name}`.length));
  const header = [
    "STAT",
    "PICTURE".padEnd(nameWidth),
    "H".padStart(5),
    "BOT".padStart(5),
    "BOX".padStart(6),
    "CTR".padStart(6),
    "DARK".padStart(6),
    "STRK".padStart(5),
    "CNT".padStart(3),
    "GAP".padStart(5),
    "POL",
    "1x/2x/3x",
  ].join("  ");
  lines.push(header);
  lines.push("-".repeat(header.length));

  for (const r of report.results) {
    const label = `${r.kind}/${r.name}`.padEnd(nameWidth);
    const stat = r.ok ? (r.warnings.length ? "warn" : "ok  ") : "MISS";
    const m = r.metrics;
    if (!m || m.empty) {
      lines.push(`${stat}  ${label}  (empty or missing)`);
    } else {
      const polOk = !r.findings.some((f) => f.code.startsWith("POLARITY_"));
      const delCodes = new Set(r.findings.filter((f) => f.code.startsWith("DELIVERY_")).map((f) => f.code));
      const delStr = m.delivery
        .map((d) => `${Math.round(d.darkRatio * 100)}%`)
        .join("/");
      const gapStr = m.minGap === null ? "  n/a" : m.minGap.toFixed(2).padStart(5);
      lines.push(
        [
          stat,
          label,
          m.height.toFixed(1).padStart(5),
          m.bottom.toFixed(1).padStart(5),
          `${m.box >= 0 ? "+" : ""}${m.box.toFixed(1)}`.padStart(6),
          `${m.centre >= 0 ? "+" : ""}${m.centre.toFixed(1)}`.padStart(6),
          `${(m.dark * 100).toFixed(1)}%`.padStart(6),
          m.stroke.toFixed(2).padStart(5),
          String(m.strokes).padStart(3),
          gapStr,
          polOk ? "ok " : "BAD",
          delCodes.size ? `${delStr}!` : delStr,
        ].join("  ")
      );
    }
    for (const f of r.findings) {
      lines.push(`      [${f.code}] ${f.message}`);
      lines.push(`        Fix: ${f.fix}`);
    }
    for (const w of r.warnings) {
      lines.push(`      [WARN:${w.code}] ${w.message}`);
      lines.push(`        Tip: ${w.fix}`);
    }
  }
  lines.push("");
  lines.push(
    `Checked ${report.summary.total} picture(s) in "${report.set}" (source: ${report.source}): ${report.summary.passed} passed, ${report.summary.failed} failed.`
  );
  if (report.unregistered?.length) {
    lines.push(
      `Unregistered SVG file(s) left out of catalog.json (${report.unregistered.length}): ${report.unregistered.join(", ")}`
    );
    lines.push("  Tip: register them in catalog.json (or pass --fail-unregistered / --strict to enforce completeness).");
  }
  return lines.join("\n");
}

function parseCliArgs(argv) {
  const opts = {
    setInput: null,
    recipePath: null,
    file: null,
    kind: null,
    scan: false,
    iconsDir: null,
    strictViewBox: false,
    includeStyle: false,
    requireNonEmpty: false,
    failUnregistered: false,
    json: false,
    help: false,
  };
  const positional = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") opts.help = true;
    else if (arg === "--json") opts.json = true;
    else if (arg === "--scan") opts.scan = true;
    else if (arg === "--strict-viewbox") opts.strictViewBox = true;
    else if (arg === "--style") opts.includeStyle = true;
    else if (arg === "--require-non-empty") opts.requireNonEmpty = true;
    else if (arg === "--fail-unregistered") opts.failUnregistered = true;
    else if (arg === "--strict") {
      opts.strictViewBox = true;
      opts.requireNonEmpty = true;
      opts.failUnregistered = true;
    }
    else if (arg === "--recipe" && argv[i + 1]) opts.recipePath = argv[++i];
    else if (arg === "--file" && argv[i + 1]) opts.file = argv[++i];
    else if (arg === "--kind" && argv[i + 1]) opts.kind = argv[++i];
    else if (arg === "--icons" && argv[i + 1]) opts.iconsDir = argv[++i];
    else if (arg.startsWith("-")) {
      const err = new Error(`Unknown option: ${arg}`);
      err.code = "ERR_USAGE";
      throw err;
    } else positional.push(arg);
  }
  opts.setInput = positional[0] ?? null;
  if (!opts.recipePath && positional[1]) opts.recipePath = positional[1];
  return opts;
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    const opts = parseCliArgs(process.argv.slice(2));
    if (opts.help || (!opts.setInput && !opts.file)) {
      console.log(
        "Usage: node scripts/set/check-set.mjs <set-dir-or-name> [recipe.json] [--kind <k>] [--file <svg>] [--scan] [--icons <dir>] [--strict-viewbox] [--fail-unregistered] [--require-non-empty] [--strict] [--style] [--json]"
      );
      process.exit(opts.help ? 0 : 2);
    }
    const report = await checkSet(opts.setInput, opts);
    if (opts.json) {
      const serialized = {
        ...report,
        setDir: report.setDir ? relative(REPO_ROOT, report.setDir).replaceAll("\\", "/") || "." : null,
        recipePath: relative(REPO_ROOT, report.recipePath).replaceAll("\\", "/"),
      };
      console.log(JSON.stringify(serialized, null, 2));
    } else {
      console.log(formatTable(report));
    }
    if (!report.ok || (opts.requireNonEmpty && report.summary.total === 0)) {
      process.exit(1);
    }
    process.exit(0);
  } catch (err) {
    console.error(err.message || String(err));
    process.exit(err.code === "ERR_USAGE" || err.code === "ERR_INVALID_RECIPE" ? 2 : 1);
  }
}
