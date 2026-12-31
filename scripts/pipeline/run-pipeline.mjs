#!/usr/bin/env node
// Vendor-independent image-model-to-clean-vector pipeline:
//
//   brief -> prompt -> pictures -> choose -> trace -> split into parts -> clean -> fit to recipe -> check -> register
//
// Two-step usage (one review step, then one registration command; second run changes nothing):
//
//   1. Generate brief, prompt, candidate traces, and assembled preview.svg (with its SHA-256) without registering:
//      npm run pipeline:image -- "an empty notifications page" --kind page --name no-notifications \
//        --from ./raw-pngs --parts body.png,clapper.png,wave.png --joints center,top,bottom
//
//   2. Inspect the assembled preview.svg, optionally author motion.json from parts-template.motion.json,
//      then approve using the exact previewHash, an explicit --tool-kind, and --reviewer:
//      npm run pipeline:image -- "an empty notifications page" --kind page --name no-notifications \
//        --from ./raw-pngs --parts body.png,clapper.png,wave.png --joints center,top,bottom \
//        --tool-kind image-model --reviewer handle --preview-hash <sha256-prefix> --date 2026-12-31 \
//        [--motion ./authored-motion.json] --approve
//
//   Notes:
//   - No motion is fabricated automatically. Without --motion, the still SVG is registered with no motion field.
//   - Use --work <dir> to choose the scratch/review directory (default: .local/pipeline/<slug>).
//   - When --from holds exactly one candidate PNG (without --parts), it is auto-selected and written to
//     <work>/preview.svg without requiring --choose. When more than one candidate PNG is present, --choose is required.
//   - --tool-kind is required on --approve (e.g. image-model, scan, hand-drawn, program); transport names
//     such as local-folder or folder-adapter are rejected so provenance records how the picture was made.
//   - Pictures that fail set:check are never registered.

import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { basename, dirname, extname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { buildRules, checkPicture, loadRecipe, resolveRecipePath, resolveSetDir } from "../set/check-set.mjs";
import { loadAdapter } from "./adapter.mjs";
import { buildBrief } from "./brief.mjs";
import { buildMotionTemplate, fitPartsTogether, mergePartsToSvg, splitPathByContour } from "./parts.mjs";
import { recordProvenance, serializeCanonicalJson, sha256, sha256File, stripSvgMetadata, writeIfChanged } from "./provenance.mjs";
import { DEFAULT_TRACE_OPTIONS, computeRecipeFit, fitPathToRecipe, tracePng } from "./trace.mjs";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const DISALLOWED_TOOL_KINDS = new Set(["local-folder", "folder-adapter", "folder", "unknown", "none", ""]);
const ALLOWED_TRACKS = new Set(["x", "y", "rotate", "opacity", "drawOn", "bend"]);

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

function validateAuthoredMotion(motion, { expectedName, viewBox }) {
  if (!motion || typeof motion !== "object" || Array.isArray(motion)) {
    throw new Error("Authored motion file must contain a JSON object.");
  }
  if (motion.version !== 1) throw new Error(`motion.version must be 1 (got ${JSON.stringify(motion.version)}).`);
  if (motion.name !== expectedName) {
    throw new Error(`motion.name must be "${expectedName}" (got ${JSON.stringify(motion.name)}).`);
  }
  if (!["micro-spot", "compact", "canvas"].includes(motion.format)) {
    throw new Error(`motion.format must be micro-spot, compact, or canvas (got ${JSON.stringify(motion.format)}).`);
  }
  if (motion.width !== viewBox[0] || motion.height !== viewBox[1]) {
    throw new Error(`motion dimensions ${motion.width}×${motion.height} must match viewBox ${viewBox[0]}×${viewBox[1]}.`);
  }
  if (!Number.isInteger(motion.durationMs) || motion.durationMs < 1) {
    throw new Error("motion.durationMs must be a positive integer.");
  }
  if (typeof motion.loop !== "boolean") throw new Error("motion.loop must be a boolean.");
  if (!Array.isArray(motion.parts) || motion.parts.length === 0) {
    throw new Error("motion.parts must be a non-empty array.");
  }
  for (const p of motion.parts) {
    if (!p || typeof p.id !== "string" || !p.id) throw new Error("Each motion part needs a non-empty id.");
    if (!Array.isArray(p.pivot) || p.pivot.length !== 2 || !p.pivot.every(Number.isFinite)) {
      throw new Error(`motion part "${p.id}" pivot must be [x, y].`);
    }
    if (typeof p.ink !== "string") throw new Error(`motion part "${p.id}" ink must be a string.`);
    if (!p.tracks || typeof p.tracks !== "object" || Array.isArray(p.tracks)) {
      throw new Error(`motion part "${p.id}" tracks must be an object.`);
    }
    for (const [trackName, kfs] of Object.entries(p.tracks)) {
      if (!ALLOWED_TRACKS.has(trackName)) {
        throw new Error(`motion part "${p.id}" has unknown track "${trackName}".`);
      }
      if (!Array.isArray(kfs) || kfs.length < 2) {
        throw new Error(`motion part "${p.id}" track "${trackName}" needs at least 2 keyframes.`);
      }
      let prevT = -1;
      for (const kf of kfs) {
        if (!Array.isArray(kf) || (kf.length !== 2 && kf.length !== 6)) {
          throw new Error(`motion part "${p.id}" track "${trackName}" keyframes must have 2 or 6 entries.`);
        }
        if (!Number.isInteger(kf[0]) || kf[0] <= prevT) {
          throw new Error(`motion part "${p.id}" track "${trackName}" keyframe times must be strictly increasing integers.`);
        }
        if (typeof kf[1] !== "number" || !Number.isFinite(kf[1])) {
          throw new Error(`motion part "${p.id}" track "${trackName}" keyframe value must be finite.`);
        }
        if (kf.length === 6 && kf.slice(2).some((v) => typeof v !== "number" || v < 0 || v > 1)) {
          throw new Error(`motion part "${p.id}" track "${trackName}" cubic Bezier handles must be in 0..1.`);
        }
        prevT = kf[0];
      }
      if (kfs[0][0] !== 0 || kfs.at(-1)[0] !== motion.durationMs) {
        throw new Error(`motion part "${p.id}" track "${trackName}" must start at 0 and end at ${motion.durationMs}.`);
      }
      if (kfs[0][1] !== kfs.at(-1)[1]) {
        throw new Error(`motion part "${p.id}" track "${trackName}" must return to its exact start value at rest.`);
      }
    }
  }
}

async function assembleFromParts(partEntries, kindSpec, mergedTraceOpts, { joints, occlusion }) {
  const tracedParts = [];
  const inputRecords = [];
  for (let i = 0; i < partEntries.length; i += 1) {
    const pe = partEntries[i];
    const traced = await tracePng(pe.file, mergedTraceOpts);
    tracedParts.push({ ...pe, joint: joints?.[i] ?? pe.joint ?? "center", d: traced.d, bounds: traced.bounds, contours: traced.contours });
    inputRecords.push({
      role: `part:${pe.id}`,
      file: basename(pe.file),
      sha256: sha256File(pe.file),
    });
  }
  const combinedBounds = unionBounds(tracedParts.map((t) => t.bounds));
  const fit = computeRecipeFit(combinedBounds, kindSpec);
  const fittedParts = fitPartsTogether(tracedParts, fit, { occlusion });
  const viewBox = kindSpec.viewBox ?? kindSpec.frame;
  const cleanSvg = stripSvgMetadata(mergePartsToSvg(fittedParts, viewBox));
  return { fittedParts, inputRecords, cleanSvg, previewHash: sha256(cleanSvg) };
}

async function assembleFromCandidate(chosenFile, kindSpec, mergedTraceOpts, { joints }) {
  const traced = await tracePng(chosenFile, mergedTraceOpts);
  const islands = splitPathByContour(traced.d);
  const fit = computeRecipeFit(traced.bounds, kindSpec);
  const fittedParts = fitPartsTogether(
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
  const viewBox = kindSpec.viewBox ?? kindSpec.frame;
  const cleanSvg = stripSvgMetadata(mergePartsToSvg(fittedParts, viewBox));
  const inputRecords = [{ role: "candidate", file: basename(chosenFile), sha256: sha256File(chosenFile) }];
  return { fittedParts, inputRecords, cleanSvg, previewHash: sha256(cleanSvg) };
}

function pickCandidate(candidateFiles, choose, { allowSingleDefault }) {
  if (candidateFiles.length === 0) {
    throw new Error("No candidate PNGs or part PNGs were provided.");
  }
  if (!choose) {
    if (allowSingleDefault && candidateFiles.length === 1) return candidateFiles[0];
    throw new Error(
      `Multiple candidate PNGs found (${candidateFiles.map((f) => basename(f)).join(", ")}). Pass --choose <filename> so you explicitly approve the picture you inspected.`
    );
  }
  const byIndex = /^\d+$/.test(choose) ? candidateFiles[Number(choose) - 1] : null;
  const byName = candidateFiles.find((f) => basename(f) === choose || basename(f, extname(f)) === choose);
  const chosenFile = byName || byIndex || (existsSync(resolve(choose)) ? resolve(choose) : null);
  if (!chosenFile) throw new Error(`Chosen candidate "${choose}" not found.`);
  return chosenFile;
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
  motionFile = null,
  workDir = null,
  approve = false,
  previewHash = null,
  reviewer = null,
  date = null,
  toolKind = null,
  title = null,
  icon = null,
  refs = null,
  durationMs = null,
  traceOptions = {},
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
  const kindSpec = recipe.kinds[kind];
  const viewBox = kindSpec.viewBox ?? kindSpec.frame;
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

  // Review step: write previews (including assembled preview.svg for parts or selected candidate) and stop before registering.
  if (!approve) {
    const previews = [];
    let assembledPreview = null;
    let assembledHash = null;
    let assembledOk = null;
    let assembledFindings = [];
    let templatePath = null;
    let selectedCandidate = null;
    let autoSelectedCandidate = false;

    if (partEntries.length > 0) {
      const assembled = await assembleFromParts(partEntries, kindSpec, mergedTraceOpts, { joints, occlusion });
      assembledPreview = join(outWork, "preview.svg");
      assembledHash = assembled.previewHash;
      writeIfChanged(assembledPreview, assembled.cleanSvg);
      const check = await checkPicture(assembledPreview, rule, { svgText: assembled.cleanSvg, strictViewBox: true });
      assembledOk = check.ok;
      assembledFindings = check.findings.map((f) => f.code);
      if (kind !== "spot") {
        const dur = durationMs ?? Math.round(((kindSpec.seconds[0] + kindSpec.seconds[1]) / 2) * 1000);
        const tmpl = buildMotionTemplate({ name: slug, idPrefix, kind, viewBox, parts: assembled.fittedParts, durationMs: dur });
        templatePath = join(outWork, "parts-template.motion.json");
        writeIfChanged(templatePath, serializeCanonicalJson(tmpl));
      }
    } else {
      const singleAuto = !choose && candidateFiles.length === 1;
      const chosenFile = choose || singleAuto ? pickCandidate(candidateFiles, choose, { allowSingleDefault: true }) : null;
      let chosenAssembled = null;
      if (chosenFile) {
        selectedCandidate = basename(chosenFile);
        autoSelectedCandidate = singleAuto;
        chosenAssembled = await assembleFromCandidate(chosenFile, kindSpec, mergedTraceOpts, { joints });
        assembledPreview = join(outWork, "preview.svg");
        assembledHash = chosenAssembled.previewHash;
        writeIfChanged(assembledPreview, chosenAssembled.cleanSvg);
        const check = await checkPicture(assembledPreview, rule, { svgText: chosenAssembled.cleanSvg, strictViewBox: true });
        assembledOk = check.ok;
        assembledFindings = check.findings.map((f) => f.code);
        if (kind !== "spot") {
          const dur = durationMs ?? Math.round(((kindSpec.seconds[0] + kindSpec.seconds[1]) / 2) * 1000);
          const tmpl = buildMotionTemplate({ name: slug, idPrefix, kind, viewBox, parts: chosenAssembled.fittedParts, durationMs: dur });
          templatePath = join(outWork, "parts-template.motion.json");
          writeIfChanged(templatePath, serializeCanonicalJson(tmpl));
        }
      }
      for (const file of candidateFiles) {
        const previewName = `${basename(file, extname(file))}.svg`;
        if (chosenAssembled && resolve(file) === resolve(chosenFile)) {
          writeIfChanged(join(outWork, "candidates", previewName), chosenAssembled.cleanSvg);
          previews.push({
            file: basename(file),
            sha256: sha256File(file),
            previewHash: chosenAssembled.previewHash,
            contours: chosenAssembled.fittedParts.length,
            ok: assembledOk,
            findings: assembledFindings,
          });
          continue;
        }
        const traced = await tracePng(file, mergedTraceOpts);
        const fitted = fitPathToRecipe(traced.d, kindSpec);
        const cleanSvg = stripSvgMetadata(fitted.svg);
        const check = await checkPicture(file, rule, { svgText: cleanSvg, strictViewBox: true });
        writeIfChanged(join(outWork, "candidates", previewName), cleanSvg);
        previews.push({
          file: basename(file),
          sha256: sha256File(file),
          previewHash: sha256(cleanSvg),
          contours: traced.contours,
          ok: check.ok,
          findings: check.findings.map((f) => f.code),
        });
      }
    }

    const autoNote = autoSelectedCandidate ? ` (auto-selected sole candidate ${selectedCandidate})` : "";
    return {
      status: "awaiting-review",
      id,
      name: slug,
      kind,
      workDir: outWork,
      selectedCandidate,
      autoSelectedCandidate,
      previewSvg: assembledPreview,
      previewHash: assembledHash,
      previewOk: assembledOk,
      previewFindings: assembledFindings,
      motionTemplate: templatePath,
      candidates: previews,
      parts: partEntries.map((p) => ({ id: p.id, file: basename(p.file), joint: p.joint })),
      changed: false,
      message: assembledHash
        ? `Review step${autoNote}: inspect ${assembledPreview} (hash ${assembledHash.slice(0, 12)}) and re-run with --approve --preview-hash ${assembledHash.slice(0, 12)} --tool-kind <image-model|scan|hand-drawn|program> --reviewer <handle> to register.`
        : `Review step: inspect candidate previews in ${join(outWork, "candidates")} and re-run with --choose <file> first to inspect the assembled preview, or approve with --choose <file> --preview-hash <hash> --tool-kind <kind> --reviewer <handle> --approve.`,
    };
  }

  // Approval guards (C2 & C3).
  if (!reviewer || !String(reviewer).trim()) {
    throw new Error("A reviewer name (--reviewer <handle>) is required when using --approve.");
  }
  const normalizedToolKind = String(toolKind ?? "").trim().toLowerCase();
  if (DISALLOWED_TOOL_KINDS.has(normalizedToolKind)) {
    throw new Error(
      `An explicit --tool-kind (for example "image-model", "scan", "hand-drawn", or "program") is required when using --approve. Transport names like "${normalizedToolKind || "(missing)"}" cannot stand in for how the picture was made.`
    );
  }
  if (!previewHash || !/^[0-9a-f]{12,64}$/i.test(String(previewHash).trim())) {
    throw new Error(
      "Approval requires --preview-hash <12..64 hex chars> matching the assembled preview.svg you inspected in the review step."
    );
  }
  const expectedHashPrefix = String(previewHash).trim().toLowerCase();

  // 3. Assemble & check exact match against the inspected preview hash
  let assembled;
  if (partEntries.length > 0) {
    assembled = await assembleFromParts(partEntries, kindSpec, mergedTraceOpts, { joints, occlusion });
  } else {
    const chosenFile = pickCandidate(candidateFiles, choose, { allowSingleDefault: true });
    assembled = await assembleFromCandidate(chosenFile, kindSpec, mergedTraceOpts, { joints });
  }

  if (!assembled.previewHash.startsWith(expectedHashPrefix)) {
    const actualPreviewPath = join(outWork, "preview.svg");
    writeIfChanged(actualPreviewPath, assembled.cleanSvg);
    const err = new Error(
      `Preview hash mismatch: --preview-hash "${expectedHashPrefix}" does not match assembled preview "${assembled.previewHash.slice(0, 12)}". Inspect ${actualPreviewPath} before approving.`
    );
    err.code = "ERR_PREVIEW_MISMATCH";
    throw err;
  }

  const { fittedParts, inputRecords, cleanSvg } = assembled;

  // 4. Optional authored motion file (C1: never fabricate motion automatically).
  let motionRel = null;
  let motionJson = null;
  let motionSha = null;
  if (motionFile) {
    if (kind === "spot") {
      throw new Error("List spots (kind: spot) are still-only and cannot register a motion file.");
    }
    const absMotion = resolve(motionFile);
    if (!existsSync(absMotion)) throw new Error(`Authored motion file does not exist: ${motionFile}`);
    const parsedMotion = JSON.parse(readFileSync(absMotion, "utf8"));
    validateAuthoredMotion(parsedMotion, { expectedName: `${idPrefix}-${slug}`, viewBox });
    motionRel = `motion/${slug}.json`;
    motionJson = serializeCanonicalJson(parsedMotion);
    motionSha = sha256(motionJson);
  }

  // 5. Check against set recipe (no --force bypass).
  const check = await checkPicture(`${slug}.svg`, rule, { svgText: cleanSvg, strictViewBox: true });
  if (!check.ok) {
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
  if (motionRel && motionJson && writeIfChanged(join(setDir, motionRel), motionJson)) {
    changedFiles.push(motionRel);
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

  const svgSha = assembled.previewHash;
  const provChanged = recordProvenance(join(setDir, "provenance.json"), {
    set: recipe.name,
    name: slug,
    record: {
      id,
      kind,
      tool: normalizedToolKind,
      adapter: generated.tool || adapter.name,
      prompt: briefResult.prompt,
      promptHash: sha256(briefResult.prompt),
      date: date || null,
      reviewer: String(reviewer).trim(),
      approvedPreviewHash: svgSha,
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
    tool: normalizedToolKind,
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
    motionFile: null,
    workDir: null,
    approve: false,
    previewHash: null,
    reviewer: null,
    date: null,
    toolKind: null,
    title: null,
    icon: null,
    refs: null,
    durationMs: null,
    traceOptions: {},
    occlusion: true,
    json: false,
    help: false,
  };
  const positional = [];
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--help" || a === "-h") opts.help = true;
    else if (a === "--approve") opts.approve = true;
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
    else if (a === "--motion" && argv[i + 1]) opts.motionFile = argv[++i];
    else if (a === "--work" && argv[i + 1]) opts.workDir = argv[++i];
    else if (a === "--preview-hash" && argv[i + 1]) opts.previewHash = argv[++i];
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
        'Usage: node scripts/pipeline/run-pipeline.mjs "<sentence>" --kind <page|sheet|spot> --from <png-dir> [--name <slug>] [--work <dir>] [--parts a.png,b.png,c.png] [--joints left,top,right] [--choose <file>] [--motion authored.json] [--approve --preview-hash <sha> --tool-kind <image-model|scan|hand-drawn|program> --reviewer <handle> --date YYYY-MM-DD] [--set <dir>] [--json]'
      );
      process.exit(opts.help ? 0 : 2);
    }
    const res = await runImagePipeline(opts);
    if (opts.json) {
      console.log(JSON.stringify(res, null, 2));
    } else if (res.status === "awaiting-review") {
      console.log(res.message);
      if (res.previewSvg) {
        console.log(
          `  Assembled preview: ${res.previewSvg} (hash ${res.previewHash.slice(0, 12)}, ${res.previewOk ? "ok" : `MISS: ${res.previewFindings.join(", ")}`})`
        );
      }
      if (res.motionTemplate) {
        console.log(`  Static motion template (empty tracks): ${res.motionTemplate}`);
      }
      for (const c of res.candidates) {
        console.log(`  - ${c.file}: ${c.ok ? "ok" : `MISS (${c.findings.join(", ")})`} · previewHash ${c.previewHash.slice(0, 12)} · ${c.contours} contours`);
      }
      if (res.parts.length) {
        console.log(`  Parts: ${res.parts.map((p) => `${p.id} (${p.file}, joint: ${p.joint})`).join(", ")}`);
      }
    } else {
      console.log(
        `${res.changed ? "Registered" : "Up to date (0 bytes changed)"} ${res.id}: ${res.svg}${res.motion ? ` + ${res.motion}` : " (still only)"} (${res.parts} part(s), tool ${res.tool}, sha256 ${res.sha256.slice(0, 12)})`
      );
    }
  } catch (err) {
    console.error(err.message || String(err));
    process.exit(err.code === "ERR_CHECK_FAILED" || err.code === "ERR_PREVIEW_MISMATCH" ? 1 : 2);
  }
}
