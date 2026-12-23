/**
 * Builds the stage of a scene (a rigged `<svg>`) and lays it over the host's picture.
 *
 * - `ink`: splits the one compound path of the master into the islands of `topology/<name>.json`, then mounts whole
 *   islands, polygon cuts, hidden continuations and extra strokes as actors
 * - `filled`: wraps the existing `<g data-layer="...">` groups
 * - `study`: wraps the interface layers inside the phone clip
 *
 * Every actor is `<g translate(px,py)><g data-mover><g translate(-px,-py)>`, so it turns around an exact viewBox point
 * at any size. Occlusion uses luminance masks, so it works on any page colour.
 */

const SVG_NS = "http://www.w3.org/2000/svg";

let nextUid = 1;
const textCache = new Map();
const jsonCache = new Map();

function el(tag, attrs = {}, doc = document) {
  const node = doc.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== undefined && v !== null) node.setAttribute(k, String(v));
  }
  return node;
}

export async function fetchTextCached(url) {
  if (!textCache.has(url)) {
    const promise = Promise.resolve()
      .then(() => fetch(url))
      .then((r) => {
        if (!r.ok) throw new Error(`Failed to fetch ${url}: ${r.status}`);
        return r.text();
      })
      .catch((err) => {
        if (textCache.get(url) === promise) textCache.delete(url);
        throw err;
      });
    textCache.set(url, promise);
  }
  return textCache.get(url);
}

export async function fetchJsonCached(url) {
  if (!jsonCache.has(url)) {
    const promise = Promise.resolve()
      .then(() => fetch(url))
      .then((r) => {
        if (!r.ok) throw new Error(`Failed to fetch ${url}: ${r.status}`);
        return r.json();
      })
      .catch((err) => {
        if (jsonCache.get(url) === promise) jsonCache.delete(url);
        throw err;
      });
    jsonCache.set(url, promise);
  }
  return jsonCache.get(url);
}

/** Clear in-memory SVG text and topology JSON caches for clean teardown or testing. */
export function clearAssetCaches() {
  textCache.clear();
  jsonCache.clear();
}

/** Wrap content nodes in an exact viewBox-coordinate pivot hierarchy. */
export function wrapPivot(name, pivot, contentNodes, doc = document) {
  const [px, py] = pivot ?? [0, 0];
  const outer = el(
    "g",
    {
      "data-actor": name,
      transform: px || py ? `translate(${px}, ${py})` : undefined,
    },
    doc
  );
  const mover = el("g", { "data-mover": name }, doc);
  mover.style.transformOrigin = "0px 0px";
  const inner = el(
    "g",
    {
      transform: px || py ? `translate(${-px}, ${-py})` : undefined,
    },
    doc
  );
  for (const n of contentNodes) inner.append(n);
  mover.append(inner);
  outer.append(mover);
  return { outer, mover, inner };
}

function pointsAttr(polygon) {
  return polygon.map(([x, y]) => `${x},${y}`).join(" ");
}

function buildIslandPath(rawParts, island) {
  const d = island.subpaths.map((idx) => rawParts[idx]).join(" ");
  return el("path", {
    "data-island": island.id,
    "fill-rule": "evenodd",
    d,
  });
}

function subpathApproxBBox(d) {
  const nums = d.match(/-?\d*\.?\d+/g)?.map(Number) || [];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i + 1 < nums.length; i += 2) {
    const x = nums[i];
    const y = nums[i + 1];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return [minX, minY, maxX, maxY];
}

/* -------------------------------------------------------------------------- */
/* The stage on the page: laid over the host's picture, never instead of it   */
/* -------------------------------------------------------------------------- */

const cssOf = (node) => (typeof getComputedStyle === "function" ? getComputedStyle(node) : null);
const readStyle = ({ style }, name) => style.getPropertyValue?.(name) ?? style[name] ?? "";

function writeStyle({ style }, name, value, priority = "important") {
  if (style.setProperty) style.setProperty(name, value, priority);
  else style[name] = value;
}

/** Override one inline property. `ours()` is false after the host wrote it, and `undo()` keeps what the host wrote. */
function overrideStyle(node, name, value) {
  const priority = () => node.style.getPropertyPriority?.(name) ?? "important";
  const bare = !node.hasAttribute("style");
  const old = [readStyle(node, name), priority()];
  writeStyle(node, name, value);
  const ours = () => readStyle(node, name) === value && priority() === "important";
  const undo = () => {
    if (ours()) writeStyle(node, name, ...old);
    if (bare && !node.getAttribute("style")) node.removeAttribute("style");
  };
  return { ours, undo };
}

/** Every URL that decides which picture `art` shows. */
function sourceOf(art) {
  const nodes = [art, ...(art.querySelectorAll?.("use, img, image, source") ?? [])];
  const urls = nodes.map((node) => ["href", "xlink:href", "src", "srcset"].map((name) => node.getAttribute(name)));
  return `${readStyle(art, "mask-image")} ${urls}`;
}

/**
 * One stage on top of the host's picture, for one run. The picture keeps its parent, box, name and events, and gets
 * `opacity: 0`. The stage copies its place, colour and opacity, again when the host changes them. `onReplaced` runs
 * when the host removes the picture or gives it another URL.
 */
class StageOverlay {
  constructor(svg, slot, node, onReplaced) {
    // A caption beside the picture stays visible. The painted box of a `<picture>` is its `<img>`.
    const art = /^(svg|img|picture)$/i.test(node.tagName) ? node : node.querySelector?.("picture, img, svg") ?? node;
    const painted = (/^picture$/i.test(art.tagName) && art.querySelector("img")) || art;
    Object.assign(this, { svg, slot, art, painted, fit: this.fit.bind(this) });
    try {
      this.mount(node, onReplaced);
    } catch (err) {
      this.remove();
      throw err;
    }
  }

  mount(node, onReplaced) {
    const { svg, slot, art, painted } = this;
    // Host rules such as `.slot > svg` match the stage too.
    svg.style.cssText += (
      "position:absolute;right:auto;bottom:auto;margin:0;padding:0;border:0;box-sizing:border-box;min-width:0;min-height:0;max-width:none;" +
      "max-height:none;transform:none;translate:none;rotate:none;scale:none;transition:none;animation:none;pointer-events:none;"
    ).replaceAll(";", "!important;");
    const spot = () => JSON.stringify(painted.getBoundingClientRect?.());
    const before = spot();
    slot.insertBefore(svg, slot.firstChild);
    this.fit();
    // A rule such as `.slot > * + *` now styles the picture. As the last child, the stage changes no earlier sibling.
    if (spot() !== before) {
      slot.insertBefore(svg, null);
      this.place();
    }

    if (typeof ResizeObserver === "function") {
      this.sizes = new ResizeObserver(() => this.place());
      this.sizes.observe(slot);
      this.sizes.observe(painted);
    }
    if (typeof MutationObserver === "function") {
      const source = sourceOf(art);
      this.changes = new MutationObserver((changes) => {
        if (node.parentNode === slot && node.contains(painted) && sourceOf(art) === source) this.fit(changes);
        else onReplaced();
      });
      // Not the stage itself, so playback makes no records. No filter on the picture: a filter misses `xlink:href`.
      this.changes.observe(slot, { childList: true, attributes: true, attributeFilter: ["class", "style"] });
      this.changes.observe(node, { childList: true, subtree: true, attributes: true });
    }
    // A picture that follows the system theme loads another file without a change in the DOM.
    painted.addEventListener?.("load", this.fit);
  }

  fit(changes) {
    const { svg, slot, art } = this;
    // A class or another attribute can change the opacity that the host wants. Our own writes are `style` records.
    if (!this.hidden?.ours() || changes?.some?.(({ attributeName }) => attributeName !== "style")) {
      this.show();
      const css = cssOf(art);
      // A host transition would fade the picture out under the stage, and in again after it.
      if (/[1-9]/.test(css?.transitionDuration)) this.still = overrideStyle(art, "transition", "none");
      writeStyle(svg, "opacity", css?.opacity ?? "1");
      this.hidden = overrideStyle(art, "opacity", "0");
    }
    if (cssOf(slot)?.position === "static") {
      this.anchor?.undo();
      this.anchor = overrideStyle(slot, "position", "relative");
    }
    const own = cssOf(art)?.color;
    const ink = this.ink(own);
    writeStyle(svg, "color", ink);
    // A variable that is set on the picture itself does not reach the stage.
    if (ink.includes("(") && cssOf(svg).color !== own) writeStyle(svg, "color", own);
    this.place();
  }

  /** The colour of the drawing, as a value that follows the page wherever the host's own value does. */
  ink(own) {
    const { slot, art, painted } = this;
    if (/^img$/i.test(painted.tagName)) {
      const file = (painted.currentSrc || painted.getAttribute("src") || "").replace(/[?#].*/, "");
      const raster = /-\d+w(-dark)?\.(png|webp)$/.exec(file);
      if (raster) return raster[1] ? "#f4ecde" : "#262c28";
      if (file.endsWith(".svg")) return "#000";
    }
    const inline = readStyle(art, "color");
    if (own && inline.includes("(")) return inline;
    return !own || own === cssOf(slot).color ? "inherit" : own;
  }

  /** Cover the content box of the picture. Three probes give the origin and the axes of the slot, also of a turned one. */
  place() {
    const { svg, painted } = this;
    if (!svg.getBoundingClientRect) return;
    const put = (...px) => ["left", "top", "width", "height"].forEach((name, i) => writeStyle(svg, name, `${px[i]}px`));
    const middle = (node) => {
      const { left, top, width, height } = node.getBoundingClientRect();
      return [left + width / 2, top + height / 2, width, height];
    };
    const probe = (left, top) => (put(left, top, 0, 0), middle(svg));
    const [ox, oy] = probe(0, 0);
    const [x, y, w, h] = middle(painted);
    // To the left and up, where a probe gives a slot that scrolls no scrollbar.
    const [[ux, uy], [vx, vy]] = [probe(-1e3, 0), probe(0, -1e3)].map(([x, y]) => [(ox - x) / 1e3, (oy - y) / 1e3]);
    const area = ux * vy - uy * vx;
    if (!area) return;
    const css = cssOf(painted) ?? {};
    const edge = (side) => (parseFloat(css[`padding${side}`]) || 0) + (parseFloat(css[`border${side}Width`]) || 0);
    const [left, right, top, bottom] = ["Left", "Right", "Top", "Bottom"].map(edge);
    const outer = (size, edges, seen) => parseFloat(css[size]) + (css.boxSizing === "border-box" ? 0 : edges) || seen;
    const wide = outer("width", left + right, w / ux);
    const high = outer("height", top + bottom, h / vy);
    // The picture can have a scale of its own, which its padding and border have too.
    const sx = w / (Math.abs(ux) * wide + Math.abs(vx) * high);
    const sy = h / (Math.abs(uy) * wide + Math.abs(vy) * high);
    const [dx, dy] = [x - ox, y - oy];
    const place = [(dx * vy - dy * vx) / area + (left - wide / 2) * sx, (dy * ux - dx * uy) / area + (top - high / 2) * sy];
    put(...place, Math.max(0, (wide - left - right) * sx), Math.max(0, (high - top - bottom) * sy));
  }

  show() {
    this.hidden?.undo();
    // The read applies the opacity before the host's transition is back. It is empty when the picture left the page.
    if (this.still) void cssOf(this.art).opacity;
    this.still?.undo();
    this.still = null;
  }

  remove() {
    const { svg, painted } = this;
    this.sizes?.disconnect();
    this.changes?.disconnect();
    painted.removeEventListener?.("load", this.fit);
    const parent = svg.parentNode;
    if (svg.remove) svg.remove();
    else parent?.replaceChildren(...[...parent.children].filter((node) => node !== svg));
    this.show();
    this.anchor?.undo();
  }
}

/** `IllustrationRun` calls `layOver`, so the code that touches the page loads with the rig. */
function finishStage(stage) {
  stage.layOver = (...args) => new StageOverlay(stage.svg, ...args);
  return stage;
}

/* -------------------------------------------------------------------------- */
/* Shared theme-neutral SVG occlusion & rig helpers                           */
/* -------------------------------------------------------------------------- */

/** Create a stage-scoped `userSpaceOnUse` luminance mask (`#ffffff` reveal, `#000000` conceal). */
export function createUserSpaceMask(stage, name = "occ") {
  const doc = stage.svg?.ownerDocument;
  const defs = stage.defs ?? stage.svg?.querySelector?.("defs");
  if (!doc || !defs) return null;

  const id = `${stage.uid || `rig${++nextUid}`}-m-${name}-${++nextUid}`;
  const mask = el(
    "mask",
    {
      id,
      maskUnits: "userSpaceOnUse",
      x: 0,
      y: 0,
      width: stage.width,
      height: stage.height,
    },
    doc
  );
  mask.append(el("rect", { x: 0, y: 0, width: stage.width, height: stage.height, fill: "#ffffff" }, doc));
  defs.append(mask);
  return { id, mask, doc };
}

/**
 * Mount a theme-neutral static or moving occlusion mask on one or more target layers/actors.
 * Targets accept `{ layer: "base" | "back" | "front" }` or `{ actor: "<name>", scope?: "outer" | "art" }`.
 * Returns `{ id, mover, poly }` (or `null` safely in Node dry-runs).
 */
export function mountOccluder(stage, { name = "occ", targets = [], pivot = [0, 0], polygon = [] } = {}) {
  const created = createUserSpaceMask(stage, name);
  if (!created) return null;
  const { id, mask, doc } = created;

  const poly = el("polygon", { points: pointsAttr(polygon), fill: "#000000" }, doc);
  let mover = null;
  if (pivot) {
    const wrapped = wrapPivot(`${name}-hole`, pivot, [poly], doc);
    mask.append(wrapped.outer);
    mover = wrapped.mover;
  } else {
    mask.append(poly);
  }

  for (const t of targets) {
    if (t.layer) {
      const layerEl = stage.layers?.[t.layer] ?? stage.svg.querySelector(`[data-layer-order="${t.layer}"]`);
      if (layerEl) {
        if (layerEl.hasAttribute("mask") && layerEl.parentNode) {
          const holder = el("g", { mask: `url(#${id})` }, doc);
          layerEl.parentNode.insertBefore(holder, layerEl);
          holder.append(layerEl);
        } else {
          layerEl.setAttribute("mask", `url(#${id})`);
        }
      }
      continue;
    }
    if (t.actor) {
      const frame = stage.frames?.get?.(t.actor);
      if (t.scope === "art" && frame?.inner) {
        const ownNodes = [...frame.inner.children].filter(
          (node) => !node.hasAttribute?.("data-actor") && !node.querySelector?.(":scope > [data-actor]")
        );
        if (ownNodes.length) {
          const holder = el("g", { mask: `url(#${id})` }, doc);
          frame.inner.insertBefore(holder, ownNodes[0]);
          for (const node of ownNodes) holder.append(node);
        }
        continue;
      }
      const targetNode = frame?.mount ?? stage.actors?.get?.(t.actor)?.parentElement;
      if (targetNode?.parentNode) {
        const holder = el("g", { mask: `url(#${id})` }, doc);
        targetNode.parentNode.insertBefore(holder, targetNode);
        holder.append(targetNode);
      }
    }
  }

  return { id, mover, poly };
}

/** Mask strictly an actor's own artwork without masking its skeletal children. */
export function mountSelfArtMask(stage, actorName, { name = `${actorName}-art`, pivot = null, polygon = [] } = {}) {
  return mountOccluder(stage, {
    name,
    targets: [{ actor: actorName, scope: "art" }],
    pivot,
    polygon,
  });
}

/** Attach a dynamic polygon clip wrapper around an actor's mount node. */
export function mountDynamicClip(stage, actorName, { name = `${actorName}-clip`, polygon = [] } = {}) {
  const doc = stage.svg?.ownerDocument;
  const defs = stage.defs ?? stage.svg?.querySelector?.("defs");
  const frame = stage.frames?.get?.(actorName);
  const target = frame?.mount ?? stage.actors?.get?.(actorName)?.parentElement;
  if (!doc || !defs || !target?.parentNode) return null;

  const id = `${stage.uid || `rig${++nextUid}`}-dc-${name}-${++nextUid}`;
  const clip = el("clipPath", { id }, doc);
  const poly = el("polygon", { points: pointsAttr(polygon) }, doc);
  clip.append(poly);
  defs.append(clip);

  const holder = el("g", { "clip-path": `url(#${id})` }, doc);
  target.parentNode.insertBefore(holder, target);
  holder.append(target);
  return { id, poly, holder };
}

/**
 * Safely extract an interior even-odd hole subpath (e.g., a bell clapper) from an island path
 * into a theme-neutral moving mask in actor-local space. Never guesses a fallback subpath index
 * if the expected bounding box does not match — leaves the static shell intact instead.
 */
export function extractIslandHole(stage, { actor, island, expectedBounds, minSize = [20, 20], pivot, name = "hole" } = {}) {
  const doc = stage.svg?.ownerDocument;
  const defs = stage.defs ?? stage.svg?.querySelector?.("defs");
  const frame = stage.frames?.get?.(actor);
  const actorInner = frame?.inner ?? stage.actors?.get?.(actor)?.firstElementChild;
  const targetPath = actorInner?.querySelector?.(`path[data-island="${island}"]`);
  if (!doc || !defs || !targetPath || !expectedBounds) return null;

  const fullD = targetPath.getAttribute("d") || "";
  const parts = fullD.trim().split(/(?=M\s)/).map((s) => s.trim()).filter(Boolean);
  if (parts.length < 2) return null;

  const [bx0, by0, bx1, by1] = expectedBounds;
  const [minW, minH] = minSize;
  const idx = parts.findIndex((p) => {
    const [x0, y0, x1, y1] = subpathApproxBBox(p);
    return x0 >= bx0 && x1 <= bx1 && y0 >= by0 && y1 <= by1 && x1 - x0 >= minW && y1 - y0 >= minH;
  });
  if (idx < 0) return null;

  const holeD = parts[idx];
  const shellD = parts.filter((_, i) => i !== idx).join(" ");
  const created = createUserSpaceMask(stage, `${actor}-${name}`);
  if (!created) return null;

  const holePath = el("path", { d: holeD, fill: "#000000" }, doc);
  const wrapped = wrapPivot(`${actor}-${name}`, pivot ?? [0, 0], [holePath], doc);
  created.mask.append(wrapped.outer);

  targetPath.setAttribute("d", shellD);
  targetPath.setAttribute("mask", `url(#${created.id})`);
  return wrapped.mover;
}

/**
 * Preflight structural rig validator for Command Space Ink stories.
 * Returns `{ valid, errors }` checking duplicate actor names, invalid island IDs,
 * missing parents, and cyclic parent graphs.
 */
export function validateRig(story, topology) {
  const errors = [];
  const rig = story.rig ?? {};
  const validIslands = new Set((topology?.islands ?? []).map((i) => i.id));
  const names = new Set(["base"]);
  const parentOf = new Map();

  const register = (kind, item) => {
    if (!item?.name || typeof item.name !== "string") {
      errors.push(`${story.key}: ${kind} missing valid name`);
      return;
    }
    if (names.has(item.name)) {
      errors.push(`${story.key}: duplicate actor name "${item.name}"`);
    }
    names.add(item.name);
    if (item.parent) parentOf.set(item.name, item.parent);
  };

  for (const a of rig.actors ?? []) {
    register("actor", a);
    for (const id of a.islands ?? []) {
      if (!validIslands.has(id)) errors.push(`${story.key}: actor "${a.name}" invalid island ${id}`);
    }
  }
  for (const c of rig.cuts ?? []) {
    register("cut", c);
    if (c.fromIsland != null && !validIslands.has(c.fromIsland)) {
      errors.push(`${story.key}: cut "${c.name}" invalid fromIsland ${c.fromIsland}`);
    }
    for (const id of c.includeIslands ?? []) {
      if (!validIslands.has(id)) errors.push(`${story.key}: cut "${c.name}" invalid includeIsland ${id}`);
    }
  }
  for (const cn of rig.continuations ?? []) register("continuation", cn);
  for (const ex of rig.extras ?? []) register("extra", ex);

  for (const [child, parent] of parentOf.entries()) {
    if (!names.has(parent)) {
      errors.push(`${story.key}: actor "${child}" references missing parent "${parent}"`);
      continue;
    }
    const seen = new Set([child]);
    let cur = parent;
    while (cur) {
      if (seen.has(cur)) {
        errors.push(`${story.key}: cyclic parent chain involving "${child}"`);
        break;
      }
      seen.add(cur);
      cur = parentOf.get(cur);
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Build a rigged stage `<svg>` for a Command Space Ink illustration.
 * Returns `{ svg, defs, uid, actors, extras, reveals, frames, layers, width, height, layOver }`.
 */
export async function buildInkStage(story, { baseUrl = "." } = {}) {
  const cleanBase = baseUrl.replace(/\/$/, "");
  const [svgText, topology] = await Promise.all([
    fetchTextCached(`${cleanBase}/styles/command-space-ink/${story.src}`),
    fetchJsonCached(`${cleanBase}/styles/command-space-ink/animation/topology/${story.name}.json`),
  ]);

  const dMatch = svgText.match(/\bd="([^"]+)"/);
  if (!dMatch) throw new Error(`Invalid ink SVG for ${story.name}`);
  const rawParts = dMatch[1].trim().split(/(?=M\s)/).map((s) => s.trim()).filter(Boolean);
  const byId = new Map(topology.islands.map((isl) => [isl.id, isl]));

  const uid = `rig${nextUid++}`;
  const W = topology.width;
  const H = topology.height;
  const svg = el("svg", {
    xmlns: SVG_NS,
    viewBox: `0 0 ${W} ${H}`,
    "aria-hidden": "true",
    "data-rig-story": story.name,
  });
  const defs = el("defs");
  svg.append(defs);

  const root = el("g", { fill: "currentColor" });
  svg.append(root);

  const rig = story.rig ?? {};
  const actorDefs = rig.actors ?? [];
  const cutDefs = rig.cuts ?? [];
  const continuationDefs = rig.continuations ?? [];
  const extraDefs = rig.extras ?? [];

  const claimedIslands = new Set();
  const maskedIslands = new Map();

  for (const a of actorDefs) {
    for (const id of a.islands ?? []) claimedIslands.add(id);
  }
  for (const c of cutDefs) {
    for (const id of c.includeIslands ?? []) claimedIslands.add(id);
    if (c.maskOutFromBase !== false && c.fromIsland != null) {
      if (!maskedIslands.has(c.fromIsland)) maskedIslands.set(c.fromIsland, []);
      maskedIslands.get(c.fromIsland).push(c.baseExcludePolygon ?? c.polygon);
    }
  }

  const actors = new Map();
  const reveals = new Map();
  const extras = new Map();
  const frames = new Map();

  function attachReveal(targetNode, revealSpec) {
    if (!revealSpec) return targetNode;
    const clipId = `${uid}-rev-${revealSpec.name}`;
    const clip = el("clipPath", { id: clipId });
    const [x, y, w, h] = revealSpec.rect ?? [0, 0, W, H];
    const rect = el("rect", {
      x,
      y,
      width: w,
      height: h,
      transform: revealSpec.angle ? `rotate(${revealSpec.angle} ${x} ${y})` : undefined,
    });
    clip.append(rect);
    defs.append(clip);
    const holder = el("g", { "clip-path": `url(#${clipId})` });
    holder.append(targetNode);
    reveals.set(revealSpec.name, rect);
    return holder;
  }

  // 1. Residual static base layer (every unclaimed island, with carved cut polygons cleanly masked out)
  const basePaths = [];
  for (const isl of topology.islands) {
    if (claimedIslands.has(isl.id)) continue;
    const p = buildIslandPath(rawParts, isl);
    if (maskedIslands.has(isl.id)) {
      const maskId = `${uid}-mask-isl-${isl.id}`;
      const mask = el("mask", {
        id: maskId,
        maskUnits: "userSpaceOnUse",
        x: 0,
        y: 0,
        width: W,
        height: H,
      });
      mask.append(el("rect", { x: 0, y: 0, width: W, height: H, fill: "#ffffff" }));
      for (const poly of maskedIslands.get(isl.id)) {
        mask.append(el("polygon", { points: pointsAttr(poly), fill: "#000000" }));
      }
      defs.append(mask);
      p.setAttribute("mask", `url(#${maskId})`);
    }
    basePaths.push(p);
  }
  const basePivot = rig.basePivot ?? [W / 2, H / 2];
  const baseWrap = wrapPivot("base", basePivot, basePaths);
  actors.set("base", baseWrap.mover);
  frames.set("base", {
    name: "base",
    pivot: basePivot,
    parent: null,
    ...baseWrap,
    mount: baseWrap.outer,
  });

  const backLayer = el("g", { "data-layer-order": "back" });
  const midLayer = el("g", { "data-layer-order": "base" });
  const frontLayer = el("g", { "data-layer-order": "front" });
  midLayer.append(baseWrap.outer);

  function buildAttachPaths(attachDefs) {
    const nodes = [];
    for (const ap of attachDefs ?? []) {
      const node =
        ap.tag === "rect"
          ? el("rect", {
              x: ap.x,
              y: ap.y,
              width: ap.width,
              height: ap.height,
              rx: ap.rx,
              fill: ap.fill ?? "currentColor",
              stroke: ap.stroke,
              "stroke-width": ap.strokeWidth,
            })
          : el("path", {
              d: ap.d,
              fill: ap.fill ?? "none",
              stroke: ap.stroke ?? "currentColor",
              "stroke-width": ap.strokeWidth ?? 16,
              "stroke-linecap": ap.strokeLinecap ?? "round",
              "stroke-linejoin": ap.strokeLinejoin ?? "round",
            });
      nodes.push(node);
    }
    return nodes;
  }

  const actorInners = new Map();
  actorInners.set("base", baseWrap.inner);
  const pendingMounts = [];

  // 2. Cut actors (carved cleanly from a touching island, plus optional bundled whole islands + stationary slot clip)
  for (const c of cutDefs) {
    const content = [];
    if (c.fromIsland != null && byId.has(c.fromIsland)) {
      const clipId = `${uid}-cut-${c.name}`;
      const clip = el("clipPath", { id: clipId });
      clip.append(el("polygon", { points: pointsAttr(c.polygon) }));
      defs.append(clip);
      const cutGroup = el("g", { "clip-path": `url(#${clipId})` });
      cutGroup.append(buildIslandPath(rawParts, byId.get(c.fromIsland)));
      content.push(cutGroup);
    }
    for (const id of c.includeIslands ?? []) {
      if (byId.has(id)) content.push(buildIslandPath(rawParts, byId.get(id)));
    }
    for (const n of buildAttachPaths(c.attachPaths)) content.push(n);
    const pivot = c.pivot ?? [W / 2, H / 2];
    const wrapped = wrapPivot(c.name, pivot, content);
    actors.set(c.name, wrapped.mover);
    actorInners.set(c.name, wrapped.inner);

    let mountNode = wrapped.outer;
    if (c.reveal) mountNode = attachReveal(mountNode, { ...c.reveal, name: c.reveal.name ?? c.name });
    if (c.slotClip) {
      const slotId = `${uid}-slot-${c.name}`;
      const slot = el("clipPath", { id: slotId });
      slot.append(el("polygon", { points: pointsAttr(c.slotClip) }));
      defs.append(slot);
      const slotHolder = el("g", { "clip-path": `url(#${slotId})` });
      slotHolder.append(mountNode);
      mountNode = slotHolder;
    }
    frames.set(c.name, { name: c.name, pivot, parent: c.parent ?? null, ...wrapped, mount: mountNode });
    pendingMounts.push({ mountNode, parent: c.parent ?? null, layer: c.layer ?? "front" });
  }

  // 3. Whole-island actors
  for (const a of actorDefs) {
    const content = [];
    for (const id of a.islands ?? []) {
      if (byId.has(id)) content.push(buildIslandPath(rawParts, byId.get(id)));
    }
    for (const n of buildAttachPaths(a.attachPaths)) content.push(n);
    if (!content.length) continue;
    let pivot = a.pivot;
    if (!pivot) {
      let sx = 0;
      let sy = 0;
      let sw = 0;
      for (const id of a.islands) {
        const isl = byId.get(id);
        if (!isl) continue;
        sx += isl.centroid[0] * isl.inkArea;
        sy += isl.centroid[1] * isl.inkArea;
        sw += isl.inkArea;
      }
      pivot = sw > 0 ? [Math.round(sx / sw), Math.round(sy / sw)] : [W / 2, H / 2];
    }
    const wrapped = wrapPivot(a.name, pivot, content);
    actors.set(a.name, wrapped.mover);
    actorInners.set(a.name, wrapped.inner);
    let mountNode = wrapped.outer;
    if (a.reveal) mountNode = attachReveal(mountNode, { ...a.reveal, name: a.reveal.name ?? a.name });
    if (a.slotClip) {
      const slotId = `${uid}-aslot-${a.name}`;
      const slot = el("clipPath", { id: slotId });
      slot.append(el("polygon", { points: pointsAttr(a.slotClip) }));
      defs.append(slot);
      const slotHolder = el("g", { "clip-path": `url(#${slotId})` });
      slotHolder.append(mountNode);
      mountNode = slotHolder;
    }
    frames.set(a.name, { name: a.name, pivot, parent: a.parent ?? null, ...wrapped, mount: mountNode });
    pendingMounts.push({ mountNode, parent: a.parent ?? null, layer: a.layer ?? "front" });
  }

  // 4. Rung-1 structural continuations & optional Rung-2 visible extra marks
  const mountStrokeItem = (ex, isContinuation) => {
    const node =
      ex.tag === "circle"
        ? el("circle", {
            cx: ex.cx,
            cy: ex.cy,
            r: ex.r,
            fill: ex.fill ?? "currentColor",
            stroke: ex.stroke,
            "stroke-width": ex.strokeWidth,
          })
        : el("path", {
            d: ex.d,
            fill: ex.fill ?? "none",
            stroke: ex.stroke ?? "currentColor",
            "stroke-width": ex.strokeWidth ?? 16,
            "stroke-linecap": ex.strokeLinecap ?? "round",
            "stroke-linejoin": ex.strokeLinejoin ?? "round",
          });
    if (isContinuation) node.setAttribute("data-continuation", "true");
    if (ex.initialOpacity !== undefined) node.style.opacity = String(ex.initialOpacity);
    const pivot = ex.pivot ?? [W / 2, H / 2];
    const wrapped = wrapPivot(ex.name, pivot, [node]);
    actors.set(ex.name, wrapped.mover);
    actorInners.set(ex.name, wrapped.inner);
    extras.set(ex.name, node);
    frames.set(ex.name, { name: ex.name, pivot, parent: ex.parent ?? null, ...wrapped, mount: wrapped.outer });
    pendingMounts.push({ mountNode: wrapped.outer, parent: ex.parent ?? null, layer: ex.layer ?? "front" });
  };

  for (const cn of continuationDefs) mountStrokeItem(cn, true);
  for (const ex of extraDefs) mountStrokeItem(ex, false);

  for (const m of pendingMounts) {
    const parentEl = m.parent && actorInners.get(m.parent);
    if (parentEl) {
      if (m.layer === "back" && parentEl.firstChild) {
        parentEl.insertBefore(m.mountNode, parentEl.firstChild);
      } else {
        parentEl.append(m.mountNode);
      }
    } else {
      (m.layer === "back" ? backLayer : frontLayer).append(m.mountNode);
    }
  }

  root.append(backLayer, midLayer, frontLayer);
  return finishStage({
    svg,
    defs,
    uid,
    actors,
    extras,
    reveals,
    frames,
    layers: { back: backLayer, base: midLayer, front: frontLayer },
    width: W,
    height: H,
  });
}

/**
 * Build a rigged stage `<svg>` for a Command Space Filled illustration (`archive/<name>.svg`).
 * Preserves CSS theme variables (`--workspace-theme-color`) and wraps `<g data-layer="...">`
 * (plus optional child path sub-actors) with exact pivot frames.
 */
export async function buildFilledStage(story, { baseUrl = "." } = {}) {
  const cleanBase = baseUrl.replace(/\/$/, "");
  const svgText = await fetchTextCached(`${cleanBase}/styles/command-space-filled/${story.src}`);
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgText, "image/svg+xml");
  const parsed = doc.documentElement;
  const svg = document.importNode(parsed, true);
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("data-rig-story", story.name);

  const actors = new Map();
  const frames = new Map();
  const rig = story.rig ?? {};
  const layerPivots = rig.layers ?? {};

  for (const g of [...svg.querySelectorAll(":scope > g[data-layer]")]) {
    const layerName = g.getAttribute("data-layer");
    const spec = layerPivots[layerName] ?? {};
    const pivot = spec.pivot ?? [200, 150];

    if (spec.subActors) {
      const children = [...g.children];
      for (const sub of spec.subActors) {
        const picked = sub.indices.map((i) => children[i]).filter(Boolean);
        if (!picked.length) continue;
        const anchor = picked[0];
        const wrapped = wrapPivot(sub.name, sub.pivot ?? pivot, []);
        g.insertBefore(wrapped.outer, anchor);
        for (const node of picked) wrapped.inner.append(node);
        actors.set(sub.name, wrapped.mover);
        frames.set(sub.name, { name: sub.name, pivot: sub.pivot ?? pivot, parent: layerName, ...wrapped, mount: wrapped.outer });
      }
    }

    const wrapped = wrapPivot(layerName, pivot, []);
    svg.insertBefore(wrapped.outer, g);
    wrapped.inner.append(g);
    actors.set(layerName, wrapped.mover);
    frames.set(layerName, { name: layerName, pivot, parent: null, ...wrapped, mount: wrapped.outer });
  }

  return finishStage({ svg, defs: svg.querySelector("defs"), uid: `filled${nextUid++}`, actors, extras: new Map(), reveals: new Map(), frames, layers: {}, width: 400, height: 300 });
}

/**
 * Build a rigged stage `<svg>` for an Interface Study (`banner-in-context.svg`).
 * Re-scopes internal clipPath IDs and groups semantic UI layers cleanly inside the phone clip.
 */
export async function buildStudyStage(story, { baseUrl = "." } = {}) {
  const cleanBase = baseUrl.replace(/\/$/, "");
  const svgText = await fetchTextCached(`${cleanBase}/styles/interface-studies/${story.src}`);
  const uid = `study${nextUid++}`;
  const scoped = svgText
    .replaceAll('id="phone"', `id="${uid}-phone"`)
    .replaceAll('url(#phone)', `url(#${uid}-phone)`);

  const parser = new DOMParser();
  const doc = parser.parseFromString(scoped, "image/svg+xml");
  const svg = document.importNode(doc.documentElement, true);
  svg.removeAttribute("width");
  svg.removeAttribute("height");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("data-rig-story", story.name);

  const actors = new Map();
  const frames = new Map();
  const clipGroup = svg.querySelector(`[clip-path="url(#${uid}-phone)"]`);
  const rig = story.rig ?? {};
  if (clipGroup && rig.groups) {
    const kids = [...clipGroup.children];
    for (const grp of rig.groups) {
      const picked = grp.indices.map((i) => kids[i]).filter(Boolean);
      if (!picked.length) continue;
      const anchor = picked[0];
      const wrapped = wrapPivot(grp.name, grp.pivot ?? [800, 450], []);
      clipGroup.insertBefore(wrapped.outer, anchor);
      for (const node of picked) wrapped.inner.append(node);
      actors.set(grp.name, wrapped.mover);
      frames.set(grp.name, { name: grp.name, pivot: grp.pivot ?? [800, 450], parent: null, ...wrapped, mount: wrapped.outer });
    }
  }

  return finishStage({ svg, defs: svg.querySelector("defs"), uid, actors, extras: new Map(), reveals: new Map(), frames, layers: {}, width: 1600, height: 900 });
}

export async function buildStage(story, opts) {
  if (story.style === "ink") return buildInkStage(story, opts);
  if (story.style === "filled") return buildFilledStage(story, opts);
  if (story.style === "study") return buildStudyStage(story, opts);
  throw new Error(`Unknown story style: ${story.style}`);
}
