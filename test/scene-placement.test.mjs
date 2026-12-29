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

test("general placements leave filter, score, order, and reasons unchanged", () => {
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

test("pending work stays in the catalog but out of recommendations", () => {
  const { assets } = JSON.parse(fs.readFileSync(path.join(ROOT, "styles/ink-illustration/provenance.json"), "utf8"));
  const pending = names.filter(name => assets[name].review === "Pending review");
  assert.deepEqual(pending, names.filter(name => !releasedNames.includes(name)));
  assert.deepEqual(findIllustrations({}, {limit:100}).map(m => m.name), releasedNames);
  assert.throws(() => findIllustrations({includePending:"yes"}), /query field.*includePending/);
  assert.deepEqual(findIllustrations({text:"invitation"}).map(m => m.name), ["team"]);
});
test("search-start preserves reviewed rankings", () => {
  for (const text of ["notes","welcome","search","chats","invitation","report","files","documents","team","notifications"]) {
    const query = {text, targetWidth:160};
    assert.deepEqual(findIllustrations({...query, placement:"search-start"}), findIllustrations(query));
  }
});
test("formal invitations exclude playful cards", () => {
  assert.deepEqual(findIllustrations({text:"formal invitation"}).map(m => m.name), ["team"]);
  assert.throws(() => findIllustrations({text:"formal invitation", includePending:true}), /query field.*includePending/);
  assert.throws(() => findIllustrations({text:"invitation", includePending:true}), /query field.*includePending/);
});
test("zero matches never recommend a picture", () => {
  for (const text of ["No results", "zero matches", "0 results", "Results (none)", "zero items found", "items no", "nothing found", "found 0", "none items", "matches NOTHING", "zero results matches found items", "0 items"]) {
    assert.deepEqual(findIllustrations({text}), []);
    assert.deepEqual(findIllustrations({text, context:"empty"}), []);
    assert.throws(() => findIllustrations({text, includePending:true, context:"empty"}), /query field.*includePending/);
  }
});

test("other search messages preserve reviewed rankings with and without context", () => {
  for (const [text, plain, empty] of [
    ["No matching results","artifacts","artifacts add-note-micro first-project-micro team context"],
    ["Search returned nothing","empty","empty add-note-micro first-project-micro artifacts team"],
    ["Nothing was found","empty","empty add-note-micro first-project-micro artifacts team"],
    ["No files found","first-project-micro artifacts","first-project-micro artifacts add-note-micro team context"],
    ["none of the results","artifacts empty","artifacts empty add-note-micro first-project-micro team"],
    ["0 relevant matches","","add-note-micro first-project-micro artifacts team context"],
    ["Search: 0 documents","context document-writing","context document-writing add-note-micro first-project-micro artifacts"],
    ["Zero matching documents","context document-writing","context document-writing add-note-micro first-project-micro artifacts"],
    ["No matches for notes","add-note-micro note-taking","add-note-micro note-taking first-project-micro artifacts team"],
    ["Nothing matches your query","empty","empty add-note-micro first-project-micro artifacts team"],
    ["Found 0 files","first-project-micro artifacts","first-project-micro artifacts add-note-micro team context"],
    ["Search yielded none","empty","empty add-note-micro first-project-micro artifacts team"],
    ["No matching notes","add-note-micro note-taking","add-note-micro note-taking first-project-micro artifacts team"],
    ["0 search results","artifacts","artifacts add-note-micro first-project-micro team context"],
    ["Results returned: 0","artifacts","artifacts add-note-micro first-project-micro team context"],
    ["No documents match","context document-writing","context document-writing add-note-micro first-project-micro artifacts"],
    ["Search found no notes","add-note-micro note-taking","add-note-micro note-taking first-project-micro artifacts team"],
    ["Nothing to show in results","artifacts empty","artifacts empty add-note-micro first-project-micro team"],
    ["no search results","artifacts","artifacts add-note-micro first-project-micro team context"],
    ["Search results are empty","artifacts empty","artifacts empty add-note-micro first-project-micro team"],
    ["Could not find any notes","add-note-micro note-taking","add-note-micro note-taking first-project-micro artifacts team"],
    ["no results results results results results","artifacts","artifacts add-note-micro first-project-micro team context"],
    ["results nobody","artifacts","artifacts add-note-micro first-project-micro team context"],
    ["zeroed matches","","add-note-micro first-project-micro artifacts team context"],
    ["0.5 results","artifacts","artifacts add-note-micro first-project-micro team context"],
    ["results 00","artifacts","artifacts add-note-micro first-project-micro team context"],
    ["no results yet","artifacts","artifacts add-note-micro first-project-micro team context"],
  ]) {
    assert.equal(findIllustrations({text}).map(m => m.name).join(" "), plain, text);
    assert.equal(findIllustrations({text, context:"empty"}).map(m => m.name).join(" "), empty, text);
  }
});

test("pending scenes stay hidden even for exact names and aliases", () => {
  for (const text of ["black-tie invitation", "invitation to a memorial service", "invitation", "formal invitation",
    "wedding invitation", "invite guests", "envelope", "missing page", "all done", "add link", "search notes",
    "invitation to a gala", "ceremonial invitation", "state dinner invitation", "official invitation", "funeral invitation"]) {
    const results = findIllustrations({text}, {limit:100});
    assert.throws(() => findIllustrations({text, includePending:true}, {limit:100}), /query field.*includePending/, text);
    assert.ok(results.every(r => releasedNames.includes(r.name)), text);
  }
  for (const name of names.filter(n => !releasedNames.includes(n))) {
    for (const text of [name, '  ' + name.toUpperCase() + '  ']) {
      assert.throws(() => findIllustrations({text, includePending:true}), /query field.*includePending/, text);
      assert.ok(!findIllustrations({text}).some(r => r.name === name), text);
    }
  }
});

test("decimal results keep the original ranking and word boundaries", () => {
  for (const number of ["2.0","10.0","0.5","3.10","1.00","20.0","0.01","100","1","42","2026.0"]) {
    const results = findIllustrations({text:`Version ${number} results report`});
    assert.deepEqual(results.map(r => r.name), ["artifacts","document-writing","notifications-canvas"], number);
    assert.deepEqual(results, findIllustrations({text:`Version ${number.replace(".", " ")} results report`}));
  }
});

test("zero counts preserve noun matches and unrelated negatives keep their meaning", () => {
  for (const noun of ["notes","documents","files","invitations","chats","projects","messages","tasks","links","reports"]) {
    for (const count of ["0", "zero"]) assert.deepEqual(findIllustrations({text:count+" "+noun}).map(m => m.name), findIllustrations({text:noun}).map(m => m.name), noun);
  }
  for (const text of ["no network", "no connection", "no internet connection"]) {
    assert.deepEqual(findIllustrations({text}).map(r => r.name), ["offline", "offline-micro"]);
  }
});

test("dotted suffixes preserve whole words and zero does not suppress ordinary text", () => {
  for (const [i, word] of ["notes","welcome","report","chats","files","documents","team","invitation","notifications","projects"].entries()) {
    const number = 2026 + i;
    assert.deepEqual(findIllustrations({text:word+"."+number}), findIllustrations({text:word+" "+number}));
    assert.deepEqual(findIllustrations({text:word+".0.5"}), findIllustrations({text:word+" 0 5"}));
  }
  for (const text of ["inbox zero notifications","day 0 welcome","version 0 report","team 0 notes","zero files","0 chats","0 invitations","zero projects","zero documents","zero messages"]) {
    assert.deepEqual(findIllustrations({text}).map(m => m.name), findIllustrations({text:text.replace(/zero|0/, "")}).map(m => m.name), text);
  }
});
