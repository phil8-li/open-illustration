/**
 * Accents for stories. Each one is a function of the story time alone, shows nothing at `0` and at `duration`, and
 * draws with `currentColor` only, without filters.
 */

import { move } from "./cinema.mjs";
import { clamp01, smooth } from "./timeline.mjs";

const lengthOf = (ctx, duration) => duration ?? ctx.story?.duration ?? ctx.duration;
const inside = (ms, duration) => ms > 0 && ms < duration;
const fix = (v) => Math.round(v * 10) / 10;

/** A filled brush stroke along `points`, `half[i]` wide to each side. */
function ribbon(points, half) {
  const sides = [[], []];
  for (let i = 0; i < points.length; i++) {
    const [ax, ay] = points[Math.max(0, i - 1)];
    const [bx, by] = points[Math.min(points.length - 1, i + 1)];
    const size = Math.hypot(bx - ax, by - ay) || 1;
    const nx = ((ay - by) / size) * half[i];
    const ny = ((bx - ax) / size) * half[i];
    const [x, y] = points[i];
    sides[0].push(`${fix(x + nx)} ${fix(y + ny)}`);
    sides[1].unshift(`${fix(x - nx)} ${fix(y - ny)}`);
  }
  return points.length > 1 ? `M${sides.flat().join("L")}Z` : "";
}

/** `count` paths in a layer of the stage, and one frame function that returns their `d`. */
function paths(stage, ctx, layer, count, frame, attrs) {
  const doc = stage.svg.ownerDocument;
  const nodes = Array.from({ length: count }, () => {
    const node = doc.createElementNS("http://www.w3.org/2000/svg", "path");
    for (const [name, value] of Object.entries({ fill: "currentColor", "fill-rule": "evenodd", ...attrs })) node.setAttribute(name, value);
    node.setAttribute("d", "");
    (stage.layers?.[layer] ?? stage.svg).append(node);
    return node;
  });
  const shown = nodes.map(() => "");
  ctx.tween({
    onUpdate(_u, ms) {
      nodes.forEach((node, i) => {
        const d = frame(i, ms);
        if (d !== shown[i]) node.setAttribute("d", (shown[i] = d));
      });
    },
  });
  return nodes;
}

/**
 * Follow-through: a chain of springs behind `driver(ms)`. Returns one track for each joint, its offset from the driver.
 * Solved once on a 16 ms grid over two turns; the second one is kept, so a loop has no start-up swing.
 */
export function followChain(driver, { joints = 3, lag = 48, freq = 3, zeta = 0.4, duration = 4000, fade = 200 } = {}) {
  const steps = Math.ceil(duration / 16);
  const dt = duration / steps;
  const w = Math.min(2 * Math.PI * freq, 500 / dt);
  const base = Float32Array.from({ length: 2 * steps + 1 }, (_, i) => driver((i % steps) * dt));
  const delay = Math.round(lag / dt);
  let lead = base;
  return Array.from({ length: joints }, () => {
    const pos = new Float32Array(base.length);
    let x = base[0];
    let v = 0;
    for (let i = 0; i < pos.length; i++) {
      v += (w * w * (lead[Math.max(0, i - delay)] - x) - 2 * zeta * w * v) * (dt / 1000);
      x += v * (dt / 1000);
      pos[i] = x;
    }
    lead = pos;
    const offset = Float32Array.from({ length: steps + 1 }, (_, i) => pos[steps + i] - base[steps + i]);
    return (ms) => {
      if (!inside(ms, duration)) return 0;
      const at = ms / dt;
      const i = Math.floor(at);
      const value = offset[i] + (offset[Math.min(steps, i + 1)] - offset[i]) * (at - i);
      return value * smooth(ms / fade) * smooth((duration - ms) / fade);
    };
  });
}

/** Brush strokes under a thing. `lift(ms)` 0..1 narrows them and drops the outer ones, `travel(ms)` moves them. */
export function mountContactShadow(stage, ctx, { at: [x, y], width = 220, lift, travel, show, strokes = 3, duration }) {
  const end = lengthOf(ctx, duration);
  return paths(stage, ctx, "back", strokes, (i, ms) => {
    const up = clamp01(lift?.(ms) ?? 0);
    const seen = inside(ms, end) ? clamp01(show ? show(ms) : smooth(ms / 240) * smooth((end - ms) / 240)) : 0;
    if (seen < 0.02 || i >= Math.max(1, Math.round(strokes * (1 - up * 0.7)))) return "";
    const half = (width / 2) * (1 - 0.45 * up) * (1 - 0.17 * i) * seen;
    const cx = x + (travel?.(ms) ?? 0) + (i % 2 ? 14 : -8) * Math.min(1, i);
    const cy = y + i * 13;
    return ribbon([[cx - half, cy], [cx - half * 0.3, cy + 1], [cx + half * 0.35, cy], [cx + half, cy - 1]], [0, 4.5 * seen, 3.5 * seen, 0]);
  });
}

/** A calligraphic stroke that is drawn, holds, and retracts from its start before the loop ends. */
export function inkStroke(stage, ctx, { points, widths = [2, 9, 2], at = 0, dur = 400, hold = 300, fadeAt, fadeDur = 250, settle = 160, duration }) {
  const end = lengthOf(ctx, duration);
  const from = Math.min(fadeAt ?? at + dur + hold, end - fadeDur);
  const lengths = [0];
  for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const total = lengths[lengths.length - 1];
  const wide = (s) => {
    const k = (s / total) * (widths.length - 1);
    const i = Math.min(widths.length - 2, Math.floor(k));
    return widths[i] + (widths[i + 1] - widths[i]) * (k - i);
  };
  return paths(stage, ctx, "front", 1, (_, ms) => {
    const head = total * smooth((ms - at) / dur);
    const tail = total * smooth((ms - from) / fadeDur);
    if (!inside(ms, end) || head - tail < 1) return "";
    const swell = 1 + 0.06 * Math.sin(Math.PI * clamp01((ms - at - dur) / settle));
    const line = [];
    const half = [];
    for (let k = 0; k <= 32; k++) {
      const s = tail + ((head - tail) * k) / 32;
      let i = 1;
      while (i < points.length - 1 && lengths[i] < s) i++;
      const u = (s - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
      const [a, b] = [points[i - 1], points[i]];
      line.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]);
      const taper = Math.min(1, (head - s) / (0.12 * total), 0.15 + (s - tail) / (0.12 * total));
      half.push((wide(s) / 2) * swell * clamp01(taper));
    }
    return ribbon(line, half);
  });
}

/** Dry-brush speed lines behind the point `of(ms)`, only while it is faster than `threshold` units per ms. */
export function smear(stage, ctx, { of, at = 0, dur, bristles = 4, colorOpacity = 1, threshold = 0.6, duration }) {
  const end = lengthOf(ctx, duration);
  const until = at + (dur ?? end);
  return paths(
    stage,
    ctx,
    "front",
    bristles,
    (i, ms) => {
      if (!inside(ms, end) || ms < at || ms > until) return "";
      const [x, y] = of(ms);
      const [px, py] = of(ms - 16);
      const speed = Math.hypot(x - px, y - py) / 16;
      if (speed <= threshold) return "";
      const side = (i - (bristles - 1) / 2) * 11;
      const nx = ((py - y) / (speed * 16)) * side;
      const ny = ((x - px) / (speed * 16)) * side;
      const reach = 60 * (1 - 0.13 * ((i * 3) % bristles));
      const line = Array.from({ length: 7 }, (_, k) => {
        const [qx, qy] = of(ms - reach * (1 - k / 6) - 14);
        return [qx + nx, qy + ny];
      });
      const thick = 3 * Math.min(1, speed / threshold - 1 + 0.35);
      return ribbon(line, [0, 0.35, 0.6, 0.85, 1, 0.7, 0].map((k) => k * thick));
    },
    { opacity: colorOpacity }
  );
}

/** `[speed, fan, lift, gravity, size, kind]` in viewBox units and seconds. */
const PRESETS = {
  sand: [20, 0.5, 60, 900, 5, "dot"],
  dust: [90, 3.1, -40, 60, 8, "dot"],
  chime: [0, 0, 0, 0, 90, "ring"],
  gust: [320, 0.25, 0, 0, 70, "line"],
  spark: [360, 6.3, -80, 500, 34, "line"],
};

const hash = (seed, i, k) => {
  let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(i * 8 + k + 1, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
};

/** At most 12 pooled marks. Mark `i` is a closed form of `ms`, `i` and `seed`. `spread` is the box of the origins. */
export function particles(stage, ctx, { count = 8, preset = "dust", origin, spread = [40, 12], gravity, wind = 0, birth = 0, life = 600, duration, seed = 1 }) {
  const end = lengthOf(ctx, duration);
  const [speed, fan, lift, pull, size, kind] = PRESETS[preset] ?? PRESETS.dust;
  const g = gravity ?? pull;
  const span = Math.min(life, end - birth);
  const stagger = Math.max(0, Math.min(life, end - birth - span));
  return paths(
    stage,
    ctx,
    "front",
    Math.min(12, count),
    (i, ms) => {
      const born = birth + hash(seed, i, 0) * stagger;
      const age = (ms - born) / span;
      if (!inside(ms, end) || age <= 0 || age >= 1) return "";
      const t = (age * span) / 1000;
      const angle = (hash(seed, i, 1) - 0.5) * fan;
      const v = speed * (0.6 + 0.8 * hash(seed, i, 2));
      const vx = v * Math.cos(angle) + wind * t;
      const vy = v * Math.sin(angle) - lift + g * t;
      const x = origin[0] + (hash(seed, i, 3) - 0.5) * spread[0] + v * Math.cos(angle) * t + (wind * t * t) / 2;
      const y = origin[1] + (hash(seed, i, 4) - 0.5) * spread[1] + (v * Math.sin(angle) - lift) * t + (g * t * t) / 2;
      const grow = Math.sin(Math.PI * age);
      if (kind === "line") {
        const norm = Math.hypot(vx, vy) || 1;
        const [dx, dy] = [(vx / norm) * size * grow, (vy / norm) * size * grow];
        return ribbon([[x - dx, y - dy], [x - dx / 2, y - dy / 2], [x, y]], [0, 3.5 * grow, 0]);
      }
      const r = fix(kind === "ring" ? size * (0.25 + age * (0.6 + 0.4 * hash(seed, i, 5))) : size * grow * (0.5 + hash(seed, i, 5) / 2));
      const circle = (radius) => `M${fix(x - radius)} ${fix(y)}a${radius} ${radius} 0 1 0 ${fix(2 * radius)} 0a${radius} ${radius} 0 1 0 ${fix(-2 * radius)} 0Z`;
      // A ring is two circles filled "evenodd", so its line thins without a write of its own.
      return circle(r) + (kind === "ring" ? circle(fix(Math.max(0, r - 7 * (1 - age)))) : "");
    }
  );
}

/** Close the lid line of `target` (its pivot) in 70 ms and open it in 110 ms. */
export function blink(ctx, target, times, { duration } = {}) {
  const end = lengthOf(ctx, duration);
  return move(ctx, target, {
    scaleY: (ms) => {
      if (!inside(ms, end)) return 1;
      for (const at of times) {
        const t = ms - at;
        if (t > 0 && t < 180) return 1 - 0.9 * (t < 70 ? smooth(t / 70) : 1 - smooth((t - 70) / 110));
      }
      return 1;
    },
  });
}

/** Quick steps with holds. `cues` are `[at, dx, dy]`; the eyes are home again before the end. */
export function eyeDart(ctx, target, cues, { duration } = {}) {
  const end = lengthOf(ctx, duration);
  const all = [...cues, [Math.max(end - 120, cues.at(-1)?.[0] ?? 0), 0, 0]];
  const axis = (k) => (ms) => {
    if (!inside(ms, end)) return 0;
    let from = 0;
    let value = 0;
    for (const cue of all) {
      if (ms <= cue[0]) break;
      from = value;
      value = from + (cue[k] - from) * smooth((ms - cue[0]) / 50);
    }
    return value;
  };
  return move(ctx, target, { x: axis(1), y: axis(2) });
}

/** A bend mode for a torso, with a whole number of breaths in the loop: `bend(stage, ctx, name, [breath(shape)])`. */
export function breath(shape, { amp = 1, period = 3200, duration = period } = {}) {
  const turns = Math.max(1, Math.round(duration / period));
  return { shape, amount: (ms) => (inside(ms, duration) ? (amp * (1 - Math.cos((2 * Math.PI * turns * ms) / duration))) / 2 : 0) };
}

/** Parallax of a few units between the layers. Use it only where the layers do not touch. */
export function cameraBreath(stage, ctx, { back = -3, base = 0, front = 4, duration } = {}) {
  const end = lengthOf(ctx, duration);
  for (const [name, travel] of Object.entries({ back, base, front })) {
    const node = stage.layers?.[name];
    if (node && travel) move(ctx, node, { x: (ms) => (inside(ms, end) ? travel * Math.sin((Math.PI * ms) / end) ** 2 : 0) });
  }
}
