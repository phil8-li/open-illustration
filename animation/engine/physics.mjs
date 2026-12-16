/**
 * Closed-form damped spring & cinematic choreography primitives for Open Illustration.
 *
 * Adapted from icon-animation-skill (`iconPhysics.ts` + `actTracks.ts`) and tuned
 * for larger editorial illustrations (64 px micro-spots to 520 px canvas scenes):
 * calm, physical, realistic weight, zero cartoony bounce, exact rest restoration.
 */

export const PHYSICS_STEP_MS = 12;

/** Illustration-scale damped springs (calmer frequencies & higher damping than 20 px UI icons). */
export const SPRINGS = {
  /** Heavy architectural elements, canvas figures, calm body lean. */
  soft: { freq: 1.45, zeta: 0.86 },
  /** Doors, folders, sheets of paper, gentle poise. */
  gentle: { freq: 1.8, zeta: 0.78 },
  /** Hands lifting cards, bookmarks, envelopes, collaborative exchange. */
  tactile: { freq: 2.25, zeta: 0.72 },
  /** Small props, keys, locks, pencil tip, calendar ticks. */
  brisk: { freq: 2.9, zeta: 0.64 },
  /** Hanging bells, clappers, pendulums, ribbons with natural ring-down. */
  bell: { freq: 3.0, zeta: 0.44 },
  /** Critically damped return to exact rest with zero rebound. */
  home: { freq: 1.9, zeta: 0.92 },
};

export const clamp01 = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u);

export const smooth = (u) => {
  const v = clamp01(u);
  return v * v * (3 - 2 * v);
};

export const smoother = (u) => {
  const v = clamp01(u);
  return v * v * v * (v * (v * 6 - 15) + 10);
};

export const EASES = {
  linear: clamp01,
  /** Custom cubic ease-out matching portable-motion-design (0.23, 1, 0.32, 1) feel. */
  out: (u) => 1 - (1 - clamp01(u)) ** 3.2,
  /** Gentle ease-out for long cinematic drifts. */
  outSoft: (u) => 1 - (1 - clamp01(u)) ** 2.4,
  /** Symmetric sinusoidal ease-in-out for physical travel. */
  inOut: (u) => (1 - Math.cos(Math.PI * clamp01(u))) / 2,
  /** Blended tactile curve: crisp launch, calm landing. */
  soft: (u) => {
    const v = clamp01(u);
    return 0.45 * ((1 - Math.cos(Math.PI * v)) / 2) + 0.55 * (1 - (1 - v) ** 2.6);
  },
  /** Drawing stroke progression: steady hand speed slowing softly at end of stroke. */
  draw: (u) => {
    const v = clamp01(u);
    return 0.35 * v + 0.65 * (1 - (1 - v) ** 2.2);
  },
  /** Smoothstep quintic. */
  cinematic: smoother,
};

const easeOf = (e, fallback = "out") =>
  typeof e === "function" ? (u) => e(clamp01(u)) : EASES[e ?? fallback] ?? EASES.out;

const omegaOf = (s) => 2 * Math.PI * s.freq;
const dampedOmegaOf = (s) =>
  s.zeta < 1 ? omegaOf(s) * Math.sqrt(1 - s.zeta * s.zeta) : 0;

export function springResponse(s, x0, v0, t) {
  if (t <= 0) return x0;
  const w = omegaOf(s);
  const z = s.zeta;
  if (z < 1) {
    const wd = dampedOmegaOf(s);
    return (
      Math.exp(-z * w * t) *
      (x0 * Math.cos(wd * t) + ((v0 + z * w * x0) / wd) * Math.sin(wd * t))
    );
  }
  if (z === 1) return Math.exp(-w * t) * (x0 + (v0 + w * x0) * t);
  const r = w * Math.sqrt(z * z - 1);
  const r1 = -z * w + r;
  const r2 = -z * w - r;
  const c2 = (v0 - r1 * x0) / (r2 - r1);
  const c1 = x0 - c2;
  return c1 * Math.exp(r1 * t) + c2 * Math.exp(r2 * t);
}

export function springEnvelope(s, x0, v0, t) {
  const w = omegaOf(s);
  const z = s.zeta;
  const tt = Math.max(0, t);
  if (z < 1) {
    return (
      Math.exp(-z * w * tt) *
      Math.hypot(x0, (v0 + z * w * x0) / dampedOmegaOf(s))
    );
  }
  if (z === 1) return Math.exp(-w * tt) * (Math.abs(x0) + Math.abs(v0 + w * x0) * tt);
  const r = w * Math.sqrt(z * z - 1);
  const r1 = -z * w + r;
  const r2 = -z * w - r;
  const c2 = (v0 - r1 * x0) / (r2 - r1);
  return (Math.abs(x0 - c2) + Math.abs(c2)) * Math.exp(r1 * tt);
}

export function settleMs(s, x0, v0 = 0) {
  const e0 = Math.max(springEnvelope(s, x0, v0, 0), 1e-6);
  const floor = Math.max(0.012 * e0, 0.008);
  let t = 0;
  while (t < 2800 && springEnvelope(s, x0, v0, t / 1000) > floor) t += 10;
  return Math.max(160, t);
}

/** Closed-form damped spring from `from` to `to`, feathered cleanly to exact `to`. */
export function settle(to, o = {}) {
  const from = o.from ?? 0;
  const at = o.at ?? 0;
  const s = o.spring ?? SPRINGS.tactile;
  const v0 = o.v0 ?? 0;
  const x0 = from - to;
  const within = o.within ?? settleMs(s, x0, v0);
  return (ms) => {
    const t = ms - at;
    if (t <= 0) return from;
    if (t >= within) return to;
    return (
      to +
      springResponse(s, x0, v0, t / 1000) *
        (1 - smooth((t - 0.72 * within) / (0.28 * within)))
    );
  };
}

/**
 * Move in the meaning's direction, pause briefly at climax, then settle home.
 * Default `anticipate: 0` honors L-43 (first move goes the meaning's way).
 */
export function lunge(to, o = {}) {
  const at = o.at ?? 0;
  const out = o.out ?? 360;
  const hold = o.hold ?? 160;
  const ant = o.anticipate ?? 0;
  const prep = ant ? o.prep ?? 36 : 0;
  const tA = at + prep;
  const tB = tA + out;
  const tC = tB + hold;
  const dip = -ant * to;
  const back = settle(0, {
    from: to,
    at: tC,
    spring: o.spring ?? SPRINGS.home,
    within: o.backWithin,
  });
  const drive = easeOf(o.ease, "out");
  return (ms) => {
    if (ms <= at) return 0;
    if (prep > 0 && ms < tA) return dip * EASES.inOut((ms - at) / prep);
    if (ms < tB) return dip + (to - dip) * drive((ms - tA) / out);
    if (ms < tC) return to;
    return back(ms);
  };
}

/**
 * Damped pendulum oscillation starting at full velocity in the meaning's direction,
 * decaying smoothly to exact 0 (bells, clappers, hanging tags, swaying doors).
 */
export function swing(o) {
  const period = o.period ?? 380;
  const decay = o.decay ?? 0.42;
  const cycles = o.cycles ?? 2.25;
  const at = o.at ?? 0;
  const end = cycles * period;
  const raw = (t) => decay ** (t / period) * Math.sin((2 * Math.PI * t) / period);
  let m = 0;
  for (let t = 0; t <= period / 2; t += 1) m = Math.max(m, Math.abs(raw(t)));
  const k = o.peak / (m || 1);
  return (ms) => {
    const t = ms - at;
    if (t <= 0 || t >= end) return 0;
    return k * raw(t) * (1 - smooth((t - (end - period / 2)) / (period / 2)));
  };
}

/** Move smoothly from 0 to a held climax pose `to` (for `holds: true` stories). */
export function go(to, o = {}) {
  const at = o.at ?? 0;
  if (o.spring) return settle(to, { from: o.from ?? 0, at, spring: o.spring, within: o.within });
  const from = o.from ?? 0;
  const dur = o.dur ?? 460;
  const e = easeOf(o.ease, "out");
  return (ms) => {
    const t = ms - at;
    if (t <= 0) return from;
    if (t >= dur) return to;
    return from + (to - from) * e(t / dur);
  };
}

/** Piecewise-eased keyframe curve: `[[ms, val], ...]`. */
export function keys(points, ease = "out") {
  const p = [...points].sort((a, b) => a[0] - b[0]);
  const e = easeOf(ease, "out");
  return (ms) => {
    if (!p.length) return 0;
    if (ms <= p[0][0]) return p[0][1];
    for (let i = 1; i < p.length; i++) {
      if (ms <= p[i][0]) {
        const span = p[i][0] - p[i - 1][0] || 1;
        return p[i - 1][1] + (p[i][1] - p[i - 1][1]) * e((ms - p[i - 1][0]) / span);
      }
    }
    return p[p.length - 1][1];
  };
}

/** Smooth enveloped wave (gentle paper flutter, ribbon breeze, soft living response). */
export function wave(o) {
  const amp = o.amp ?? 2;
  const period = o.period ?? 600;
  const at = o.at ?? 0;
  const dur = o.dur ?? 1200;
  const fadeIn = o.fadeIn ?? dur * 0.25;
  const fadeOut = o.fadeOut ?? dur * 0.35;
  const phase = o.phase ?? 0;
  return (ms) => {
    const t = ms - at;
    if (t <= 0 || t >= dur) return 0;
    const envIn = fadeIn > 0 ? smooth(t / fadeIn) : 1;
    const envOut = fadeOut > 0 ? smooth((dur - t) / fadeOut) : 1;
    return amp * envIn * envOut * Math.sin((2 * Math.PI * t) / period + phase);
  };
}

/** Calm constant-speed-then-linear-deceleration turn (clocks, gears, keys, dials). */
export function calmTurn(deg, dur, at = 0) {
  const cruise = 0.42;
  const v = deg / (cruise + (1 - cruise) / 2);
  return (ms) => {
    const u = clamp01((ms - at) / dur);
    if (u <= 0) return 0;
    if (u >= 1) return deg;
    if (u <= cruise) return v * u;
    const rem = (u - cruise) / (1 - cruise);
    return v * cruise + v * (1 - cruise) * (rem - 0.5 * rem * rem);
  };
}

/** Elliptical roam track returning cleanly to exact (0, 0). */
export function orbit(o) {
  const rx = o.rx;
  const ry = o.ry ?? o.rx;
  const a0 = ((o.start ?? -90) * Math.PI) / 180;
  const turns = o.turns ?? 1;
  const at = o.at ?? 0;
  const dur = o.dur ?? 900;
  const e = easeOf(o.ease, "soft");
  const pos = (u) => {
    const a = a0 + 2 * Math.PI * turns * e(u);
    return [rx * (Math.cos(a) - Math.cos(a0)), ry * (Math.sin(a) - Math.sin(a0))];
  };
  return {
    x: (ms) => (ms <= at || ms >= at + dur ? 0 : pos((ms - at) / dur)[0]),
    y: (ms) => (ms <= at || ms >= at + dur ? 0 : pos((ms - at) / dur)[1]),
  };
}

/**
 * Follows a polyline / waypoint curve `[[x0,y0], [x1,y1], ...]` as relative offsets
 * from a rest position `[restX, restY]`. Ideal for pencils writing ink strokes or
 * hands guiding a page along a natural arc.
 */
export function pathTrack(waypoints, { rest, at = 0, dur = 650, ease = "draw", hold = true, returnAt, returnDur = 280 } = {}) {
  const [rx, ry] = rest ?? waypoints[waypoints.length - 1];
  const segLens = [];
  let total = 0;
  for (let i = 1; i < waypoints.length; i++) {
    const l = Math.hypot(waypoints[i][0] - waypoints[i - 1][0], waypoints[i][1] - waypoints[i - 1][1]);
    segLens.push(l);
    total += l;
  }
  const sampleAtU = (u) => {
    const dist = clamp01(u) * total;
    let acc = 0;
    for (let i = 0; i < segLens.length; i++) {
      if (acc + segLens[i] >= dist || i === segLens.length - 1) {
        const local = segLens[i] > 0 ? (dist - acc) / segLens[i] : 0;
        const a = waypoints[i];
        const b = waypoints[i + 1];
        return [a[0] + (b[0] - a[0]) * local - rx, a[1] + (b[1] - a[1]) * local - ry];
      }
      acc += segLens[i];
    }
    return [0, 0];
  };
  const e = easeOf(ease, "draw");
  const evalXY = (ms) => {
    if (ms <= at) return sampleAtU(0);
    if (ms < at + dur) return sampleAtU(e((ms - at) / dur));
    if (hold || returnAt == null) return sampleAtU(1);
    if (ms < returnAt) return sampleAtU(1);
    if (ms < returnAt + returnDur) {
      const end = sampleAtU(1);
      const k = 1 - EASES.out((ms - returnAt) / returnDur);
      return [end[0] * k, end[1] * k];
    }
    return [0, 0];
  };
  return {
    x: (ms) => evalXY(ms)[0],
    y: (ms) => evalXY(ms)[1],
  };
}

/** Combine multiple additive scalar tracks (e.g. primary move + subtle secondary micro-response). */
export function sum(...tracks) {
  const valid = tracks.filter(Boolean);
  return (ms) => {
    let v = 0;
    for (const fn of valid) v += fn(ms);
    return v;
  };
}

/**
 * Curved natural arc from (0,0) to (dx, dy) with perpendicular bow `bow` (positive bows upward/left of travel).
 * Replaces robotic straight-line translation for human hands, lifted cards, passed envelopes, and gestures.
 */
export function arc(dx, dy, { bow = -26, at = 0, dur = 680, spring = null, within = null, ease = "soft" } = {}) {
  const dist = Math.hypot(dx, dy) || 1;
  // Unit perpendicular pointing generally upward for rightward/leftward moves
  let nx = -dy / dist;
  let ny = dx / dist;
  if (ny > 0) {
    nx = -nx;
    ny = -ny;
  }
  const prog = spring ? settle(1, { from: 0, at, spring, within: within ?? dur }) : go(1, { at, dur, ease });
  const archAt = (ms) => {
    const u = clamp01((ms - at) / (within ?? dur));
    return Math.sin(Math.PI * u) * bow;
  };
  return {
    x: (ms) => dx * prog(ms) + nx * archAt(ms),
    y: (ms) => dy * prog(ms) + ny * archAt(ms),
  };
}

/**
 * Organic walking stride: smooth forward advance paired with natural 2-step vertical bob
 * and gentle alternating torso sway so figures actually walk instead of sliding like cutouts.
 */
export function walkStride({ dx = 56, dy = 0, steps = 2, stepHeight = 14, swayDeg = 3.2, at = 0, dur = 860, ease = "soft" } = {}) {
  const e = easeOf(ease, "soft");
  const uOf = (ms) => clamp01((ms - at) / dur);
  return {
    x: (ms) => dx * e(uOf(ms)),
    y: (ms) => {
      const u = uOf(ms);
      const env = Math.sin(Math.PI * u);
      const bob = -Math.abs(Math.sin(Math.PI * steps * u)) * stepHeight * (0.35 + 0.65 * env);
      return dy * e(u) + bob;
    },
    rotate: (ms) => {
      const u = uOf(ms);
      const env = Math.sin(Math.PI * u);
      return Math.sin(2 * Math.PI * steps * 0.5 * u) * swayDeg * env;
    },
  };
}

/**
 * Realistic lightweight paper/fabric drag & settle: rotates into air resistance while moving,
 * overshoots gently on arrival, and settles smoothly with decaying flutter.
 */
export function paperDrag(toDeg, { dragDeg = 6, at = 0, dur = 980, spring = SPRINGS.gentle, flutterAmp = 2.2, flutterPeriod = 380 } = {}) {
  const base = settle(toDeg, { from: 0, at, spring, within: dur });
  const drag = (ms) => {
    const u = clamp01((ms - at) / (dur * 0.55));
    return dragDeg * Math.sin(Math.PI * u) * (1 - 0.35 * u);
  };
  const flutter = wave({
    amp: flutterAmp,
    period: flutterPeriod,
    at: at + Math.round(dur * 0.25),
    dur: Math.round(dur * 0.75),
    fadeIn: 140,
    fadeOut: Math.round(dur * 0.45),
  });
  return (ms) => base(ms) + drag(ms) + flutter(ms);
}

/**
 * Natural delayed follow-through response (head nod, wrist settle, secondary prop cushion)
 * that smoothly trails a driver by `lag` ms with subtle organic overshoot and calm decay.
 */
export function followThrough(to, { at = 0, lag = 95, freq = 1.65, zeta = 0.62, within = 1050 } = {}) {
  return settle(to, { from: 0, at: at + lag, spring: { freq, zeta }, within });
}

/**
 * Radial motion-tick pulse from its origin (for existing hand-inked excitement ticks).
 * Subtly translates along `(dx, dy)` and gently pulses opacity without shrinking strokes.
 */
export function tickPulse({ dx = 0, dy = 0, at = 0, dur = 340, hold = false, spring = SPRINGS.brisk } = {}) {
  if (hold) {
    return {
      x: go(dx, { at, spring }),
      y: go(dy, { at, spring }),
      opacity: keys([[0, 0.72], [at, 0.72], [at + 90, 1], [at + dur, 1]], "out"),
    };
  }
  return {
    x: lunge(dx, { at, out: Math.round(dur * 0.45), hold: Math.round(dur * 0.2), spring: SPRINGS.home }),
    y: lunge(dy, { at, out: Math.round(dur * 0.45), hold: Math.round(dur * 0.2), spring: SPRINGS.home }),
    opacity: keys(
      [
        [0, 1],
        [Math.max(0, at - 20), 0.72],
        [at + 80, 1],
        [at + dur, 1],
      ],
      "out"
    ),
  };
}

export const ZERO = () => 0;
export const ONE = () => 1;

export const cssNum = (v) => {
  const r = Math.round(v * 1000) / 1000;
  return r === 0 ? "0" : String(r);
};

export function transformStr(x, y, deg, sx = 1, sy = 1, skewX = 0) {
  let s = `translate(${cssNum(x)}px, ${cssNum(y)}px) rotate(${cssNum(deg)}deg)`;
  if (Math.abs(skewX) > 1e-3) s += ` skewX(${cssNum(skewX)}deg)`;
  if (Math.abs(sx - 1) > 1e-4 || Math.abs(sy - 1) > 1e-4) {
    s += ` scale(${cssNum(sx)}, ${cssNum(sy)})`;
  }
  return s;
}

/**
 * Samples `{ x, y, rotate, scaleX, scaleY, skewX, opacity }` tracks into WAAPI keyframes.
 * Note: keep scaleX/scaleY at 1 for ink contours (L-33); reserve tiny scaleX (0.90-1.0)
 * strictly for realistic 3D door/page hinge foreshortening.
 */
export function sampleKeyframes(tracks, durationMs, { holds = false } = {}) {
  const fx = tracks.x ?? ZERO;
  const fy = tracks.y ?? ZERO;
  const fr = tracks.rotate ?? ZERO;
  const fsx = tracks.scaleX ?? ONE;
  const fsy = tracks.scaleY ?? ONE;
  const fsk = tracks.skewX ?? ZERO;
  const fo = tracks.opacity ?? null;
  const steps = Math.max(4, Math.round(durationMs / PHYSICS_STEP_MS));
  const frames = [];
  const holdFrom = holds ? durationMs + 1 : Math.max(0, durationMs - 24);

  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * durationMs;
    const isTail = !holds && t >= holdFrom;
    const sampleT = isTail ? durationMs : t;
    const x = fx(sampleT);
    const y = fy(sampleT);
    const r = fr(sampleT);
    const sx = fsx(sampleT);
    const sy = fsy(sampleT);
    const sk = fsk(sampleT);
    const kf = {
      offset: i / steps,
      transform: transformStr(
        Math.abs(x) < 1e-3 ? 0 : x,
        Math.abs(y) < 1e-3 ? 0 : y,
        Math.abs(r) < 1e-3 ? 0 : r,
        Math.abs(sx - 1) < 1e-4 ? 1 : sx,
        Math.abs(sy - 1) < 1e-4 ? 1 : sy,
        Math.abs(sk) < 1e-3 ? 0 : sk
      ),
    };
    if (fo) {
      kf.opacity = Number(clamp01(fo(sampleT)).toFixed(4));
    }
    frames.push(kf);
  }
  return frames;
}
