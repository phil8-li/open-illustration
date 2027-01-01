import { announce } from "./family-motion.js";

// Opening a tile loads the same stage as the Ink gallery.
export function initQuiet(kit) {
  const {
    $, NS, GROUNDS, FAILED, reduce, saves, whyStill, onScreen, slide, say, label,
    quietSection, stage, getStage,
  } = kit;
  let dialog, quietShown = null;
  let quietStageMount = null;
  let quietStageTimer = 0;

  function stopQuietStage() {
    clearTimeout(quietStageTimer);
    quietStageTimer = 0;
    if (quietStageMount) {
      quietStageMount.detach();
      quietStageMount = null;
    }
  }

  function togglePlay() {
    if (quietStageMount) {
      quietStageMount.exit();
      quietStageMount = null;
      dialog.setPlaying(false);
    } else if (quietShown) {
      void playQuietStage(quietShown);
    }
  }

  const quietFilter = $("#quiet-filter");
  const quietSurface = $("#quiet-surface");
  const quietWaveBtn = $("#quiet-wave");
  const quietSpotsWrap = $("#quiet-spots-wrap");
  const quietTiles = [...quietSection.querySelectorAll("button[data-quiet]")];
  const quietVisualTiles = quietTiles.filter((t) => t.dataset.kind !== "spot");
  const quietSvgCache = new Map();
  const quietMotionCache = new Map();
  const quietLive = new Map(); // tile -> { mount, timer }
  let interruptibleMod;

  const getInterruptible = () =>
    (interruptibleMod ??= import("../animation/engine/interruptible.mjs").catch((err) => {
      interruptibleMod = undefined;
      throw err;
    }));

  async function readQuietSvg(url) {
    if (quietSvgCache.has(url)) return quietSvgCache.get(url);
    const res = await fetch(url);
    const text = res.ok ? await res.text() : "";
    if (!/^\s*<svg\b[\s\S]*<\/svg>\s*$/.test(text)) throw new Error(`Not a drawing: ${url}`);
    quietSvgCache.set(url, text);
    return text;
  }

  async function readQuietMotion(url) {
    if (quietMotionCache.has(url)) return quietMotionCache.get(url);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`motion: ${res.status}`);
    const data = await res.json();
    quietMotionCache.set(url, data);
    return data;
  }

  function makeQuietSvg(url, isSpot) {
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", isSpot ? "0 0 1086 1086" : "0 0 1448 1086");
    svg.setAttribute("aria-hidden", "true");
    const g = document.createElementNS(NS, "g");
    g.setAttribute("fill", "currentColor");
    const use = document.createElementNS(NS, "use");
    use.setAttribute("href", `${url}#ink`);
    g.append(use);
    svg.append(g);
    return svg;
  }

  function hydrateQuietArt(slot) {
    if (!slot || slot.firstElementChild || !slot.dataset.svg) return;
    const isSpot = slot.classList.contains("q-spot-art");
    slot.append(makeQuietSvg(slot.dataset.svg, isSpot));
  }

  function stopQuietTile(tile, { exit = false } = {}) {
    const active = quietLive.get(tile);
    if (!active) return;
    clearTimeout(active.timer);
    quietLive.delete(tile);
    if (exit) active.mount?.exit();
    else active.mount?.detach();
  }

  async function playQuietTile(tile) {
    if (whyStill() || !tile.dataset.motion) return null;
    const art = tile.querySelector(".q-art");
    hydrateQuietArt(art);
    const svg = art?.querySelector("svg");
    const base = svg?.firstElementChild;
    if (!svg || !base) return null;
    stopQuietTile(tile);
    // A leave or a second press can cancel the tile before its story arrives.
    const pending = {};
    quietLive.set(tile, pending);
    try {
      const [{ createInterruptibleStory }, motion] = await Promise.all([
        getInterruptible(),
        readQuietMotion(tile.dataset.motion),
      ]);
      if (quietLive.get(tile) !== pending || !svg.isConnected || stage.open || whyStill()) return null;
      const opts = { reducedMotion: reduce.matches };
      if (tile.dataset.exclusive) opts.exclusiveGroup = tile.dataset.exclusive;
      const story = createInterruptibleStory(motion, opts);
      const mount = story.mount(svg, base);
      const timer = setTimeout(() => {
        if (quietLive.get(tile)?.mount === mount) {
          quietLive.delete(tile);
          mount.detach();
        }
      }, motion.durationMs + 250);
      quietLive.set(tile, { mount, timer });
      return { mount, durationMs: motion.durationMs };
    } catch (err) {
      console.warn("[open-illustration] Quiet Ink motion did not load:", err);
      return null;
    } finally {
      if (quietLive.get(tile) === pending) quietLive.delete(tile);
    }
  }

  async function playQuietStage(tile) {
    if (whyStill() || !tile?.dataset.motion) return;
    stopQuietStage();
    const svg = dialog.demoSlot.querySelector("svg");
    const base = svg?.firstElementChild;
    if (!svg || !base) return;
    try {
      const [{ createInterruptibleStory }, motion] = await Promise.all([
        getInterruptible(),
        readQuietMotion(tile.dataset.motion),
      ]);
      if (!dialog.active || quietShown !== tile || !stage.open || dialog.closing) return;
      const story = createInterruptibleStory(motion, { reducedMotion: reduce.matches });
      quietStageMount = story.mount(svg, base);
      dialog.setPlaying(true);
      quietStageTimer = setTimeout(() => {
        if (quietStageMount) {
          quietStageMount.detach();
          quietStageMount = null;
          dialog.setPlaying(false);
        }
      }, motion.durationMs + 250);
    } catch {
      say(dialog.status, FAILED, true);
      dialog.setPlaying(false);
    }
  }

  async function chooseQuiet(tile, way = 1) {
    dialog ??= await getStage(tile);
    if (!dialog) return;
    const { demoSlot, playButton, scrub, time, status, travel, lift } = dialog;
    const current = dialog.request();
    const { quiet: name, kind, title, about, size, svg: svgUrl, motion: motionUrl } = tile.dataset;
    let text;
    try { text = await readQuietSvg(svgUrl); } catch {
      if (!current()) return;
      say(status, `${title} did not load. Choose it again to retry`, true);
      return;
    }
    if (!current()) return;
    endQuietWave();
    for (const active of [...quietLive.keys()]) stopQuietTile(active);
    const opened = stage.open;
    const changed = !dialog.active || quietShown !== tile;
    const ghost = opened && changed && demoSlot.cloneNode(true);
    dialog.activate();
    quietShown = tile;
    stopQuietStage();
    stage.dataset.set = "quiet";
    stage.dataset.surface = quietSection.dataset.surface;
    stage.dataset.scheme = quietSection.dataset.scheme;
    const isSpot = kind === "spot";
    demoSlot.replaceChildren(makeQuietSvg(svgUrl, isSpot));
    demoSlot.removeAttribute("data-micro");
    demoSlot.toggleAttribute("data-spot", isSpot);
    $("#stage-note").textContent = "Drawn for 40px · still list spot";
    $("#stage-note").hidden = !isSpot;
    demoSlot.setAttribute("aria-label", about || title);
    $("#scene-source").textContent = text;
    $("#stage-title").textContent = title;
    $("#demo-react").querySelector("[data-copy-label]").textContent = "Copy HTML";
    $("#demo-react").dataset.copy = isSpot
      ? `<span class="oi-list-spot" data-size="list-spot" role="img" aria-label="${title}" style="display:inline-block;width:40px;height:40px;background-color:currentColor;-webkit-mask:url(&quot;/quiet-ink/spot/${name}.svg&quot;) center/contain no-repeat;mask:url(&quot;/quiet-ink/spot/${name}.svg&quot;) center/contain no-repeat"></span>`
      : `<svg viewBox="0 0 1448 1086" width="${kind === "sheet" ? 176 : 220}" height="${kind === "sheet" ? 132 : 165}" role="img" aria-label="${title}" style="color:currentColor"><use href="/quiet-ink/${svgUrl.replace("./styles/quiet-ink/", "")}#ink"/></svg>`;
    for (const id of ["#demo-copy", "#demo-react"]) $(id).disabled = false;
    for (const el of [scrub.parentElement, time, $("#demo-rate")]) el.hidden = true;
    playButton.hidden = !motionUrl;
    playButton.disabled = !motionUrl || reduce.matches;
    dialog.setPlaying(false);
    say(status, `${title}. ${size}`);
    if (!opened) {
      const originSlot = tile.querySelector(".q-art, .q-spot-art");
      hydrateQuietArt(originSlot);
      stage.showModal();
      (playButton.hidden ? $("#demo-copy") : playButton).focus({ preventScroll: true });
      if (!reduce.matches && originSlot && originSlot.getBoundingClientRect().width > 0) {
        await lift(originSlot);
      }
    } else if (ghost && !reduce.matches) {
      await travel(way, ghost);
    }
    if (dialog.active && quietShown === tile && stage.open && !dialog.closing && motionUrl && !whyStill()) {
      void playQuietStage(tile);
    }
  }

  let quietWave = null;
  function endQuietWave() {
    if (!quietWave) return;
    clearTimeout(quietWave.timer);
    quietWave = null;
    for (const tile of [...quietLive.keys()]) stopQuietTile(tile, { exit: true });
    if (quietWaveBtn) label(quietWaveBtn, "Play visible");
  }

  async function playQuietWave() {
    if (saves()) return announce("Data saver is on, so the drawings stay still");
    const mine = (quietWave = { timer: 0 });
    const queue = quietVisualTiles.filter((t) => !t.hidden && t.dataset.motion && onScreen(t));
    if (!queue.length) { quietWave = null; return; }
    label(quietWaveBtn, "Stop");
    try { await getInterruptible(); } catch {
      if (quietWave === mine) { endQuietWave(); announce("The animation did not load. Press Play visible to try again"); }
      return;
    }
    let idx = 0;
    const runNext = async () => {
      if (quietWave !== mine) return;
      if (idx >= queue.length) {
        quietWave = null;
        label(quietWaveBtn, "Play visible");
        return;
      }
      const tile = queue[idx++];
      void playQuietTile(tile);
      mine.timer = setTimeout(runNext, 220);
    };
    void runNext();
  }

  // Zero first-paint requests: hydrate Quiet Ink SVGs only when scrolled near them.
  const qObserver = "IntersectionObserver" in window
    ? new IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            qObserver.unobserve(entry.target);
            hydrateQuietArt(entry.target);
          }
        }
      }, { rootMargin: "320px 0px" })
    : null;
  for (const slot of quietSection.querySelectorAll(".q-art[data-svg], .q-spot-art[data-svg]")) {
    if (qObserver) qObserver.observe(slot);
    else hydrateQuietArt(slot);
  }

  // Hover-to-play one-shot motion on Quiet Ink pages, sheets, and remakes (50 ms intent).
  let qHoverTimer;
  function hover(tile) {
    if (!tile || whyStill()) return;
    clearTimeout(qHoverTimer);
    qHoverTimer = setTimeout(() => {
      if (stage.open || dialog?.closing || !tile.matches(":hover")) return;
      void playQuietTile(tile);
    }, 50);
  }
  // The pointer may have arrived while this module was loading.
  if (matchMedia("(hover: hover)").matches) hover(quietSection.querySelector("button[data-quiet][data-motion]:hover"));
  quietSection.addEventListener("pointerover", (event) => {
    const tile = event.target.closest("button[data-quiet][data-motion]");
    if (event.pointerType !== "touch" && !tile?.contains(event.relatedTarget)) hover(tile);
  });
  quietSection.addEventListener("pointerout", (event) => {
    const tile = event.target.closest("button[data-quiet][data-motion]");
    if (!tile || tile.contains(event.relatedTarget)) return;
    clearTimeout(qHoverTimer);
    stopQuietTile(tile, { exit: true });
  });
  quietSection.addEventListener("click", (event) => {
    const tile = event.target.closest("button[data-quiet]");
    if (tile) void chooseQuiet(tile);
  });

  // Surface toggle for Quiet Ink (pure white / pure black).
  quietSurface?.addEventListener("tabs:change", ({ detail: { value } }) => {
    quietSection.dataset.surface = value;
    quietSection.dataset.scheme = GROUNDS[value];
    dispatchEvent(new Event("scroll"));
  });

  // Kind filter tabs for Quiet Ink.
  quietFilter?.addEventListener("tabs:change", ({ detail: { value } }) => {
    endQuietWave();
    for (const tile of quietVisualTiles) {
      tile.hidden = value !== "all" && tile.dataset.kind !== value;
    }
    const gridEl = $("#quiet-index");
    if (gridEl) gridEl.hidden = value === "spot";
    if (quietSpotsWrap) quietSpotsWrap.hidden = value !== "all" && value !== "spot";
    const visibleCount = value === "all"
      ? quietTiles.length
      : quietTiles.filter((t) => t.dataset.kind === value).length;
    announce(`${visibleCount} Quiet Ink drawings`);
  });

  quietWaveBtn?.addEventListener("click", () => (quietWave ? endQuietWave() : playQuietWave()));
  if (quietFilter) slide(quietFilter);
  for (const button of [...quietTiles, ...quietSection.querySelectorAll(".bar button")]) button.disabled = false;
  if (quietWaveBtn) {
    const syncQuietMotion = () => {
      quietWaveBtn.disabled = reduce.matches;
      if (reduce.matches) endQuietWave();
      quietWaveBtn.querySelector("[data-label]").textContent = reduce.matches ? "Reduced motion is on" : "Play visible";
    };
    syncQuietMotion();
    reduce.addEventListener("change", syncQuietMotion);
  }

  return {
    tiles: quietTiles,
    get shown() { return quietShown; },
    choose: chooseQuiet,
    play: togglePlay,
    stop: stopQuietStage,
  };
}
