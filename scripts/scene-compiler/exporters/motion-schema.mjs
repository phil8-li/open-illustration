/**
 * Zero-dependency validator for `motion.json` v1 scenes (see `animation/motion.schema.json`).
 */

import { gzipSync } from "node:zlib";

export const MOTION_SCHEMA_VERSION = 1;
export const MOTION_MAX_GZIP_BYTES = 20000;

const FORMATS = new Set(["micro-spot", "compact", "canvas"]);
const ROOT_KEYS = new Set(["version", "name", "format", "width", "height", "durationMs", "loop", "parts"]);
const PART_KEYS = new Set(["id", "parent", "pivot", "ink", "hide", "draw", "bend", "tracks"]);
const DRAW_KEYS = new Set(["d", "width"]);
const BEND_KEYS = new Set(["ink", "hide"]);
const TRACK_KEYS = new Set(["x", "y", "rotate", "opacity", "drawOn", "bend"]);
const REST_VALUE = { x: 0, y: 0, rotate: 0, drawOn: 1, bend: 0 };

const NAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ID_RE = /^[A-Za-z0-9_:-]+$/;
const ARITY = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, Z: 0 };
const NUM_RE = /[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g;
const PATH_STEP_RE = /[\s,]+|([MmLlHhVvCcSsQqTtZz])|([-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?)/y;

/** Validate an SVG path `d` against the supported command set, strict finite numbers, and command arities. */
export function validateSvgPath(value, { allowEmpty = false } = {}) {
  if (typeof value !== "string") return "must be a string";
  const s = value.trim();
  if (!s) return allowEmpty ? null : "must not be empty";
  let pos = 0;
  let cmd = "";
  let argCount = 0;
  let sawFirst = false;

  const flush = () => {
    if (!cmd) return null;
    const arity = ARITY[cmd.toUpperCase()];
    if (arity === 0) return argCount === 0 ? null : `command ${cmd} takes no arguments`;
    if (argCount === 0 || argCount % arity !== 0) return `command ${cmd} expects a multiple of ${arity} numbers (got ${argCount})`;
    return null;
  };

  while (pos < s.length) {
    PATH_STEP_RE.lastIndex = pos;
    const m = PATH_STEP_RE.exec(s);
    if (!m) return `unexpected token near "${s.slice(pos, pos + 16)}"`;
    pos = PATH_STEP_RE.lastIndex;
    if (m[1]) {
      const err = flush();
      if (err) return err;
      if (!sawFirst && m[1].toUpperCase() !== "M") return `path must start with M/m (got ${m[1]})`;
      sawFirst = true;
      cmd = m[1];
      argCount = 0;
    } else if (m[2]) {
      if (!cmd) return `number before initial command near "${m[2]}"`;
      // Reject glued malformed decimals such as "1.2.3" (where a '.' immediately follows digits after a decimal).
      if (m[2].includes(".") && s[pos] === ".") return `malformed number "${m[2]}."`;
      const n = Number(m[2]);
      if (!Number.isFinite(n)) return `non-finite number "${m[2]}"`;
      argCount++;
    }
  }
  return flush();
}

const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const isNum = (v) => typeof v === "number" && Number.isFinite(v);

export function pathTemplate(d) {
  return d.replace(NUM_RE, "#").replace(/[\s,]+/g, " ").trim();
}

function unknownKeys(obj, allowed, where, errors) {
  for (const k of Object.keys(obj)) {
    if (!allowed.has(k)) errors.push(`${where}: unknown field "${k}"`);
  }
}

function checkPath(value, where, errors, allowEmpty = false) {
  const err = validateSvgPath(value, { allowEmpty });
  if (err) {
    errors.push(`${where}: invalid SVG path (${err})`);
    return false;
  }
  return true;
}

function checkTrack(track, name, durationMs, part, where, errors) {
  if (!Array.isArray(track) || track.length < 2) {
    errors.push(`${where}: track must have at least 2 keyframes`);
    return;
  }
  const bounded01 = name === "opacity" || name === "drawOn";
  const maxBend = Array.isArray(part.bend) ? part.bend.length : 0;
  let prevT = -Infinity;
  let prevV = null;

  for (let i = 0; i < track.length; i++) {
    const kf = track[i];
    const loc = `${where}[${i}]`;
    if (!Array.isArray(kf) || (kf.length !== 2 && kf.length !== 6)) {
      errors.push(`${loc}: keyframe must be [ms, value] or [ms, value, x1, y1, x2, y2]`);
      continue;
    }
    const [t, v] = kf;
    if (!Number.isInteger(t) || t < 0) {
      errors.push(`${loc}: time must be a non-negative whole integer (ms)`);
    } else {
      if (t <= prevT) errors.push(`${loc}: keyframe times must be strictly increasing (${t} <= ${prevT})`);
      prevT = t;
    }
    if (!isNum(v)) {
      errors.push(`${loc}: value must be finite`);
    } else {
      if (bounded01 && (v < 0 || v > 1)) errors.push(`${loc}: value ${v} must be in 0..1`);
      if (name === "drawOn" && v < 1 && !part.draw) errors.push(`${loc}: drawOn < 1 requires part.draw`);
      if (name === "bend") {
        if (!Number.isInteger(v) || v < 0 || v > maxBend) {
          errors.push(`${loc}: bend key ${v} must be an integer in 0..${maxBend}`);
        } else if (prevV !== null && Math.abs(v - prevV) > 1) {
          errors.push(`${loc}: bend keys may change by at most 1 per step (${prevV} -> ${v})`);
        }
        prevV = v;
      }
    }
    if (kf.length === 6) {
      for (let h = 2; h < 6; h++) {
        if (!isNum(kf[h]) || kf[h] < 0 || kf[h] > 1) {
          errors.push(`${loc}: cubic-bezier handle [${h - 2}]=${kf[h]} must be in 0..1`);
        }
      }
    }
  }

  const first = track[0];
  const last = track[track.length - 1];
  if (Array.isArray(first) && first[0] !== 0) errors.push(`${where}: first keyframe must start at 0`);
  if (Array.isArray(last) && Number.isInteger(durationMs) && last[0] !== durationMs) {
    errors.push(`${where}: last keyframe must end at durationMs (${durationMs})`);
  }
  if (Array.isArray(first) && Array.isArray(last) && isNum(first[1]) && isNum(last[1])) {
    if (Math.abs(first[1] - last[1]) > 1e-4) {
      errors.push(`${where}: first and last keyframe must have the same value (${first[1]} vs ${last[1]})`);
    }
    if (Object.hasOwn(REST_VALUE, name)) {
      const rest = REST_VALUE[name];
      if (Math.abs(first[1] - rest) > 1e-4) {
        errors.push(`${where}: rest value at 0 must be ${rest} (got ${first[1]})`);
      }
    }
  }
}

export function measureMotionGzipBytes(motion) {
  return gzipSync(Buffer.from(JSON.stringify(motion), "utf8"), { level: 9 }).length;
}

export function validateMotion(motion, { checkBudget = false } = {}) {
  const errors = [];
  if (!isObj(motion)) return { ok: false, errors: ["root: must be a plain object"] };
  unknownKeys(motion, ROOT_KEYS, "root", errors);

  if (motion.version !== MOTION_SCHEMA_VERSION) errors.push("root.version: must be 1");
  if (typeof motion.name !== "string" || !NAME_RE.test(motion.name)) errors.push("root.name: must be kebab-case");
  if (!FORMATS.has(motion.format)) errors.push("root.format: must be micro-spot, compact, or canvas");
  if (!isNum(motion.width) || motion.width <= 0) errors.push("root.width: must be > 0");
  if (!isNum(motion.height) || motion.height <= 0) errors.push("root.height: must be > 0");
  if (!Number.isInteger(motion.durationMs) || motion.durationMs < 1) errors.push("root.durationMs: must be a positive integer");
  if (typeof motion.loop !== "boolean") errors.push("root.loop: must be boolean");

  if (!Array.isArray(motion.parts) || motion.parts.length === 0) {
    errors.push("root.parts: must be a non-empty array");
    return { ok: false, errors };
  }

  const ids = new Set();
  const parentOf = new Map();

  for (let i = 0; i < motion.parts.length; i++) {
    const p = motion.parts[i];
    const where = `parts[${i}]`;
    if (!isObj(p)) {
      errors.push(`${where}: must be a plain object`);
      continue;
    }
    unknownKeys(p, PART_KEYS, where, errors);
    if (typeof p.id !== "string" || !ID_RE.test(p.id)) errors.push(`${where}.id: invalid id`);
    else if (ids.has(p.id)) errors.push(`${where}.id: duplicate id "${p.id}"`);
    else ids.add(p.id);

    if (p.parent !== undefined && p.parent !== null) {
      if (typeof p.parent !== "string") errors.push(`${where}.parent: must be string or null`);
      else if (typeof p.id === "string") parentOf.set(p.id, p.parent);
    }
    if (!Array.isArray(p.pivot) || p.pivot.length !== 2 || !p.pivot.every(isNum)) {
      errors.push(`${where}.pivot: must be [x, y]`);
    }
    const inkOk = checkPath(p.ink, `${where}.ink`, errors, true);
    const inkTpl = inkOk ? pathTemplate(p.ink) : null;

    let hideTpl = null;
    if (p.hide !== undefined && p.hide !== null) {
      if (checkPath(p.hide, `${where}.hide`, errors, false)) hideTpl = pathTemplate(p.hide);
    }

    if (p.draw !== undefined) {
      if (!isObj(p.draw)) errors.push(`${where}.draw: must be an object`);
      else {
        unknownKeys(p.draw, DRAW_KEYS, `${where}.draw`, errors);
        checkPath(p.draw.d, `${where}.draw.d`, errors, false);
        if (!isNum(p.draw.width) || p.draw.width <= 0) errors.push(`${where}.draw.width: must be > 0`);
      }
    }

    if (p.bend !== undefined) {
      if (!Array.isArray(p.bend) || p.bend.length === 0) {
        errors.push(`${where}.bend: must be a non-empty array`);
      } else {
        for (let b = 0; b < p.bend.length; b++) {
          const shape = p.bend[b];
          const loc = `${where}.bend[${b}]`;
          if (!isObj(shape)) { errors.push(`${loc}: must be an object`); continue; }
          unknownKeys(shape, BEND_KEYS, loc, errors);
          if (checkPath(shape.ink, `${loc}.ink`, errors, true) && inkTpl !== null && pathTemplate(shape.ink) !== inkTpl) {
            errors.push(`${loc}.ink: command template does not match rest ink`);
          }
          if (shape.hide !== undefined && shape.hide !== null) {
            if (hideTpl === null) errors.push(`${loc}.hide: provided without rest hide`);
            else if (checkPath(shape.hide, `${loc}.hide`, errors, false) && pathTemplate(shape.hide) !== hideTpl) {
              errors.push(`${loc}.hide: command template does not match rest hide`);
            }
          }
        }
      }
    }

    if (!isObj(p.tracks)) {
      errors.push(`${where}.tracks: must be an object`);
    } else {
      unknownKeys(p.tracks, TRACK_KEYS, `${where}.tracks`, errors);
      for (const [k, tr] of Object.entries(p.tracks)) {
        if (TRACK_KEYS.has(k)) checkTrack(tr, k, motion.durationMs, p, `${where}.tracks.${k}`, errors);
      }
    }
  }

  for (const [child, parent] of parentOf.entries()) {
    if (!ids.has(parent)) {
      errors.push(`part "${child}": missing parent "${parent}"`);
      continue;
    }
    const seen = new Set([child]);
    let cur = parent;
    while (cur) {
      if (seen.has(cur)) {
        errors.push(`part "${child}": parent cycle involving "${cur}"`);
        break;
      }
      seen.add(cur);
      cur = parentOf.get(cur);
    }
  }

  if (checkBudget && errors.length === 0) {
    const gz = measureMotionGzipBytes(motion);
    if (gz > MOTION_MAX_GZIP_BYTES) {
      errors.push(`root: gzipped size ${gz} B exceeds ${MOTION_MAX_GZIP_BYTES} B`);
    }
  }

  return { ok: errors.length === 0, errors };
}

export function assertValidMotion(motion, opts) {
  const res = validateMotion(motion, opts);
  if (!res.ok) throw new Error(`Invalid motion.json:\n  - ${res.errors.join("\n  - ")}`);
  return motion;
}
