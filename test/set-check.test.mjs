import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  buildRules,
  checkPicture,
  checkSet,
  loadRecipe,
  measureBrushStyle,
  validateRecipe,
} from "../scripts/set/check-set.mjs";
import { buildSetSheet } from "../scripts/set/build-set-sheet.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FIXTURES_DIR = path.join(REPO_ROOT, "test/fixtures/set-check");
const RECIPE_PATH = path.join(REPO_ROOT, "styles/quiet-ink/recipe.json");
const SCHEMA_PATH = path.join(REPO_ROOT, "scripts/set/recipe.schema.json");
const CHECK_CLI = path.join(REPO_ROOT, "scripts/set/check-set.mjs");
const GEN_CLI = path.join(REPO_ROOT, "scripts/set/gen-recipe-docs.mjs");
const SHEET_CLI = path.join(REPO_ROOT, "scripts/set/build-set-sheet.mjs");
const TSC_BIN = path.join(REPO_ROOT, "node_modules/typescript/bin/tsc");

const recipe = loadRecipe(RECIPE_PATH);
const rules = buildRules(recipe);

function makeTmpDir(prefix = "oi-set-test-") {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function writeSvg(dir, rel, content) {
  const abs = path.join(dir, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, "utf8");
  return abs;
}

test("quiet-ink recipe.json holds exact starting values and valid schema", () => {
  assert.equal(recipe.version, 1);
  assert.equal(recipe.name, "quiet-ink");
  assert.deepEqual(validateRecipe(recipe), []);

  assert.deepEqual(recipe.kinds.page.frame, [220, 165]);
  assert.deepEqual(recipe.kinds.page.viewBox, [1448, 1086]);
  assert.deepEqual(recipe.kinds.page.inkHeight, [138, 148]);
  assert.deepEqual(recipe.kinds.page.groundGap, [6.5, 9]);
  assert.equal(recipe.kinds.page.centre, 8);
  assert.deepEqual(recipe.kinds.page.darkness, [0.1, 0.28]);
  assert.deepEqual(recipe.kinds.page.stroke, [2.2, 8]);
  assert.equal(recipe.kinds.page.strokes, 40);
  assert.deepEqual(recipe.kinds.page.seconds, [2.5, 8]);

  assert.deepEqual(recipe.kinds.sheet.frame, [176, 132]);
  assert.deepEqual(recipe.kinds.sheet.viewBox, [1448, 1086]);
  assert.deepEqual(recipe.kinds.sheet.inkHeight, [104, 118]);
  assert.deepEqual(recipe.kinds.sheet.groundGap, [5, 8]);
  assert.equal(recipe.kinds.sheet.centre, 6);
  assert.deepEqual(recipe.kinds.sheet.darkness, [0.08, 0.22]);
  assert.deepEqual(recipe.kinds.sheet.stroke, [2, 6]);
  assert.equal(recipe.kinds.sheet.strokes, 30);
  assert.deepEqual(recipe.kinds.sheet.seconds, [2.5, 5]);

  assert.deepEqual(recipe.kinds.spot.frame, [40, 40]);
  assert.deepEqual(recipe.kinds.spot.viewBox, [1086, 1086]);
  assert.deepEqual(recipe.kinds.spot.inkHeight, [28, 37]);
  assert.deepEqual(recipe.kinds.spot.groundGap, [1.5, 6]);
  assert.equal(recipe.kinds.spot.centre, 3);
  assert.deepEqual(recipe.kinds.spot.darkness, [0.13, 0.23]);
  assert.deepEqual(recipe.kinds.spot.stroke, [1.9, 2.8]);
  assert.equal(recipe.kinds.spot.strokes, 5);
  assert.deepEqual(recipe.kinds.spot.seconds, [0, 0]);
  assert.deepEqual(recipe.motionProfiles.invite.seconds, [0.9, 1.3]);
  assert.deepEqual(recipe.motionProfiles.invite.allowedIds, ["quiet/create-folder", "quiet/create-note"]);

  const schema = JSON.parse(fs.readFileSync(SCHEMA_PATH, "utf8"));
  assert.equal(schema.$schema, "https://json-schema.org/draft/2020-12/schema");
  assert.deepEqual(schema.required, ["version", "name", "centreWeights", "edgeMargin", "surfaces", "delivery", "kinds"]);
});

test("validateRecipe rejects malformed recipes", () => {
  const bad = structuredClone(recipe);
  bad.centreWeights = [0.7, 0.5];
  bad.kinds.page.inkHeight = [150, 130];
  bad.kinds.spot.viewBox = [1448, 1086];
  const errs = validateRecipe(bad);
  assert.ok(errs.some((e) => e.includes("centreWeights")));
  assert.ok(errs.some((e) => e.includes("inkHeight")));
  assert.ok(errs.some((e) => e.includes("viewBox aspect ratio")));
});

test("gen-recipe-docs --check passes and recipe.d.mts compiles under strict NodeNext", () => {
  const res = spawnSync(process.execPath, [GEN_CLI, "--check"], { cwd: REPO_ROOT, encoding: "utf8" });
  assert.equal(res.status, 0, res.stderr || res.stdout);

  const tmp = makeTmpDir("oi-recipe-ts-");
  try {
    fs.writeFileSync(path.join(tmp, "package.json"), JSON.stringify({ type: "module", private: true }));
    fs.copyFileSync(path.join(REPO_ROOT, "styles/quiet-ink/recipe.d.mts"), path.join(tmp, "recipe.d.mts"));
    fs.writeFileSync(
      path.join(tmp, "check.ts"),
      `import type { SetRecipe, SetKindName, KindRecipe } from "./recipe.mjs";
import recipe from "./recipe.mjs";
const kind: SetKindName = "spot";
const k: KindRecipe = recipe.kinds[kind];
const w: 40 = recipe.kinds.spot.frame[0];
const whole: SetRecipe = recipe;
export { k, w, whole };
`
    );
    fs.writeFileSync(
      path.join(tmp, "tsconfig.json"),
      JSON.stringify({
        compilerOptions: {
          target: "ES2022",
          module: "NodeNext",
          moduleResolution: "NodeNext",
          strict: true,
          noEmit: true,
          skipLibCheck: true,
        },
        files: ["./check.ts"],
      })
    );
    const tsc = spawnSync(process.execPath, [TSC_BIN, "-p", path.join(tmp, "tsconfig.json")], {
      cwd: tmp,
      encoding: "utf8",
    });
    assert.equal(tsc.status, 0, tsc.stdout + tsc.stderr);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("baseline fixtures for page, sheet, and spot pass cleanly with zero warnings", async () => {
  for (const kind of ["page", "sheet", "spot"]) {
    const file = path.join(FIXTURES_DIR, kind, "baseline.svg");
    const res = await checkPicture(file, rules[kind], { strictViewBox: true });
    assert.equal(res.ok, true, `${kind}/baseline failed: ${JSON.stringify(res.findings)}`);
    assert.equal(res.warnings.length, 0, `${kind}/baseline warnings: ${JSON.stringify(res.warnings)}`);
    assert.ok(Math.abs(res.metrics.box) < 0.05);
    assert.ok(Math.abs(res.metrics.centre) < 0.05);
  }
});

test("five failing fixtures each fail with the expected diagnostic and an actionable fix sentence", async () => {
  const cases = [
    { name: "shrunk", expectedCodes: ["INK_HEIGHT"], fixHint: /scale/i },
    { name: "shifted", expectedCodes: ["CENTRE_BOX", "CENTRE_WEIGHTED"], fixHint: /shift.*left/i },
    { name: "thin", expectedCodes: ["STROKE_WIDTH"], fixHint: /thicken/i },
    { name: "too-dark", expectedCodes: ["DARKNESS"], fixHint: /open up|thin|remove/i },
    { name: "too-busy", expectedCodes: ["STROKE_COUNT"], fixHint: /remove|merge|simplify/i },
  ];

  const report = await checkSet(FIXTURES_DIR);
  assert.equal(report.ok, false);
  assert.equal(report.summary.passed, 3);
  assert.equal(report.summary.failed, 5);

  for (const c of cases) {
    const entry = report.results.find((r) => r.kind === "page" && r.name === c.name);
    assert.ok(entry, `Missing fixture result for page/${c.name}`);
    assert.equal(entry.ok, false, `Expected page/${c.name} to fail`);
    const codes = new Set(entry.findings.map((f) => f.code));
    for (const code of c.expectedCodes) {
      assert.ok(codes.has(code), `page/${c.name} expected ${code}, got ${[...codes].join(", ")}`);
    }
    const primary = entry.findings.find((f) => f.code === c.expectedCodes[0]);
    assert.ok(primary.fix && primary.fix.length > 20, `page/${c.name} missing actionable fix sentence`);
    assert.match(primary.fix, c.fixHint, `page/${c.name} fix "${primary.fix}" should match ${c.fixHint}`);
  }
});

test("CLI supports SHARP_FROM, --json, outside cwd, and exits 1 on failures", () => {
  const resFail = spawnSync(process.execPath, [CHECK_CLI, FIXTURES_DIR, "--json"], {
    cwd: os.tmpdir(),
    env: { ...process.env, SHARP_FROM: REPO_ROOT },
    encoding: "utf8",
  });
  assert.equal(resFail.status, 1);
  const parsed = JSON.parse(resFail.stdout);
  assert.equal(parsed.ok, false);
  assert.equal(parsed.summary.failed, 5);

  const resOk = spawnSync(process.execPath, [CHECK_CLI, FIXTURES_DIR, "--file", path.join(FIXTURES_DIR, "page/baseline.svg")], {
    cwd: os.tmpdir(),
    encoding: "utf8",
  });
  assert.equal(resOk.status, 0, resOk.stdout + resOk.stderr);
  assert.match(resOk.stdout, /1 passed, 0 failed/);
});

test("polarity checks reject hardcoded dark ink, omitted fill, and opaque white patches", async () => {
  const base = fs.readFileSync(path.join(FIXTURES_DIR, "page/baseline.svg"), "utf8");

  const hardcodedDark = base.replace('fill="currentColor"', 'fill="#111111"');
  const rDark = await checkPicture("dark.svg", rules.page, { svgText: hardcodedDark });
  const cDark = new Set(rDark.findings.map((f) => f.code));
  assert.ok(cDark.has("POLARITY_HARDCODED"));
  assert.ok(cDark.has("POLARITY_CONTRAST"));

  const whitePatch = base.replace(
    "</g>",
    '<rect x="520" y="740" width="400" height="180" fill="#ffffff"/></g>'
  );
  const rPatch = await checkPicture("patch.svg", rules.page, { svgText: whitePatch });
  const cPatch = new Set(rPatch.findings.map((f) => f.code));
  assert.ok(cPatch.has("POLARITY_HARDCODED"));
  assert.ok(cPatch.has("POLARITY_PATCH"));

  const omittedFill = base.replace('fill="currentColor"', "");
  const rOmit = await checkPicture("omit.svg", rules.page, { svgText: omittedFill });
  assert.ok(rOmit.findings.some((f) => f.code === "POLARITY_MISSING_CURRENT_COLOR"));
});

test("viewBox ratio, ground gap, weighted centre, edge margin, min gap, muddy 1x, and empty SVG", async () => {
  const base = fs.readFileSync(path.join(FIXTURES_DIR, "page/baseline.svg"), "utf8");

  // 1. Wrong viewBox ratio (4:3 on square spot) fails instead of letterboxing.
  const rRatio = await checkPicture("ratio.svg", rules.spot, { svgText: base });
  assert.ok(rRatio.findings.some((f) => f.code === "VIEWBOX_RATIO"));

  // 2. Right ratio with non-canonical units warns by default, fails under strictViewBox.
  const scaledVb = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 165"><g fill="currentColor" transform="scale(${220 / 1448})">${base.match(/<path[\s\S]*?\/>/)[0]}</g></svg>`;
  const rWarn = await checkPicture("vb.svg", rules.page, { svgText: scaledVb });
  assert.equal(rWarn.ok, true, JSON.stringify(rWarn.findings));
  assert.ok(rWarn.warnings.some((w) => w.code === "VIEWBOX_UNITS"));
  const rStrict = await checkPicture("vb.svg", rules.page, { svgText: scaledVb, strictViewBox: true });
  assert.ok(rStrict.findings.some((f) => f.code === "VIEWBOX_UNITS"));

  // 3. Missing viewBox.
  const noVb = base.replace(/viewBox="[^"]*"/, "");
  assert.ok((await checkPicture("novb.svg", rules.page, { svgText: noVb })).findings.some((f) => f.code === "BAD_VIEWBOX"));

  // 4. Ground gap floating too high & edge margin touching top.
  const lifted = `<svg xmlns="http://www.w3.org/2000/svg" width="1448" height="1086" viewBox="0 0 1448 1086"><g fill="currentColor" transform="translate(0,-94)">${base.match(/<path[\s\S]*?\/>/)[0]}</g></svg>`;
  const rLift = await checkPicture("lift.svg", rules.page, { svgText: lifted });
  assert.ok(rLift.findings.some((f) => f.code === "GROUND_GAP"));
  assert.ok(rLift.findings.some((f) => f.code === "EDGE_MARGIN"));

  // 5. Box-centred (0 pt) but heavy mass on right -> fails CENTRE_WEIGHTED while CENTRE_BOX passes.
  const asym = `<svg xmlns="http://www.w3.org/2000/svg" width="1448" height="1086" viewBox="0 0 1448 1086">
    <g fill="currentColor">
      <rect x="224" y="94" width="32" height="941"/>
      <rect x="824" y="94" width="400" height="941"/>
    </g>
  </svg>`;
  const rAsym = await checkPicture("asym.svg", rules.page, { svgText: asym });
  assert.ok(!rAsym.findings.some((f) => f.code === "CENTRE_BOX"));
  assert.ok(rAsym.findings.some((f) => f.code === "CENTRE_WEIGHTED"));

  // 6. Tight gap (0.45 pt = 3 u) between two shapes -> fails MIN_GAP and DELIVERY_MUDDY.
  const tight = `<svg xmlns="http://www.w3.org/2000/svg" width="1448" height="1086" viewBox="0 0 1448 1086">
    <g fill="currentColor">
      <rect x="424" y="94" width="298" height="941"/>
      <rect x="726" y="94" width="298" height="941"/>
    </g>
  </svg>`;
  const rTight = await checkPicture("tight.svg", rules.page, { svgText: tight });
  const gapFinding = rTight.findings.find((f) => f.code === "MIN_GAP");
  assert.ok(gapFinding);
  assert.match(gapFinding.message, /near \(/);
  assert.ok(rTight.findings.some((f) => f.code === "DELIVERY_MUDDY"));

  // 7. Empty SVG.
  const empty = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1448 1086"><g fill="currentColor"/></svg>`;
  const rEmpty = await checkPicture("empty.svg", rules.page, { svgText: empty });
  assert.equal(rEmpty.ok, false);
  assert.ok(rEmpty.findings.some((f) => f.code === "EMPTY_INK"));
});

test("catalog.json is authoritative when present and supports remakes/ with kind: page", async () => {
  const tmp = makeTmpDir("oi-cat-test-");
  try {
    const base = fs.readFileSync(path.join(FIXTURES_DIR, "page/baseline.svg"), "utf8");
    const shrunk = fs.readFileSync(path.join(FIXTURES_DIR, "page/shrunk.svg"), "utf8");
    fs.copyFileSync(RECIPE_PATH, path.join(tmp, "recipe.json"));
    writeSvg(tmp, "page/welcome.svg", base);
    writeSvg(tmp, "page/unlisted-bad.svg", shrunk);
    writeSvg(tmp, "remakes/quiet-sample.svg", base);
    fs.writeFileSync(
      path.join(tmp, "catalog.json"),
      JSON.stringify({
        welcome: { id: "quiet/welcome", kind: "page", src: "page/welcome.svg" },
        "quiet-sample": { id: "quiet/quiet-sample", kind: "page", src: "remakes/quiet-sample.svg" },
      })
    );

    const report = await checkSet(tmp);
    assert.equal(report.source, "catalog.json");
    assert.equal(report.ok, true, JSON.stringify(report.results.map((r) => r.findings)));
    assert.equal(report.summary.total, 2);
    assert.deepEqual(report.unregistered, ["page/unlisted-bad.svg"]);

    const strictReport = await checkSet(tmp, { failUnregistered: true });
    assert.equal(strictReport.ok, false);
    assert.equal(strictReport.summary.unregistered, 1);

    // With --scan, the unlisted failing file is picked up instead.
    const scanned = await checkSet(tmp, { scan: true });
    assert.equal(scanned.source, "folder-scan");
    assert.equal(scanned.ok, false);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("build-set-sheet writes HTML with guides, light/dark, neutral layouts, spot list, paired icon, and PNG", async () => {
  const tmp = makeTmpDir("oi-sheet-test-");
  try {
    const setDir = path.join(tmp, "set");
    const iconsDir = path.join(tmp, "icons");
    fs.copyFileSync(RECIPE_PATH, path.join(tmp, "recipe.json"));
    writeSvg(setDir, "page/welcome.svg", fs.readFileSync(path.join(FIXTURES_DIR, "page/baseline.svg"), "utf8"));
    writeSvg(setDir, "sheet/invite.svg", fs.readFileSync(path.join(FIXTURES_DIR, "sheet/baseline.svg"), "utf8"));
    writeSvg(setDir, "spot/write.svg", fs.readFileSync(path.join(FIXTURES_DIR, "spot/baseline.svg"), "utf8"));
    writeSvg(setDir, "spot/ask.svg", fs.readFileSync(path.join(FIXTURES_DIR, "spot/baseline.svg"), "utf8"));
    writeSvg(setDir, "page/signed-out.svg", fs.readFileSync(path.join(FIXTURES_DIR, "page/baseline.svg"), "utf8"));
    writeSvg(iconsDir, "home.svg", '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M3 12L12 3l9 9" stroke="currentColor" fill="none"/></svg>');
    writeSvg(iconsDir, "pencil.svg", '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M4 20l4-1 11-11-3-3L5 16z" stroke="currentColor" fill="none"/></svg>');

    const outHtml = path.join(tmp, "sheet.html");
    const outPng = path.join(tmp, "sheet.png");
    const res = await buildSetSheet(setDir, {
      out: outHtml,
      recipePath: path.join(tmp, "recipe.json"),
      iconsDir,
      png: outPng,
    });
    assert.equal(res.count, 5);
    assert.ok(fs.existsSync(outHtml));
    const html = fs.readFileSync(outHtml, "utf8");
    assert.match(html, /surface--light/);
    assert.match(html, /surface--dark/);
    assert.match(html, /guide-ground/);
    assert.match(html, /guide-top/);
    assert.match(html, /ui-card--page/);
    assert.match(html, /ui-card--sheet/);
    assert.match(html, /ui-btn/);
    assert.match(html, /spot-list/);
    assert.match(html, /15–16 pt text/);
    assert.match(html, /icon-glyph/);
    assert.match(html, /home/);
    assert.match(html, /pencil/);
    assert.match(html, /sign-in-door \(nearest\)/);

    // Verify duplicate SVG IDs were scoped uniquely.
    const inkIds = [...html.matchAll(/\bid="([^"]*ink[^"]*)"/g)].map((m) => m[1]);
    assert.ok(inkIds.length >= 8);
    assert.equal(new Set(inkIds).size, inkIds.length, "Inline SVG IDs must be uniquely scoped");

    assert.ok(fs.existsSync(outPng));
    const pngBuf = fs.readFileSync(outPng);
    assert.deepEqual([...pngBuf.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
    assert.ok(["chrome", "sharp"].includes(res.pngBackend));

    // Also verify CLI smoke run for empty quiet-ink set.
    const cli = spawnSync(process.execPath, [SHEET_CLI, "quiet-ink", "--out", path.join(tmp, "empty.html")], {
      cwd: REPO_ROOT,
      encoding: "utf8",
    });
    assert.equal(cli.status, 0, cli.stderr || cli.stdout);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("measureBrushStyle reuses styleMeter without failing on single-path evenodd SVG", async () => {
  const svg = fs.readFileSync(path.join(REPO_ROOT, "styles/ink-illustration/artwork/search-v1.svg"), "utf8");
  const style = await measureBrushStyle(svg, "page");
  assert.ok(style && typeof style.widthChange === "number" && typeof style.mirror === "number");
  assert.ok(typeof style.engraving === "number" && typeof style.wobble === "number");
});

test("delivery survival keeps hollow enclosing frame distinct from inner components", async () => {
  // Thin hollow outer frame (16u ~ 2.4pt, slight subpixel variance) enclosing two large solid inner blocks.
  // Bounding box of the outer frame wraps both inner blocks, yet all 3 components must stay distinct.
  const nested = `<svg xmlns="http://www.w3.org/2000/svg" width="1448" height="1086" viewBox="0 0 1448 1086">
    <g fill="currentColor">
      <path fill-rule="evenodd" d="M360 94H1088V1035H360ZM376 110V1019H1072V110Z"/>
      <rect x="460" y="200" width="528" height="180"/>
      <rect x="460" y="540" width="528" height="180"/>
    </g>
  </svg>`;
  const res = await checkPicture("nested.svg", rules.page, { svgText: nested });
  assert.ok(!res.findings.some((f) => f.code === "DELIVERY_MUDDY"), JSON.stringify(res.findings));
  for (const d of res.metrics.delivery) {
    assert.equal(d.tracked, 3, `scale ${d.scale}x tracked`);
    assert.equal(d.distinct, 3, `scale ${d.scale}x distinct (got ${d.distinct}/${d.tracked})`);
  }
});

test("hardening (#42): rejects unknown --kind, missing required recipe fields, and forbidden SVG tags", async () => {
  const badKind = spawnSync(process.execPath, [CHECK_CLI, FIXTURES_DIR, "--kind", "pagee"], {
    cwd: REPO_ROOT,
    encoding: "utf8",
  });
  assert.equal(badKind.status, 2);
  assert.match(badKind.stderr, /Unknown kind "pagee"/);

  const missingFields = structuredClone(recipe);
  delete missingFields.surfaces;
  delete missingFields.delivery;
  delete missingFields.kinds.page.minGap;
  const errs = validateRecipe(missingFields);
  assert.ok(errs.some((e) => e.includes("surfaces")));
  assert.ok(errs.some((e) => e.includes("delivery")));
  assert.ok(errs.some((e) => e.includes("minGap")));

  const base = fs.readFileSync(path.join(FIXTURES_DIR, "page/baseline.svg"), "utf8");
  const evil = base.replace(
    "</svg>",
    '<script>alert(1)</script><image href="https://example.org/a.png" width="1" height="1"/><text x="0" y="0">hi</text><g onload="x()"/></svg>'
  );
  const res = await checkPicture("evil.svg", rules.page, { svgText: evil });
  const codes = new Set(res.findings.map((f) => f.code));
  assert.ok(codes.has("FORBIDDEN_SVG_ELEMENT"));
  assert.ok(codes.has("FORBIDDEN_EVENT_HANDLER"));
  assert.ok(codes.has("FORBIDDEN_EXTERNAL_REF"));
  const tagFinding = res.findings.find((f) => f.code === "FORBIDDEN_SVG_ELEMENT");
  assert.deepEqual(tagFinding.measured, ["image", "script", "text"]);

  const docs = fs.readFileSync(path.join(REPO_ROOT, "docs/SETS.md"), "utf8");
  assert.match(docs, /\| Check by eye \|/);
});

test("generated docs and recipe stay free of local paths and private emails", () => {
  for (const rel of ["styles/quiet-ink/recipe.json", "styles/quiet-ink/recipe.d.mts", "docs/SETS.md", "scripts/set/recipe.schema.json"]) {
    const text = fs.readFileSync(path.join(REPO_ROOT, rel), "utf8");
    assert.doesNotMatch(text, /(?:Users|home)\/[A-Za-z0-9_.-]+/);
    assert.doesNotMatch(text, /@google\.com\b/i);
  }
});
