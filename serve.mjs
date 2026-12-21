#!/usr/bin/env node
/**
 * No-cache, root-jailed static HTTP server for Open Illustration.
 *
 *   node serve.mjs                 http://127.0.0.1:8095
 *   node serve.mjs --port 4321 --root <dir>
 *
 * GET and HEAD only. Blocks dotfiles and traversal outside root.
 */

import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));

export const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".vtt": "text/vtt; charset=utf-8",
  ".wav": "audio/wav",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".mp4": "video/mp4",
};

const NOT_FOUND = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Not found — Open Illustration</title>
<body style="font:16px/1.5 system-ui,sans-serif;margin:4rem auto;max-width:34rem;padding:0 1rem">
<h1>Not found</h1>
<p>Nothing lives at this address. <a href="./">Return to Open Illustration</a>.</p>
</body>
</html>
`;

export function resolvePath(root, pathname) {
  if (pathname.includes("\0")) return null;
  const file = path.join(root, pathname);
  if (file !== root && !file.startsWith(root + path.sep)) return null;
  if (path.relative(root, file).split(path.sep).some((part) => part.startsWith("."))) return null;
  return file;
}

function statSafe(file) {
  try {
    return fs.statSync(file);
  } catch {
    return null;
  }
}

function inside(root, file) {
  try {
    const real = fs.realpathSync(file);
    return real === root || real.startsWith(root + path.sep);
  } catch {
    return false;
  }
}

function send(res, status, headers, body) {
  res.writeHead(status, headers);
  res.end(body);
}

function notFound(req, res) {
  const body = Buffer.from(NOT_FOUND);
  send(
    res,
    404,
    { "Content-Type": MIME[".html"], "Content-Length": body.length, "Cache-Control": "no-store" },
    req.method === "HEAD" ? undefined : body
  );
}

function handle(root, req, res) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    return send(res, 405, { Allow: "GET, HEAD", "Content-Type": "text/plain; charset=utf-8" }, "method not allowed\n");
  }
  let url;
  let pathname;
  try {
    url = new URL(req.url, "http://127.0.0.1");
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return send(res, 400, { "Content-Type": "text/plain; charset=utf-8" }, "bad request\n");
  }
  let file = resolvePath(root, pathname);
  let info = file && statSafe(file);
  if (info?.isDirectory()) {
    if (!pathname.endsWith("/")) return send(res, 301, { Location: `${url.pathname}/${url.search}` });
    file = path.join(file, "index.html");
    info = statSafe(file);
  }
  if (!info?.isFile() || !inside(root, file)) return notFound(req, res);

  const ext = path.extname(file).toLowerCase();
  const headers = {
    "Content-Type": MIME[ext] ?? "application/octet-stream",
    "Cache-Control": "no-cache",
    "Content-Length": String(info.size),
  };
  res.writeHead(200, headers);
  if (req.method === "HEAD" || !info.size) return res.end();
  fs.createReadStream(file).on("error", () => res.destroy()).pipe(res);
}

export function startServer({ root = HERE, port = 8095, host = "127.0.0.1", log = null } = {}) {
  const base = fs.realpathSync(path.resolve(root));
  const server = http.createServer((req, res) => {
    if (log) res.on("finish", () => log(`${req.method} ${req.url} ${res.statusCode}`));
    handle(base, req, res);
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => {
      const bound = server.address().port;
      resolve({
        url: `http://${host}:${bound}`,
        port: bound,
        root: base,
        close: () =>
          new Promise((done) => {
            server.closeAllConnections?.();
            server.close(() => done());
          }),
      });
    });
  });
}

const isMain = process.argv[1] && pathToFileURL(fs.realpathSync(process.argv[1])).href === import.meta.url;
if (isMain) {
  const args = process.argv.slice(2);
  const opt = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
  const port = Number(opt("--port") ?? 8095);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    console.error("usage: node serve.mjs [--port 8095] [--root <dir>]");
    process.exit(2);
  }
  const { url, root } = await startServer({ root: opt("--root") ?? HERE, port, log: (l) => console.log(l) });
  console.log(`serving ${root} at ${url}/`);
}
