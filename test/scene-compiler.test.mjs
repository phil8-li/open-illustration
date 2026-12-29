import assert from "node:assert/strict";
import { cp, mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { compile, toSvg } from "../scripts/scene-compiler/compiler.mjs";
import { preview } from "../scripts/scene-compiler/dev-preview.mjs";
import { SceneError } from "../scripts/scene-compiler/errors.mjs";
import { exportScene } from "../scripts/scene-compiler/export.mjs";
import { registerScenes } from "../scripts/scene-compiler/register.mjs";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

test("per-stroke deterministic seeding: adding a stroke never shifts any other stroke", () => {
  const base = {
    version: 1, name: "seed-test", family: "compact", seed: 99, duration: 4200,
    parts: {
      a: { use: "sheet", at: [520, 540], size: [300, 400], tilt: -5, depth: 1 },
    },
  };
  const withExtra = {
    ...base,
    parts: {
      ...base.parts,
      b: { use: "card", at: [960, 540], size: [300, 220], tilt: 6, depth: 2 },
    },
  };
  const r1 = compile(base);
  const r2 = compile(withExtra);
  assert.equal(r1.layers[0].ink, r2.layers[0].ink, "existing part ink must be byte-identical after adding another part");
});

test("double compilation and export are byte-for-byte identical and contain zero white paint", async () => {
  const mod = await import("../styles/ink-illustration/scenes/invite-micro.mjs");
  const program = mod.default();
  const a = compile(program);
  const b = compile(program);
  assert.equal(a.still, b.still);
  assert.deepEqual(a.motion, b.motion);
  const svg = toSvg(a.still);
  assert.doesNotMatch(svg, /#fff|white|rgb\(\s*255/i, "master SVG must never use white paint");

  const fa = await exportScene(a, program.meta);
  const fb = await exportScene(b, program.meta);
  assert.deepEqual([...fa.keys()], [...fb.keys()]);
  for (const [k, bytes] of fa) {
    assert.ok(Buffer.from(bytes).equals(Buffer.from(fb.get(k))), `non-deterministic export for ${k}`);
  }
});

test("registerScenes appends idempotently and refuses to overwrite any released scene", async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), "oi-reg-"));
  try {
    await cp(path.join(ROOT, "styles/ink-illustration/catalog.json"), path.join(tmp, "styles/ink-illustration/catalog.json"), { recursive: true });
    await cp(path.join(ROOT, "styles/ink-illustration/guide.json"), path.join(tmp, "styles/ink-illustration/guide.json"), { recursive: true });
    await cp(path.join(ROOT, "styles/ink-illustration/provenance.json"), path.join(tmp, "styles/ink-illustration/provenance.json"), { recursive: true });
    await cp(path.join(ROOT, "src/ink-core.ts"), path.join(tmp, "src/ink-core.ts"), { recursive: true });

    const mod = await import("../styles/ink-illustration/scenes/invite-micro.mjs");
    const program = mod.default();
    const scene = compile(program);
    const files = await exportScene(scene, program.meta);
    const out1 = await registerScenes(tmp, [{ scene, program, files }]);
    assert.ok(JSON.parse(out1.get("styles/ink-illustration/catalog.json"))["invite-micro"]);
    assert.match(out1.get("src/ink-core.ts"), /invite:\s*"invite-micro"/);

    // Released scene must be rejected
    const released = { ...program, name: "welcome" };
    await assert.rejects(
      () => registerScenes(tmp, [{ scene: { ...scene, name: "welcome" }, program: released, files }]),
      (err) => err instanceof SceneError && err.code === "CONTACT_CONFLICT"
    );
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

test("dev-preview serves light, dark, real size, 672px, and 9-frame strip", async () => {
  const srv = await preview({ root: ROOT, name: "invite-micro", port: 0 });
  try {
    const html = await (await fetch(`http://127.0.0.1:${srv.port}/`)).text();
    assert.match(html, /EventSource\("\/changes"\)/);
    const view = await (await fetch(`http://127.0.0.1:${srv.port}/view`)).text();
    assert.match(view, /class="light"/);
    assert.match(view, /class="dark"/);
    assert.match(view, /width="64"/);
    assert.match(view, /width="672"/);
    assert.equal((view.match(/<img width="224"/g) ?? []).length, 18, "9 light + 9 dark strip frames");
    assert.match(view, /all checks pass/);
  } finally {
    srv.close();
  }
});

test("CLI build --out is byte-for-byte deterministic and CLI pack builds blind cards + 9-frame strips", async () => {
  const { execFile } = await import("node:child_process");
  const { promisify } = await import("node:util");
  const run = promisify(execFile);
  const tmp = await mkdtemp(path.join(os.tmpdir(), "oi-cli-"));
  try {
    const outA = path.join(tmp, "a");
    const outB = path.join(tmp, "b");
    const packOut = path.join(tmp, "pack");
    await run(process.execPath, ["scripts/scene-compiler/cli.mjs", "build", "invite-micro", "--out", outA], { cwd: ROOT });
    await run(process.execPath, ["scripts/scene-compiler/cli.mjs", "build", "invite-micro", "--out", outB], { cwd: ROOT });
    for (const rel of [
      "styles/ink-illustration/artwork/invite-micro-v1.svg",
      "styles/ink-illustration/artwork/invite-micro-v1.png",
      "styles/ink-illustration/motion/invite-micro.json",
      "styles/ink-illustration/lottie/invite-micro.json",
      "styles/ink-illustration/animation/stories/invite-micro.mjs",
      "styles/ink-illustration/offline/invite-micro.mjs",
      "styles/ink-illustration/offline/invite-micro.d.mts",
      "styles/ink-illustration/animation/topology/invite-micro.json",
    ]) {
      const a = await readFile(path.join(outA, rel));
      const b = await readFile(path.join(outB, rel));
      assert.ok(a.equals(b), `CLI build --out differed on ${rel}`);
    }
    await run(process.execPath, ["scripts/scene-compiler/cli.mjs", "pack", "invite-micro", "--out", packOut, "--seed", "7"], { cwd: ROOT });
    const key = JSON.parse(await readFile(path.join(packOut, "answer-key.json"), "utf8"));
    assert.ok(key.some((k) => k.name === "invite-micro" && k.source === "new"));
    assert.ok(key.some((k) => k.name === "add-note-micro" && k.source === "reviewed"));
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});
