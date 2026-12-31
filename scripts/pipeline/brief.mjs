#!/usr/bin/env node
// Build a generic 6-line brief and image-model prompt directly from a set recipe,
// style rules, and reviewed references in the repository.
//
// Usage:
//   npm run brief -- "an empty notifications page" --kind page [options]
//
// Options:
//   --kind <page|sheet|spot>   Picture kind (default: page)
//   --name <slug>              Kebab-case picture slug (inferred from sentence if omitted)
//   --set <dir-or-name>        Set directory or name (default: quiet-ink)
//   --recipe <path>            Explicit recipe.json path
//   --icon <slug>              Paired interface icon slug
//   --refs <a,b>               Two reviewed reference scene names from styles/ink-illustration
//   --part <name>              Generate a single-part prompt (complete including hidden areas)
//   --joint <side>             Joint end for --part (left, right, top, bottom, center; default: right)
//   --next-step <text>         Optional person's next step (e.g. "Start")
//   --action <text>            Optional physical action line
//   --weight <text>            Optional weight/contact line
//   --solid <text>             Optional single solid black shape line
//   --omit <text>              Optional what-is-left-out line
//   --out <path>               Write Markdown output to a file or directory
//   --json                     Emit machine-readable JSON to stdout

import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { loadRecipe, resolveRecipePath, resolveSetDir } from "../set/check-set.mjs";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const GITHUB_BLOB_BASE = "https://github.com/phil8-li/open-illustration/blob/main/";
const INK_DIR = resolve(REPO_ROOT, "styles/ink-illustration");

const DEFAULT_REFS = {
  page: ["artifacts", "notifications"],
  sheet: ["artifacts", "welcome"],
  spot: ["add-note-micro", "first-project-micro"],
};

export function slugify(sentence) {
  const words = String(sentence)
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !["a", "an", "the", "for", "of", "on", "in", "page", "screen", "state", "illustration", "icon"].includes(w));
  const slug = words.slice(0, 4).join("-").replace(/-+/g, "-").replace(/^-|-$/g, "");
  return slug || "untitled";
}

function loadReviewedReferences(kind, requested) {
  const catalogPath = join(INK_DIR, "catalog.json");
  const provPath = join(INK_DIR, "provenance.json");
  const catalog = existsSync(catalogPath) ? JSON.parse(readFileSync(catalogPath, "utf8")) : {};
  const prov = existsSync(provPath) ? JSON.parse(readFileSync(provPath, "utf8")).assets ?? {} : {};
  const names = requested && requested.length ? requested : DEFAULT_REFS[kind] ?? DEFAULT_REFS.page;
  const refs = [];
  for (const name of names) {
    const entry = catalog[name];
    if (!entry) {
      throw new Error(`Reference scene "${name}" not found in styles/ink-illustration/catalog.json.`);
    }
    const record = prov[name];
    if (record && typeof record.review === "string" && /pending/i.test(record.review)) {
      throw new Error(`Reference scene "${name}" is still pending review; choose a reviewed master.`);
    }
    refs.push({
      name,
      id: entry.id,
      title: entry.title,
      png: `styles/ink-illustration/${entry.rasterSrc}`,
      svg: `styles/ink-illustration/${entry.src}`,
    });
  }
  return refs;
}

export function buildBrief({
  sentence,
  kind = "page",
  name = null,
  setInput = "quiet-ink",
  recipePath = null,
  icon = null,
  refs = null,
  part = null,
  joint = "right",
  nextStep = null,
  action = null,
  weight = null,
  solid = null,
  omit = null,
} = {}) {
  if (!sentence || !String(sentence).trim()) {
    throw new Error("A short sentence describing the picture is required.");
  }
  const cleanSentence = String(sentence).trim();
  const setDir = resolveSetDir(setInput);
  const resolvedRecipe = resolveRecipePath(setDir, recipePath);
  const recipe = loadRecipe(resolvedRecipe);
  if (!Object.hasOwn(recipe.kinds, kind)) {
    throw new Error(`Unknown kind "${kind}". Expected one of: ${Object.keys(recipe.kinds).join(", ")}.`);
  }
  const k = recipe.kinds[kind];
  const slug = name ? String(name).trim().toLowerCase() : slugify(cleanSentence);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new Error(`Invalid kebab-case name: "${slug}".`);
  }

  const pair = recipe.icons?.pairs?.[`${kind}/${slug}`] ?? null;
  const resolvedIcon = icon !== null ? icon : pair ? (pair.icon ?? pair.fallbackIcon ?? null) : null;
  const reviewedRefs = loadReviewedReferences(kind, refs);
  const warnings = [];
  if (/\band\b/i.test(cleanSentence)) {
    warnings.push('Sentence contains "and": verify it is one message, not two separate pictures.');
  }

  const [fw, fh] = k.frame;
  const [vbW, vbH] = k.viewBox ?? [fw, fh];
  const uPerPt = (vbW / fw).toFixed(2);
  const strokeLoU = (k.stroke[0] * (vbW / fw)).toFixed(1);
  const strokeHiU = (k.stroke[1] * (vbW / fw)).toFixed(1);

  const brief = {
    id: `${recipe.idPrefix ?? recipe.name}/${slug}`,
    name: slug,
    set: recipe.name,
    kind,
    message: cleanSentence,
    nextStep: nextStep || (kind === "spot" ? "none (verb beside list item)" : "Describe the primary action button or \"none\""),
    action: action || "Write one sentence before drawing: who or what does what to what. If there is no verb, stop.",
    weight: weight || "State what presses, bends, hangs, or carries the load, and how it meets the ground.",
    solidShape: solid || (kind === "spot" ? "none (no large black area in spots)" : "One solid black shape anchoring the eye."),
    icon: resolvedIcon,
    iconNote: pair?.note ?? null,
    omit: omit || "Arrows, plus signs, bare icon shapes as the main subject, extra objects, labels, smiling faces, sparkles, motion ticks, sign inside its own shape.",
  };

  const ref1 = reviewedRefs[0];
  const ref2 = reviewedRefs[1] ?? reviewedRefs[0];

  const promptSections = [
    `1. References: "Picture 1 (${ref1.name}, ${ref1.id}): line and economy only. Picture 2 (${ref2.name}, ${ref2.id}): weight and contact only. Compare your idea with the released scenes and with both references; the same object in the same pose is a copy — copy no subject from either."`,
    `2. Subject: "${brief.message}" — Who or what does what to what: ${brief.action} Weight: ${brief.weight} Anchor: ${brief.solidShape} Leave out: ${brief.omit}`,
    kind === "spot"
      ? `3. Style: "Solid black ink on pure white. Square canvas. Every line is one confident gesture of one round brush: light landing, gentle swell in the turn, dry release. The two edges are never parallel. One line weight, about 5 percent of the canvas width. No large black area, no dry-brush slits, at most ${k.strokes} strokes. All spots of the set must look equally large and equally dark side by side at ${fw} × ${fh} pixels."`
      : `3. Style: "Solid black ink on pure white. Every line is one confident gesture of one round brush: light landing, loaded swell in the turn, dry release. The two edges are never parallel. One or two long white bristle slits, only inside the thickest strokes. One solid black shape anchors the eye. As few strokes as possible (at most ${k.strokes}). Large quiet white. Real weight, real contact, drawn from life."`,
    '4. Never: "Arrows, plus signs, a bare icon shape as the main subject, grey, colour, gradient, shadow, frame, paper texture, hatching, splatter, even outlines, perfect circles, text, logos, app screens, sparkles, motion ticks, eyebrows, smiling cartoon faces, light bulbs, rockets, thumbs up, cute cartoon."',
    `5. Frame (${recipe.name} / ${kind}): Frame ${fw} × ${fh} pt (viewBox ${vbW} × ${vbH}, ${uPerPt} u/pt). Ink height ${k.inkHeight[0]}–${k.inkHeight[1]} pt. Ground gap (bottom) ${k.groundGap[0]}–${k.groundGap[1]} pt. Horizontal centre within ±${k.centre} pt (60% box, 40% mass). Darkness ${Math.round(k.darkness[0] * 100)}–${Math.round(k.darkness[1] * 100)}%. Stroke ${k.stroke[0]}–${k.stroke[1]} pt (${strokeLoU}–${strokeHiU} u). At most ${k.strokes} strokes. Min gap ≥ ${k.minGap ?? 1} pt. Duration ${k.seconds[0]}–${k.seconds[1]} s.`,
    `6. Self-check: "Look at the result at delivery size (${fw} × ${fh} pt). Cover the icon beside it — does the picture still say something the icon does not? If not, or if a stranger could not say the message in two seconds, or anatomy or contact is wrong, or it copies a released scene, make it again, at most twice."`,
  ];

  if (part) {
    promptSections.push(
      `7. Single part (${part}): "Only the ${part}, complete also where it was hidden, with the joint at the ${joint} end, in the same brush hand and line weight as the attached whole."`
    );
  }

  const prompt = promptSections.join("\n\n");

  const markdown = [
    `# ${brief.id}${part ? ` — part: ${part}` : ""}`,
    "",
    `- **Set:** \`${recipe.name}\` (\`${kind}\`, \`${fw} × ${fh} pt\`, viewBox \`${vbW} × ${vbH}\`)`,
    `- **Recipe:** [styles/${recipe.name}/recipe.json](${GITHUB_BLOB_BASE}styles/${recipe.name}/recipe.json)`,
    `- **Set guide:** [docs/SETS.md](${GITHUB_BLOB_BASE}docs/SETS.md)`,
    "",
    "## Six-line brief",
    "",
    `- **Message:** ${brief.message}`,
    `- **Next step:** ${brief.nextStep}`,
    `- **Physical action:** ${brief.action}`,
    `- **Weight:** ${brief.weight}`,
    `- **Solid shape:** ${brief.solidShape}`,
    `- **Icon:** ${brief.icon ? `\`${brief.icon}\`` : "none"}${brief.iconNote ? ` (${brief.iconNote})` : ""}`,
    `- **What is left out:** ${brief.omit}`,
    "",
    "## Subject gate (answer before drawing)",
    "",
    "1. **One sentence with a verb:** Write *who or what* does *what* to *what*. If there is no verb, stop.",
    "2. **No bare icon clichés:** No arrows, plus signs, or a bare icon shape as the main subject.",
    "3. **Not a copy:** Compare the idea with the released scenes and with both reference pictures below. The same object in the same pose is a copy.",
    "4. **Cover-the-icon test:** Cover the icon beside it. Does the picture still say something the icon doesn't?",
    "",
    "## Reviewed references to attach",
    "",
    ...reviewedRefs.map((r) => `- \`${r.name}\` (${r.id}): [${r.png}](${GITHUB_BLOB_BASE}${r.png})`),
    "",
    ...(part ? [`## Part joint`, "", `- **Part:** \`${part}\``, `- **Joint side:** \`${joint}\` (draw hidden overlap areas complete)`, ""] : []),
    "## Prompt",
    "",
    "```text",
    prompt,
    "```",
    ...(warnings.length ? ["", "## Warnings", "", ...warnings.map((w) => `- ${w}`)] : []),
    "",
  ].join("\n");

  return { brief, part: part ? { name: part, joint } : null, references: reviewedRefs, prompt, markdown, warnings };
}

function parseCliArgs(argv) {
  const opts = {
    sentence: null,
    kind: "page",
    name: null,
    setInput: "quiet-ink",
    recipePath: null,
    icon: null,
    refs: null,
    part: null,
    joint: "right",
    nextStep: null,
    action: null,
    weight: null,
    solid: null,
    omit: null,
    out: null,
    json: false,
    help: false,
  };
  const positional = [];
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--help" || a === "-h") opts.help = true;
    else if (a === "--json") opts.json = true;
    else if (a === "--kind" && argv[i + 1]) opts.kind = argv[++i];
    else if (a === "--name" && argv[i + 1]) opts.name = argv[++i];
    else if (a === "--set" && argv[i + 1]) opts.setInput = argv[++i];
    else if (a === "--recipe" && argv[i + 1]) opts.recipePath = argv[++i];
    else if (a === "--icon" && argv[i + 1]) opts.icon = argv[++i];
    else if (a === "--refs" && argv[i + 1]) opts.refs = argv[++i].split(",").map((s) => s.trim()).filter(Boolean);
    else if (a === "--part" && argv[i + 1]) opts.part = argv[++i];
    else if (a === "--joint" && argv[i + 1]) opts.joint = argv[++i];
    else if (a === "--next-step" && argv[i + 1]) opts.nextStep = argv[++i];
    else if (a === "--action" && argv[i + 1]) opts.action = argv[++i];
    else if (a === "--weight" && argv[i + 1]) opts.weight = argv[++i];
    else if (a === "--solid" && argv[i + 1]) opts.solid = argv[++i];
    else if (a === "--omit" && argv[i + 1]) opts.omit = argv[++i];
    else if (a === "--out" && argv[i + 1]) opts.out = argv[++i];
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
        'Usage: node scripts/pipeline/brief.mjs "<sentence>" --kind <page|sheet|spot> [--name <slug>] [--icon <slug>] [--refs a,b] [--part <name> --joint <side>] [--out <path>] [--json]'
      );
      process.exit(opts.help ? 0 : 2);
    }
    const result = buildBrief(opts);
    if (opts.out) {
      const abs = resolve(opts.out);
      const isDir = (existsSync(abs) && statSync(abs).isDirectory()) || (!abs.endsWith(".md") && !abs.endsWith(".json"));
      const file = isDir
        ? join(abs, `${result.brief.name}${opts.part ? `-${opts.part}` : ""}${opts.json ? ".json" : ".md"}`)
        : abs;
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, opts.json ? JSON.stringify(result, null, 2) + "\n" : result.markdown, "utf8");
      console.log(`Wrote ${file}`);
    } else if (opts.json) {
      console.log(JSON.stringify(result, null, 2));
    } else {
      process.stdout.write(result.markdown);
    }
  } catch (err) {
    console.error(err.message || String(err));
    process.exit(2);
  }
}
