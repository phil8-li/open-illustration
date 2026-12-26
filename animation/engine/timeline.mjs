/**
 * Easing curves and keyframe sampling: the part of the motion maths that the player itself needs at rest.
 * `physics.mjs` re-exports every name, so stories keep one import.
 */

export const PHYSICS_STEP_MS = 12;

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
 *
 * A one-shot rests for its last 24 ms. In a `loop` that would stutter at each turn.
 */
export function sampleKeyframes(tracks, durationMs, { holds = false, loop = false } = {}) {
  const fx = tracks.x ?? ZERO;
  const fy = tracks.y ?? ZERO;
  const fr = tracks.rotate ?? ZERO;
  const fsx = tracks.scaleX ?? ONE;
  const fsy = tracks.scaleY ?? ONE;
  const fsk = tracks.skewX ?? ZERO;
  const fo = tracks.opacity ?? null;
  const steps = Math.max(4, Math.round(durationMs / PHYSICS_STEP_MS));
  const frames = [];
  const restFrom = holds || loop ? Infinity : Math.max(0, durationMs - 24);

  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * durationMs;
    const sampleT = t >= restFrom ? durationMs : t;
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
