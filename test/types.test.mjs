import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TSC_BIN = path.join(REPO_ROOT, "node_modules", "typescript", "bin", "tsc");
const FIXTURES_DIR = path.join(REPO_ROOT, "test", "fixtures");
const README_PATH = path.join(REPO_ROOT, "README.md");

function makeWorkspace() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "oi-types-test-"));
  fs.writeFileSync(
    path.join(dir, "package.json"),
    JSON.stringify({ name: "oi-types-consumer", private: true, type: "module" })
  );
  const scopeDir = path.join(dir, "node_modules", "@phil8-li");
  const typesDir = path.join(dir, "node_modules", "@types");
  fs.mkdirSync(scopeDir, { recursive: true });
  fs.mkdirSync(typesDir, { recursive: true });

  const linkType = process.platform === "win32" ? "junction" : "dir";
  fs.symlinkSync(REPO_ROOT, path.join(scopeDir, "open-illustration"), linkType);
  fs.symlinkSync(path.join(REPO_ROOT, "node_modules", "react"), path.join(dir, "node_modules", "react"), linkType);
  fs.symlinkSync(
    path.join(REPO_ROOT, "node_modules", "@types", "react"),
    path.join(typesDir, "react"),
    linkType
  );
  return dir;
}

function compileFile(workspaceDir, filename, source) {
  const filePath = path.join(workspaceDir, filename);
  const tsconfigPath = path.join(workspaceDir, `tsconfig.${filename}.json`);
  const isJs = /\.(?:m?js)$/.test(filename);
  fs.writeFileSync(filePath, source, "utf8");
  fs.writeFileSync(
    tsconfigPath,
    JSON.stringify(
      {
        compilerOptions: {
          target: "ES2022",
          lib: ["ES2022", "DOM"],
          module: "NodeNext",
          moduleResolution: "NodeNext",
          jsx: "react-jsx",
          strict: true,
          noEmit: true,
          skipLibCheck: true,
          ...(isJs ? { allowJs: true, checkJs: true } : {}),
        },
        files: [`./${filename}`],
      },
      null,
      2
    ),
    "utf8"
  );

  const res = spawnSync(process.execPath, [TSC_BIN, "-p", tsconfigPath], {
    cwd: workspaceDir,
    encoding: "utf8",
  });
  return {
    ok: res.status === 0,
    output: [res.stdout, res.stderr].filter(Boolean).join("\n").trim(),
  };
}

function extractReadmeCodeBlocks(markdown) {
  const blocks = [];
  const re = /```(ts|tsx|js)\r?\n([\s\S]*?)```/g;
  let idx = 0;
  for (const m of markdown.matchAll(re)) {
    const lang = m[1];
    const code = m[2];
    if (!/from\s+["']@phil8-li\/open-illustration/.test(code)) continue;
    idx += 1;
    const firstImport = code.match(/from\s+["'](@phil8-li\/open-illustration[^"']*)["']/)?.[1] || "package";
    blocks.push({ index: idx, lang, code, label: firstImport });
  }
  return blocks;
}

const workspace = makeWorkspace();
test.after(() => {
  fs.rmSync(workspace, { recursive: true, force: true });
});

test("strict NodeNext compile: test/fixtures/consumer-0.1.ts (start-SHA compatibility)", () => {
  const source = fs.readFileSync(path.join(FIXTURES_DIR, "consumer-0.1.ts"), "utf8");
  const res = compileFile(workspace, "consumer-0.1.ts", source);
  assert.ok(res.ok, `consumer-0.1.ts failed strict NodeNext compile:\n${res.output}`);
});

test("strict NodeNext compile: test/fixtures/consumer-0.2.ts (0.2.0 API)", () => {
  const source = fs.readFileSync(path.join(FIXTURES_DIR, "consumer-0.2.ts"), "utf8");
  const res = compileFile(workspace, "consumer-0.2.ts", source);
  assert.ok(res.ok, `consumer-0.2.ts failed strict NodeNext compile:\n${res.output}`);
});

test("strict NodeNext compile: state selection and React retry keys", () => {
  const source = fs.readFileSync(path.join(FIXTURES_DIR, "consumer-state.tsx"), "utf8");
  const res = compileFile(workspace, "consumer-state.tsx", source);
  assert.ok(res.ok, `consumer-state.tsx failed strict NodeNext compile:\n${res.output}`);
});

const readmeBlocks = extractReadmeCodeBlocks(fs.readFileSync(README_PATH, "utf8"));

test("README.md contains typed package code blocks to verify", () => {
  assert.ok(readmeBlocks.length >= 4, `Expected >= 4 README package blocks, found ${readmeBlocks.length}`);
});

for (const block of readmeBlocks) {
  test(`strict NodeNext compile: README.md block #${block.index} (${block.lang}, ${block.label})`, () => {
    // Wrap non-exporting snippets with an empty export so each block is treated as an isolated ES module.
    const source = /\bexport\b/.test(block.code) ? block.code : `${block.code}\nexport {};\n`;
    const ext = block.lang === "tsx" ? "tsx" : block.lang === "js" ? "mjs" : "ts";
    const res = compileFile(workspace, `readme-block-${block.index}.${ext}`, source);
    assert.ok(
      res.ok,
      `README.md block #${block.index} (${block.lang}, ${block.label}) failed strict NodeNext compile:\n${res.output}`
    );
  });
}
