import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const STOP = pathToFileURL(path.join(ROOT, "scripts/stop-process.mjs")).href;

/** A command that starts a "browser", which starts a helper with the same output pipes. The helper lives for 20 s. */
const command = (stubborn) => `
  import { spawn } from "node:child_process";
  import { stopProcess } from ${JSON.stringify(STOP)};
  const helper = 'require("node:child_process").spawn(process.execPath, ["-e", "setTimeout(() => {}, 20000)"], { stdio: "inherit" }); ';
  const browser = helper + ${JSON.stringify(stubborn ? 'process.on("SIGTERM", () => {}); ' : "")} + 'console.error("ready"); setInterval(() => {}, 1000)';
  const proc = spawn(process.execPath, ["-e", browser], { stdio: ["ignore", "pipe", "pipe"] });
  await new Promise((resolve) => proc.stderr.on("data", resolve));
  await stopProcess(proc, { killAfterMs: 300 });
  await stopProcess(proc);
  console.log("done", proc.signalCode);
`;

for (const stubborn of [false, true]) {
  test(`a browser command ends although a helper of the browser lives on${stubborn ? ", also when the browser ignores the first signal" : ""}`, { skip: process.platform === "win32" }, async () => {
    const started = Date.now();
    const child = spawn(process.execPath, ["--input-type=module", "-e", command(stubborn)], { stdio: ["ignore", "pipe", "inherit"] });
    let out = "";
    child.stdout.on("data", (chunk) => (out += chunk));
    const code = await new Promise((resolve) => child.once("exit", resolve));
    assert.deepEqual([code, out.trim()], [0, `done ${stubborn ? "SIGKILL" : "SIGTERM"}`]);
    assert.ok(Date.now() - started < 15_000, `the command waited for the helper: ${Date.now() - started} ms`);
  });
}

test("the browser suite ends its browser this way, and every CI job has a time limit", () => {
  assert.match(fs.readFileSync(path.join(ROOT, "scripts/verify-browser-cdp.mjs"), "utf8"), /await stopProcess\(proc\)/);
  const jobs = fs.readFileSync(path.join(ROOT, ".github/workflows/test.yml"), "utf8").split(/^jobs:$/m)[1].split(/^ {2}(?=[\w-]+:$)/m).slice(1);
  assert.ok(jobs.length >= 2);
  for (const job of jobs) assert.match(job, /^ {4}timeout-minutes: \d+$/m, job.split("\n")[0]);
});
