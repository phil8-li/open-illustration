// Original pure-MIT WebGL1 press-room shader for Open Illustration.
// Copyright (c) 2026 Haoyang (Phil) Li. MIT License.
//
// Mode 0 (Hero): Press-Proof Daylight Slats + fine lithographic paper grain.
// Mode 1 (Footer): Press-Room Spotlight Slats with pointer-following illumination
// and a calm central paper breath so monumental fude-ink artwork stays crisp.

import { mountShader } from "./family-shader.js";

export const PRESS_ROOM_FRAG = `
precision highp float;

varying vec2 v_uv;

uniform vec2 u_resolution;
uniform float u_time;
uniform vec2 u_pointer;
uniform vec3 u_colorA;
uniform vec3 u_colorB;
uniform vec3 u_bg;
uniform float u_intensity;
uniform float u_isDark;
uniform float u_mode;
uniform float u_angle;
uniform float u_pitch;

float hash21(vec2 p) {
  vec2 q = fract(p * vec2(234.34, 435.345));
  q += dot(q, q + 34.23);
  return fract(q.x * q.y);
}

float lithoGrain(vec2 fragCoord) {
  float g1 = hash21(floor(fragCoord * 0.75) + vec2(11.7, 29.3));
  float g2 = hash21(floor(fragCoord * 1.5) + vec2(47.1, 7.9));
  return (g1 * 0.65 + g2 * 0.35) - 0.5;
}

float paperFiber(vec2 uv, float aspect) {
  vec2 p = vec2(uv.x * aspect, uv.y) * 9.0;
  float w = sin(p.x * 1.7 + sin(p.y * 1.3)) * 0.5 + 0.5;
  return (w - 0.5) * 0.018;
}

void main() {
  float aspect = max(0.5, u_resolution.x / max(1.0, u_resolution.y));
  vec2 uv = v_uv;
  vec2 centered = (uv - 0.5) * vec2(aspect, 1.0);

  // Rotate coordinates by the louver angle for diagonal press-room slats.
  float ca = cos(u_angle);
  float sa = sin(u_angle);
  float axis = centered.x * ca + centered.y * sa;
  float drift = sin(u_time * 0.14) * 0.028;

  // Periodic asymmetric louver profile (broad architectural blinds, soft daylight edge).
  float broadPitch = max(3.2, u_pitch * 0.58);
  float cell = fract((axis + drift) * broadPitch);
  float bevel = smoothstep(0.0, 0.28, cell) * (1.0 - smoothstep(0.62, 0.98, cell));
  float crest = pow(clamp(1.0 - abs(cell - 0.34) * 1.9, 0.0, 1.0), 2.2);
  float valley = smoothstep(0.74, 1.0, cell) * 0.62;

  // Fine static lithographic rag grain (never flickers frame to frame).
  float grain = lithoGrain(gl_FragCoord.xy) * (u_isDark > 0.5 ? 0.028 : 0.024);
  float fiber = paperFiber(uv, aspect);

  // Gentle side-to-side ink blend between the two active press-ink tones.
  float toneMix = clamp(0.5 + 0.42 * sin(uv.x * 2.4 - uv.y * 1.1 + u_time * 0.08), 0.0, 1.0);
  vec3 inkTone = mix(u_colorA, u_colorB, toneMix);

  vec3 col = u_bg;

  if (u_mode < 0.5) {
    // Hero: whisper-soft daylight falling from upper-left/top-center across archival paper.
    vec2 lightPos = vec2(mix(0.46, u_pointer.x, 0.14), 0.92);
    vec2 delta = (uv - lightPos) * vec2(aspect * 0.62, 1.15);
    float wash = exp(-dot(delta, delta) * 1.55);

    // Clear cleanly toward the bottom so artwork below rests on flat ground.
    float topBand = smoothstep(0.08, 0.88, uv.y);
    float slatAmt = (bevel * 0.62 + crest * 0.38) * wash * topBand;
    float edgeShade = valley * topBand * 0.55;

    // Soft horizontal edge fade so wide viewports never stop abruptly at a scrollbar edge.
    float hFade = smoothstep(0.0, 0.04, uv.x) * (1.0 - smoothstep(0.96, 1.0, uv.x));

    if (u_isDark > 0.5) {
      vec3 lit = mix(u_bg, inkTone, clamp(slatAmt * u_intensity * 0.78 * hFade, 0.0, 0.28));
      col = lit + inkTone * (crest * wash * topBand * 0.045 * hFade);
      col *= 1.0 - edgeShade * 0.1 * hFade;
    } else {
      // On warm cotton paper: tint shadow slats subtly in botanical ink, lift louver crests slightly.
      vec3 paperLit = min(vec3(1.0), u_bg + vec3(0.024, 0.022, 0.018));
      vec3 slatTint = mix(u_bg, inkTone, 0.22);
      col = mix(u_bg, slatTint, clamp(edgeShade * u_intensity * 1.55 * hFade, 0.0, 0.22));
      col = mix(col, mix(paperLit, inkTone, 0.08), clamp(slatAmt * u_intensity * 1.15 * hFade, 0.0, 0.24));
    }

    col += vec3(grain + fiber) * (0.45 + 0.55 * topBand);
  } else {
    // Footer: Press-Room Spotlight Slats framing the monumental centerpiece.
    vec2 spot = vec2(clamp(u_pointer.x, 0.18, 0.82), clamp(u_pointer.y, 0.34, 0.78));
    vec2 toSpot = (uv - spot) * vec2(aspect * 0.68, 0.92);
    float beam = exp(-dot(toSpot, toSpot) * 1.75);

    // Secondary soft overhead architectural wash so the footer reads rich even at rest.
    vec2 crown = (uv - vec2(0.5, 0.56)) * vec2(aspect * 0.52, 0.85);
    float ambient = exp(-dot(crown, crown) * 1.35);

    // Soft side falloff so extreme ultra-wide edges settle gracefully into ground.
    float sideFade = 1.0 - smoothstep(0.68, 1.38, abs(uv.x - 0.5) * 2.0 * (aspect * 0.55));
    float energy = clamp((beam * 0.68 + ambient * 0.42) * (0.55 + 0.45 * sideFade), 0.0, 1.0);

    // Calm paper/charcoal clearing directly behind the central illustration silhouette.
    vec2 core = (uv - vec2(0.5, 0.56)) * vec2(aspect * 1.65, 1.5);
    float coreQuiet = exp(-dot(core, core) * 1.55);
    float hFade = smoothstep(0.0, 0.035, uv.x) * (1.0 - smoothstep(0.965, 1.0, uv.x));

    float slat = (bevel * 0.52 + crest * 0.48);

    if (u_isDark > 0.5) {
      float lift = clamp(slat * energy * u_intensity * (1.0 - coreQuiet * 0.68) * hFade, 0.0, 0.36);
      float glow = clamp(beam * crest * u_intensity * 0.38 * (1.0 - coreQuiet * 0.65) * hFade, 0.0, 0.16);
      col = mix(u_bg, inkTone, lift) + u_colorB * glow;
      col *= 1.0 - valley * (0.18 * (1.0 - coreQuiet * 0.72) * hFade);
    } else {
      vec3 paperBright = min(vec3(1.0), u_bg + vec3(0.028, 0.026, 0.022));
      vec3 slatInk = mix(u_bg, inkTone, 0.28);
      float shade = clamp((valley * 0.74 + (1.0 - bevel) * 0.28) * (0.4 + 0.6 * energy) * u_intensity * 1.45, 0.0, 0.28);
      float rib = clamp(slat * energy * u_intensity * 1.08, 0.0, 0.24);
      col = mix(u_bg, slatInk, shade * (1.0 - coreQuiet * 0.72) * hFade);
      col = mix(col, mix(paperBright, inkTone, 0.12), rib * (1.0 - coreQuiet * 0.62) * hFade);
      col = mix(col, paperBright, coreQuiet * 0.42);
    }

    col += vec3(grain + fiber) * (0.65 + 0.35 * energy);
  }

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

export function createHeroShader(host, palette) {
  return mountShader({
    host,
    fragment: PRESS_ROOM_FRAG,
    colorA: palette.colorA,
    colorB: palette.colorB,
    bg: palette.bg,
    intensity: palette.isDark ? 0.38 : 0.4,
    isDark: palette.isDark,
    mode: 0,
    angle: 0.38,
    defer: false,
    stillTime: 3.2,
    mobileStatic: true,
    pointerTarget: host?.closest("section") || host,
  });
}

export function createFooterShader(host, palette) {
  return mountShader({
    host,
    fragment: PRESS_ROOM_FRAG,
    colorA: palette.colorA,
    colorB: palette.colorB,
    bg: palette.bg,
    intensity: palette.isDark ? 0.56 : 0.58,
    isDark: palette.isDark,
    mode: 1,
    angle: -0.34,
    defer: true,
    stillTime: 5.8,
    mobileStatic: true,
    pointerTarget: host?.closest("footer") || host,
  });
}
