import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { total } from "./fixtures/scene-counts.mjs";
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TAR_CMD = "tar";

function resolveNpmSpawn(args, { platform = process.platform, env = process.env, execPath = process.execPath } = {}) {
  const npmExecPath = env.npm_execpath;
  if (npmExecPath && /\.[cm]?js$/i.test(npmExecPath)) {
    return { command: execPath, args: [npmExecPath, ...args], shell: false };
  }
  if (platform === "win32") {
    const bundledCli = path.join(path.dirname(execPath), "node_modules", "npm", "bin", "npm-cli.js");
    if (fs.existsSync(bundledCli)) {
      return { command: execPath, args: [bundledCli, ...args], shell: false };
    }
    return { command: "npm.cmd", args, shell: true };
  }
  return { command: "npm", args, shell: false };
}

function walkFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(abs, out);
    else if (entry.isFile()) out.push(abs);
  }
  return out;
}

function parseMb(str) {
  const m = String(str).trim().match(/^([0-9]+(?:\.[0-9]+)?)\s*MB$/i);
  assert.ok(m, `Expected "<number> MB" string, got: ${JSON.stringify(str)}`);
  return Number(m[1]);
}

function extractRelativeSpecifiers(source) {
  const specs = new Set();
  // Strip block and line comments so prose does not look like imports.
  const stripped = source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:\\])\/\/[^\n]*/g, "$1");

  const patterns = [
    /\b(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?["'](\.\.?\/[^"']+)["']/g,
    /\bimport\(\s*["'](\.\.?\/[^"']+)["']\s*\)/g,
  ];
  for (const re of patterns) {
    for (const m of stripped.matchAll(re)) {
      specs.add(m[1]);
    }
  }
  return [...specs];
}

test("npm pack archive matches entity.json, resolves every export and relative import, and runs with and without React", () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "oi-pkg-test-"));
  try {
    const npmSpawn = resolveNpmSpawn(["pack", "--json", "--pack-destination", tmpRoot]);
    const packRaw = execFileSync(npmSpawn.command, npmSpawn.args, {
      cwd: REPO_ROOT,
      encoding: "utf8",
      maxBuffer: 20 * 1024 * 1024,
      shell: npmSpawn.shell,
    });
    const packList = JSON.parse(packRaw);
    assert.ok(Array.isArray(packList) && packList.length === 1, "npm pack --json must return one entry");
    const packInfo = packList[0];
    const tgzPath = path.join(tmpRoot, packInfo.filename);
    assert.ok(fs.existsSync(tgzPath), `Tarball not created at ${tgzPath}`);

    // 1. Compare packedFiles and sizes (within 2%) against tools/entity.json.
    const entity = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "tools", "entity.json"), "utf8"));
    assert.equal(
      packInfo.entryCount,
      entity.counts.packedFiles,
      `tools/entity.json counts.packedFiles (${entity.counts.packedFiles}) must match npm pack (${packInfo.entryCount})`
    );
    const actualPackedMb = packInfo.size / 1e6;
    const expectedPackedMb = parseMb(entity.counts.packedSizeMb);
    const packedDrift = Math.abs(actualPackedMb - expectedPackedMb) / actualPackedMb;
    assert.ok(
      packedDrift <= 0.02,
      `packedSizeMb drift ${(packedDrift * 100).toFixed(2)}% exceeds 2% (entity=${expectedPackedMb} MB, actual=${actualPackedMb.toFixed(3)} MB)`
    );
    const actualUnpackedMb = packInfo.unpackedSize / 1e6;
    const expectedUnpackedMb = parseMb(entity.counts.unpackedSizeMb);
    const unpackedDrift = Math.abs(actualUnpackedMb - expectedUnpackedMb) / actualUnpackedMb;
    assert.ok(
      unpackedDrift <= 0.02,
      `unpackedSizeMb drift ${(unpackedDrift * 100).toFixed(2)}% exceeds 2% (entity=${expectedUnpackedMb} MB, actual=${actualUnpackedMb.toFixed(3)} MB)`
    );

    // Unpack archive into a clean directory.
    const unpackDir = path.join(tmpRoot, "unpacked");
    fs.mkdirSync(unpackDir, { recursive: true });
    execFileSync(TAR_CMD, ["-xzf", tgzPath, "-C", unpackDir]);
    const pkgDir = path.join(unpackDir, "package");
    assert.ok(fs.existsSync(path.join(pkgDir, "package.json")), "Unpacked archive missing package/package.json");

    // 2. Verify every target in package.json#exports exists inside the unpacked archive.
    const pkg = JSON.parse(fs.readFileSync(path.join(pkgDir, "package.json"), "utf8"));
    assert.ok(pkg.exports && typeof pkg.exports === "object", "package.json missing exports");

    const checkExportTarget = (subpath, target) => {
      if (typeof target === "string") {
        if (target.includes("*")) {
          const prefix = target.split("*")[0];
          const dir = path.resolve(pkgDir, prefix);
          assert.ok(
            dir === pkgDir || dir.startsWith(pkgDir + path.sep),
            `Export ${subpath} escapes package root: ${target}`
          );
          assert.ok(fs.existsSync(dir) && fs.statSync(dir).isDirectory(), `Export wildcard dir missing: ${subpath} -> ${target}`);
          assert.ok(walkFiles(dir).length > 0, `Export wildcard dir is empty: ${subpath} -> ${target}`);
        } else {
          const abs = path.resolve(pkgDir, target);
          assert.ok(abs.startsWith(pkgDir + path.sep), `Export ${subpath} escapes package root: ${target}`);
          assert.ok(fs.existsSync(abs) && fs.statSync(abs).isFile(), `Export target missing in tarball: ${subpath} -> ${target}`);
        }
      } else if (target && typeof target === "object") {
        for (const [cond, val] of Object.entries(target)) {
          checkExportTarget(`${subpath}[${cond}]`, val);
        }
      }
    };
    for (const [subpath, target] of Object.entries(pkg.exports)) {
      checkExportTarget(subpath, target);
    }

    // 3. Verify every relative import inside dist/ and animation/ resolves inside the archive.
    let relativeImportsChecked = 0;
    for (const subdir of ["dist", "animation"]) {
      const root = path.join(pkgDir, subdir);
      if (!fs.existsSync(root)) continue;
      const files = walkFiles(root).filter((f) => /\.(?:m?js|d\.m?ts)$/.test(f));
      for (const file of files) {
        const src = fs.readFileSync(file, "utf8");
        const isDts = /\.d\.m?ts$/.test(file);
        for (const spec of extractRelativeSpecifiers(src)) {
          const resolved = path.resolve(path.dirname(file), spec);
          assert.ok(
            resolved.startsWith(pkgDir + path.sep),
            `Relative import escapes archive in ${path.relative(pkgDir, file)}: ${spec}`
          );
          let ok = fs.existsSync(resolved) && fs.statSync(resolved).isFile();
          // TypeScript .d.ts files reference "./foo.js" which maps to "./foo.d.ts" at typecheck time.
          if (!ok && isDts && spec.endsWith(".js")) {
            const dts = resolved.replace(/\.js$/, ".d.ts");
            ok = fs.existsSync(dts) && fs.statSync(dts).isFile();
          }
          if (!ok && isDts && spec.endsWith(".mjs")) {
            const dmts = resolved.replace(/\.mjs$/, ".d.mts");
            ok = fs.existsSync(dmts) && fs.statSync(dmts).isFile();
          }
          assert.ok(
            ok,
            `Unresolved relative import in ${path.relative(pkgDir, file)}: ${spec}`
          );
          relativeImportsChecked += 1;
        }
      }
    }
    assert.ok(relativeImportsChecked > 0, "Expected relative imports inside dist/ or animation/");

    // 3b. An agent reads the documents in node_modules, so every relative link in them has a target there.
    const dead = [];
    let links = 0;
    for (const file of walkFiles(pkgDir).filter((f) => f.endsWith(".md"))) {
      const text = fs.readFileSync(file, "utf8").replace(/^```[\s\S]*?^```/gm, "");
      for (const [, target] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
        if (/^([a-z][a-z\d+.-]*:|#)/i.test(target)) continue;
        links += 1;
        if (!fs.existsSync(path.resolve(path.dirname(file), decodeURI(target.split("#")[0])))) dead.push(`${path.relative(pkgDir, file)}: ${target}`);
      }
    }
    assert.ok(links > 10, `Expected the documents in the archive, found ${links} relative links`);
    assert.deepEqual(dead, [], "links to files that are not in the archive; use a full GitHub address for them");

    // 4. Import all React-free entries in a clean directory without React installed.
    const noReactDir = path.join(tmpRoot, "consumer-no-react");
    const noReactPkg = path.join(noReactDir, "node_modules", "@phil8-li", "open-illustration");
    fs.mkdirSync(path.dirname(noReactPkg), { recursive: true });
    fs.cpSync(pkgDir, noReactPkg, { recursive: true });
    fs.writeFileSync(
      path.join(noReactDir, "package.json"),
      JSON.stringify({ name: "consumer-no-react", private: true, type: "module" })
    );
    fs.writeFileSync(
      path.join(noReactDir, "run.mjs"),
      `
import assert from "node:assert/strict";
import * as catalog from "@phil8-li/open-illustration/catalog";
import * as html from "@phil8-li/open-illustration/html";
import * as email from "@phil8-li/open-illustration/email";
import * as anim from "@phil8-li/open-illustration/animation";
import * as lazy from "@phil8-li/open-illustration/animation/lazy";
import * as player from "@phil8-li/open-illustration/animation/engine/player.mjs";
import pkgJson from "@phil8-li/open-illustration/package.json" with { type: "json" };

assert.equal(pkgJson.name, "@phil8-li/open-illustration");
assert.equal(catalog.selectIllustrationVariant("welcome").name, "welcome");

assert.equal(catalog.getCatalogManifest().count, ${total});
assert.ok(html.renderIllustrationHtml({ name: "welcome", assetBase: "/a" }).html.includes("welcome-v3.svg"));
assert.ok(email.renderEmailIllustrationHtml({ name: "welcome", assetBase: "https://cdn.example.org/a" }).html.includes("<table"));
assert.equal(anim.storyList.length, ${total});
assert.deepEqual(catalog.resolveStateIllustration("error"), { state: "error", name: "load-error", retry: true });
assert.deepEqual(catalog.resolveStateIllustration("offline", { targetWidth: 64 }), { state: "offline", name: "offline-micro", retry: true });
assert.ok(anim.storiesByKey["ink/welcome"]);
assert.equal(typeof lazy.attachIllustrationAnimation, "function");
assert.equal(typeof lazy.createLazyIllustrationPlayer, "function");
assert.equal(typeof player.IllustrationMotionPlayer, "function");

// Confirm React really is absent in this environment.
let reactErr = null;
try {
  await import("@phil8-li/open-illustration/react");
} catch (err) {
  reactErr = err;
}
assert.ok(reactErr && reactErr.code === "ERR_MODULE_NOT_FOUND", "Expected ./react to require react peer");
console.log("no-react-ok");
`
    );
    const noReactOut = execFileSync(process.execPath, [path.join(noReactDir, "run.mjs")], {
      cwd: noReactDir,
      encoding: "utf8",
    });
    assert.match(noReactOut, /no-react-ok/);

    // 5. Import React entries in a clean directory with React installed.
    const withReactDir = path.join(tmpRoot, "consumer-with-react");
    const withReactPkg = path.join(withReactDir, "node_modules", "@phil8-li", "open-illustration");
    fs.mkdirSync(path.dirname(withReactPkg), { recursive: true });
    fs.cpSync(pkgDir, withReactPkg, { recursive: true });
    const repoReactDir = path.join(REPO_ROOT, "node_modules", "react");
    assert.ok(fs.existsSync(repoReactDir), "Repo node_modules/react required to test React consumer");
    fs.cpSync(repoReactDir, path.join(withReactDir, "node_modules", "react"), { recursive: true });
    fs.writeFileSync(
      path.join(withReactDir, "package.json"),
      JSON.stringify({ name: "consumer-with-react", private: true, type: "module" })
    );
    fs.writeFileSync(
      path.join(withReactDir, "run.mjs"),
      `
import assert from "node:assert/strict";
import React from "react";
import { Illustration, MicroSpotIllustration, IllustrationFrame } from "@phil8-li/open-illustration/react";

assert.equal(typeof Illustration, "function");
assert.equal(typeof MicroSpotIllustration, "function");
assert.equal(typeof IllustrationFrame, "function");
const el1 = React.createElement(Illustration, { name: "welcome", assetBase: "/illustrations" });
assert.equal(el1.type, Illustration);
const el2 = React.createElement(MicroSpotIllustration, { action: "add-note", assetBase: "/illustrations" });
assert.equal(el2.type, MicroSpotIllustration);
const el3 = IllustrationFrame({ size: "spot", children: null });
assert.ok(el3 && typeof el3 === "object");
console.log("with-react-ok");
`
    );
    const withReactOut = execFileSync(process.execPath, [path.join(withReactDir, "run.mjs")], {
      cwd: withReactDir,
      encoding: "utf8",
    });
    assert.match(withReactOut, /with-react-ok/);

    // 6. Execute the README's exact first JS example verbatim in a clean empty temp directory (unpacked tarball only).
    const readmeDir = path.join(tmpRoot, "readme-verbatim");
    const readmePkg = path.join(readmeDir, "node_modules", "@phil8-li", "open-illustration");
    fs.mkdirSync(path.dirname(readmePkg), { recursive: true });
    fs.cpSync(pkgDir, readmePkg, { recursive: true });
    const readmeText = fs.readFileSync(path.join(REPO_ROOT, "README.md"), "utf8");
    const firstJs = readmeText.match(/```js\r?\n([\s\S]*?)```/)?.[1];
    assert.ok(firstJs && firstJs.includes("renderIllustrationHtml"), "README.md must start with the quick-start JS example");
    fs.writeFileSync(path.join(readmeDir, "welcome.mjs"), firstJs, "utf8");
    const readmeHtml = execFileSync(process.execPath, ["welcome.mjs"], { cwd: readmeDir, encoding: "utf8" });
    assert.match(readmeHtml, /^<!doctype html><title>Welcome<\/title>/i);
    assert.match(readmeHtml, /welcome-320w\.webp|welcome-v3\.svg/);
    assert.match(readmeHtml, /role="img"/);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test("resolveNpmSpawn avoids shell-less npm.cmd on win32", () => {
  const viaEnv = resolveNpmSpawn(["pack"], {
    platform: "win32",
    env: { npm_execpath: "C:\\Program Files\\nodejs\\node_modules\\npm\\bin\\npm-cli.js" },
    execPath: "C:\\Program Files\\nodejs\\node.exe",
  });
  assert.equal(viaEnv.command, "C:\\Program Files\\nodejs\\node.exe");
  assert.equal(viaEnv.args[0], "C:\\Program Files\\nodejs\\node_modules\\npm\\bin\\npm-cli.js");
  assert.equal(viaEnv.shell, false);

  const fallbackWin = resolveNpmSpawn(["pack"], {
    platform: "win32",
    env: {},
    execPath: "/nonexistent/node.exe",
  });
  assert.equal(fallbackWin.command, "npm.cmd");
  assert.equal(fallbackWin.shell, true, "win32 npm.cmd fallback must pass shell: true");
});

test("CI stale-dist gate checks untracked files and clean build removes orphaned dist outputs", () => {
  const testYml = fs.readFileSync(path.join(REPO_ROOT, ".github", "workflows", "test.yml"), "utf8");
  assert.match(
    testYml,
    /git diff --exit-code -- dist && test -z "\$\(git status --porcelain -- dist\)"/,
    "test.yml must check both modified and untracked files in dist/"
  );
  const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "package.json"), "utf8"));
  assert.match(
    pkg.scripts.build,
    /rmSync\(['"]dist['"]/,
    "package.json#scripts.build must clear dist/ before running tsc so removed sources do not leave orphan outputs"
  );
});

test("package-lock.json uses only registry.npmjs.org and keeps utif pako at 1.0.11", () => {
  const lock = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "package-lock.json"), "utf8"));
  for (const [pkgPath, entry] of Object.entries(lock.packages || {})) {
    if (entry.resolved) {
      assert.ok(
        entry.resolved.startsWith("https://registry.npmjs.org/"),
        `Non-npmjs resolved URL for ${pkgPath}: ${entry.resolved}`
      );
    }
  }
  assert.equal(
    lock.packages?.["node_modules/utif/node_modules/pako"]?.version,
    "1.0.11",
    "utif transitive pako must stay at 1.0.11 (no downgrade to 1.0.8)"
  );
});
