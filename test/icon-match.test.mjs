import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { checkIconMatch, checkSetIcons, measureSvgTraits } from "../scripts/set/check-icon-match.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ICONS_CLI = path.join(REPO_ROOT, "scripts/set/check-icon-match.mjs");
const RECIPE_PATH = path.join(REPO_ROOT, "styles/quiet-ink/recipe.json");

function makeSpeechBubble({ tail = "right", dots = 3 } = {}) {
  const tailPath =
    tail === "right"
      ? "M19.7 15.3A9 9 0 1 0 15.3 19.7L22 22Z"
      : tail === "left"
        ? "M4.3 15.3A9 9 0 1 1 8.7 19.7L2 22Z"
        : "M12 3A9 9 0 1 0 12 21A9 9 0 1 0 12 3Z";
  const dotXs =
    dots === 1 ? [12] : dots === 2 ? [9.2, 14.8] : dots === 3 ? [8, 12, 16] : dots === 4 ? [7, 10.3, 13.7, 17] : [];
  const circles = dotXs.map((x) => `<circle cx="${x}" cy="12" r="1.2" fill="currentColor"/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
    <path d="${tailPath}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
    ${circles}
  </svg>`;
}

function makeFolder({ tab = "left" } = {}) {
  const d =
    tab === "left"
      ? "M3.5 4h4c.7 0 1.1.2 1.5.8L11 7h9c1.1 0 2 .9 2 2v10c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.4-2 1.5-2Z"
      : "M20.5 4h-4c-.7 0-1.1.2-1.5.8L13 7H4c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.4-2-1.5-2Z";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;
}

test("acceptance: speech bubble with matching 3 dots and right tail passes; wrong dot count or wrong tail side is reported", async () => {
  const icon = makeSpeechBubble({ tail: "right", dots: 3 });
  const good = makeSpeechBubble({ tail: "right", dots: 3 });
  const wrongDots = makeSpeechBubble({ tail: "right", dots: 2 });
  const wrongTail = makeSpeechBubble({ tail: "left", dots: 3 });
  const bothWrong = makeSpeechBubble({ tail: "left", dots: 4 });

  const rGood = await checkIconMatch({ pictureSvg: good, iconSvg: icon });
  assert.equal(rGood.ok, true, JSON.stringify(rGood.findings));
  assert.equal(rGood.picture.tailSide, "right");
  assert.equal(rGood.picture.repeatedDots, 3);

  const rDots = await checkIconMatch({ pictureSvg: wrongDots, iconSvg: icon });
  assert.equal(rDots.ok, false);
  assert.ok(rDots.findings.some((f) => f.code === "ICON_REPEATED_MARKS"));
  assert.ok(!rDots.findings.some((f) => f.code === "ICON_TAIL_SIDE"));

  const rTail = await checkIconMatch({ pictureSvg: wrongTail, iconSvg: icon });
  assert.equal(rTail.ok, false);
  assert.ok(rTail.findings.some((f) => f.code === "ICON_TAIL_SIDE"));
  assert.ok(!rTail.findings.some((f) => f.code === "ICON_REPEATED_MARKS"));

  const rBoth = await checkIconMatch({ pictureSvg: bothWrong, iconSvg: icon });
  assert.equal(rBoth.ok, false);
  assert.ok(rBoth.findings.some((f) => f.code === "ICON_TAIL_SIDE"));
  assert.ok(rBoth.findings.some((f) => f.code === "ICON_REPEATED_MARKS"));
});

test("folder tab side matches left and flags flipped right tab", async () => {
  const icon = makeFolder({ tab: "left" });
  const good = makeFolder({ tab: "left" });
  const flipped = makeFolder({ tab: "right" });

  assert.equal((await checkIconMatch({ pictureSvg: good, iconSvg: icon })).ok, true);
  const bad = await checkIconMatch({ pictureSvg: flipped, iconSvg: icon });
  assert.equal(bad.ok, false);
  assert.ok(bad.findings.some((f) => f.code === "ICON_TAB_SIDE"));
});

test("measureSvgTraits detects stacked interior lines as repeatedMarks", async () => {
  const card = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
    <rect x="3" y="3" width="18" height="18" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/>
    <line x1="7" y1="9" x2="17" y2="9" stroke="currentColor" stroke-width="1.8"/>
    <line x1="7" y1="13" x2="17" y2="13" stroke="currentColor" stroke-width="1.8"/>
    <line x1="7" y1="17" x2="14" y2="17" stroke="currentColor" stroke-width="1.8"/>
  </svg>`;
  const traits = await measureSvgTraits(card);
  assert.equal(traits.repeatedLines, 3);
  assert.equal(traits.repeatedMarks, 3);
});

test("checkSetIcons works with a host-provided icon folder and recipe pairs (plus CLI)", async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "oi-icons-test-"));
  try {
    const setDir = path.join(tmp, "set");
    const iconsDir = path.join(tmp, "icons");
    fs.mkdirSync(path.join(setDir, "page"), { recursive: true });
    fs.mkdirSync(iconsDir, { recursive: true });
    fs.copyFileSync(RECIPE_PATH, path.join(setDir, "recipe.json"));
    fs.writeFileSync(path.join(iconsDir, "message-circle.svg"), makeSpeechBubble({ tail: "right", dots: 0 }));
    fs.writeFileSync(path.join(iconsDir, "folder.svg"), makeFolder({ tab: "left" }));
    fs.writeFileSync(path.join(setDir, "page/no-conversations.svg"), makeSpeechBubble({ tail: "left", dots: 0 }));
    fs.writeFileSync(path.join(setDir, "page/empty-folder.svg"), makeFolder({ tab: "left" }));

    const report = await checkSetIcons(setDir, { iconsDir });
    assert.equal(report.ok, false);
    const conv = report.results.find((r) => r.key === "page/no-conversations");
    assert.equal(conv.ok, false);
    assert.ok(conv.findings.some((f) => f.code === "ICON_TAIL_SIDE"));
    const folder = report.results.find((r) => r.key === "page/empty-folder");
    assert.equal(folder.ok, true);

    const cli = spawnSync(process.execPath, [ICONS_CLI, setDir, "--icons", iconsDir], {
      cwd: REPO_ROOT,
      encoding: "utf8",
    });
    assert.equal(cli.status, 1);
    assert.match(cli.stdout, /icon=message-circle/);
    assert.match(cli.stdout, /icon=folder/);
    assert.doesNotMatch(cli.stdout, /\[object Object\]/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("G1 & G2: secondary prop beside subject does not flip tail/tab, and silhouette-only reports check-by-eye", async () => {
  // G1: Left-tabbed folder with a second separate object (e.g. a flying shape) on the upper right.
  const folderWithProp = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90">
    <path d="M14 28h18l8 10h36v38H14Z" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/>
    <polygon points="88,10 112,20 94,30" fill="currentColor"/>
  </svg>`;
  const folderIcon = makeFolder({ tab: "left" });
  const rFolder = await checkIconMatch({ pictureSvg: folderWithProp, iconSvg: folderIcon });
  assert.equal(rFolder.picture.tabSide, "left", `Expected left tab despite upper-right prop, got ${rFolder.picture.tabSide}`);
  assert.equal(rFolder.ok, true);

  // G1: Right-tailed speech bubble with a pencil on the far left.
  const bubbleWithPencil = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90">
    <path d="M98 56A28 28 0 1 0 82 72L106 78Z" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/>
    <circle cx="66" cy="46" r="3" fill="currentColor"/>
    <circle cx="78" cy="46" r="3" fill="currentColor"/>
    <circle cx="90" cy="46" r="3" fill="currentColor"/>
    <rect x="8" y="42" width="12" height="36" fill="currentColor"/>
  </svg>`;
  const bubbleIcon = makeSpeechBubble({ tail: "right", dots: 3 });
  const rBubble = await checkIconMatch({ pictureSvg: bubbleWithPencil, iconSvg: bubbleIcon });
  assert.equal(rBubble.picture.tailSide, "right");
  assert.equal(rBubble.ok, true);

  // G2: Silhouette-only check does NOT count as an automated "ok" pass.
  const rSil = await checkIconMatch({
    pictureSvg: makeFolder({ tab: "left" }),
    iconSvg: makeFolder({ tab: "left" }),
    expected: { silhouette: "pitched-roof-house", checks: ["silhouette"] },
  });
  assert.equal(rSil.status, "check-by-eye");
  assert.equal(rSil.automatedChecks, 0);
  assert.ok(rSil.eyeChecks.some((e) => e.trait === "silhouette"));

  // Multi-part icon whose tailSide/tabSide is "cant-tell" never demands matching "cant-tell".
  const cantTellIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
    <rect x="8" y="6" width="8" height="12" rx="4" fill="none" stroke="currentColor" stroke-width="2"/>
    <line x1="7" y1="2" x2="17" y2="2" stroke="currentColor" stroke-width="2"/>
    <line x1="7" y1="22" x2="17" y2="22" stroke="currentColor" stroke-width="2"/>
  </svg>`;
  const rCantTell = await checkIconMatch({
    pictureSvg: makeFolder({ tab: "left" }),
    iconSvg: cantTellIcon,
  });
  assert.equal(rCantTell.icon.tabSide, "cant-tell");
  assert.equal(rCantTell.icon.tailSide, "cant-tell");
  assert.equal(rCantTell.ok, true, `Expected cant-tell icon to avoid false mismatch: ${JSON.stringify(rCantTell.findings)}`);
  assert.equal(rCantTell.status, "check-by-eye");
});
