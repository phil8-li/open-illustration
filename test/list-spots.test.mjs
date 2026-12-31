import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  LIST_SPOT_ALLOWED_PLACEMENTS,
  LIST_SPOT_REFUSED_PLACEMENTS,
  LIST_SPOT_SIZE,
  LIST_SPOT_TOKEN,
  LIST_SPOT_VERBS,
  SET_ID_PREFIX,
  SET_NAME,
  findListSpots,
  getListSpot,
  getQuietInkIllustration,
  getQuietInkManifest,
  isListSpotPlacementAllowed,
  listQuietInk,
  listSpotSizeFor,
  listSpotSpecs,
  quietInkCatalog,
  quietInkRecipe,
  renderListSpotHtml,
  selectListSpotAsset,
} from "../styles/quiet-ink/index.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TSC_BIN = path.join(REPO_ROOT, "node_modules/typescript/bin/tsc");

const MOCK_CATALOG = Object.fromEntries([
  ...LIST_SPOT_VERBS.map((name) => [
    name,
    { id: `quiet/${name}`, kind: "spot", src: `spot/${name}.svg`, width: 1086, height: 1086, status: "pending-review" },
  ]),
  ["welcome", { id: "quiet/welcome", kind: "page", src: "page/welcome.svg", width: 1448, height: 1086 }],
]);

test("list-spot token, dimensions, and 12 canonical verbs match recipe.json", () => {
  assert.equal(SET_NAME, "quiet-ink");
  assert.equal(SET_ID_PREFIX, "quiet");
  assert.equal(LIST_SPOT_TOKEN, "list-spot");
  assert.equal(LIST_SPOT_SIZE.width, quietInkRecipe.kinds.spot.frame[0]);
  assert.equal(LIST_SPOT_SIZE.height, quietInkRecipe.kinds.spot.frame[1]);
  assert.deepEqual(LIST_SPOT_SIZE.viewBox, quietInkRecipe.kinds.spot.viewBox);
  assert.equal(LIST_SPOT_SIZE.aspectRatio, "1 / 1");
  assert.equal(LIST_SPOT_SIZE.motion, "still");
  assert.equal(LIST_SPOT_VERBS.length, 12);

  for (const verb of LIST_SPOT_VERBS) {
    const spec = listSpotSpecs[verb];
    assert.equal(spec.id, `quiet/${verb}`);
    assert.equal(spec.token, "list-spot");
    assert.equal(spec.src, `spot/${verb}.svg`);
    const pair = quietInkRecipe.icons.pairs[`spot/${verb}`];
    assert.ok(pair, `Missing icon pair hook for spot/${verb}`);
    assert.equal(spec.icon, pair.icon ?? pair.fallbackIcon ?? null);
  }
});

test("placement rules allow how-to/checklist surfaces and refuse dense chrome", () => {
  assert.deepEqual(LIST_SPOT_ALLOWED_PLACEMENTS, ["how-to-list", "checklist", "first-run-checklist"]);
  assert.deepEqual(LIST_SPOT_REFUSED_PLACEMENTS, [
    "menu",
    "table-row",
    "dialog",
    "settings",
    "search-field",
    "search-no-results",
  ]);
  for (const p of LIST_SPOT_ALLOWED_PLACEMENTS) assert.equal(isListSpotPlacementAllowed(p), true);
  for (const p of LIST_SPOT_REFUSED_PLACEMENTS) assert.equal(isListSpotPlacementAllowed(p), false);
  assert.throws(() => isListSpotPlacementAllowed("hero"), RangeError);
  assert.throws(() => isListSpotPlacementAllowed("sidebar"), RangeError);
});

test("findListSpots respects placement, registered catalog, text ranking, and negative queries", () => {
  // Default catalog only returns registered SVGs (honest when empty).
  const registeredCount = Object.values(quietInkCatalog).filter((e) => e.kind === "spot").length;
  assert.equal(findListSpots({ placement: "how-to-list" }).length, registeredCount);

  // Refused placements always return [].
  for (const p of LIST_SPOT_REFUSED_PLACEMENTS) {
    assert.deepEqual(findListSpots({ placement: p }, { catalog: MOCK_CATALOG }), []);
    assert.deepEqual(findListSpots({ placement: p, includePlanned: true }), []);
  }

  // Allowed placements return all 12 spots from a populated catalog.
  for (const p of LIST_SPOT_ALLOWED_PLACEMENTS) {
    const res = findListSpots({ placement: p }, { catalog: MOCK_CATALOG });
    assert.equal(res.length, 12);
    assert.ok(res.every((m) => m.entry.kind === "spot"));
  }

  // includePlanned exposes all 12 canonical specs.
  assert.equal(findListSpots({ includePlanned: true }).length, 12);

  // Text search ranks keywords above descriptions and exact verbs first.
  assert.equal(findListSpots({ text: "add a note", includePlanned: true })[0].name, "write");
  assert.equal(findListSpots({ text: "archive" }, { catalog: MOCK_CATALOG })[0].name, "file-away");
  assert.equal(findListSpots({ text: "voice memo" }, { catalog: MOCK_CATALOG })[0].name, "record");
  assert.equal(findListSpots({ text: "rollback" }, { catalog: MOCK_CATALOG })[0].name, "undo");
  assert.equal(findListSpots({ name: "quiet/write" }, { catalog: MOCK_CATALOG })[0].name, "write");
  assert.deepEqual(findListSpots({ text: "quantum spaceship" }, { catalog: MOCK_CATALOG }), []);
  assert.deepEqual(findListSpots({ text: "no results" }, { catalog: MOCK_CATALOG }), []);
  assert.deepEqual(findListSpots({ text: "nothing found" }, { catalog: MOCK_CATALOG }), []);

  // Width filtering.
  assert.deepEqual(findListSpots({ targetWidth: 16 }, { catalog: MOCK_CATALOG }), []);
  assert.deepEqual(findListSpots({ targetWidth: 220 }, { catalog: MOCK_CATALOG }), []);
  assert.equal(findListSpots({ targetWidth: 40 }, { catalog: MOCK_CATALOG }).length, 12);

  // Validation errors.
  assert.throws(() => findListSpots({ bogus: 1 }));
  assert.throws(() => findListSpots({}, { nope: 1 }));
  assert.throws(() => findListSpots({}, { limit: 0 }), RangeError);
  assert.throws(() => findListSpots({ placement: "unknown" }), RangeError);
});

test("lookup, listQuietInk, and prototype-safety", () => {
  assert.equal(getQuietInkIllustration("constructor", { catalog: MOCK_CATALOG }), null);
  assert.equal(getQuietInkIllustration("__proto__", { catalog: MOCK_CATALOG }), null);
  assert.equal(getListSpot("constructor", { includePlanned: true }), null);
  assert.equal(getListSpot("welcome", { catalog: MOCK_CATALOG }), null);
  assert.equal(getQuietInkIllustration("quiet/welcome", { catalog: MOCK_CATALOG }).kind, "page");
  assert.equal(getListSpot("quiet/write", { catalog: MOCK_CATALOG }).id, "quiet/write");
  assert.equal(getListSpot("write", { includePlanned: true, catalog: {} }).status, "planned");

  assert.equal(listQuietInk({ kind: "spot", catalog: MOCK_CATALOG }).length, 12);
  assert.equal(listQuietInk({ kind: "page", catalog: MOCK_CATALOG }).length, 1);
  assert.deepEqual(listQuietInk({ kind: "spot", placement: "menu", catalog: MOCK_CATALOG }), []);

  const manifest = getQuietInkManifest({ catalog: MOCK_CATALOG });
  assert.equal(manifest.count, 13);
  assert.deepEqual(manifest.counts, { page: 1, sheet: 0, spot: 12 });
  assert.equal(manifest.plannedListSpots, 12);
});

test("listSpotSizeFor, selectListSpotAsset, and renderListSpotHtml enforce token and placement", () => {
  assert.deepEqual(listSpotSizeFor("spot"), {
    token: "list-spot",
    width: 40,
    height: 40,
    viewBox: [1086, 1086],
    aspectRatio: "1 / 1",
  });
  assert.equal(listSpotSizeFor({ kind: "spot" }, { targetWidth: 32 }).width, 32);
  assert.equal(listSpotSizeFor({ kind: "spot" }, { targetWidth: 48 }).width, 48);
  assert.throws(() => listSpotSizeFor("page"), RangeError);
  assert.throws(() => listSpotSizeFor("sheet"), RangeError);
  assert.throws(() => listSpotSizeFor("spot", { token: "micro-spot" }), RangeError);
  assert.throws(() => listSpotSizeFor("spot", { targetWidth: 24 }), RangeError);
  assert.throws(() => listSpotSizeFor("spot", { targetWidth: 64 }), RangeError);

  const asset = selectListSpotAsset("quiet/write", {
    assetBase: "/assets/quiet-ink/",
    placement: "first-run-checklist",
    catalog: MOCK_CATALOG,
  });
  assert.equal(asset.src, "/assets/quiet-ink/spot/write.svg");
  assert.equal(asset.width, 40);
  assert.equal(asset.height, 40);
  assert.equal(asset.viewBox, "0 0 1086 1086");

  assert.throws(
    () => selectListSpotAsset("write", { placement: "menu", catalog: MOCK_CATALOG }),
    RangeError
  );
  assert.throws(() => selectListSpotAsset("nonexistent", { catalog: MOCK_CATALOG }));

  const rendered = renderListSpotHtml("write", {
    assetBase: "/a",
    placement: "how-to-list",
    alt: 'Write "notes"',
    className: "my-spot",
    catalog: MOCK_CATALOG,
  });
  assert.match(rendered.html, /data-size="list-spot"/);
  assert.match(rendered.html, /aria-label="Write &quot;notes&quot;"/);
  // Parse the double-quoted style attribute as an HTML parser does (B1: no unescaped inner quotes).
  const styleMatch = rendered.html.match(/\bstyle="([^"]*)"/);
  assert.ok(styleMatch, "style attribute must be cleanly enclosed in double quotes");
  const decodedStyle = styleMatch[1]
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");
  assert.match(decodedStyle, /width:40px;height:40px/);
  assert.match(decodedStyle, /background-color:currentColor/);
  assert.match(decodedStyle, /mask:url\("\/a\/spot\/write\.svg"\) center\/contain no-repeat/);
  assert.match(decodedStyle, /-webkit-mask:url\("\/a\/spot\/write\.svg"\) center\/contain no-repeat/);

  const deco = renderListSpotHtml("write", { decorative: true, catalog: MOCK_CATALOG });
  assert.match(deco.html, /aria-hidden="true"/);

  // quietInkRecipe, quietInkCatalog, and quietInkProvenance are deeply frozen.
  assert.throws(() => {
    quietInkRecipe.kinds.spot.frame[0] = 99;
  }, TypeError);
  assert.throws(() => {
    quietInkRecipe.kinds.spot.centre = 99;
  }, TypeError);
});

test("styles/quiet-ink/index.mjs has no Node-only imports and index.d.mts compiles under strict NodeNext", () => {
  const src = fs.readFileSync(path.join(REPO_ROOT, "styles/quiet-ink/index.mjs"), "utf8");
  assert.doesNotMatch(src, /from\s+["']node:/);

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "oi-qi-ts-"));
  try {
    fs.writeFileSync(path.join(tmp, "package.json"), JSON.stringify({ type: "module", private: true }));
    fs.copyFileSync(path.join(REPO_ROOT, "styles/quiet-ink/recipe.d.mts"), path.join(tmp, "recipe.d.mts"));
    fs.copyFileSync(path.join(REPO_ROOT, "styles/quiet-ink/index.d.mts"), path.join(tmp, "index.d.mts"));
    fs.writeFileSync(
      path.join(tmp, "check.ts"),
      `import {
  LIST_SPOT_TOKEN,
  findListSpots,
  renderListSpotHtml,
  isListSpotPlacementAllowed,
  type ListSpotToken,
  type ListSpotPlacement,
} from "./index.mjs";
const t: ListSpotToken = LIST_SPOT_TOKEN;
const p: ListSpotPlacement = "how-to-list";
const ok: boolean = isListSpotPlacementAllowed(p);
const hits = findListSpots({ placement: "first-run-checklist", text: "write" });
const out = renderListSpotHtml("write", { decorative: true });
export { t, ok, hits, out };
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
    const res = spawnSync(process.execPath, [TSC_BIN, "-p", path.join(tmp, "tsconfig.json")], {
      cwd: tmp,
      encoding: "utf8",
    });
    assert.equal(res.status, 0, res.stdout + res.stderr);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("MICRO-SPOTS.md keeps 64x48 rule and cross-references LIST-SPOTS.md", () => {
  const md = fs.readFileSync(path.join(REPO_ROOT, "docs/MICRO-SPOTS.md"), "utf8");
  assert.match(md, /64 × 48/);
  assert.match(md, /LIST-SPOTS\.md/);
  assert.ok(fs.existsSync(path.join(REPO_ROOT, "docs/LIST-SPOTS.md")));
});
