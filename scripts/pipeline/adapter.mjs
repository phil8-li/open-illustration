#!/usr/bin/env node
// Vendor-independent image adapter interface.
// Default adapter reads a local folder of PNGs so tests and contributors never need
// an API key or paid network service. Never start a paid service by default.

import { existsSync, readdirSync, statSync } from "node:fs";
import { basename, extname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

export function createFolderAdapter(folderPath) {
  if (!folderPath) {
    throw new Error("Folder adapter requires a directory path containing PNG files.");
  }
  const abs = resolve(folderPath);
  if (!existsSync(abs) || !statSync(abs).isDirectory()) {
    throw new Error(`PNG folder does not exist: ${folderPath}`);
  }
  return {
    name: "folder",
    kind: "local-folder",
    paid: false,
    async generate({ partNames = null } = {}) {
      const listPngs = (dir) =>
        existsSync(dir) && statSync(dir).isDirectory()
          ? readdirSync(dir)
              .filter((f) => f.toLowerCase().endsWith(".png"))
              .sort()
              .map((f) => join(dir, f))
          : [];

      const partsDir = join(abs, "parts");
      const candidatesDir = join(abs, "candidates");
      const rootPngs = listPngs(abs);
      const candDirPngs = listPngs(candidatesDir);
      const candidates = candDirPngs.length ? candDirPngs : rootPngs;
      const partFiles = listPngs(partsDir);
      const parts = {};
      for (const file of partFiles) {
        const stem = basename(file, extname(file)).toLowerCase().replace(/[^a-z0-9_-]+/g, "-");
        parts[stem] = file;
      }
      if (partNames && partNames.length) {
        for (const p of partNames) {
          const direct = join(abs, p.endsWith(".png") ? p : `${p}.png`);
          const nested = join(partsDir, p.endsWith(".png") ? p : `${p}.png`);
          const stem = basename(p, extname(p)).toLowerCase().replace(/[^a-z0-9_-]+/g, "-");
          if (existsSync(nested)) parts[stem] = nested;
          else if (existsSync(direct)) parts[stem] = direct;
          else throw new Error(`Requested part PNG "${p}" not found in ${folderPath}.`);
        }
      }
      return {
        tool: "folder-adapter",
        toolKind: "local-folder",
        candidates,
        parts,
      };
    },
  };
}

export async function loadAdapter(spec = "folder", { folder = null } = {}) {
  if (!spec || spec === "folder") {
    return createFolderAdapter(folder);
  }
  // Allow an explicit local ESM module implementing `createAdapter(opts)` or `generate(opts)`.
  const abs = resolve(spec);
  if (!existsSync(abs)) {
    throw new Error(
      `Unknown image adapter "${spec}". Pass "folder" (default, offline) or a path to a local ESM adapter module. Paid services are never started by default.`
    );
  }
  const mod = await import(pathToFileURL(abs).href);
  const adapter = typeof mod.createAdapter === "function" ? await mod.createAdapter({ folder }) : mod.default ?? mod;
  if (!adapter || typeof adapter.generate !== "function") {
    throw new Error(`Adapter module ${spec} must export generate({ prompt, references, outDir }).`);
  }
  return adapter;
}
