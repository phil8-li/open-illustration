import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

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

function parseDestructuredNames(listStr) {
  const names = [];
  for (const rawPart of listStr.split(",")) {
    const part = rawPart.trim();
    if (!part || part.startsWith("...")) continue;
    const key = part.split(/[:=]/, 1)[0].trim();
    if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key)) {
      names.push({ name: key, typeOnly: false });
    }
  }
  return names;
}

function toSubpath(specifier) {
  return specifier === PACKAGE_NAME ? "." : "." + specifier.slice(PACKAGE_NAME.length);
}

function extractPackageImportsFromCode(code, fileLabel) {
  const collected = [];
  const stripped = code
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:\\])\/\/[^\n]*/g, "$1");

  const IDENT = "[A-Za-z_$][A-Za-z0-9_$]*";
  const PKG_SPEC = "(@phil8-li\\/open-illustration(?:\\/[^\"']*)?)";
  const IMPORT_CLAUSE = `(?:\\*\\s+as\\s+${IDENT}|\\{[^{}]*\\}|${IDENT}(?:\\s*,\\s*(?:\\*\\s+as\\s+${IDENT}|\\{[^{}]*\\}))?)`;

  // 1. Static imports with a clause: import [type] <clause> from "@phil8-li/open-illustration..."
  const importFromRe = new RegExp(
    `\\bimport\\s+(type\\s+)?(${IMPORT_CLAUSE})\\s+from\\s+["']${PKG_SPEC}["']`,
    "g"
  );
  for (const m of stripped.matchAll(importFromRe)) {
    const statementTypeOnly = Boolean(m[1]);
    const clause = m[2].trim();
    const specifier = m[3];
    const names = [];

    const braceMatch = clause.match(/\{([^{}]*)\}/);
    if (braceMatch) {
      names.push(...parseNamedSpecifiers(braceMatch[1], statementTypeOnly));
    }
    const beforeBrace = braceMatch ? clause.slice(0, braceMatch.index).replace(/,\s*$/, "").trim() : clause;
    if (beforeBrace && !beforeBrace.startsWith("*") && /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(beforeBrace)) {
      names.push({ name: "default", typeOnly: statementTypeOnly });
    }
    collected.push({ file: fileLabel, specifier, subpath: toSubpath(specifier), names });
  }

  // 2. Side-effect imports: import "@phil8-li/open-illustration..."
  const sideEffectRe = new RegExp(`\\bimport\\s+["']${PKG_SPEC}["']`, "g");
  for (const m of stripped.matchAll(sideEffectRe)) {
    const specifier = m[1];
    collected.push({ file: fileLabel, specifier, subpath: toSubpath(specifier), names: [] });
  }

  // 3. Re-exports: export [type] { ... } from "@phil8-li/open-illustration..."
  const exportNamedRe = new RegExp(
    `\\bexport\\s+(type\\s+)?\\{([^{}]*)\\}\\s*from\\s+["']${PKG_SPEC}["']`,
    "g"
  );
  for (const m of stripped.matchAll(exportNamedRe)) {
    const statementTypeOnly = Boolean(m[1]);
    const specifier = m[3];
    const names = parseNamedSpecifiers(m[2], statementTypeOnly);
    collected.push({ file: fileLabel, specifier, subpath: toSubpath(specifier), names });
  }

  // 4. Wildcard re-exports: export [type] * [as ns] from "@phil8-li/open-illustration..."
  const exportStarRe = new RegExp(
    `\\bexport\\s+(type\\s+)?\\*(?:\\s+as\\s+${IDENT})?\\s+from\\s+["']${PKG_SPEC}["']`,
    "g"
  );
  for (const m of stripped.matchAll(exportStarRe)) {
    const specifier = m[2];
    collected.push({ file: fileLabel, specifier, subpath: toSubpath(specifier), names: [] });
  }

  // 5. Dynamic imports: [const|let|var { ... } = [await]] import("@phil8-li/open-illustration...")
  const dynamicImportRe = new RegExp(
    `(?:(?:const|let|var)\\s+\\{([^{}]*)\\}\\s*=\\s*(?:await\\s+)?)?\\bimport\\s*\\(\\s*["']${PKG_SPEC}["'](?:\\s*,[^)]*)?\\s*\\)`,
    "g"
  );
  for (const m of stripped.matchAll(dynamicImportRe)) {
    const destructured = m[1];
    const specifier = m[2];
    const names = destructured ? parseDestructuredNames(destructured) : [];
    collected.push({ file: fileLabel, specifier, subpath: toSubpath(specifier), names });
  }

  return collected;
}

function collectDocImports(docRelPaths) {
  const collected = [];
  for (const rel of docRelPaths) {
    const abs = path.join(REPO_ROOT, rel);
    if (!fs.existsSync(abs)) continue;
    const text = fs.readFileSync(abs, "utf8");
    for (const block of extractCodeBlocks(text)) {
      collected.push(...extractPackageImportsFromCode(block, rel));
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

test("pin guard parser isolates prior package imports and catches dynamic imports and re-exports", (t) => {
  const { readmeSha } = readPinnedCommit();
  const availability = hasGitCommit(readmeSha);
  if (!availability.available) {
    if (process.env.CI) {
      assert.fail(`CI requires pinned commit ${readmeSha}: ${availability.reason}`);
    }
    t.skip(availability.reason);
    return;
  }

  const goodAfterReact = extractPackageImportsFromCode(
    `import { useEffect } from "react";\nimport { Illustration } from "${PACKAGE_NAME}/react";`,
    "README.md"
  );
  assert.deepEqual(
    verifyImportsAgainstCommit(readmeSha, goodAfterReact),
    [],
    "valid package import after another package import must not blame the other package"
  );

  const missingAfterReact = extractPackageImportsFromCode(
    `import { useEffect } from "react";\nimport { notThere } from "${PACKAGE_NAME}/react";`,
    "README.md"
  );
  const f1 = verifyImportsAgainstCommit(readmeSha, missingAfterReact);
  assert.equal(f1.length, 1);
  assert.match(f1[0].reason, /"notThere"/);
  assert.doesNotMatch(f1[0].reason, /useEffect/);

  const dynamicMissing = extractPackageImportsFromCode(
    `const { x } = await import("${PACKAGE_NAME}/not-an-entry");`,
    "README.md"
  );
  const f2 = verifyImportsAgainstCommit(readmeSha, dynamicMissing);
  assert.equal(f2.length, 1);
  assert.match(f2[0].reason, /not-an-entry/);

  const dynamicMissingName = extractPackageImportsFromCode(
    `const { notThere } = await import("${PACKAGE_NAME}/html");`,
    "README.md"
  );
  const f3 = verifyImportsAgainstCommit(readmeSha, dynamicMissingName);
  assert.equal(f3.length, 1);
  assert.match(f3[0].reason, /"notThere"/);

  const reexportMissing = extractPackageImportsFromCode(
    `export { notThere } from "${PACKAGE_NAME}/html";`,
    "README.md"
  );
  const f4 = verifyImportsAgainstCommit(readmeSha, reexportMissing);
  assert.equal(f4.length, 1);
  assert.match(f4[0].reason, /"notThere"/);

  const nsMissing = extractPackageImportsFromCode(
    `import * as x from "${PACKAGE_NAME}/not-an-entry";`,
    "README.md"
  );
  const f5 = verifyImportsAgainstCommit(readmeSha, nsMissing);
  assert.equal(f5.length, 1);
  assert.match(f5[0].reason, /not-an-entry/);
});

test("DESIGN.md does not hardcode an outdated install pin SHA", () => {
  const { entity } = readPinnedCommit();
  const design = fs.readFileSync(path.join(REPO_ROOT, "DESIGN.md"), "utf8");
  assert.doesNotMatch(design, /0148d82/, "DESIGN.md must not reference the stale 0148d82 pin");
  const m = design.match(/pinned GitHub tarball URL \(`([0-9a-f]{7,40})`\)/);
  assert.ok(!m || entity.pinnedCommit.startsWith(m[1]), `DESIGN.md references stale pin ${m?.[1]}`);
});

test("README.md hover animation example does not detach synchronously", () => {
  const readme = fs.readFileSync(path.join(REPO_ROOT, "README.md"), "utf8");
  const block = extractCodeBlocks(readme).find((c) => c.includes("attachIllustrationAnimation"));
  assert.ok(block, "README.md must include an attachIllustrationAnimation example");
  const activeLines = block
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split(/\r?\n/)
    .map((line) => line.replace(/\/\/.*$/, "").trim());
  assert.ok(
    !activeLines.some((line) => /\bdetach\s*\(\s*\)/.test(line)),
    "README.md hover example must not call detach() synchronously in setup"
  );
});

test("README.md email PNG size bounds match actual rendered email variants", async () => {
  const { renderEmailIllustrationHtml } = await import(pathToFileURL(path.join(REPO_ROOT, "dist", "email.js")));
  const { illustrationNames } = await import(pathToFileURL(path.join(REPO_ROOT, "dist", "ink-catalog.js")));
  let maxSpot = 0;
  let maxHeroCanvas = 0;
  for (const name of illustrationNames) {
    for (const size of ["micro-spot", "inline", "compact", "spot", "hero", "canvas"]) {
      for (const tone of ["ink", "light-ink"]) {
        let html;
        try {
          html = renderEmailIllustrationHtml({
            name,
            size,
            tone,
            alt: "x",
            assetBase: "https://a.example/artwork",
            variantBase: "https://a.example/variants",
          }).html;
        } catch {
          continue;
        }
        const rel = html.match(/a\.example\/([^"]+\.png)/)?.[1];
        assert.ok(rel, `Expected PNG URL for ${name}/${size}/${tone}`);
        const bytes = fs.statSync(path.join(REPO_ROOT, "styles", "command-space-ink", rel)).size;
        if (size === "hero" || size === "canvas") maxHeroCanvas = Math.max(maxHeroCanvas, bytes);
        else maxSpot = Math.max(maxSpot, bytes);
      }
    }
  }
  assert.ok(maxSpot <= 19_500, `Expected spot-and-smaller email PNGs <= 19.5 KB, got ${maxSpot} B`);
  assert.ok(maxHeroCanvas <= 35_500, `Expected hero/canvas email PNGs <= 35.5 KB, got ${maxHeroCanvas} B`);
  const readme = fs.readFileSync(path.join(REPO_ROOT, "README.md"), "utf8");
  assert.match(readme, /35 KB/, "README.md must state the up to 35 KB bound for hero and canvas email PNGs");
});

test("aeo-gen --check stays green after committing on a different day than entity.updatedDate", (t) => {
  const version = gitRun(["--version"]);
  if (version.error || version.status !== 0) {
    if (process.env.CI) assert.fail("git is required in CI");
    t.skip("git is not installed");
    return;
  }
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "oi-release-date-"));
  const repoDir = path.join(tmpDir, "repo");
  try {
    fs.mkdirSync(repoDir, { recursive: true });
    for (const rel of [
      "tools/aeo-gen.mjs",
      "tools/entity.json",
      "index.html",
      "styles/command-space-ink/catalog.json",
      "animation/manifest.json",
      "animation/lab.html",
    ]) {
      const dst = path.join(repoDir, rel);
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.copyFileSync(path.join(REPO_ROOT, rel), dst);
    }
    const gitTmp = (args, env = {}) =>
      spawnSync(
        "git",
        ["-C", repoDir, "-c", "user.name=test", "-c", "user.email=test@example.org", "-c", "commit.gpgsign=false", ...args],
        { encoding: "utf8", env: { ...process.env, ...env } }
      );
    assert.equal(gitTmp(["init", "-q"]).status, 0, "git init failed");

    const entityPath = path.join(repoDir, "tools", "entity.json");
    const entity = JSON.parse(fs.readFileSync(entityPath, "utf8"));
    const nextDay = new Date(entity.updatedDate);
    nextDay.setUTCDate(nextDay.getUTCDate() + 1);
    const when = `${nextDay.toISOString().slice(0, 10)}T12:00:00Z`;
    entity.pinnedCommitDate = when.slice(0, 10);
    fs.writeFileSync(entityPath, JSON.stringify(entity, null, 2) + "\n");

    const runGen = (...args) =>
      spawnSync(process.execPath, [path.join(repoDir, "tools", "aeo-gen.mjs"), ...args], {
        cwd: repoDir,
        encoding: "utf8",
      });

    assert.equal(runGen().status, 0, "aeo-gen must succeed");
    assert.equal(runGen("--check").status, 0, "aeo-gen --check must pass before commit");
    assert.equal(gitTmp(["add", "."]).status, 0, "git add failed");
    const commit = gitTmp(["commit", "-qm", "Test release pin commit"], {
      GIT_AUTHOR_DATE: when,
      GIT_COMMITTER_DATE: when,
    });
    assert.equal(commit.status, 0, `git commit failed: ${commit.stderr}`);
    const after = runGen("--check");
    assert.equal(
      after.status,
      0,
      `aeo-gen --check must still pass after committing on ${when.slice(0, 10)}:\n${after.stdout}${after.stderr}`
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("every install command on the landing page is the pinned one", () => {
  const { entity } = readPinnedCommit();
  const page = fs.readFileSync(path.join(REPO_ROOT, "index.html"), "utf8");
  const copied = [...page.matchAll(/data-copy-install(?:="([^"]*)")?/g)].map((m) => m[1]);
  assert.ok(copied.length >= 2, "index.html must have the install pills");
  assert.deepEqual(new Set(copied), new Set([entity.installCommand]));
  const shas = [...page.matchAll(/tar\.gz\/([0-9a-f]{7,40})/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(shas.map((sha) => sha.slice(0, 7)))], [entity.pinnedCommitShort]);
  const script = fs.readFileSync(path.join(REPO_ROOT, "site/app.js"), "utf8");
  assert.doesNotMatch(script, /[0-9a-f]{40}/, "site/app.js must copy the command from the page, not hold its own pin");
});
