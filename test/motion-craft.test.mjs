import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";

import { ROOT, STORIES, read, staged } from "./fixtures/cinema-fixture.mjs";

/* Motion craft: no camera, no rubber ink, quiet endings */

const allStories = async () => {
  const files = fs.readdirSync(path.join(ROOT, STORIES)).filter((f) => f.endsWith(".mjs")).sort();
  return Promise.all(files.map(async (f) => [f.slice(0, -4), (await import(pathToFileURL(path.join(ROOT, STORIES, f)))).default]));
};
/** True hinges, seen at an angle. Everything else keeps its size. */
const HINGED = { "welcome-canvas": ["door"], "recents-canvas": ["binder-cover", "ribbon-bookmark"], "first-project-micro": ["folder-front"] };
const nameOf = (target) => (typeof target === "string" ? target : target?.getAttribute?.("data-actor") ?? target?.tagName);

test("no story moves, turns or scales the whole stage or a layer", async () => {
  const bad = new Set();
  for (const [name, story] of await allStories()) {
    const { stage, ctx } = await staged(story);
    // The stage, its layers and whatever wraps a layer. A story can wrap the layers again after a move, so ask at the end.
    const camera = new Set([stage.svg]);
    for (const layer of Object.values(stage.layers)) {
      for (let node = layer; node; node = node.parentNode) camera.add(node);
    }
    const still = [...camera].map((node) => [node, node.getAttribute("transform"), node.style.transform]);
    for (const [target] of ctx.moves) if (typeof target !== "string" && camera.has(target)) bad.add(name);
    for (let ms = 0; ms <= story.duration; ms += story.duration / 40) {
      ctx.at(ms, "seeking");
      for (const [node, attr, css] of still) if (node.getAttribute("transform") !== attr || node.style.transform !== css) bad.add(name);
    }
  }
  assert.deepEqual([...bad], []);
});

test("ink keeps its size: only a hinged plane may foreshorten, between 0.84 and 1.03, and no unhinged skewX or raw-tween scale", async () => {
  const bad = [];
  for (const [name, story] of await allStories()) {
    const { stage, ctx } = await staged(story);
    const seen = ctx.moves.flatMap(([target, tracks]) => {
      const scales = [tracks.scaleX, tracks.scaleY].filter(Boolean).flatMap((track) => Array.from({ length: 201 }, (_, i) => track((story.duration * i) / 200)));
      return scales.length ? [[nameOf(target), scales, scales.map((v) => v.toFixed(3)).join()]] : [];
    });
    // The mover of an occluder has no name, but it has the scale of the plane that it follows.
    const planes = new Set(seen.filter(([what]) => HINGED[name]?.includes(what)).map(([, , key]) => key));
    for (const [what, scales, key] of seen) {
      if (/(^|-)eyes?$|eyelid/.test(what)) continue;
      const [low, high] = [Math.min(...scales), Math.max(...scales)];
      const [least, most] = planes.has(key) ? [0.84, 1.03] : [1, 1];
      if (low < least - 1e-4 || high > most + 1e-4) bad.push(`${name} ${what} ${low.toFixed(2)}..${high.toFixed(2)}`);
    }
    // Check rendered transform attributes & inline styles across frames for raw-tween scale or unhinged skewX.
    const allowedSkew = new Set(HINGED[name] ?? []);
    const maskNodes = new Set([...stage.svg.querySelectorAll("mask")].flatMap((m) => m.all()));
    for (let i = 0; i <= 40; i++) {
      ctx.at((story.duration * i) / 40, "seeking");
      for (const node of stage.svg.all()) {
        if (maskNodes.has(node)) continue;
        const tf = [node.getAttribute("transform") ?? "", node.style.transform ?? ""].join(" ");
        if (!/scale|skew/i.test(tf)) continue;
        const actor = node.getAttribute("data-actor") ?? node.parentNode?.getAttribute?.("data-actor") ?? node.tagName;
        if (/(^|-)eyes?$|eyelid/.test(actor)) continue;
        if (/skew/i.test(tf) && !allowedSkew.has(actor)) bad.push(`${name} ${actor} skew@${i}`);
        for (const [, sx, sy] of tf.matchAll(/scale\(\s*([-\d.]+)(?:[\s,]+([-\d.]+))?\s*\)/gi)) {
          const vals = [Number(sx), sy != null ? Number(sy) : Number(sx)];
          const [least, most] = allowedSkew.has(actor) ? [0.84, 1.03] : [1, 1];
          if (vals.some((v) => v < least - 1e-4 || v > most + 1e-4)) bad.push(`${name} ${actor} rawScale(${vals.join(",")})@${i}`);
        }
      }
    }
  }
  assert.deepEqual([...new Set(bad)], []);
});

test("quiet endings: one way back after 68%, and almost at rest from 88%", async () => {
  const bad = [];
  for (const [name, story] of await allStories()) {
    const { ctx } = await staged(story);
    for (const [target, tracks] of ctx.moves) {
      for (const [axis, past, near] of [["x", 2, 5], ["y", 2, 5], ["rotate", 0.4, 0.8]]) {
        if (!tracks[axis]) continue;
        const at = (u) => { const v = tracks[axis](story.duration * u); return axis === "rotate" ? ((((v + 180) % 360) + 360) % 360) - 180 : v; };
        const side = Math.sign(at(0.68));
        const tail = Array.from({ length: 65 }, (_, i) => 0.68 + 0.005 * i).filter((u) => u <= 1);
        const over = Math.max(0, ...tail.map((u) => -side * at(u)));
        const late = Math.max(0, ...tail.filter((u) => u >= 0.88).map((u) => Math.abs(at(u))));
        const grows = Math.max(...tail.map((u) => Math.abs(at(u)))) - Math.abs(at(0.68));
        if (over > past || grows > past || late > near) bad.push(`${name} ${nameOf(target)}.${axis} over ${over.toFixed(1)} grows ${grows.toFixed(1)} late ${late.toFixed(1)}`);
      }
    }
  }
  assert.deepEqual(bad, []);
});

test("no dry-brush speed lines, no sparks, and no loose springs in a story", async () => {
  const bad = [];
  for (const [name] of await allStories()) {
    const source = read(`${STORIES}/${name}.mjs`).replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, "");
    if (/\bsmear\s*\(/.test(source)) bad.push(`${name} smear`);
    if (/preset\s*:\s*["']spark["']/.test(source)) bad.push(`${name} spark`);
    if (/\bcameraBreath\s*\(/.test(source)) bad.push(`${name} cameraBreath`);
    for (const [, zeta] of source.matchAll(/\bzeta\s*:\s*([+-]?[\d.]+)/g)) if (Number(zeta) < 0.65) bad.push(`${name} zeta ${zeta}`);
    // Each story declares the damping for its own material.
    if ((source.match(/\bfollowChain\s*\(/g) ?? []).length > (source.match(/\bzeta\s*:/g) ?? []).length) bad.push(`${name} a chain without zeta`);
  }
  assert.deepEqual(bad, []);
});
