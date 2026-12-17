/**
 * Closed-form damped spring, Disney 12-principles choreography, and 2D kinematic primitives
 * for Open Illustration (64 px micro-spots to 520 px canvas scenes).
 *
 * Key invariants:
 * - Physical material springs (`SPRINGS` + `physicalSpring({ mass, stiffness, damping })`)
 * - Progress-coupled C1-smooth spatial arcs (`spatialArc`, `poisedArc`, `easedArc`, `arc`)
 *   with zero endpoint velocity hooks or late sideways drift
 * - Velocity-continuous stride bob (`strideBob` / `walkStride`)
 * - Shared 2D contact, IK, and hinge affine solvers (`pinPoint`, `linkTracks`, `hingeAffine`, `twoBoneIK`)
 * - Exact rest restoration and constant brush-pen ink weight
 */

export const PHYSICS_STEP_MS = 12;

/**
 * Illustration-scale damped springs tuned by physical material mass & damping.
 * Note: reserve "critically damped" strictly for `zeta === 1.0` (`SPRINGS.critical`);
 * profiles with `zeta` in `0.86..0.94` are near-critical / highly damped.
 */
export const SPRINGS = {
  /** Heavy wood doors, architectural frames, grounded furniture (near-critical, zero rebound). */
  wood: { freq: 1.0, zeta: 0.93 },
  /** Calm editorial hand lifts, card/folder presentation holds (near-critical). */
  poised: { freq: 1.05, zeta: 0.92 },
  /** Lightweight sheets, cards, brochure flaps with one soft air-cushion settle. */
  paperCalm: { freq: 1.35, zeta: 0.86 },
  /** Heavy architectural elements, canvas figures, calm body lean. */
  soft: { freq: 1.45, zeta: 0.86 },
  /** True critically damped response (`zeta === 1.0`, mathematically zero overshoot). */
  critical: { freq: 1.5, zeta: 1.0 },
  /** Delayed wrist/cuff articulation, lifted nib settle. */
  wrist: { freq: 1.55, zeta: 0.88 },
  /** Doors, folders, sheets of paper, gentle poise. */
  gentle: { freq: 1.8, zeta: 0.78 },
  /** Near-critical return to exact rest with zero rebound. */
  home: { freq: 1.9, zeta: 0.92 },
  /** Hands lifting cards, bookmarks, envelopes, collaborative exchange. */
  tactile: { freq: 2.25, zeta: 0.72 },
  /** Small props, keys, locks, pencil tip, mechanical detents. */
  brisk: { freq: 2.9, zeta: 0.64 },
  /** Hanging bells, clappers, pendulums, silk ribbons with natural ring-down. */
  bell: { freq: 3.0, zeta: 0.44 },
};

/** Derive `{ freq, zeta }` from physical mass, stiffness, and viscous damping. */
export function physicalSpring({ mass = 1, stiffness = 120, damping = 18 } = {}) {
  const m = Math.max(1e-6, mass);
  const k = Math.max(1e-6, stiffness);
  const c = Math.max(0, damping);
  return {
    freq: Math.sqrt(k / m) / (2 * Math.PI),
    zeta: c / (2 * Math.sqrt(k * m)),
  };
}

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
  /** Smoothstep quintic (C2 zero-velocity & zero-acceleration endpoints). */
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
  // Handle zero-displacement impulses (`x0 === 0, v0 !== 0`) on critical/overdamped springs
  // where `springEnvelope(..., 0)` starts at 0 and rises to a peak before decaying.
  const w = omegaOf(s);
  let peakE = springEnvelope(s, x0, v0, 0);
  let startMs = 0;
  if (s.zeta >= 1 && Math.abs(v0) > 1e-6) {
    const tPeak = s.zeta === 1 ? 1 / w : Math.log(Math.abs((-s.zeta * w - w * Math.sqrt(s.zeta * s.zeta - 1)) / (-s.zeta * w + w * Math.sqrt(s.zeta * s.zeta - 1)))) / (2 * w * Math.sqrt(s.zeta * s.zeta - 1));
    const safePeak = Number.isFinite(tPeak) && tPeak > 0 ? tPeak : 1 / w;
    peakE = Math.max(peakE, Math.abs(springResponse(s, x0, v0, safePeak)), springEnvelope(s, x0, v0, safePeak));
    startMs = Math.ceil(safePeak * 1000);
  }
  const e0 = Math.max(peakE, 1e-6);
  const floor = Math.max(0.012 * e0, 0.008);
  let t = startMs;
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
 * Default `anticipate: 0` honors meaning-first motion.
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
 * Bounded lift-hold-descent track with cushioned landing and zero underground overshoot.
 * Ideal for supported lifts (holding a sheet aloft); for unsupported airborne jumps use `ballisticArc()`.
 */
export function hoist(to, { at = 0, out = 420, hold = 360, back = 560, easeOut = "soft", easeBack = "inOut" } = {}) {
  const eOut = easeOf(easeOut, "soft");
  const eBack = easeOf(easeBack, "inOut");
  const tB = at + out;
  const tC = tB + hold;
  const tD = tC + back;
  return (ms) => {
    if (ms <= at || ms >= tD) return 0;
    if (ms < tB) return to * eOut((ms - at) / out);
    if (ms < tC) return to;
    return to * (1 - eBack((ms - tC) / back));
  };
}

/**
 * Parabolic gravity flight arc with an instantaneous apex (zero floating plateau)
 * for genuinely airborne objects or short hops. Negative `height` rises in SVG y-down space.
 */
export function ballisticArc({ height = -48, at = 0, flight = 460 } = {}) {
  return (ms) => {
    const u = (ms - at) / (flight || 1);
    if (u <= 0 || u >= 1) return 0;
    return height * 4 * u * (1 - u);
  };
}

/**
 * Damped pendulum oscillation starting at full velocity in the meaning's direction,
 * decaying smoothly to exact 0 (bells, clappers, hanging tags, silk ribbons).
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

/** Move smoothly from `from` (default 0) to a held climax pose `to` (for `holds: true` stories). */
export function go(to, o = {}) {
  const at = o.at ?? 0;
  if (o.spring) return settle(to, { from: o.from ?? 0, at, spring: o.spring, within: o.within ?? o.dur });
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

/** Smooth enveloped lateral sway returning cleanly to exact 0 at both endpoints. */
export function curvedSway(amp, { at = 0, dur = 1000, phase = 0 } = {}) {
  return (ms) => {
    const u = clamp01((ms - at) / (dur || 1));
    if (u <= 0 || u >= 1) return 0;
    const env = smooth(u / 0.22) * smooth((1 - u) / 0.3);
    return amp * env * Math.sin(Math.PI * 2 * u + phase);
  };
}

/** Single calm, friction-damped contact cushion (zero second bounce; e.g., pencil catching a door stile). */
export function frictionCushion({ peak = 0.75, at = 0, dur = 460 } = {}) {
  return (ms) => {
    const u = clamp01((ms - at) / (dur || 1));
    if (u <= 0 || u >= 1) return 0;
    return peak * Math.sin(Math.PI * u) * (1 - smooth(u * 0.85));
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
 * Progress-coupled spatial arc from `(0, 0)` to `(dx, dy)` with perpendicular bow `bow`.
 * Both longitudinal travel and perpendicular bow share the exact same progress track `progress(ms)`,
 * guaranteeing zero endpoint velocity hooks and zero late sideways drift.
 *
 * `profile: "smooth"` (default) uses `16 * q^2 * (1 - q)^2` (zero derivative at both endpoints even if a
 * spring overshoots past 1); `profile: "sine"` uses `Math.sin(Math.PI * q)`.
 */
export function spatialArc(dx, dy, { bow = 0, progress, profile = "smooth" } = {}) {
  if (typeof progress !== "function") {
    throw new TypeError("spatialArc requires a progress(ms) function");
  }
  const dist = Math.hypot(dx, dy);
  if (dist < 1e-8) return { x: ZERO, y: ZERO };
  // Unit perpendicular pointing generally upward in SVG y-down space (preserves existing bow sign convention)
  let nx = -dy / dist;
  let ny = dx / dist;
  if (ny > 0) {
    nx = -nx;
    ny = -ny;
  }
  const archAt = (ms) => {
    const p = progress(ms);
    const q = clamp01(p);
    const h = profile === "sine" ? Math.sin(Math.PI * q) : 16 * q * q * (1 - q) * (1 - q);
    return [(dx * p + nx * bow * h) || 0, (dy * p + ny * bow * h) || 0];
  };
  return {
    x: (ms) => archAt(ms)[0],
    y: (ms) => archAt(ms)[1],
  };
}

/** Near-critical poised spatial arc (`SPRINGS.poised`, zero bounce or late sideways drift). */
export function poisedArc(dx, dy, { bow = -12, at = 0, within = 960, spring = SPRINGS.poised, profile = "smooth" } = {}) {
  return spatialArc(dx, dy, {
    bow,
    profile,
    progress: settle(1, { from: 0, at, spring, within }),
  });
}

/** Eased spatial arc (`cinematic` or `inOut` progress) with zero launch/landing jerk. */
export function easedArc(dx, dy, { bow = -14, at = 0, dur = 680, ease = "cinematic", profile = "smooth" } = {}) {
  return spatialArc(dx, dy, {
    bow,
    profile,
    progress: go(1, { at, dur, ease }),
  });
}

/**
 * Curved natural arc from (0,0) to (dx, dy) with perpendicular bow `bow`.
 * Parameterized strictly on eased/spring progress `q = clamp01(prog(ms))` so the bow unwinds
 * cleanly with longitudinal motion (fixes the linear-clock endpoint velocity discontinuity).
 */
export function arc(dx, dy, { bow = -26, at = 0, dur = 680, spring = null, within = null, ease = "soft", profile = "smooth" } = {}) {
  const prog = spring ? settle(1, { from: 0, at, spring, within: within ?? dur }) : go(1, { at, dur, ease });
  return spatialArc(dx, dy, { bow, progress: prog, profile });
}

/**
 * C1-smooth raised-cosine root bob and torso sway driven by eased horizontal progress `p = e(u)`.
 * Eliminates the `Math.abs(Math.sin(...))` velocity cusps and horizontal/vertical phase mismatch.
 * Note: intended for background/occluded-foot figures; visible feet require contact-locked kinematics.
 */
export function strideBob({ dx = 56, dy = 0, steps = 2, stepHeight = 14, swayDeg = 3.2, at = 0, dur = 860, ease = "soft" } = {}) {
  const e = easeOf(ease, "soft");
  const pOf = (ms) => e(clamp01((ms - at) / (dur || 1)));
  return {
    x: (ms) => dx * pOf(ms),
    y: (ms) => {
      const p = pOf(ms);
      const env = Math.sin(Math.PI * p);
      // C1-smooth raised cosine: zero vertical velocity at every ground touch instead of sharp cusps
      const lift = 0.5 * (1 - Math.cos(2 * Math.PI * steps * p));
      return dy * p - lift * stepHeight * (0.35 + 0.65 * env);
    },
    rotate: (ms) => {
      const p = pOf(ms);
      const env = Math.sin(Math.PI * p);
      return Math.sin(2 * Math.PI * steps * 0.5 * p) * swayDeg * env;
    },
  };
}

/** Backward-compatible alias for `strideBob`. */
export const walkStride = strideBob;

/**
 * Calm editorial paper settle: tilts softly into air resistance while moving and lands in ONE
 * restrained settle without prolonged sinusoidal flutter.
 */
export function paperSettle(toDeg, { dragDeg = 4.5, at = 0, dur = 880, spring = SPRINGS.paperCalm } = {}) {
  const base = settle(toDeg, { from: 0, at, spring, within: dur });
  const drag = (ms) => {
    const u = clamp01((ms - at) / (dur * 0.62));
    return dragDeg * 16 * u * u * (1 - u) * (1 - u);
  };
  return (ms) => base(ms) + drag(ms);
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
 * Causal lagged joint follower: evaluates `driver(ms - lag)` scaled by `gain` so a child
 * joint genuinely follows the parent's motion curve rather than an unrelated spring.
 */
export function jointLag(driver, { lag = 75, gain = 1 } = {}) {
  return (ms) => (ms <= lag ? 0 : driver(ms - lag) * gain);
}

/**
 * Quiet outward breath for existing source emphasis ticks at steady opacity `1`
 * (zero chasing, flinging, or opacity flicker).
 */
export function tickBreath({ dx = 0, dy = 0, rotate = 0, at = 0, dur = 640, spring = null, ease = "inOut" } = {}) {
  if (spring) {
    return {
      x: dx ? settle(dx, { from: 0, at, spring, within: dur }) : ZERO,
      y: dy ? settle(dy, { from: 0, at, spring, within: dur }) : ZERO,
      rotate: rotate ? settle(rotate, { from: 0, at, spring, within: dur }) : ZERO,
    };
  }
  return {
    x: dx ? go(dx, { at, dur, ease }) : ZERO,
    y: dy ? go(dy, { at, dur, ease }) : ZERO,
    rotate: rotate ? go(rotate, { at, dur, ease }) : ZERO,
  };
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

/* -------------------------------------------------------------------------- */
/* Shared 2D geometry, contact, and kinematic constraint solvers              */
/* -------------------------------------------------------------------------- */

/** Rotate SVG point `pt` around `pivot` by `deg` degrees clockwise. */
export function rotatePt([px, py], [cx, cy], deg) {
  const rad = (deg * Math.PI) / 180;
  const dx = px - cx;
  const dy = py - cy;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [cx + dx * c - dy * s, cy + dx * s + dy * c];
}

/** Rigid 2D transform matching `translate(tx, ty) rotate(deg)` around `pivot`. */
export function xformPt([x, y], [px, py], tx, ty, deg) {
  const rad = (deg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const lx = x - px;
  const ly = y - py;
  return [px + tx + lx * c - ly * s, py + ty + lx * s + ly * c];
}

/** Inverse rigid 2D transform mapping world point into an actor's local rest frame. */
export function invXformPt([x, y], [px, py], tx, ty, deg) {
  const rad = (-deg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const lx = x - px - tx;
  const ly = y - py - ty;
  return [px + lx * c - ly * s, py + lx * s + ly * c];
}

/** Standard linear point interpolation (`t = 0 -> a`, `t = 1 -> b`). */
export function lerpPt(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/** Normalize angle delta into `(-180, 180]` to avoid 360° wraparound flips. */
export function shortestAngleDeg(fromDeg, toDeg) {
  let d = (toDeg - fromDeg) % 360;
  if (d > 180) d -= 360;
  if (d <= -180) d += 360;
  return d;
}

/**
 * Solve the root translation `(tx, ty)` that keeps a landmark `restPt` pinned to `targetAt(ms)`
 * while the actor rotates by `rotAt(ms)` around `pivot`. Ideal for floor-locked heels and fixed grips.
 */
export function pinPoint({ restPt, pivot, rotAt = ZERO, targetAt }) {
  const solve = (ms) => {
    const [rx, ry] = rotatePt(restPt, pivot, rotAt(ms));
    const [tx, ty] = targetAt ? targetAt(ms) : restPt;
    return [tx - rx, ty - ry];
  };
  return {
    x: (ms) => solve(ms)[0],
    y: (ms) => solve(ms)[1],
  };
}

/**
 * Rigid-link tracker between two moving world endpoints `evalA(ms)` and `evalB(ms)`.
 * `weight` (`0..1`, default `0.5`) places the actor's pivot at `lerpPt(A0, B0, weight)`.
 */
export function linkTracks({ A0, B0, weight = 0.5 }, evalA, evalB) {
  const M0 = lerpPt(A0, B0, weight);
  const a0 = Math.atan2(B0[1] - A0[1], B0[0] - A0[0]);
  const solve = (ms) => {
    const A = evalA(ms);
    const B = evalB(ms);
    const mx = A[0] + (B[0] - A[0]) * weight;
    const my = A[1] + (B[1] - A[1]) * weight;
    let da = ((Math.atan2(B[1] - A[1], B[0] - A[0]) - a0) * 180) / Math.PI;
    if (da > 180) da -= 360;
    if (da < -180) da += 360;
    return [mx - M0[0], my - M0[1], da];
  };
  return {
    x: (ms) => solve(ms)[0],
    y: (ms) => solve(ms)[1],
    rotate: (ms) => solve(ms)[2],
  };
}

/**
 * Exact CSS `rotate * skewX * scale(sx, sy)` affine factorization that pins two hinge points
 * `hingeL` and `hingeR` (0.000 px spine drift) while mapping `gripRest` to `gripWorld`.
 */
export function hingeAffine({ hingeL, hingeR, gripRest }, gripWorld) {
  const hx = hingeR[0] - hingeL[0];
  const hy = hingeR[1] - hingeL[1];
  const gx = gripRest[0] - hingeL[0];
  const gy = gripRest[1] - hingeL[1];
  const det = hx * gy - hy * gx;
  if (Math.abs(det) < 1e-4) {
    return { rotate: 0, skewX: 0, scaleX: 1, scaleY: 1 };
  }
  const gnx = gripWorld[0] - hingeL[0];
  const gny = gripWorld[1] - hingeL[1];
  if (Math.hypot(gnx - gx, gny - gy) < 1e-4) {
    return { rotate: 0, skewX: 0, scaleX: 1, scaleY: 1 };
  }
  const m00 = (hx * gy - gnx * hy) / det;
  const m01 = (gnx * hx - hx * gx) / det;
  const m10 = (hy * gy - gny * hy) / det;
  const m11 = (gny * hx - hy * gx) / det;

  const sx = Math.hypot(m00, m10);
  const rotRad = Math.atan2(m10, m00);
  const c = Math.cos(rotRad);
  const s = Math.sin(rotRad);
  const u01 = c * m01 + s * m11;
  const u11 = -s * m01 + c * m11;
  if (!Number.isFinite(sx) || !Number.isFinite(u11) || sx < 0.25 || u11 < 0.25) {
    return { rotate: 0, skewX: 0, scaleX: 1, scaleY: 1 };
  }
  const skewRad = Math.atan(u01 / u11);
  return {
    rotate: (rotRad * 180) / Math.PI,
    skewX: (skewRad * 180) / Math.PI,
    scaleX: sx,
    scaleY: u11,
  };
}

/**
 * Analytic 2-bone inverse kinematics solver (for articulated knees and elbows).
 * Clamps unreachable targets cleanly and preserves the specified bend branch (`bend = 1 | -1`).
 */
export function twoBoneIK({ root, target, upperLen, lowerLen, bend = 1 }) {
  const dx = target[0] - root[0];
  const dy = target[1] - root[1];
  const rawDist = Math.hypot(dx, dy);
  const minD = Math.abs(upperLen - lowerLen) + 1e-4;
  const maxD = upperLen + lowerLen - 1e-4;
  const dist = Math.max(minD, Math.min(maxD, rawDist));
  const baseAngle = Math.atan2(dy, dx);
  const cosUpper = Math.max(-1, Math.min(1, (upperLen * upperLen + dist * dist - lowerLen * lowerLen) / (2 * upperLen * dist)));
  const upperAngle = baseAngle + bend * Math.acos(cosUpper);
  const joint = [root[0] + Math.cos(upperAngle) * upperLen, root[1] + Math.sin(upperAngle) * upperLen];
  const lowerAngle = Math.atan2(target[1] - joint[1], target[0] - joint[0]);
  const end = [joint[0] + Math.cos(lowerAngle) * lowerLen, joint[1] + Math.sin(lowerAngle) * lowerLen];
  return {
    upperDeg: (upperAngle * 180) / Math.PI,
    lowerDeg: (lowerAngle * 180) / Math.PI,
    joint,
    end,
    reachError: Math.max(0, rawDist - maxD),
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
 * Note: keep scaleX/scaleY at 1 for ink contours; reserve restrained scaleX (0.84-1.0)
 * strictly for authentic 3D door/page/lid hinge foreshortening.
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
