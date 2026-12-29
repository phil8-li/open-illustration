import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  findIllustrations,
  illustrationIntents,
  illustrationPlacements,
} from "@phil8-li/open-illustration/catalog";

import { names, releasedNames, releasedScenes } from "./fixtures/scene-counts.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sha = (rel) => createHash("sha256").update(fs.readFileSync(path.join(ROOT, rel))).digest("hex");

const ALLOWED = ["page", "empty-panel", "card", "onboarding", "search-start"];
const REFUSED = ["menu", "table-row", "dialog", "settings", "search-field", "search-no-results"];

test("illustrationPlacements lists the 5 allowed and 6 refused surfaces and is frozen", () => {
  assert.deepEqual([...illustrationPlacements], [...ALLOWED, ...REFUSED]);
  assert.ok(Object.isFrozen(illustrationPlacements));
  assert.throws(() => {
    illustrationPlacements.push("banner");
  }, TypeError);
});

test("illustrationIntents includes search, recover, finish, and connect at the end", () => {
  assert.deepEqual(illustrationIntents.slice(-4), ["search", "recover", "finish", "connect"]);
});

test("refused placements always return [] even when other filters match", () => {
  assert.ok(findIllustrations({ context: "micro", targetWidth: 64 }).length > 0);
  assert.ok(findIllustrations({ context: "empty", text: "notes", targetWidth: 320 }).length > 0);

  for (const placement of REFUSED) {
    assert.deepEqual(findIllustrations({ placement }), [], placement);
    assert.deepEqual(findIllustrations({ context: "micro", targetWidth: 64, placement }), [], placement);
    assert.deepEqual(findIllustrations({ context: "empty", text: "notes", targetWidth: 320, placement }), [], placement);
    assert.deepEqual(findIllustrations({ context: "error", placement }), [], placement);
  }
});

test("allowed placements leave filter, score, order, and reasons unchanged", () => {
  const queries = [
    {},
    { context: "micro", targetWidth: 64 },
    { context: "empty", intent: "write", targetWidth: 320, text: "notes" },
    { text: "welcome" },
    { text: "zebra" },
  ];
  for (const query of queries) {
    const expected = findIllustrations(query, { limit: 100 });
    for (const placement of ALLOWED) {
      assert.deepEqual(
        findIllustrations({ ...query, placement }, { limit: 100 }),
        expected,
        `${placement} with ${JSON.stringify(query)}`
      );
    }
  }
});

test("unknown placement throws naming allowed values, and refused placement still validates other fields", () => {
  for (const bad of ["banner", "tooltip", "constructor", "", 42, null]) {
    assert.throws(
      () => findIllustrations({ placement: bad }),
      /Unknown placement.*page.*menu/
    );
  }
  assert.throws(() => findIllustrations({ placement: "menu", targetWidth: 0 }), /targetWidth/);
  assert.throws(() => findIllustrations({ placement: "search-no-results", context: "nope" }), /Unknown context/);
  assert.throws(() => findIllustrations({ placement: "dialog" }, { limit: 0 }), /limit/);
});

test("the 30 released scenes remain first in catalog order with byte-identical hashes", () => {
  assert.equal(releasedScenes.count, 30);
  assert.deepEqual(names.slice(0, 30), releasedNames, "released 30 scenes must remain first and in original order");
  const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, "styles/ink-illustration/catalog.json"), "utf8"));
  for (const entry of releasedScenes.scenes) {
    const cat = catalog[entry.name];
    assert.ok(cat, `missing released scene ${entry.name}`);
    assert.equal(sha(`styles/ink-illustration/${cat.src}`), entry.svg, `${entry.name} master SVG changed`);
    assert.equal(sha(`styles/ink-illustration/${cat.rasterSrc}`), entry.png, `${entry.name} master PNG changed`);
    assert.equal(sha(`styles/ink-illustration/animation/stories/${entry.name}.mjs`), entry.story, `${entry.name} story changed`);
    assert.equal(sha(`styles/ink-illustration/animation/topology/${entry.name}.json`), entry.topology, `${entry.name} topology changed`);
    assert.equal(sha(`styles/ink-illustration/variants/svg/${path.posix.basename(cat.src)}`), entry.optimizedSvg, `${entry.name} optimized SVG changed`);
    for (const [rel, expectedHash] of Object.entries(entry.variants)) {
      assert.equal(sha(`styles/ink-illustration/variants/${rel}`), expectedHash, `${entry.name} variant ${rel} changed`);
    }
  }
});
