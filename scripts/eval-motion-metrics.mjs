/**
 * Quantitative Cinematic Motion Telemetry & Eval CLI
 *
 * Evaluates Ink stories on objective kinematic and craft dimensions across both
 * transform (`move`/`drive`) and path-vertex (`bend`) animation:
 *  - readableAtDelivery: hero displacement >= 2.0 CSS px at primary delivery width (64 / 160 / 520 px)
 *  - maHoldMs / deadPlateauWarning: living recognition hold inside Act II (22%..70%) without static plateau
 *  - timingContrast: peak speed vs recognition-hold speed
 *  - overlapSpreadMs / distinctPeakBuckets: phase stagger across distinct moving actors
 *  - peakCount / doubleBobWarning: single-arc focus vs same-actor double-bob (distinct from speaker turns)
 *  - tailRatio / lateShadowResidual: quietness in 88%..100% and shadow decay by 92%/96%
 *  - restExact: 0.00% rest identity across all SVG `d` and `transform` attributes at 0 and duration
 *  - bendSizeRatio: non-hinged bend bounding-box diagonal stability at peak vs rest
 *  - hardCraftPass: zero camera motion, zero unhinged scale/skew, zero smear/spark/cameraBreath, explicit zeta >= 0.65
 *
 * Usage:
 *   node scripts/eval-motion-metrics.mjs [--repo <dir>] [--out <file>] [--story <name[,name]>] [--strict]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const DEFAULT_REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const REVIEW_WIDTH = {
  "micro-spot": 64,
  compact: 160,
  canvas: 520,
};

const HINGED = {
  "welcome-canvas": ["door"],
  "recents-canvas": ["binder-cover", "ribbon-bookmark"],
  "first-project-micro": ["folder-front"],
};

const EYE_RE = /(^|-)eyes?$|eyelid/;

const normAngle = (deg) => ((((deg + 180) % 360) + 360) % 360) - 180;

function parseArgs(argv) {
  const opts = { repo: DEFAULT_REPO, out: null, stories: null, strict: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--repo" && argv[i + 1]) {
      opts.repo = path.resolve(argv[++i]);
    } else if (arg === "--out" && argv[i + 1]) {
      opts.out = path.resolve(argv[++i]);
    } else if (arg === "--story" && argv[i + 1]) {
      const raw = argv[++i]
        .split(",")
        .map((s) => s.trim().replace(/^ink\//, "").replace(/\.mjs$/, ""))
        .filter(Boolean);
      opts.stories = opts.stories ? [...opts.stories, ...raw] : raw;
    } else if (arg === "--strict") {
      opts.strict = true;
    }
  }
  return opts;
}

function parseCoords(text) {
  if (!text) return new Float64Array(0);
  const out = [];
  const n = text.length;
  for (let i = 0; i < n; ) {
    const c = text.charCodeAt(i);
    if (c === 45 || c === 43 || c === 46 || (c > 47 && c < 58)) {
      const start = i++;
      while (i < n) {
        const ch = text.charCodeAt(i);
        if ((ch > 47 && ch < 58) || ch === 46) i++;
        else if ((ch === 101 || ch === 69) && i + 1 < n) {
          const s = text.charCodeAt(++i);
          if (s === 43 || s === 45) i++;
        } else break;
      }
      out.push(+text.slice(start, i));
    } else {
      i++;
    }
  }
  return Float64Array.from(out);
}

function bboxDiag(coords) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i + 1 < coords.length; i += 2) {
    const x = coords[i];
    const y = coords[i + 1];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  if (!Number.isFinite(minX)) return 0;
  return Math.hypot(maxX - minX, maxY - minY);
}

function polyBounds(coords) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i + 1 < coords.length; i += 2) {
    const x = coords[i];
    const y = coords[i + 1];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return [minX, minY, maxX, maxY];
}

function pointInPoly(x, y, coords, bounds, margin = 24) {
  if (coords.length < 6) return true;
  if (x < bounds[0] - margin || x > bounds[2] + margin || y < bounds[1] - margin || y > bounds[3] + margin) {
    return false;
  }
  let inside = false;
  const n = coords.length >> 1;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = coords[2 * i];
    const yi = coords[2 * i + 1];
    const xj = coords[2 * j];
    const yj = coords[2 * j + 1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  if (inside || margin <= 0) return inside;
  const m2 = margin * margin;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = coords[2 * i];
    const yi = coords[2 * i + 1];
    const xj = coords[2 * j];
    const yj = coords[2 * j + 1];
    const dx = xj - xi;
    const dy = yj - yi;
    const len2 = dx * dx + dy * dy;
    let px = xi;
    let py = yi;
    if (len2 > 0) {
      const t = Math.max(0, Math.min(1, ((x - xi) * dx + (y - yi) * dy) / len2));
      px = xi + t * dx;
      py = yi + t * dy;
    }
    const ex = x - px;
    const ey = y - py;
    if (ex * ex + ey * ey <= m2) return true;
  }
  return false;
}

function findClipPolyNode(stage, node) {
  const clipAttr = node.parentNode?.getAttribute?.("clip-path") ?? "";
  const m = clipAttr.match(/^url\(#([^)]+)\)$/);
  if (!m) return null;
  return stage.svg.querySelector(`[id="${m[1]}"] polygon`);
}

function closestActor(node) {
  for (let cur = node; cur; cur = cur.parentNode) {
    const actor = cur.getAttribute?.("data-actor");
    if (actor) return actor;
  }
  return "base";
}

function isInsideMask(node) {
  for (let cur = node; cur; cur = cur.parentNode) {
    if (cur.tagName === "mask") return true;
  }
  return false;
}

function moveTargetLabel(target) {
  if (typeof target === "string") return target;
  const mover = target?.getAttribute?.("data-mover");
  if (mover) return mover;
  const actor = target?.getAttribute?.("data-actor");
  if (actor) return actor;
  return null;
}

function isOccluderMover(target) {
  if (typeof target === "string") return false;
  const label = moveTargetLabel(target) ?? "";
  if (label === "solid" || /-hole$/.test(label)) return true;
  if (!label && isInsideMask(target)) return true;
  return false;
}

function smooth3(arr) {
  const n = arr.length;
  const out = new Float64Array(n);
  if (n === 0) return out;
  out[0] = arr[0];
  out[n - 1] = arr[n - 1];
  for (let i = 1; i < n - 1; i++) {
    out[i] = (arr[i - 1] + arr[i] + arr[i + 1]) / 3;
  }
  return out;
}

function detectPeaks(series, peakDisp, steps) {
  if (!(peakDisp > 0)) return [];
  const sm = smooth3(series);
  const start = Math.max(1, Math.round(steps * 0.08));
  const end = Math.min(steps - 1, Math.round(steps * 0.72));
  const minPeak = peakDisp * 0.45;
  const candidates = [];

  let i = start;
  while (i <= end) {
    let j = i;
    while (j < end && Math.abs(sm[j + 1] - sm[i]) <= 1e-9) j++;
    const left = sm[i - 1];
    const right = sm[j + 1];
    if (sm[i] >= minPeak && sm[i] > left && sm[i] >= right && (sm[i] > right || j === end)) {
      candidates.push(Math.round((i + j) / 2));
    }
    i = j + 1;
  }

  // Merge candidates unless the valley between them drops >= 30% below the smaller peak.
  const retained = [];
  for (const idx of candidates) {
    if (!retained.length) {
      retained.push(idx);
      continue;
    }
    const prev = retained[retained.length - 1];
    let valley = Infinity;
    for (let k = prev; k <= idx; k++) {
      if (sm[k] < valley) valley = sm[k];
    }
    const smaller = Math.min(sm[prev], sm[idx]);
    if (valley <= smaller * 0.7) {
      retained.push(idx);
    } else if (sm[idx] > sm[prev]) {
      retained[retained.length - 1] = idx;
    }
  }
  return retained;
}

function checkStaticHardCraft(cleanSrc) {
  const issues = [];
  if (/\bsmear\s*\(/.test(cleanSrc)) issues.push("smear");
  if (/preset\s*:\s*["']spark["']/.test(cleanSrc)) issues.push("spark");
  if (/\bcameraBreath\s*\(/.test(cleanSrc)) issues.push("cameraBreath");
  for (const [, zeta] of cleanSrc.matchAll(/\bzeta\s*:\s*([+-]?[\d.]+)/g)) {
    if (Number(zeta) < 0.65) issues.push(`zeta<0.65(${zeta})`);
  }
  const chainCount = (cleanSrc.match(/\bfollowChain\s*\(/g) ?? []).length;
  const zetaCount = (cleanSrc.match(/\bzeta\s*:/g) ?? []).length;
  if (chainCount > zetaCount) issues.push("followChain-missing-zeta");
  return issues;
}

export async function evaluateStories(opts = {}) {
  const repo = opts.repo ? path.resolve(opts.repo) : DEFAULT_REPO;
  const { staged } = await import(pathToFileURL(path.join(repo, "test/fixtures/cinema-fixture.mjs")));
  const storiesDir = path.join(repo, "styles/ink-illustration/animation/stories");
  const allFiles = fs.readdirSync(storiesDir).filter((f) => f.endsWith(".mjs")).sort();

  let files = allFiles;
  if (opts.stories?.length) {
    const wanted = new Set(opts.stories);
    const available = new Set(allFiles.map((f) => f.slice(0, -4)));
    const missing = [...wanted].filter((name) => !available.has(name));
    if (missing.length) {
      throw new Error(`Unknown story name(s): ${missing.join(", ")}`);
    }
    files = allFiles.filter((f) => wanted.has(f.slice(0, -4)));
  }

  const results = [];

  for (const file of files) {
    const name = file.slice(0, -4);
    const abs = path.join(storiesDir, file);
    const src = fs.readFileSync(abs, "utf8");
    const cleanSrc = src.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, "");
    const story = (await import(pathToFileURL(abs))).default;
    const { stage, ctx } = await staged(story);

    const steps = 100;
    const dt = story.duration / steps;
    const craftIssues = checkStaticHardCraft(cleanSrc);

    // Camera nodes that must never receive transforms.
    const cameraNodes = new Set([stage.svg]);
    for (const layer of Object.values(stage.layers ?? {})) {
      for (let node = layer; node; node = node.parentNode) cameraNodes.add(node);
    }
    const cameraRest = [...cameraNodes].map((node) => [
      node,
      node.getAttribute("transform") ?? "",
      node.style?.transform ?? "",
    ]);
    for (const [target] of ctx.moves) {
      if (typeof target !== "string" && cameraNodes.has(target)) {
        craftIssues.push("camera-move");
        break;
      }
    }

    // Initial island artwork before any ctx.at() call.
    const initialIslandD = stage.svg.querySelectorAll("path[data-island]").map((n) => n.getAttribute("d") ?? "");

    // Snapshot rest state at t = 0.
    ctx.at(0, "seeking");
    const allNodes = stage.svg.all();
    const restAll = allNodes.map((n) => [n.getAttribute("d") ?? "", n.getAttribute("transform") ?? ""]);
    const restIslandD0 = stage.svg.querySelectorAll("path[data-island]").map((n) => n.getAttribute("d") ?? "");
    let restExact = initialIslandD.length === restIslandD0.length && initialIslandD.every((d, i) => d === restIslandD0[i]);

    // Identify direct back-layer non-island paths (created by mountContactShadow).
    const backShadowPaths = (stage.layers?.back?.children ?? []).filter(
      (n) => n.tagName === "path" && !n.hasAttribute("data-island")
    );

    // Prepare mask nodes set and allowed hinged set for scale/skew checks.
    const allowedHinged = new Set(HINGED[name] ?? []);
    const maskNodes = new Set([...stage.svg.querySelectorAll("mask")].flatMap((m) => m.all()));

    // Pre-index all data-island paths grouped by owning actor for DOM-vertex bend tracking.
    const islandEntries = [];
    for (const node of stage.svg.querySelectorAll("path[data-island]")) {
      const actor = closestActor(node);
      if (EYE_RE.test(actor)) continue;
      const restD = node.getAttribute("d") ?? "";
      const restCoords = parseCoords(restD);
      const clipNode = findClipPolyNode(stage, node);
      let restInClip = null;
      let restVisDiag = 0;
      let lastClipStr = null;
      let lastClipCoords = null;
      let lastClipBounds = null;
      if (clipNode) {
        lastClipStr = clipNode.getAttribute("points") ?? "";
        lastClipCoords = parseCoords(lastClipStr);
        lastClipBounds = polyBounds(lastClipCoords);
        const nPts = restCoords.length >> 1;
        restInClip = new Uint8Array(nPts);
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        for (let p = 0; p < nPts; p++) {
          const x = restCoords[2 * p];
          const y = restCoords[2 * p + 1];
          if (pointInPoly(x, y, lastClipCoords, lastClipBounds, 2)) {
            restInClip[p] = 1;
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
        restVisDiag = Number.isFinite(minX) ? Math.hypot(maxX - minX, maxY - minY) : 0;
      } else {
        restVisDiag = bboxDiag(restCoords);
      }
      islandEntries.push({
        node,
        actor,
        hinged: allowedHinged.has(actor),
        clipNode,
        restInClip,
        lastClipStr,
        lastClipCoords,
        lastClipBounds,
        restD,
        restCoords,
        restDiag: restVisDiag,
        prevD: restD,
        prevCoords: restCoords,
      });
    }

    // Collect per-actor displacement & speed series across steps = 0..100.
    const actorSeries = new Map();
    const getActor = (label) => {
      let entry = actorSeries.get(label);
      if (!entry) {
        entry = {
          label,
          disp: new Float64Array(steps + 1),
          speed: new Float64Array(steps + 1),
          moveDisp: new Float64Array(steps + 1),
          bendDisp: new Float64Array(steps + 1),
        };
        actorSeries.set(label, entry);
      }
      return entry;
    };

    // 1. Sample `move` / `drive` tracks directly.
    for (const [target, tracks] of ctx.moves) {
      if (isOccluderMover(target)) continue;
      const label = moveTargetLabel(target);
      if (!label || EYE_RE.test(label)) continue;
      const entry = getActor(label);
      let prevX = 0;
      let prevY = 0;
      let prevR = 0;
      for (let i = 0; i <= steps; i++) {
        const ms = (story.duration * i) / steps;
        const x = tracks.x ? tracks.x(ms) : 0;
        const y = tracks.y ? tracks.y(ms) : 0;
        const r = tracks.rotate ? normAngle(tracks.rotate(ms)) : 0;
        if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(r)) {
          craftIssues.push(`non-finite-move(${label})`);
        }
        const mag = Math.hypot(x, y) + Math.abs(r) * 4.5;
        entry.moveDisp[i] += mag;
        entry.disp[i] += mag;
        if (i > 0) {
          const dx = x - prevX;
          const dy = y - prevY;
          const dr = normAngle(r - prevR);
          entry.speed[i] += (Math.hypot(dx, dy) + Math.abs(dr) * 4.5) / dt;
        }
        prevX = x;
        prevY = y;
        prevR = r;
      }
    }

    // 2. Sample DOM vertex displacement for `bend()`, camera invariance, scale/skew, and shadow residuals.
    let lateShadowResidual = false;
    let cameraMoved = false;
    let invalidTransform = false;
    let badNumberInDom = false;

    for (let i = 0; i <= steps; i++) {
      const ms = (story.duration * i) / steps;
      ctx.at(ms, "seeking");

      // Late shadow check at u = 0.92 and u = 0.96.
      if (i === 92 || i === 96) {
        for (const p of backShadowPaths) {
          if ((p.getAttribute("d") ?? "").trim().length > 0) lateShadowResidual = true;
        }
      }

      // Check camera stillness and unhinged scale/skew at every 5th sample (21 samples across 0..100%).
      if (i % 5 === 0) {
        for (const [node, attr, css] of cameraRest) {
          if ((node.getAttribute("transform") ?? "") !== attr || (node.style?.transform ?? "") !== css) {
            cameraMoved = true;
          }
        }
        for (const node of allNodes) {
          if (maskNodes.has(node)) continue;
          const tf = `${node.getAttribute("transform") ?? ""} ${node.style?.transform ?? ""}`;
          if (tf.includes("NaN") || tf.includes("Infinity")) badNumberInDom = true;
          if (!/scale|skew/i.test(tf)) continue;
          const actor = node.getAttribute("data-actor") ?? node.parentNode?.getAttribute?.("data-actor") ?? node.tagName;
          if (EYE_RE.test(actor)) continue;
          if (/skew/i.test(tf) && !allowedHinged.has(actor)) invalidTransform = true;
          for (const [, sx, sy] of tf.matchAll(/scale\(\s*([-\d.]+)(?:[\s,]+([-\d.]+))?\s*\)/gi)) {
            const vals = [Number(sx), sy != null ? Number(sy) : Number(sx)];
            const [least, most] = allowedHinged.has(actor) ? [0.84, 1.03] : [1, 1];
            if (vals.some((v) => v < least - 1e-4 || v > most + 1e-4)) invalidTransform = true;
          }
        }
      }

      // Per-actor max vertex displacement & max vertex velocity across data-island paths.
      const frameActorDisp = new Map();
      const frameActorStep = new Map();
      for (const item of islandEntries) {
        const curD = item.node.getAttribute("d") ?? "";
        if (curD === item.restD && item.prevD === item.restD) continue;
        if (curD.includes("NaN") || curD.includes("Infinity")) badNumberInDom = true;

        const curCoords = curD === item.restD ? item.restCoords : curD === item.prevD ? item.prevCoords : parseCoords(curD);
        const base = item.restCoords;
        const prev = item.prevCoords;

        if (curCoords.length === base.length) {
          let maxDisp = 0;
          let maxStep = 0;
          const mask = item.restInClip;
          let curClip = null;
          let curClipBounds = null;
          if (item.clipNode) {
            const ptsStr = item.clipNode.getAttribute("points") ?? "";
            if (ptsStr !== item.lastClipStr) {
              item.lastClipStr = ptsStr;
              item.lastClipCoords = parseCoords(ptsStr);
              item.lastClipBounds = polyBounds(item.lastClipCoords);
            }
            curClip = item.lastClipCoords;
            curClipBounds = item.lastClipBounds;
          }
          for (let k = 0; k + 1 < curCoords.length; k += 2) {
            if (mask && !mask[k >> 1]) continue;
            const cx = curCoords[k];
            const cy = curCoords[k + 1];
            // Ignore vertices clipped out of a cut's clipPath polygon.
            if (curClip && !pointInPoly(cx, cy, curClip, curClipBounds, 4)) continue;
            const d0 = Math.hypot(cx - base[k], cy - base[k + 1]);
            if (d0 > maxDisp) maxDisp = d0;
            if (i > 0 && prev.length === curCoords.length) {
              const px = prev[k];
              const py = prev[k + 1];
              if (curClip && !pointInPoly(px, py, curClip, curClipBounds, 24)) continue;
              const ds = Math.hypot(cx - px, cy - py);
              if (ds > maxStep) maxStep = ds;
            }
          }
          if (maxDisp > (frameActorDisp.get(item.actor) ?? 0)) frameActorDisp.set(item.actor, maxDisp);
          if (maxStep > (frameActorStep.get(item.actor) ?? 0)) frameActorStep.set(item.actor, maxStep);
        }
        item.prevD = curD;
        item.prevCoords = curCoords;
      }

      for (const [actor, disp] of frameActorDisp) {
        const entry = getActor(actor);
        entry.bendDisp[i] = disp;
        entry.disp[i] += disp;
      }
      for (const [actor, stepDist] of frameActorStep) {
        const entry = getActor(actor);
        entry.speed[i] += stepDist / dt;
      }
    }

    if (cameraMoved) craftIssues.push("camera-transform");
    if (invalidTransform) craftIssues.push("unhinged-scale-or-skew");
    if (badNumberInDom) craftIssues.push("dom-nan-or-infinity");

    // Aggregate totals and per-actor peak telemetry.
    const totalDisp = new Float64Array(steps + 1);
    const totalSpeed = new Float64Array(steps + 1);
    const actorTracks = [];
    let maxHeroDispU = 0;

    for (const entry of actorSeries.values()) {
      let peakMag = 0;
      let peakIdx = 0;
      for (let i = 0; i <= steps; i++) {
        totalDisp[i] += entry.disp[i];
        totalSpeed[i] += entry.speed[i];
        if (entry.disp[i] > peakMag) {
          peakMag = entry.disp[i];
          peakIdx = i;
        }
      }
      if (peakMag > maxHeroDispU) maxHeroDispU = peakMag;
      if (peakMag >= 2.0) {
        actorTracks.push({
          label: entry.label,
          peakMag: +peakMag.toFixed(2),
          peakMs: Math.round((story.duration * peakIdx) / steps),
          peakU: +(peakIdx / steps).toFixed(2),
          disp: entry.disp,
        });
      }
    }

    let peakDisp = 0;
    let peakDispIdx = 0;
    let peakSpeed = 0;
    for (let i = 0; i <= steps; i++) {
      if (totalDisp[i] > peakDisp) {
        peakDisp = totalDisp[i];
        peakDispIdx = i;
      }
      if (totalSpeed[i] > peakSpeed) peakSpeed = totalSpeed[i];
    }

    // Measure bendSizeRatio at peakDispIdx on deformed non-hinged islands.
    ctx.at((story.duration * peakDispIdx) / steps, "seeking");
    let bendSizeRatio = 1.0;
    let worstRatioDrift = 0;
    for (const item of islandEntries) {
      if (item.hinged || item.restDiag < 20) continue;
      const curD = item.node.getAttribute("d") ?? "";
      if (curD === item.restD) continue;
      const curCoords = parseCoords(curD);
      if (curCoords.length !== item.restCoords.length) continue;
      let diag;
      if (item.restInClip) {
        const curClip = item.clipNode ? parseCoords(item.clipNode.getAttribute("points") ?? "") : null;
        const curClipBounds = curClip ? polyBounds(curClip) : null;
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        for (let k = 0; k + 1 < curCoords.length; k += 2) {
          if (!item.restInClip[k >> 1]) continue;
          const cx = curCoords[k];
          const cy = curCoords[k + 1];
          if (curClip && !pointInPoly(cx, cy, curClip, curClipBounds, 4)) continue;
          if (cx < minX) minX = cx;
          if (cx > maxX) maxX = cx;
          if (cy < minY) minY = cy;
          if (cy > maxY) maxY = cy;
        }
        diag = Number.isFinite(minX) ? Math.hypot(maxX - minX, maxY - minY) : item.restDiag;
      } else {
        diag = bboxDiag(curCoords);
      }
      const ratio = diag / item.restDiag;
      const drift = Math.abs(ratio - 1);
      if (Number.isFinite(ratio) && drift > worstRatioDrift) {
        worstRatioDrift = drift;
        bendSizeRatio = +ratio.toFixed(3);
      }
    }

    // Verify exact rest identity at t = 0 and t = duration after visiting peak.
    for (const t of [0, story.duration]) {
      ctx.at(t, "seeking");
      for (let n = 0; n < allNodes.length; n++) {
        const dNow = allNodes[n].getAttribute("d") ?? "";
        const tfNow = allNodes[n].getAttribute("transform") ?? "";
        if (dNow !== restAll[n][0] || tfNow !== restAll[n][1]) {
          restExact = false;
          break;
        }
      }
    }

    // Delivery-size readability (>= 2.0 CSS px at primary review width).
    const reviewW = REVIEW_WIDTH[story.format] ?? 160;
    const heroCssPx = +((maxHeroDispU / stage.width) * reviewW).toFixed(2);
    const stripCssPx = +((maxHeroDispU / stage.width) * 136).toFixed(2);
    const readableAtDelivery = heroCssPx >= 2.0;

    // Living ma hold inside u in [0.22, 0.70]: disp >= 45% peak AND speed <= 22% peakSpeed.
    let bestHoldSteps = 0;
    let curHold = 0;
    let holdMinSpeed = Infinity;
    for (let i = Math.round(steps * 0.22); i <= Math.round(steps * 0.7); i++) {
      if (peakDisp > 0 && totalDisp[i] >= peakDisp * 0.45 && totalSpeed[i] <= peakSpeed * 0.22) {
        curHold++;
        if (totalSpeed[i] < holdMinSpeed) holdMinSpeed = totalSpeed[i];
        if (curHold > bestHoldSteps) bestHoldSteps = curHold;
      } else {
        curHold = 0;
      }
    }
    const maHoldMs = Math.round(bestHoldSteps * dt);
    const timingContrast =
      peakSpeed > 0 && Number.isFinite(holdMinSpeed)
        ? +(peakSpeed / Math.max(holdMinSpeed, peakSpeed * 0.02)).toFixed(2)
        : 1.0;
    const deadPlateauWarning = maHoldMs > story.duration * 0.42 || !readableAtDelivery;

    // Single-arc vs same-actor double-bob detection.
    const peakIndices = detectPeaks(totalDisp, peakDisp, steps);
    const peakCount = peakIndices.length;
    const peakFracs = peakIndices.map((idx) => +(idx / steps).toFixed(2));
    const leadActorsAtPeaks = peakIndices.map((idx) => {
      let bestLabel = null;
      let bestVal = -1;
      for (const a of actorTracks) {
        if (a.disp[idx] > bestVal) {
          bestVal = a.disp[idx];
          bestLabel = a.label;
        }
      }
      return bestLabel;
    });
    const sameLeadActor =
      peakCount >= 2 &&
      leadActorsAtPeaks.filter(Boolean).length >= 2 &&
      new Set(leadActorsAtPeaks.filter(Boolean)).size < leadActorsAtPeaks.filter(Boolean).length;
    const doubleBobWarning = peakCount >= 3 || (peakCount === 2 && sameLeadActor);

    // Phase overlap / stagger across distinct moving actors.
    const sortedPeaks = actorTracks.map((a) => a.peakMs).sort((a, b) => a - b);
    let overlapSpreadMs = 0;
    let distinctPeakBuckets = 0;
    if (sortedPeaks.length >= 2) {
      overlapSpreadMs = Math.round(sortedPeaks.at(-1) - sortedPeaks[0]);
      distinctPeakBuckets = 1;
      let prev = sortedPeaks[0];
      for (let i = 1; i < sortedPeaks.length; i++) {
        if (sortedPeaks[i] - prev >= 55) {
          distinctPeakBuckets++;
          prev = sortedPeaks[i];
        }
      }
    } else if (sortedPeaks.length === 1) {
      distinctPeakBuckets = 1;
    }

    // Quiet tail (88%..100%) across both move and bend.
    let maxTailDisp = 0;
    for (let i = Math.round(steps * 0.88); i <= steps; i++) {
      if (totalDisp[i] > maxTailDisp) maxTailDisp = totalDisp[i];
    }
    const tailRatio = peakDisp > 0 ? +(maxTailDisp / peakDisp).toFixed(3) : 0;

    // Expanded code markers.
    const hasBend = /\bbend\s*\(/.test(cleanSrc);
    const hasEyeLead = /\beyeDart\s*\(/.test(cleanSrc) || (hasBend && /\beyeX\b/.test(cleanSrc));
    const hasBlink = /\bblink\s*\(/.test(cleanSrc) || (hasBend && /\beye[XY]\b/.test(cleanSrc) && /\blid\b/.test(cleanSrc));
    const hasBreath = /\bbreath\s*\(/.test(cleanSrc);
    const hasFollow = /\bfollowChain\s*\(/.test(cleanSrc);
    const hasShadow = /\bmountContactShadow\s*\(/.test(cleanSrc);
    const hasInkStroke = /\binkStroke\s*\(/.test(cleanSrc);
    const hasSweepReveal = /\bsweepReveal\s*\(/.test(cleanSrc);
    const hairlineFxPreset = /preset\s*:\s*["'](chime|gust)["']/.test(cleanSrc);

    const hardCraftPass = craftIssues.length === 0;

    // Objective kinematic readiness index (0..100).
    let kinScore = restExact && hardCraftPass ? 40 : 0;
    if (readableAtDelivery) kinScore += 15;
    if (maHoldMs >= 220) kinScore += 15;
    else if (maHoldMs >= 120) kinScore += 8;
    if (maHoldMs > story.duration * 0.45) kinScore -= 5;
    if (timingContrast >= 6) kinScore += 10;
    if (distinctPeakBuckets >= 3) kinScore += 10;
    else if (distinctPeakBuckets === 2) kinScore += 6;
    else if (actorTracks.length <= 1 && hasBend) kinScore += 4;
    if (!doubleBobWarning) kinScore += 5;
    if (tailRatio <= 0.08 && !lateShadowResidual) kinScore += 5;
    kinScore = Math.max(0, Math.min(100, kinScore));

    results.push({
      name,
      id: story.id,
      format: story.format,
      duration: story.duration,
      beats: story.beats.length,
      movingActors: actorTracks.length,
      distinctPeakBuckets,
      overlapSpreadMs,
      peakDisp: +peakDisp.toFixed(1),
      maxHeroDispU: +maxHeroDispU.toFixed(1),
      heroCssPx,
      stripCssPx,
      readableAtDelivery,
      peakTimeU: +(peakDispIdx / steps).toFixed(2),
      peakCount,
      peakFracs,
      doubleBobWarning,
      maHoldMs,
      deadPlateauWarning,
      timingContrast,
      tailRatio,
      lateShadowResidual,
      restExact,
      bendSizeRatio,
      hardCraftPass,
      craftIssues,
      markers: {
        eyeLead: hasEyeLead,
        blink: hasBlink,
        breath: hasBreath,
        followChain: hasFollow,
        bend: hasBend,
        contactShadow: hasShadow,
        inkStroke: hasInkStroke,
        sweepReveal: hasSweepReveal,
        hairlineFxPreset,
      },
      kinematicIndex: kinScore,
      says: story.says,
    });
  }

  const count = results.length;
  const avg = (fn, digits = 1) =>
    count ? +(results.reduce((s, r) => s + fn(r), 0) / count).toFixed(digits) : 0;

  return {
    repo,
    count,
    avgKinematicIndex: avg((r) => r.kinematicIndex, 1),
    avgMaHoldMs: count ? Math.round(results.reduce((s, r) => s + r.maHoldMs, 0) / count) : 0,
    zeroMaCount: results.filter((r) => r.maHoldMs < 120).length,
    lowOverlapCount: results.filter((r) => r.movingActors >= 2 && r.distinctPeakBuckets < 2).length,
    avgTimingContrast: avg((r) => r.timingContrast, 2),
    avgTailRatio: avg((r) => r.tailRatio, 3),
    unreadableCount: results.filter((r) => !r.readableAtDelivery).length,
    doubleBobCount: results.filter((r) => r.doubleBobWarning).length,
    deadPlateauCount: results.filter((r) => r.deadPlateauWarning).length,
    hairlineFxCount: results.filter((r) => r.markers.hairlineFxPreset).length,
    lateShadowCount: results.filter((r) => r.lateShadowResidual).length,
    restExactCount: results.filter((r) => r.restExact).length,
    hardCraftPassCount: results.filter((r) => r.hardCraftPass).length,
    weakestByKinematics: [...results]
      .sort((a, b) => a.kinematicIndex - b.kinematicIndex)
      .slice(0, 10)
      .map((r) => ({
        name: r.name,
        kin: r.kinematicIndex,
        heroCssPx: r.heroCssPx,
        maHoldMs: r.maHoldMs,
        contrast: r.timingContrast,
        buckets: r.distinctPeakBuckets,
        doubleBob: r.doubleBobWarning,
        tailRatio: r.tailRatio,
        lateShadow: r.lateShadowResidual,
      })),
    stories: results,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const opts = parseArgs(process.argv.slice(2));
  const summary = await evaluateStories(opts);

  if (opts.out) {
    fs.mkdirSync(path.dirname(opts.out), { recursive: true });
    fs.writeFileSync(opts.out, JSON.stringify(summary, null, 2));
  }

  const { stories, ...consoleSummary } = summary;
  if (opts.stories?.length) {
    console.log(JSON.stringify({ ...consoleSummary, stories }, null, 2));
  } else {
    console.log(JSON.stringify(consoleSummary, null, 2));
  }

  if (opts.strict && (summary.restExactCount !== summary.count || summary.hardCraftPassCount !== summary.count)) {
    const failed = stories
      .filter((r) => !r.restExact || !r.hardCraftPass)
      .map((r) => `${r.name}(restExact=${r.restExact}, craft=${r.craftIssues.join(",") || "ok"})`);
    console.error(`Strict check failed: ${failed.join("; ")}`);
    process.exit(1);
  }
}
