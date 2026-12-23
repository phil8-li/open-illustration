import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PACKAGE_NAME = "@phil8-li/open-illustration";
const DOC_FILES = ["README.md", "setup.md", "index.md", "llms.txt"];
const OLD_BROKEN_PIN = "0148d82ca2eb418e8dff98b464300d04a886742a";

function gitRun(args) {
  return spawnSync("git", ["-C", REPO_ROOT, ...args], {
    encoding: "utf8",
    maxBuffer: 20 * 1024 * 1024,
  });
}

function hasGitCommit(sha) {
  const version = gitRun(["--version"]);
  if (version.error || version.status !== 0) {
    return { available: false, reason: "git is not installed or unavailable" };
  }
  const exists = gitRun(["cat-file", "-e", `${sha}^{commit}`]);
  if (exists.status !== 0) {
    return {
      available: false,
      reason: `commit ${sha} is not present in local git history (run: git fetch --no-tags --depth=1 origin ${sha})`,
    };
  }
  return { available: true, reason: "" };
}

function gitShow(sha, relPath) {
  const normalized = relPath.replace(/^\.\//, "").replace(/\\/g, "/");
  const res = gitRun(["show", `${sha}:${normalized}`]);
  if (res.status !== 0) return null;
  return res.stdout;
}

function extractCodeBlocks(markdown) {
  const blocks = [];
  const re = /```[^\n]*\r?\n([\s\S]*?)```/g;
  for (const m of markdown.matchAll(re)) {
    blocks.push(m[1]);
  }
  return blocks;
}

function parseNamedSpecifiers(listStr, statementTypeOnly) {
  const names = [];
  for (const rawPart of listStr.split(",")) {
    const part = rawPart.trim();
    if (!part) continue;
    const isType = statementTypeOnly || /^type\s+/.test(part);
    const cleaned = part.replace(/^type\s+/, "").trim();
    const asMatch = cleaned.match(/^([A-Za-z_$][A-Za-z0-9_$]*)\s+as\s+[A-Za-z_$][A-Za-z0-9_$]*$/);
    const exported = asMatch ? asMatch[1] : cleaned;
    if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(exported)) {
      names.push({ name: exported, typeOnly: isType });
    }
  }
  return names;
}

function collectDocImports(docRelPaths) {
  const collected = [];
  for (const rel of docRelPaths) {
    const abs = path.join(REPO_ROOT, rel);
    if (!fs.existsSync(abs)) continue;
    const text = fs.readFileSync(abs, "utf8");
    for (const block of extractCodeBlocks(text)) {
      const stripped = block
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/(^|[^:\\])\/\/[^\n]*/g, "$1");
      const importRe =
        /\bimport\s+(type\s+)?([\s\S]*?)\s+from\s+["'](@phil8-li\/open-illustration(?:\/[^"']*)?)["']/g;
      for (const m of stripped.matchAll(importRe)) {
        const statementTypeOnly = Boolean(m[1]);
        const clause = m[2].trim();
        const specifier = m[3];
        const subpath = specifier === PACKAGE_NAME ? "." : "." + specifier.slice(PACKAGE_NAME.length);
        const names = [];

        const braceMatch = clause.match(/\{([\s\S]*?)\}/);
        if (braceMatch) {
          names.push(...parseNamedSpecifiers(braceMatch[1], statementTypeOnly));
        }
        const beforeBrace = braceMatch ? clause.slice(0, braceMatch.index).replace(/,\s*$/, "").trim() : clause;
        if (beforeBrace && !beforeBrace.startsWith("*")) {
          if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(beforeBrace)) {
            names.push({ name: "default", typeOnly: statementTypeOnly });
          }
        }
        collected.push({ file: rel, specifier, subpath, names });
      }
    }
  }
  return collected;
}

function resolveExportEntry(exportsMap, subpath) {
  if (!exportsMap || typeof exportsMap !== "object") return null;
  let target = null;
  if (Object.prototype.hasOwnProperty.call(exportsMap, subpath)) {
    target = exportsMap[subpath];
  } else {
    for (const [pattern, val] of Object.entries(exportsMap)) {
      if (!pattern.includes("*")) continue;
      const [prefix, suffix] = pattern.split("*");
      if (subpath.startsWith(prefix) && subpath.endsWith(suffix)) {
        const matched = subpath.slice(prefix.length, subpath.length - suffix.length);
        if (typeof val === "string") {
          target = val.replace("*", matched);
        } else if (val && typeof val === "object") {
          target = {};
          for (const [k, v] of Object.entries(val)) {
            target[k] = typeof v === "string" ? v.replace("*", matched) : v;
          }
        }
        break;
      }
    }
  }
  if (!target) return null;
  if (typeof target === "string") return { runtime: target, types: null };
  if (typeof target === "object") {
    return {
      runtime: target.default || target.import || null,
      types: target.types || null,
    };
  }
  return null;
}

function collectExportedNamesAtCommit(sha, relPath, visited = new Set()) {
  const normalized = path.posix.normalize(relPath.replace(/^\.\//, ""));
  if (visited.has(normalized)) return new Set();
  visited.add(normalized);

  const src = gitShow(sha, normalized);
  if (src === null) return null;

  const stripped = src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:\\])\/\/[^\n]*/g, "$1");
  const names = new Set();

  // Direct declarations: export [declare] [async] function|class|const|let|var|type|interface Name
  for (const m of stripped.matchAll(
    /\bexport\s+(?:declare\s+)?(?:async\s+)?(?:function|class|const|let|var|type|interface|enum)\s+([A-Za-z_$][A-Za-z0-9_$]*)/g
  )) {
    names.add(m[1]);
  }
  if (/\bexport\s+default\b/.test(stripped)) {
    names.add("default");
  }

  // export [type] { a, b as c } [from "./..."]
  for (const m of stripped.matchAll(/\bexport\s+(?:type\s+)?\{([\s\S]*?)\}(?:\s*from\s*["']([^"']+)["'])?/g)) {
    for (const rawPart of m[1].split(",")) {
      const part = rawPart.trim().replace(/^type\s+/, "").trim();
      if (!part) continue;
      const asMatch = part.match(/^[A-Za-z_$][A-Za-z0-9_$]*\s+as\s+([A-Za-z_$][A-Za-z0-9_$]*)$/);
      const exported = asMatch ? asMatch[1] : part;
      if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(exported)) {
        names.add(exported);
      }
    }
  }

  // export * [as ns] from "./..."
  for (const m of stripped.matchAll(/\bexport\s+\*(?:\s+as\s+([A-Za-z_$][A-Za-z0-9_$]*))?\s+from\s+["'](\.\.?\/[^"']+)["']/g)) {
    if (m[1]) {
      names.add(m[1]);
      continue;
    }
    const targetRel = path.posix.join(path.posix.dirname(normalized), m[2]);
    let sub = collectExportedNamesAtCommit(sha, targetRel, visited);
    if (sub === null && normalized.endsWith(".d.ts") && targetRel.endsWith(".js")) {
      sub = collectExportedNamesAtCommit(sha, targetRel.replace(/\.js$/, ".d.ts"), visited);
    }
    if (sub) {
      for (const n of sub) names.add(n);
    }
  }

  return names;
}

function verifyImportsAgainstCommit(sha, imports) {
  const pkgRaw = gitShow(sha, "package.json");
  if (pkgRaw === null) {
    return [{ file: "package.json", specifier: PACKAGE_NAME, name: null, reason: `package.json missing at ${sha}` }];
  }
  const pkg = JSON.parse(pkgRaw);
  const failures = [];
  const exportCache = new Map();

  for (const imp of imports) {
    const entry = resolveExportEntry(pkg.exports, imp.subpath);
    if (!entry || !entry.runtime) {
      failures.push({
        file: imp.file,
        specifier: imp.specifier,
        name: null,
        reason: `subpath "${imp.subpath}" is not exported in package.json at ${sha.slice(0, 7)}`,
      });
      continue;
    }
    if (!exportCache.has(entry.runtime)) {
      exportCache.set(entry.runtime, collectExportedNamesAtCommit(sha, entry.runtime));
    }
    const runtimeExports = exportCache.get(entry.runtime);
    if (runtimeExports === null) {
      failures.push({
        file: imp.file,
        specifier: imp.specifier,
        name: null,
        reason: `target file "${entry.runtime}" does not exist at ${sha.slice(0, 7)}`,
      });
      continue;
    }

    let typeExports = null;
    if (entry.types) {
      if (!exportCache.has(entry.types)) {
        exportCache.set(entry.types, collectExportedNamesAtCommit(sha, entry.types));
      }
      typeExports = exportCache.get(entry.types);
    }

    for (const sym of imp.names) {
      const ok = sym.typeOnly
        ? Boolean(typeExports?.has(sym.name) || runtimeExports.has(sym.name))
        : runtimeExports.has(sym.name);
      if (!ok) {
        failures.push({
          file: imp.file,
          specifier: imp.specifier,
          name: sym.name,
          reason: `"${sym.name}" is not exported by "${imp.specifier}" (${entry.runtime}) at ${sha.slice(0, 7)}`,
        });
      }
    }
  }
  return failures;
}

function readPinnedCommit() {
  const readme = fs.readFileSync(path.join(REPO_ROOT, "README.md"), "utf8");
  const entity = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "tools", "entity.json"), "utf8"));
  const readmeMatch = readme.match(/https:\/\/codeload\.github\.com\/phil8-li\/open-illustration\/tar\.gz\/([0-9a-f]{40})/);
  return { readmeSha: readmeMatch?.[1] || null, entity };
}

test("README.md and tools/entity.json agree on the pinned install commit", () => {
  const { readmeSha, entity } = readPinnedCommit();
  assert.ok(readmeSha, "README.md must contain a 40-character pinned GitHub tarball URL");
  assert.equal(readmeSha, entity.pinnedCommit, "README.md SHA and tools/entity.json pinnedCommit must match");
  assert.equal(entity.pinnedCommitShort, readmeSha.slice(0, 7), "pinnedCommitShort must match pinnedCommit");
  assert.equal(
    entity.tarballUrl,
    `https://codeload.github.com/phil8-li/open-illustration/tar.gz/${readmeSha}`,
    "tarballUrl must match pinnedCommit"
  );
  assert.equal(
    entity.installCommand,
    `npm install https://codeload.github.com/phil8-li/open-illustration/tar.gz/${readmeSha}`,
    "installCommand must match pinnedCommit"
  );
});

test("pin guard self-test: old pin 0148d82 fails with the 3 missing entry points", (t) => {
  const availability = hasGitCommit(OLD_BROKEN_PIN);
  if (!availability.available) {
    if (process.env.CI) {
      assert.fail(`CI requires git history for self-test commit ${OLD_BROKEN_PIN}: ${availability.reason}`);
    }
    t.skip(availability.reason);
    return;
  }

  const probeImports = [
    { file: "README.md", specifier: `${PACKAGE_NAME}/html`, subpath: "./html", names: [{ name: "renderIllustrationHtml", typeOnly: false }] },
    { file: "README.md", specifier: `${PACKAGE_NAME}/email`, subpath: "./email", names: [{ name: "renderEmailIllustrationHtml", typeOnly: false }] },
    { file: "README.md", specifier: `${PACKAGE_NAME}/react`, subpath: "./react", names: [{ name: "Illustration", typeOnly: false }] },
    { file: "README.md", specifier: `${PACKAGE_NAME}/animation/lazy`, subpath: "./animation/lazy", names: [{ name: "attachIllustrationAnimation", typeOnly: false }] },
  ];

  const failures = verifyImportsAgainstCommit(OLD_BROKEN_PIN, probeImports);
  const failedSpecs = failures.map((f) => f.specifier).sort();
  assert.deepEqual(failedSpecs, [
    `${PACKAGE_NAME}/animation/lazy`,
    `${PACKAGE_NAME}/email`,
    `${PACKAGE_NAME}/html`,
  ]);
});

test("pinned commit exports every documented subpath and imported name in README.md, setup.md, index.md, and llms.txt", (t) => {
  const { readmeSha } = readPinnedCommit();
  assert.ok(readmeSha, "README.md missing pinned commit SHA");

  const availability = hasGitCommit(readmeSha);
  if (!availability.available) {
    if (process.env.CI) {
      assert.fail(`CI requires pinned commit ${readmeSha} in git history: ${availability.reason}`);
    }
    t.skip(availability.reason);
    return;
  }

  const imports = collectDocImports(DOC_FILES);
  assert.ok(imports.length >= 4, `Expected documented package imports in ${DOC_FILES.join(", ")}, found ${imports.length}`);

  const failures = verifyImportsAgainstCommit(readmeSha, imports);
  assert.equal(
    failures.length,
    0,
    `Pinned commit ${readmeSha.slice(0, 7)} is missing documented exports:\n` +
      failures.map((f) => `  - ${f.file}: ${f.reason}`).join("\n")
  );
});
