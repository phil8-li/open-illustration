#!/usr/bin/env node
// Metadata stripping and deterministic provenance ledger recording.
// Records tool kind, prompt, date, reviewer, and SHA-256 hashes (never local paths).

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export function sha256(data) {
  return createHash("sha256").update(data).digest("hex");
}

export function sha256File(filePath) {
  return sha256(readFileSync(filePath));
}

/**
 * Strip comments, XML declarations, editor namespaces, metadata/title/desc/script/foreignObject
 * blocks, and inline event handlers from a published SVG.
 */
export function stripSvgMetadata(svgText) {
  return (
    String(svgText)
      .replace(/<\?xml[\s\S]*?\?>/gi, "")
      .replace(/<!doctype[\s\S]*?>/gi, "")
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/<(metadata|title|desc|script|foreignObject)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
      .replace(/<(metadata|title|desc|script|foreignObject)\b[^>]*\/>/gi, "")
      .replace(/\s+xmlns:(?:inkscape|sodipodi|dc|cc|rdf|xlink|sketch)\s*=\s*["'][^"']*["']/gi, "")
      .replace(/\s+(?:inkscape|sodipodi|sketch):[a-zA-Z0-9_-]+\s*=\s*["'][^"']*["']/gi, "")
      .replace(/\s+on[a-z]+\s*=\s*["'][^"']*["']/gi, "")
      .replace(/\r\n/g, "\n")
      .trim() + "\n"
  );
}

export function serializeCanonicalJson(value) {
  const sort = (v) => {
    if (Array.isArray(v)) return v.map(sort);
    if (v !== null && typeof v === "object") {
      return Object.fromEntries(
        Object.keys(v)
          .sort()
          .map((k) => [k, sort(v[k])])
      );
    }
    return v;
  };
  return JSON.stringify(sort(value), null, 2) + "\n";
}

export function writeIfChanged(filePath, content) {
  const normalized = typeof content === "string" ? content.replace(/\r\n/g, "\n") : content;
  if (existsSync(filePath)) {
    const existing = typeof normalized === "string" ? readFileSync(filePath, "utf8") : readFileSync(filePath);
    if (typeof normalized === "string" ? existing === normalized : existing.equals(normalized)) {
      return false;
    }
  }
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, normalized, typeof normalized === "string" ? "utf8" : undefined);
  return true;
}

export function recordProvenance(provenancePath, { set = "quiet-ink", name, record }) {
  let doc = { version: 1, set, assets: {} };
  if (existsSync(provenancePath)) {
    doc = JSON.parse(readFileSync(provenancePath, "utf8"));
    if (!doc.assets || typeof doc.assets !== "object") doc.assets = {};
  }
  const prev = doc.assets[name];
  const next = { ...record };
  // Preserve recorded date when the exact same inputs and outputs are re-run without an explicit date.
  if (
    !record.date &&
    prev &&
    prev.sha256 === next.sha256 &&
    prev.promptHash === next.promptHash &&
    JSON.stringify(prev.inputs) === JSON.stringify(next.inputs)
  ) {
    next.date = prev.date;
  } else if (!next.date) {
    next.date = new Date().toISOString().slice(0, 10);
  }
  doc.assets[name] = next;
  return writeIfChanged(provenancePath, serializeCanonicalJson(doc));
}
