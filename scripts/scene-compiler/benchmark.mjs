import { cpus } from "node:os";
import { measureScene, sceneNames } from "./cli.mjs";

console.log(`${cpus()[0].model}, ${process.platform} ${process.arch}, Node ${process.version}`);
console.log("Compile + checks + export per drawing (goal 2000 ms)");
for (const name of await sceneNames()) {
  const mod = await import(`../../styles/ink-illustration/scenes/${name}.mjs`);
  const { elapsed } = await measureScene(mod.default());
  console.log(`${name}: ${Math.round(elapsed)} ms`);
}
