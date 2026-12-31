// Quiet-ink set entry point: list-spot (40x40) token, placement rules, catalog lookup,
// and frame reservation helpers. Zero runtime dependencies; lives under styles/quiet-ink/
// (exported via "./styles/*") so existing package entries add 0 bytes.

import catalogData from "./catalog.json" with { type: "json" };
import provenanceData from "./provenance.json" with { type: "json" };
import recipeData from "./recipe.json" with { type: "json" };

function deepFreeze(value, seen = new WeakSet()) {
  if (value === null || typeof value !== "object" || seen.has(value)) return value;
  seen.add(value);
  for (const key of Object.keys(value)) {
    deepFreeze(value[key], seen);
  }
  return Object.freeze(value);
}

export const SET_NAME = recipeData.name;
export const SET_ID_PREFIX = recipeData.idPrefix ?? recipeData.name;
export const quietInkRecipe = deepFreeze(recipeData);
export const quietInkCatalog = deepFreeze(catalogData);
export const quietInkProvenance = deepFreeze(provenanceData);

const spotKind = recipeData.kinds.spot;

export const LIST_SPOT_TOKEN = "list-spot";
export const LIST_SPOT_SIZE = Object.freeze({
  token: LIST_SPOT_TOKEN,
  kind: "spot",
  width: spotKind.frame[0],
  height: spotKind.frame[1],
  minWidth: 32,
  maxWidth: 48,
  viewBox: Object.freeze([...(spotKind.viewBox ?? [1086, 1086])]),
  aspectRatio: "1 / 1",
  textSizePt: Object.freeze([15, 16]),
  motion: "still",
});

/** Surfaces where 40x40 list spots are allowed (how-to lists and first-run checklists). */
export const LIST_SPOT_ALLOWED_PLACEMENTS = Object.freeze([
  "how-to-list",
  "checklist",
  "first-run-checklist",
]);

/** Dense or transactional surfaces where list spots are refused (use text or 16-24 px icons). */
export const LIST_SPOT_REFUSED_PLACEMENTS = Object.freeze([
  "menu",
  "table-row",
  "dialog",
  "settings",
  "search-field",
  "search-no-results",
]);

export const LIST_SPOT_PLACEMENTS = Object.freeze([
  ...LIST_SPOT_ALLOWED_PLACEMENTS,
  ...LIST_SPOT_REFUSED_PLACEMENTS,
]);

const allowedSet = new Set(LIST_SPOT_ALLOWED_PLACEMENTS);
const refusedSet = new Set(LIST_SPOT_REFUSED_PLACEMENTS);
const allPlacementSet = new Set(LIST_SPOT_PLACEMENTS);

const RAW_LIST_SPOT_SPECS = [
  { name: "write", title: "Write", description: "Draft a note, reply, or document.", keywords: ["write", "compose", "draft", "note", "edit", "pen", "pencil"] },
  { name: "file-away", title: "File away", description: "Store a finished item in a folder or archive.", keywords: ["file", "file-away", "archive", "store", "organize", "box", "folder"] },
  { name: "ask", title: "Ask", description: "Raise a question or request clarification.", keywords: ["ask", "question", "help", "request", "prompt", "hand"] },
  { name: "assign", title: "Assign", description: "Hand a task or owner card to someone.", keywords: ["assign", "owner", "delegate", "task", "handoff"] },
  { name: "mention", title: "Mention", description: "Call attention to a person or reference.", keywords: ["mention", "at", "tag", "notify", "ping", "person"] },
  { name: "invite", title: "Invite", description: "Bring a collaborator into a shared space.", keywords: ["invite", "join", "member", "add-person", "team", "guest"] },
  { name: "comment", title: "Comment", description: "Leave feedback or a short reply beside work.", keywords: ["comment", "reply", "feedback", "discuss", "message", "thread"] },
  { name: "schedule", title: "Schedule", description: "Pick a date or time for upcoming work.", keywords: ["schedule", "calendar", "date", "time", "plan", "due", "remind"] },
  { name: "share", title: "Share", description: "Send a link or grant access to others.", keywords: ["share", "send", "link", "publish", "collaborate"] },
  { name: "search", title: "Search", description: "Look through pages, tasks, or files.", keywords: ["search", "find", "lookup", "filter", "query", "magnifier"] },
  { name: "record", title: "Record", description: "Capture voice notes or spoken ideas.", keywords: ["record", "voice", "audio", "speak", "mic", "microphone", "dictate"] },
  { name: "undo", title: "Undo", description: "Step back and restore the previous state.", keywords: ["undo", "revert", "back", "restore", "cancel", "rollback"] },
];

export const LIST_SPOT_VERBS = Object.freeze(RAW_LIST_SPOT_SPECS.map((s) => s.name));

export const listSpotSpecs = Object.freeze(
  Object.fromEntries(
    RAW_LIST_SPOT_SPECS.map((s) => {
      const pair = recipeData.icons?.pairs?.[`spot/${s.name}`];
      const spec = Object.freeze({
        id: `${SET_ID_PREFIX}/${s.name}`,
        name: s.name,
        kind: "spot",
        token: LIST_SPOT_TOKEN,
        src: `spot/${s.name}.svg`,
        width: LIST_SPOT_SIZE.viewBox[0],
        height: LIST_SPOT_SIZE.viewBox[1],
        title: s.title,
        description: s.description,
        keywords: Object.freeze([...s.keywords]),
        icon: pair ? (pair.icon ?? pair.fallbackIcon ?? null) : null,
      });
      return [s.name, spec];
    })
  )
);

const QUERY_FIELDS = new Set(["placement", "text", "name", "targetWidth", "includePlanned"]);
const FILLER = new Set(["a", "an", "and", "the", "to", "for", "of", "in", "on", "with", "or", "by", "at", "is", "it"]);

function assertPlainObject(value, label) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new TypeError(`${label} must be an object.`);
  }
}

function normalizeName(nameOrId) {
  if (typeof nameOrId !== "string" || !nameOrId.trim()) return "";
  const trimmed = nameOrId.trim();
  const prefix = `${SET_ID_PREFIX}/`;
  return trimmed.startsWith(prefix) ? trimmed.slice(prefix.length) : trimmed;
}

function wordsOf(text) {
  const words = String(text)
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w && !FILLER.has(w));
  return new Set(words.map((w) => (w.length > 2 && w.endsWith("s") ? w.slice(0, -1) : w)));
}

function assertPlacement(placement) {
  if (typeof placement !== "string" || !allPlacementSet.has(placement)) {
    throw new RangeError(
      `Unknown list-spot placement ${JSON.stringify(placement)}. Use one of: ${LIST_SPOT_PLACEMENTS.join(", ")}.`
    );
  }
  return placement;
}

/**
 * Check whether a 40x40 list spot is allowed on the given surface.
 * Throws RangeError on unknown placement names.
 */
export function isListSpotPlacementAllowed(placement) {
  const p = assertPlacement(placement);
  return allowedSet.has(p);
}

/**
 * Validate and return the 40x40 list-spot display frame for a catalog entry or kind.
 * Rejects non-spot kinds, wrong size tokens, and out-of-range widths.
 */
export function listSpotSizeFor(entryOrKind = "spot", { token = LIST_SPOT_TOKEN, targetWidth } = {}) {
  const kind = typeof entryOrKind === "string" ? entryOrKind : entryOrKind?.kind;
  if (kind !== "spot") {
    throw new RangeError(
      `The "${LIST_SPOT_TOKEN}" token is only valid for kind "spot" (40×40), not ${JSON.stringify(kind)}. Never shrink a page or sheet into a list spot.`
    );
  }
  if (token !== LIST_SPOT_TOKEN) {
    throw new RangeError(`Unsupported size token ${JSON.stringify(token)} for a list spot. Use "${LIST_SPOT_TOKEN}".`);
  }
  if (targetWidth !== undefined) {
    if (typeof targetWidth !== "number" || !Number.isFinite(targetWidth)) {
      throw new RangeError(`targetWidth must be a finite number (got ${String(targetWidth)}).`);
    }
    const rounded = Math.round(targetWidth);
    if (rounded < LIST_SPOT_SIZE.minWidth || rounded > LIST_SPOT_SIZE.maxWidth) {
      throw new RangeError(
        `List spots must stay between ${LIST_SPOT_SIZE.minWidth} and ${LIST_SPOT_SIZE.maxWidth} px (nominal ${LIST_SPOT_SIZE.width}×${LIST_SPOT_SIZE.height} px); got ${targetWidth} px.`
      );
    }
    return Object.freeze({
      token: LIST_SPOT_TOKEN,
      width: rounded,
      height: rounded,
      viewBox: LIST_SPOT_SIZE.viewBox,
      aspectRatio: LIST_SPOT_SIZE.aspectRatio,
    });
  }
  return Object.freeze({
    token: LIST_SPOT_TOKEN,
    width: LIST_SPOT_SIZE.width,
    height: LIST_SPOT_SIZE.height,
    viewBox: LIST_SPOT_SIZE.viewBox,
    aspectRatio: LIST_SPOT_SIZE.aspectRatio,
  });
}

function hydrateEntry(name, raw, statusFallback = "registered") {
  const spec = Object.hasOwn(listSpotSpecs, name) ? listSpotSpecs[name] : null;
  const kind = raw.kind;
  const frame = recipeData.kinds[kind]?.frame ?? [0, 0];
  const vb = recipeData.kinds[kind]?.viewBox ?? [raw.width ?? frame[0], raw.height ?? frame[1]];
  return Object.freeze({
    id: raw.id ?? `${SET_ID_PREFIX}/${name}`,
    name,
    kind,
    token: kind === "spot" ? LIST_SPOT_TOKEN : kind,
    src: raw.src ?? `${kind}/${name}.svg`,
    width: raw.width ?? vb[0],
    height: raw.height ?? vb[1],
    frameWidth: frame[0],
    frameHeight: frame[1],
    title: raw.title ?? spec?.title ?? name,
    description: raw.description ?? spec?.description ?? "",
    keywords: Object.freeze([...(raw.keywords ?? spec?.keywords ?? [name])]),
    alt: raw.alt ?? "",
    icon: raw.icon !== undefined ? raw.icon : (spec?.icon ?? null),
    motion: raw.motion ?? null,
    status: raw.status ?? statusFallback,
  });
}

function resolveCatalog(override) {
  return override && typeof override === "object" ? override : catalogData;
}

/** Look up any registered quiet-ink illustration by short name or `quiet/<name>` ID. */
export function getQuietInkIllustration(nameOrId, { catalog } = {}) {
  const name = normalizeName(nameOrId);
  if (!name) return null;
  const cat = resolveCatalog(catalog);
  if (!Object.hasOwn(cat, name)) return null;
  return hydrateEntry(name, cat[name]);
}

/** Look up a quiet-ink list spot by short name or `quiet/<name>` ID. */
export function getListSpot(nameOrId, { includePlanned = false, catalog } = {}) {
  const name = normalizeName(nameOrId);
  if (!name) return null;
  const cat = resolveCatalog(catalog);
  if (Object.hasOwn(cat, name)) {
    const raw = cat[name];
    return raw?.kind === "spot" ? hydrateEntry(name, raw) : null;
  }
  if (includePlanned && Object.hasOwn(listSpotSpecs, name)) {
    return hydrateEntry(name, listSpotSpecs[name], "planned");
  }
  return null;
}

/** List quiet-ink entries, optionally filtered by kind and (for spots) placement. */
export function listQuietInk({ kind, placement, includePlanned = false, catalog } = {}) {
  if (placement !== undefined && refusedSet.has(assertPlacement(placement))) {
    if (!kind || kind === "spot") return [];
  }
  const cat = resolveCatalog(catalog);
  const out = [];
  const seen = new Set();
  for (const name of Object.keys(cat).sort()) {
    const raw = cat[name];
    if (!raw || typeof raw !== "object") continue;
    if (kind && raw.kind !== kind) continue;
    seen.add(name);
    out.push(hydrateEntry(name, raw));
  }
  if (includePlanned && (!kind || kind === "spot")) {
    for (const name of LIST_SPOT_VERBS) {
      if (seen.has(name)) continue;
      out.push(hydrateEntry(name, listSpotSpecs[name], "planned"));
    }
    out.sort((a, b) => a.name.localeCompare(b.name));
  }
  return out;
}

/**
 * Find matching 40x40 list spots. Refused placements always return [].
 * Only registered entries in catalog.json are returned unless `includePlanned: true`.
 */
export function findListSpots(query = {}, options = {}) {
  assertPlainObject(query, "query");
  assertPlainObject(options, "options");
  for (const key of Object.keys(query)) {
    if (!QUERY_FIELDS.has(key)) {
      throw new Error(`Unknown query field ${JSON.stringify(key)}. Allowed: ${[...QUERY_FIELDS].join(", ")}.`);
    }
  }
  for (const key of Object.keys(options)) {
    if (key !== "limit" && key !== "catalog") {
      throw new Error(`Unknown option ${JSON.stringify(key)}. Allowed: limit, catalog.`);
    }
  }
  const limit = options.limit ?? 12;
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new RangeError("limit must be an integer from 1 to 100.");
  }

  if (query.placement !== undefined && refusedSet.has(assertPlacement(query.placement))) {
    return [];
  }
  if (query.targetWidth !== undefined) {
    if (typeof query.targetWidth !== "number" || !Number.isFinite(query.targetWidth)) {
      throw new RangeError("targetWidth must be a finite number.");
    }
    const rounded = Math.round(query.targetWidth);
    if (rounded < LIST_SPOT_SIZE.minWidth || rounded > LIST_SPOT_SIZE.maxWidth) {
      return [];
    }
  }

  const text = query.text === undefined ? "" : String(query.text).slice(0, 200);
  if (query.text !== undefined && typeof query.text !== "string") {
    throw new TypeError("text must be a string.");
  }
  const rawTokens = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const isNeg = (w) => /^(no|none|nothing|zero|0)$/.test(w);
  const isRes = (w) => /^(results|matches|found|items)$/.test(w);
  if (rawTokens.length <= 5 && rawTokens.some(isNeg) && rawTokens.some(isRes) && rawTokens.every((w) => isNeg(w) || isRes(w))) {
    return [];
  }

  const targetName = query.name !== undefined ? normalizeName(query.name) : null;
  const queryWords = [...wordsOf(text)];
  const candidates = listQuietInk({
    kind: "spot",
    includePlanned: Boolean(query.includePlanned),
    catalog: options.catalog,
  });

  const matches = [];
  for (const entry of candidates) {
    if (targetName && entry.name !== targetName) continue;
    let score = 0;
    const reasons = [];
    if (query.placement) {
      score += 1;
      reasons.push(`allowed on "${query.placement}"`);
    }
    if (targetName) {
      score += 10;
      reasons.push(`matches name "${entry.name}"`);
    }
    if (queryWords.length > 0) {
      const nameWords = wordsOf(entry.name);
      const titleWords = wordsOf(entry.title);
      const keywordWords = wordsOf(entry.keywords.join(" "));
      const descWords = wordsOf(entry.description);
      const hits = [];
      let wordScore = 0;
      for (const w of queryWords) {
        if (w === entry.name || nameWords.has(w)) {
          wordScore += 12;
          hits.push(w);
        } else if (entry.keywords.includes(w)) {
          wordScore += 8;
          hits.push(w);
        } else if (titleWords.has(w)) {
          wordScore += 6;
          hits.push(w);
        } else if (keywordWords.has(w)) {
          wordScore += 4;
          hits.push(w);
        } else if (descWords.has(w)) {
          wordScore += 2;
          hits.push(w);
        }
      }
      if (hits.length === 0) continue;
      score += wordScore;
      reasons.push(`matches ${hits.map((w) => `"${w}"`).join(", ")}`);
    } else if (!targetName) {
      score += 1;
      reasons.push("list-spot catalog entry");
    }
    matches.push(Object.freeze({ name: entry.name, id: entry.id, score, reasons: Object.freeze(reasons), entry }));
  }

  matches.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  return matches.slice(0, limit);
}

/**
 * Resolve a list spot asset reference with strict placement and token enforcement.
 */
export function selectListSpotAsset(
  nameOrId,
  { assetBase = "", placement, token = LIST_SPOT_TOKEN, targetWidth, catalog } = {}
) {
  if (placement !== undefined && !isListSpotPlacementAllowed(placement)) {
    throw new RangeError(
      `List spots are not allowed on "${placement}". Allowed surfaces: ${LIST_SPOT_ALLOWED_PLACEMENTS.join(", ")}.`
    );
  }
  const entry = getListSpot(nameOrId, { includePlanned: false, catalog });
  if (!entry) {
    throw new Error(`List spot ${JSON.stringify(nameOrId)} is not registered in quiet-ink catalog.json.`);
  }
  const size = listSpotSizeFor(entry, { token, targetWidth });
  const base = assetBase ? assetBase.replace(/\/+$/, "") + "/" : "";
  return Object.freeze({
    id: entry.id,
    name: entry.name,
    kind: "spot",
    token: size.token,
    src: `${base}${entry.src}`,
    width: size.width,
    height: size.height,
    viewBox: `0 0 ${entry.width} ${entry.height}`,
    alt: entry.alt || entry.title,
  });
}

function escAttr(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

/**
 * Render a zero-layout-shift CSS-mask <span> (follows currentColor) for a list spot.
 */
export function renderListSpotHtml(
  nameOrId,
  { assetBase = "", placement, token = LIST_SPOT_TOKEN, targetWidth, alt, decorative = false, className = "", catalog } = {}
) {
  const asset = selectListSpotAsset(nameOrId, { assetBase, placement, token, targetWidth, catalog });
  const cls = ["oi-list-spot", className].filter(Boolean).join(" ");
  const cssUrl = `url("${String(asset.src).replaceAll("\\", "\\\\").replaceAll('"', '\\"')}")`;
  const style = [
    "display:inline-block",
    `width:${asset.width}px`,
    `height:${asset.height}px`,
    "aspect-ratio:1/1",
    "flex-shrink:0",
    "background-color:currentColor",
    "forced-color-adjust:preserve-parent-color",
    "-webkit-print-color-adjust:exact",
    "print-color-adjust:exact",
    `-webkit-mask:${cssUrl} center/contain no-repeat`,
    `mask:${cssUrl} center/contain no-repeat`,
  ].join(";");
  const a11y = decorative ? 'aria-hidden="true"' : `role="img" aria-label="${escAttr(alt ?? asset.alt)}"`;
  return Object.freeze({
    ...asset,
    decorative: Boolean(decorative),
    html: `<span class="${escAttr(cls)}" data-size="${LIST_SPOT_TOKEN}" data-id="${escAttr(asset.id)}" ${a11y} style="${escAttr(style)}"></span>`,
  });
}

export function getQuietInkManifest({ catalog } = {}) {
  const cat = resolveCatalog(catalog);
  const counts = { page: 0, sheet: 0, spot: 0 };
  for (const name of Object.keys(cat)) {
    const k = cat[name]?.kind;
    if (k && Object.hasOwn(counts, k)) counts[k] += 1;
  }
  return Object.freeze({
    set: SET_NAME,
    version: recipeData.version,
    idPrefix: SET_ID_PREFIX,
    count: Object.keys(cat).length,
    counts: Object.freeze(counts),
    listSpotToken: LIST_SPOT_TOKEN,
    plannedListSpots: LIST_SPOT_VERBS.length,
  });
}
