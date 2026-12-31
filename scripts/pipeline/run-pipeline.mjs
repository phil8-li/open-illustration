#!/usr/bin/env node
// Vendor-independent image-model-to-clean-vector pipeline:
//
//   brief -> prompt -> pictures -> choose -> trace -> split into parts -> clean -> fit to recipe -> check -> register
//
// Two-step usage (one review step, then one registration command; second run changes nothing):
//
//   1. Generate brief, prompt, and traced previews without registering:
//      npm run pipeline:image -- "an empty notifications page" --kind page --name no-notifications --from ./raw-pngs
//
//   2. After inspecting the preview/candidates, approve and register:
//      npm run pipeline:image -- "an empty notifications page" --kind page --name no-notifications \
//        --from ./raw-pngs --parts body.png,clapper.png,wave.png --joints center,top,bottom \
//        --reviewer "reviewer-handle" --date 2026-12-31 --approve
//
//   (Or pick one whole candidate PNG with --choose candidate-1.png; it splits by contour automatically.)

import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { basename, dirname, extname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { buildRules, checkPicture, loadRecipe, resolveRecipePath, resolveSetDir } from "../set/check-set.mjs";
import { loadAdapter } from "./adapter.mjs";
import { buildBrief } from "./brief.mjs";
import { buildDefaultMotion, fitPartsTogether, mergePartsToSvg, splitPathByContour } from "./parts.mjs";
import { recordProvenance, serializeCanonicalJson, sha256, sha256File, stripSvgMetadata, writeIfChanged } from "./provenance.mjs";
import { DEFAULT_TRACE_OPTIONS, computeRecipeFit, fitPathToRecipe, tracePng } from "./trace.mjs";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

function unionBounds(list) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const b of list) {
    if (!b) continue;
    if (b.minX < minX) minX = b.minX;
    if (b.minY < minY) minY = b.minY;
    if (b.maxX > maxX) maxX = b.maxX;
    if (b.maxY > maxY) maxY = b.maxY;
  }
  return Number.isFinite(minX) ? { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY } : null;
}

function sanitizePartId(raw, fallback) {
  const stem = basename(raw, extname(raw)).toLowerCase().replace(/[^a-z0-9_:-]+/g, "-").replace(/^-|-$/g, "");
  return stem || fallback;
}

export async function runImagePipeline({
  sentence,
  kind = "page",
  name = null,
  setInput = "quiet-ink",
  recipePath = null,
  adapterSpec = "folder",
  from = null,
  choose = null,
  parts = null,
  joints = null,
  workDir = null,
  approve = false,
  reviewer = null,
  date = null,
  toolKind = null,
  title = null,
  icon = null,
  refs = null,
  durationMs = null,
  traceOptions = {},
  force = false,
  occlusion = true,
} = {}) {
  const setDir = resolveSetDir(setInput);
  if (!existsSync(setDir)) {
    throw new Error(`Set directory does not exist: ${setInput}`);
  }
  const resolvedRecipe = resolveRecipePath(setDir, recipePath);
  const recipe = loadRecipe(resolvedRecipe);
  const rules = buildRules(recipe);
  const rule = rules[kind];
  if (!rule) {
    throw new Error(`Unknown kind "${kind}". Expected one of: ${Object.keys(rules).join(", ")}.`);
  }

  // 1. Brief & prompt
  const briefResult = buildBrief({ sentence, kind, name, setInput: setDir, recipePath: resolvedRecipe, icon, refs });
  const slug = briefResult.brief.name;
  const idPrefix = recipe.idPrefix ?? recipe.name;
  const id = `${idPrefix}/${slug}`;
  const outWork = resolve(workDir || join(REPO_ROOT, ".local/pipeline", slug));
  mkdirSync(outWork, { recursive: true });
  writeIfChanged(join(outWork, "brief.md"), briefResult.markdown);
  writeIfChanged(join(outWork, "prompt.txt"), briefResult.prompt + "\n");

  // 2. Adapter (defaults to offline local folder; never starts a paid service)
  const adapter = await loadAdapter(adapterSpec, { folder: from });
  const generated = await adapter.generate({
    prompt: briefResult.prompt,
    references: briefResult.references,
    outDir: outWork,
    partNames: parts,
  });

  const mergedTraceOpts = { ...DEFAULT_TRACE_OPTIONS, ...traceOptions };
  const candidateFiles = generated.candidates ?? [];
  const partEntries = [];
  if (parts && parts.length > 0) {
    for (let i = 0; i < parts.length; i += 1) {
      const p = parts[i];
      const stem = basename(p, extname(p)).toLowerCase().replace(/[^a-z0-9_-]+/g, "-");
      const file = existsSync(resolve(p)) ? resolve(p) : generated.parts?.[stem];
      if (!file) throw new Error(`Part PNG not found: ${p}`);
      partEntries.push({
        id: sanitizePartId(p, `part-${i + 1}`),
        file,
        joint: joints?.[i] ?? "center",
        depth: i,
      });
    }
  } else if (generated.parts && Object.keys(generated.parts).length > 0 && !choose) {
    const keys = Object.keys(generated.parts).sort();
    for (let i = 0; i < keys.length; i += 1) {
      partEntries.push({
        id: sanitizePartId(keys[i], `part-${i + 1}`),
        file: generated.parts[keys[i]],
        joint: joints?.[i] ?? "center",
        depth: i,
      });
    }
  }

  // Review step: if neither approved nor explicitly chosen with --approve, write previews and stop before registering.
  if (!approve) {
    const previews = [];
    for (const file of candidateFiles) {
      const traced = await tracePng(file, mergedTraceOpts);
      const fitted = fitPathToRecipe(traced.d, recipe.kinds[kind]);
      const cleanSvg = stripSvgMetadata(fitted.svg);
      const check = await checkPicture(file, rule, { svgText: cleanSvg });
      const previewName = `${basename(file, extname(file))}.svg`;
      writeIfChanged(join(outWork, "candidates", previewName), cleanSvg);
      previews.push({
        file: basename(file),
        sha256: sha256File(file),
        contours: traced.contours,
        ok: check.ok,
        findings: check.findings.map((f) => f.code),
      });
    }
    return {
      status: "awaiting-review",
      id,
      name: slug,
      kind,
      workDir: outWork,
      candidates: previews,
      parts: partEntries.map((p) => ({ id: p.id, file: basename(p.file) })),
      changed: false,
      message: `Review step: inspect ${outWork} and re-run with --approve --reviewer <handle> (plus --choose <file> or --parts <a,b,c>) to register.`,
    };
  }

  if (!reviewer || !String(reviewer).trim()) {
    throw new Error("A reviewer name (--reviewer <handle>) is required when using --approve.");
  }

  // 3. Trace & split into parts
  const kindSpec = recipe.kinds[kind];
  const viewBox = kindSpec.viewBox ?? kindSpec.frame;
  let fittedParts = [];
  let inputRecords = [];

  if (partEntries.length > 0) {
    const tracedParts = [];
    for (const pe of partEntries) {
      const traced = await tracePng(pe.file, mergedTraceOpts);
      tracedParts.push({ ...pe, d: traced.d, bounds: traced.bounds, contours: traced.contours });
      inputRecords.push({
        role: `part:${pe.id}`,
        file: basename(pe.file),
        sha256: sha256File(pe.file),
      });
    }
    const combinedBounds = unionBounds(tracedParts.map((t) => t.bounds));
    const fit = computeRecipeFit(combinedBounds, kindSpec);
    fittedParts = fitPartsTogether(tracedParts, fit, { occlusion });
  } else {
    if (candidateFiles.length === 0) {
      throw new Error("No candidate PNGs or part PNGs were provided.");
    }
    let chosenFile = candidateFiles[0];
    if (choose) {
      const byIndex = /^\d+$/.test(choose) ? candidateFiles[Number(choose) - 1] : null;
      const byName = candidateFiles.find((f) => basename(f) === choose || basename(f, extname(f)) === choose);
      chosenFile = byName || byIndex || (existsSync(resolve(choose)) ? resolve(choose) : null);
      if (!chosenFile) throw new Error(`Chosen candidate "${choose}" not found.`);
    }
    const traced = await tracePng(chosenFile, mergedTraceOpts);
    const islands = splitPathByContour(traced.d);
    const fit = computeRecipeFit(traced.bounds, kindSpec);
    fittedParts = fitPartsTogether(
      islands.map((isl, i) => ({
        id: isl.id,
        d: isl.ink,
        bounds: isl.bounds,
        joint: joints?.[i] ?? "center",
        depth: i,
      })),
      fit,
      { occlusion: false }
    );
    inputRecords.push({
      role: "candidate",
      file: basename(chosenFile),
      sha256: sha256File(chosenFile),
    });
  }

  // 4. Clean & strip metadata
  const rawSvg = mergePartsToSvg(fittedParts, viewBox);
  const cleanSvg = stripSvgMetadata(rawSvg);

  // 5. Check against set recipe
  const check = await checkPicture(`${slug}.svg`, rule, { svgText: cleanSvg, strictViewBox: true });
  if (!check.ok && !force) {
    writeIfChanged(join(outWork, `${slug}.rejected.svg`), cleanSvg);
    const summary = check.findings.map((f) => `${f.code}: ${f.message} Fix: ${f.fix}`).join("\n");
    const err = new Error(`Refusing to register ${id}: failed set:check (${check.findings.length} finding(s)):\n${summary}`);
    err.code = "ERR_CHECK_FAILED";
    err.findings = check.findings;
    throw err;
  }

  // 6. Write outputs & register deterministically
  const svgRel = `${kind}/${slug}.svg`;
  const svgAbs = join(setDir, svgRel);
  const briefRel = `briefs/${slug}.md`;
  const briefAbs = join(setDir, briefRel);
  const changedFiles = [];

  if (writeIfChanged(svgAbs, cleanSvg)) changedFiles.push(svgRel);
  if (writeIfChanged(briefAbs, briefResult.markdown)) changedFiles.push(briefRel);

  let motionRel = null;
  let motionSha = null;
  if (kind !== "spot") {
    const dur = durationMs ?? Math.round(((kindSpec.seconds[0] + kindSpec.seconds[1]) / 2) * 1000);
    const clampedDur = Math.max(Math.round(kindSpec.seconds[0] * 1000), Math.min(Math.round(kindSpec.seconds[1] * 1000), dur));
    const motion = buildDefaultMotion({
      name: slug,
      idPrefix,
      kind,
      viewBox,
      parts: fittedParts,
      durationMs: clampedDur,
    });
    motionRel = `motion/${slug}.json`;
    const motionJson = serializeCanonicalJson(motion);
    motionSha = sha256(motionJson);
    if (writeIfChanged(join(setDir, motionRel), motionJson)) changedFiles.push(motionRel);
  }

  const catalogPath = join(setDir, "catalog.json");
  const catalog = existsSync(catalogPath) ? JSON.parse(readFileSync(catalogPath, "utf8")) : {};
  const resolvedTitle =
    title ||
    slug
      .split("-")
      .map((w, i) => (i === 0 ? w[0].toUpperCase() + w.slice(1) : w))
      .join(" ");
  catalog[slug] = {
    id,
    kind,
    src: svgRel,
    width: viewBox[0],
    height: viewBox[1],
    title: resolvedTitle,
    description: briefResult.brief.message,
    icon: briefResult.brief.icon,
    ...(motionRel ? { motion: motionRel } : {}),
    status: "pending-review",
  };
  if (writeIfChanged(catalogPath, serializeCanonicalJson(catalog))) changedFiles.push("catalog.json");

  const svgSha = sha256(cleanSvg);
  const provChanged = recordProvenance(join(setDir, "provenance.json"), {
    set: recipe.name,
    name: slug,
    record: {
      id,
      kind,
      tool: toolKind || generated.toolKind || adapter.kind || "unknown",
      adapter: generated.tool || adapter.name,
      prompt: briefResult.prompt,
      promptHash: sha256(briefResult.prompt),
      date: date || null,
      reviewer: String(reviewer).trim(),
      status: "approved-for-registration",
      traceOptions: {
        scale: mergedTraceOpts.scale,
        blur: mergedTraceOpts.blur,
        threshold: mergedTraceOpts.threshold,
        turdSize: mergedTraceOpts.turdSize,
        closeRadius: mergedTraceOpts.closeRadius,
      },
      parts: fittedParts.map((p) => ({ id: p.id, joint: p.joint, pivot: p.pivot, parent: p.parent })),
      inputs: inputRecords,
      svg: svgRel,
      sha256: svgSha,
      ...(motionRel ? { motion: motionRel, motionSha256: motionSha } : {}),
      brief: briefRel,
    },
  });
  if (provChanged) changedFiles.push("provenance.json");

  return {
    status: "registered",
    id,
    name: slug,
    kind,
    svg: svgRel,
    motion: motionRel,
    brief: briefRel,
    parts: fittedParts.length,
    sha256: svgSha,
    check: { ok: check.ok, findings: check.findings.length, warnings: check.warnings.length },
    changed: changedFiles.length > 0,
    changedFiles,
  };
}

function parseCliArgs(argv) {
  const opts = {
    sentence: null,
    kind: "page",
    name: null,
    setInput: "quiet-ink",
    recipePath: null,
    adapterSpec: "folder",
    from: null,
    choose: null,
    parts: null,
    joints: null,
    workDir: null,
    approve: false,
    reviewer: null,
    date: null,
    toolKind: null,
    title: null,
    icon: null,
    refs: null,
    durationMs: null,
    traceOptions: {},
    force: false,
    occlusion: true,
    json: false,
    help: false,
  };
  const positional = [];
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--help" || a === "-h") opts.help = true;
    else if (a === "--approve") opts.approve = true;
    else if (a === "--force") opts.force = true;
    else if (a === "--no-occlusion") opts.occlusion = false;
    else if (a === "--json") opts.json = true;
    else if (a === "--kind" && argv[i + 1]) opts.kind = argv[++i];
    else if (a === "--name" && argv[i + 1]) opts.name = argv[++i];
    else if (a === "--set" && argv[i + 1]) opts.setInput = argv[++i];
    else if (a === "--recipe" && argv[i + 1]) opts.recipePath = argv[++i];
    else if (a === "--adapter" && argv[i + 1]) opts.adapterSpec = argv[++i];
    else if (a === "--from" && argv[i + 1]) opts.from = argv[++i];
    else if (a === "--choose" && argv[i + 1]) opts.choose = argv[++i];
    else if (a === "--parts" && argv[i + 1]) opts.parts = argv[++i].split(",").map((s) => s.trim()).filter(Boolean);
    else if (a === "--joints" && argv[i + 1]) opts.joints = argv[++i].split(",").map((s) => s.trim()).filter(Boolean);
    else if (a === "--work" && argv[i + 1]) opts.workDir = argv[++i];
    else if (a === "--reviewer" && argv[i + 1]) opts.reviewer = argv[++i];
    else if (a === "--date" && argv[i + 1]) opts.date = argv[++i];
    else if (a === "--tool-kind" && argv[i + 1]) opts.toolKind = argv[++i];
    else if (a === "--title" && argv[i + 1]) opts.title = argv[++i];
    else if (a === "--icon" && argv[i + 1]) opts.icon = argv[++i];
    else if (a === "--refs" && argv[i + 1]) opts.refs = argv[++i].split(",").map((s) => s.trim()).filter(Boolean);
    else if (a === "--duration-ms" && argv[i + 1]) opts.durationMs = Number(argv[++i]);
    else if (a === "--scale" && argv[i + 1]) opts.traceOptions.scale = Number(argv[++i]);
    else if (a === "--blur" && argv[i + 1]) opts.traceOptions.blur = Number(argv[++i]);
    else if (a === "--threshold" && argv[i + 1]) opts.traceOptions.threshold = Number(argv[++i]);
    else if (a === "--turd-size" && argv[i + 1]) opts.traceOptions.turdSize = Number(argv[++i]);
    else if (a === "--close" && argv[i + 1]) opts.traceOptions.closeRadius = Number(argv[++i]);
    else if (a.startsWith("-")) throw new Error(`Unknown option: ${a}`);
    else positional.push(a);
  }
  opts.sentence = positional.join(" ").trim() || null;
  return opts;
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    const opts = parseCliArgs(process.argv.slice(2));
    if (opts.help || !opts.sentence) {
      console.log(
        'Usage: node scripts/pipeline/run-pipeline.mjs "<sentence>" --kind <page|sheet|spot> --from <png-dir> [--name <slug>] [--parts a.png,b.png,c.png] [--joints left,top,right] [--choose <file>] [--approve --reviewer <handle> --date YYYY-MM-DD] [--set <dir>] [--json]'
      );
      process.exit(opts.help ? 0 : 2);
    }
    const res = await runImagePipeline(opts);
    if (opts.json) {
      console.log(JSON.stringify(res, null, 2));
    } else if (res.status === "awaiting-review") {
      console.log(res.message);
      for (const c of res.candidates) {
        console.log(`  - ${c.file}: ${c.ok ? "ok" : `MISS (${c.findings.join(", ")})`} · ${c.contours} contours`);
      }
      if (res.parts.length) {
        console.log(`  Parts detected: ${res.parts.map((p) => p.file).join(", ")}`);
      }
    } else {
      console.log(
        `${res.changed ? "Registered" : "Up to date (0 bytes changed)"} ${res.id}: ${res.svg}${res.motion ? ` + ${res.motion}` : ""} (${res.parts} part(s), sha256 ${res.sha256.slice(0, 12)})`
      );
    }
  } catch (err) {
    console.error(err.message || String(err));
    process.exit(err.code === "ERR_CHECK_FAILED" ? 1 : 2);
  }
}
