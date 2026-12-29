/** Live preview: one page with light, dark, real size, 672 px and the nine frames. It loads again when a file changes. */
import { existsSync, watch } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { fileURLToPath } from "node:url";

const REAL = { "micro-spot": [64, 96], compact: [160, 224], canvas: [520] };
const escape = (text) => text.replace(/[&<]/g, (c) => ({ "&": "&amp;", "<": "&lt;" })[c]);

/** A worker compiles once with fresh modules, so edits to a part or a brush show too. */
if (!isMainThread && workerData?.file) {
  const [{ loadProgram, inspect }, { compile }, { strip }] = await Promise.all([import("./cli.mjs"), import("./compiler.mjs"), import("./frames.mjs")]);
  try {
    const started = performance.now();
    const scene = compile((await loadProgram(workerData.file)).default());
    const time = Math.round(performance.now() - started);
    parentPort.postMessage({ name: scene.name, family: scene.family, duration: scene.duration, time, frames: scene.poseAt ? strip(scene) : [], issues: inspect(scene).map(({ code, text }) => `${code}: ${text}`), still: scene.still });
  } catch (error) {
    parentPort.postMessage({ error: error.message });
  }
}

function page(result) {
  if (result.error) return `<pre class="bad">${escape(result.error)}</pre>`;
  const still = (width) => `<svg viewBox="0 0 1448 1086" width="${width}" height="${width * 0.75}" fill="currentColor"><path fill-rule="evenodd" d="${result.still}"/></svg>`;
  // Each frame is its own document, so that the mask ids of two frames cannot meet.
  const frame = (svg, ink) => `<img width="224" height="168" alt="" src="data:image/svg+xml,${encodeURIComponent(svg.replaceAll("currentColor", ink))}">`;
  const side = (tone, ink) => `<section class="${tone}">${REAL[result.family].map(still).join("")}${still(672)}<div class="strip">${result.frames.map((svg) => frame(svg, ink)).join("")}</div></section>`;
  return `<p>${result.name} · ${result.family} · ${result.time} ms · ${result.issues.length ? "" : "all checks pass"}</p>${result.issues.length ? `<pre class="bad">${escape(result.issues.join("\n"))}</pre>` : ""}<main>${side("light", "#262c28")}${side("dark", "#f4ecde")}</main>`;
}

const SHELL = `<!doctype html><meta charset="utf-8"><title>Scene preview</title><style>
body{margin:16px;font:14px/1.4 system-ui}main{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}section{padding:16px}section>svg{display:block;margin-bottom:16px;max-width:100%}
.light{background:#fdfbf6;color:#262c28}.dark{background:#292620;color:#f4ecde}.strip{display:grid;grid-template-columns:repeat(3,224px);gap:4px}.bad{color:#a40000;white-space:pre-wrap}</style>
<div id="view">Compiling…</div><script>const view=document.querySelector("#view");const load=async()=>{view.innerHTML=await(await fetch("/view")).text()};new EventSource("/changes").onmessage=load;load()</script>`;

export async function preview({ root, name, port }) {
  const folder = path.join(root, "styles/ink-illustration/scenes");
  const file = [path.join(folder, `${name}.mjs`), path.join(folder, "rebuilds", `${name}.mjs`)].find((candidate) => name && existsSync(candidate));
  if (!file) throw new Error(`There is no scene file for "${name ?? ""}" in styles/ink-illustration/scenes`);
  const render = () => new Promise((resolve) => {
    const worker = new Worker(fileURLToPath(import.meta.url), { workerData: { file } });
    worker.once("message", (result) => { resolve(page(result)); worker.terminate(); });
    worker.once("error", (error) => resolve(page({ error: error.message })));
  });
  let view = render();
  const open = new Set();
  const server = createServer(async (request, response) => {
    if (request.url === "/changes") {
      response.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store" });
      response.flushHeaders();
      open.add(response);
      request.on("close", () => open.delete(response));
      return;
    }
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.end(request.url === "/view" ? await view : SHELL);
  });
  let wait;
  const change = () => { clearTimeout(wait); wait = setTimeout(async () => { view = render(); await view; for (const client of open) client.write("data: 1\n\n"); }, 60); };
  const watchers = [folder, path.dirname(fileURLToPath(import.meta.url))].map((target) => watch(target, { recursive: true }, change));
  await new Promise((resolve, reject) => server.once("error", reject).listen(port, "127.0.0.1", resolve));
  console.log(`http://127.0.0.1:${server.address().port} shows ${name} and loads again when you save`);
  return { port: server.address().port, close: () => { watchers.forEach((w) => w.close()); for (const client of open) client.end(); server.close(); } };
}
