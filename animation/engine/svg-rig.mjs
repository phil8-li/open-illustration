/**
 * Seam-safe SVG rigging builder for Open Illustration.
 *
 * Supports all three illustration families without duplicating static artwork:
 * - Command Space Ink (`style: "ink"`): splits the pristine static Potrace compound
 *   `<path fill-rule="evenodd">` using precomputed topological islands (`topology/<name>.json`),
 *   supports exact whole-island actors, seam-safe polygon cuts with optional stationary slot
 *   clipping (for cards sliding out of trays/folders), progressive brush-stroke reveal clips,
 *   and optional source-anchored extra marks in `currentColor`.
 * - Command Space Filled (`style: "filled"`): wraps existing `<g data-layer="...">` groups
 *   (and optional child paths by index) with exact SVG viewBox pivot frames.
 * - Interface Studies (`style: "study"`): wraps semantic UI layers inside the phone clip.
 *
 * Pivot architecture: every actor is nested in
 * `<g transform="translate(px,py)"><g data-mover="name"><g transform="translate(-px,-py)">`
 * so WAAPI transforms always pivot at exact SVG viewBox coordinates at any rendered size.
 */

const SVG_NS = "http://www.w3.org/2000/svg";

let nextUid = 1;
const textCache = new Map();
const jsonCache = new Map();

function el(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== undefined && v !== null) node.setAttribute(k, String(v));
  }
  return node;
}

export async function fetchTextCached(url) {
  if (!textCache.has(url)) {
    textCache.set(
      url,
      fetch(url).then((r) => {
        if (!r.ok) throw new Error(`Failed to fetch ${url}: ${r.status}`);
        return r.text();
      })
    );
  }
  return textCache.get(url);
}

export async function fetchJsonCached(url) {
  if (!jsonCache.has(url)) {
    jsonCache.set(
      url,
      fetch(url).then((r) => {
        if (!r.ok) throw new Error(`Failed to fetch ${url}: ${r.status}`);
        return r.json();
      })
    );
  }
  return jsonCache.get(url);
}

/** Wrap a content node in an exact viewBox-coordinate pivot hierarchy. */
export function wrapPivot(name, pivot, contentNodes) {
  const [px, py] = pivot ?? [0, 0];
  const outer = el("g", {
    "data-actor": name,
    transform: px || py ? `translate(${px}, ${py})` : undefined,
  });
  const mover = el("g", { "data-mover": name });
  mover.style.transformOrigin = "0px 0px";
  const inner = el("g", {
    transform: px || py ? `translate(${-px}, ${-py})` : undefined,
  });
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

/**
 * Build a rigged stage `<svg>` for a Command Space Ink illustration.
 * Returns `{ svg, actors: Map<name, moverEl>, extras: Map<name, el>, reveals: Map<name, rectEl> }`.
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
  const extraDefs = rig.extras ?? [];

  const claimedIslands = new Set();
  const maskedIslands = new Map(); // islandId -> array of exclude polygons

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

  // Helper to attach optional reveal clip-rect (e.g. pencil drawing a wavy stroke cleanly at full brush weight)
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

  // Ordered layer assembly: allow stories to place cuts/actors behind or in front of base (`layer: "back" | "front"`)
  const backLayer = el("g", { "data-layer-order": "back" });
  const midLayer = el("g", { "data-layer-order": "base" });
  const frontLayer = el("g", { "data-layer-order": "front" });
  midLayer.append(baseWrap.outer);

  // Helper to build optional rest-hidden continuation paths attached inside a cut/actor (e.g. card bottom behind slotClip)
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

  // Track each actor's inner container so child actors/cuts/extras can mount hierarchically via `parent: "<name>"`
  // (enabling real skeletal chains: torso -> head / upper-arm -> forearm -> hand -> prop with zero kinematic shear).
  const actorInners = new Map();
  actorInners.set("base", baseWrap.inner);
  const pendingMounts = []; // { mountNode, parent, layer }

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
    // Compute default pivot from union centroid if omitted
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
    pendingMounts.push({ mountNode, parent: a.parent ?? null, layer: a.layer ?? "front" });
  }

  // 4. Optional hand-inked extra story marks (L-09 source-anchored, rung 2 only)
  for (const ex of extraDefs) {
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
    if (ex.initialOpacity !== undefined) node.style.opacity = String(ex.initialOpacity);
    const wrapped = wrapPivot(ex.name, ex.pivot ?? [W / 2, H / 2], [node]);
    actors.set(ex.name, wrapped.mover);
    actorInners.set(ex.name, wrapped.inner);
    extras.set(ex.name, node);
    pendingMounts.push({ mountNode: wrapped.outer, parent: ex.parent ?? null, layer: ex.layer ?? "front" });
  }

  // Mount every actor either inside its declared skeletal parent (if present) or its z-layer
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
  return { svg, actors, extras, reveals, width: W, height: H };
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
  const rig = story.rig ?? {};
  const layerPivots = rig.layers ?? {};

  for (const g of [...svg.querySelectorAll(":scope > g[data-layer]")]) {
    const layerName = g.getAttribute("data-layer");
    const spec = layerPivots[layerName] ?? {};
    const pivot = spec.pivot ?? [200, 150];

    // Optional sub-path actors inside this layer (e.g. individual cards on the working plane)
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
      }
    }

    const wrapped = wrapPivot(layerName, pivot, []);
    svg.insertBefore(wrapped.outer, g);
    wrapped.inner.append(g);
    actors.set(layerName, wrapped.mover);
  }

  return { svg, actors, extras: new Map(), reveals: new Map(), width: 400, height: 300 };
}

/**
 * Build a rigged stage `<svg>` for an Interface Study (`banner-in-context.svg`).
 * Re-scopes internal clipPath IDs and groups the banner, accent bar, close mark,
 * and feed items cleanly inside the phone clip.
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
    }
  }

  return { svg, actors, extras: new Map(), reveals: new Map(), width: 1600, height: 900 };
}

export async function buildStage(story, opts) {
  if (story.style === "ink") return buildInkStage(story, opts);
  if (story.style === "filled") return buildFilledStage(story, opts);
  if (story.style === "study") return buildStudyStage(story, opts);
  throw new Error(`Unknown story style: ${story.style}`);
}
