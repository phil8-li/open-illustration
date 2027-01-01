import { announce } from "./family-motion.js";

// Both galleries share a single dialog, request sequence and zoom spring.
export function initStage(kit) {
  const {
    $, FILES, FAILED, OUT, reduce, whyStill, onScreen, move, say, label,
    demo, index, tiles, artOf, hero, heroRun, stage, quietSection, last,
    live, getPlayer, release, turnOf, readSvg, drawing, drawn, endWave,
  } = kit;
  const preview = $("#demo-preview"), demoSlot = $("#demo-slot"), status = $("#demo-status");
  const playButton = $("#demo-play"), scrub = $("#demo-scrub"), time = $("#demo-time");
  let shown = tiles.find((tile) => tile.getAttribute("aria-pressed") === "true");
  let wanted = shown; // the newest choice, also while its file loads
  let activeSet = "ink"; // "ink" or "quiet"
  let asked = 0, turn = 0, rate = 1, closing = false, seekTo = null, resume = false;

  function showTime(ms, all) {
    scrub.max = all;
    scrub.value = ms;
    scrub.parentElement.style.setProperty("--p", (ms / all).toFixed(4));
    time.textContent = `${(ms / 1000).toFixed(2)} / ${(all / 1000).toFixed(2)} s`;
  }
  const lengthOf = (tile) => parseFloat(tile.dataset.size.split(", ")[1]) * 1000;
  function setPlaying(on) {
    const key = `${activeSet}:${on}`;
    if (playButton.dataset.on === key) return;
    playButton.dataset.on = key;
    label(playButton, activeSet === "quiet" ? (on ? "Stop" : "Play") : (on ? "Pause" : "Play"));
  }
  function follow(run) {
    run.onTime((ms, all, state) => {
      showTime(ms, all);
      setPlaying(state === "running" || (state === "seeking" && resume));
    });
    run.onDone(() => {
      if (live.has(demoSlot)) return;
      setPlaying(false);
      if (shown) showTime(0, lengthOf(shown));
    });
  }
  async function playStage() {
    if (whyStill()) return say(status, whyStill(), true);
    const mine = ++turn;
    const run = await turnOf(demoSlot, shown.dataset.value, undefined, rate);
    if (mine !== turn) return;
    if (!run) return say(status, FAILED, true);
    if (seekTo !== null) { run.seek(seekTo); if (resume) run.resume(); }
    seekTo = null;
  }
  playButton.addEventListener("click", () => {
    if (activeSet === "quiet") return kit.quiet.play();
    const run = live.get(demoSlot);
    if (run?.state === "running") run.pause();
    else if (run) run.resume();
    else void playStage();
  });
  /* The drawing follows the finger. Afterwards it goes on only if it was playing. */
  scrub.addEventListener("input", () => {
    const run = live.get(demoSlot), ms = Number(scrub.value);
    scrub.setAttribute("aria-valuetext", `${(ms / 1000).toFixed(1)} of ${(scrub.max / 1000).toFixed(1)} seconds`);
    if (run) {
      if (run.state !== "seeking") resume = run.state === "running";
      return run.seek(ms);
    }
    showTime(ms, Number(scrub.max));
    if (seekTo === null) { resume = false; seekTo = ms; void playStage(); } else seekTo = ms;
  });
  scrub.addEventListener("change", () => { if (resume) live.get(demoSlot)?.resume(); resume = false; });
  $("#demo-rate").addEventListener("tabs:change", async ({ detail }) => {
    rate = Number(detail.value);
    (await getPlayer().catch(() => null))?.setPlaybackRate(rate);
  });

  /* Lowest ink of each scene in its box of 1086 units, measured in Chrome. It puts every scene on the line in the footer. */
  const FLOOR = { "add-link-micro": 923, "add-note-micro": 930, "all-done": 992, artifacts: 963, automations: 943, "automations-canvas": 985, chats: 907, "chats-canvas": 978, collaboration: 903, context: 905, "document-writing": 1009, empty: 914, "first-project": 942, "first-project-micro": 922, "invite-micro": 1004, "legal-work": 1010, "load-error": 911, "load-error-micro": 805, loading: 969, "loading-micro": 945, memory: 970, "missing-page": 976, "note-taking": 1010, notifications: 942, "notifications-canvas": 967, offline: 826, "offline-micro": 888, recents: 970, "recents-canvas": 929, search: 1051, share: 949, "sign-in": 970, team: 961, welcome: 970, "welcome-canvas": 952 };
  const fileOf = new Map(tiles.map((t) => [t.dataset.value, t.dataset.file]));
  const footerCast = [...document.querySelectorAll("#footer-stage :is(.figure, .u-piece)[data-value]:not(#last-art)")].map((el) => ({
    el,
    base: el.dataset.value,
    fallback: el.dataset.fallback || "sign-in",
    hasFloor: el.style.getPropertyValue("--floor") !== "",
  }));

  /* The footer ensemble keeps the last scene in the middle, and never shows it twice across all 7 slots. */
  function takeAlong(tile, text) {
    const { value, file, about } = tile.dataset;
    release(last);
    last.dataset.scene = last.dataset.value = value;
    last.style.setProperty("--floor", FLOOR[value]);
    last.setAttribute("aria-label", about);
    last.querySelector("use").setAttribute("href", `${FILES}${file}#ink`);
    for (const item of footerCast) {
      const { el, base, fallback, hasFloor } = item;
      const name = base === value ? fallback : base;
      if (el.dataset.value === name) continue;
      release(el);
      const old = el.dataset.value;
      const swap = (s) => (s ? s.replaceAll(`/${old}-`, `/${name}-`) : s);
      if (el.dataset.src) el.dataset.src = swap(el.dataset.src);
      if (el.dataset.srcset) el.dataset.srcset = swap(el.dataset.srcset);
      const img = el.querySelector("img");
      if (img) {
        if (img.hasAttribute("srcset")) img.srcset = swap(img.getAttribute("srcset"));
        if (img.hasAttribute("src")) img.setAttribute("src", swap(img.getAttribute("src")));
      }
      el.dataset.value = name;
      if (fileOf.has(name)) el.dataset.file = fileOf.get(name);
      if (hasFloor) el.style.setProperty("--floor", FLOOR[name]);
    }
    $("#footer-source").textContent = text;
    const copy = $("#footer-run");
    copy.style.minWidth = "";
    copy.querySelector("span").textContent = `Copy ${value.replaceAll("-", " ")} SVG`;
    copy.disabled = false;
  }

  /* Everything that names the scene changes in one task. */
  function commit(tile, text) {
    const { value, file, title, about, size } = tile.dataset;
    activeSet = "ink";
    kit.quiet?.stop();
    stage.dataset.set = "ink";
    stage.dataset.surface = demo.dataset.surface;
    stage.dataset.scheme = demo.dataset.scheme;
    turn += 1;
    seekTo = null;
    release(demoSlot); // before the drawing changes under the animation
    if (demoSlot.firstChild && !demoSlot.hasAttribute("data-spot")) demoSlot.querySelector("use")?.setAttribute("href", `${FILES}${file}#ink`);
    else demoSlot.replaceChildren(drawing(file));
    demoSlot.removeAttribute("data-spot");
    demoSlot.toggleAttribute("data-micro", value.endsWith("-micro"));
    $("#stage-note").textContent = "Drawn for 64px";
    $("#stage-note").hidden = !value.endsWith("-micro");
    for (const el of [scrub.parentElement, time, $("#demo-rate")]) el.hidden = false;
    playButton.hidden = false;
    playButton.disabled = false;
    $("#demo-react").querySelector("[data-copy-label]").textContent = "Copy React";
    demoSlot.setAttribute("aria-label", about);
    shown = tile;
    for (const item of tiles) item.setAttribute("aria-pressed", String(item === tile));
    $("#scene-source").textContent = text;
    $("#stage-title").textContent = title;
    $("#demo-react").dataset.copy = `import { Illustration } from "@phil8-li/open-illustration/react";\n\n<Illustration name="${value}" delivery="mask" label="${about.replace(/\.$/, "")}" />`;
    for (const id of ["#demo-copy", "#demo-react"]) $(id).disabled = false;
    showTime(0, lengthOf(tile));
    setPlaying(false);
    say(status, `${title}. ${size}`);
    if (reduce.matches) {
      // People already see the title. They need only the reason.
      const prefix = document.createElement("span");
      prefix.className = "sr-only";
      prefix.textContent = `${status.textContent}. `;
      status.replaceChildren(prefix, whyStill());
      status.classList.add("is-shown");
    }
    takeAlong(tile, text);
  }

  let returnEl = null; // non-null only when opened from a Hero companion and not stepped away

  /* ---------- Zoom: the drawing in the page is the drawing on the stage. One spring moves the card, the ink, the scrim and the sheet behind ---------- */
  const OPEN = { response: 0.5, damping: 0.9 }, CLOSE = { response: 0.36, damping: 0.9 };
  const FULL = { l: 0, t: 0, r: 0, b: 0, x: 0, y: 0, k: 1, turn: 0, lift: 1 };
  const stageTop = stage.querySelector(".stage-top"), stageBar = stage.querySelector(".stage-bar");
  const furniture = [...stage.children, $("#stage-note")].filter((el) => el !== preview);
  const clamp01 = (n) => Math.min(1, Math.max(0, n));
  const ramp = (a, b, n) => { const t = clamp01((n - a) / (b - a)); return t * t * (3 - 2 * t); };
  let pose = null; // where the card is now; null while the stage is closed, or open and at rest
  let chrome = 1, leg = null, origin = null, sheet = [];
  let arrival = null; // A step must not animate the picture sideways while it is still zooming.

  /* A damped spring, t seconds in. Carry each axis's speed separately so even a flick
     away from the tile continues in that direction for a moment before coming home. */
  function springAt(t, { response, damping }) {
    const w = (2 * Math.PI) / response, a = damping * w, d = w * Math.sqrt(1 - damping ** 2);
    const e = Math.exp(-a * t), cos = e * Math.cos(d * t), carry = e * Math.sin(d * t) / d;
    return { at: 1 - cos - a * carry, v: w * w * carry, carry, carryRate: cos - a * carry };
  }

  /* A picture in the page, as a place of the card. Everything is read at rest, so call it with the sheet at full size. */
  function placeOf(el) {
    const held = demoSlot.style.transform;
    demoSlot.style.transform = "";
    const a = el.getBoundingClientRect(), b = demoSlot.getBoundingClientRect(), m = new DOMMatrix(getComputedStyle(el).transform);
    demoSlot.style.transform = held;
    return {
      l: a.left, t: a.top, r: innerWidth - a.right, b: innerHeight - a.bottom,
      x: a.left + a.width / 2 - b.left - b.width / 2, y: a.top + a.height / 2 - b.top - b.height / 2,
      // Undo the extra width of the rotated 4:3 bounding box, keeping the press scale.
      k: (a.width * Math.hypot(m.a, m.b)) / ((Math.abs(m.a) + 0.75 * Math.abs(m.b)) * b.width),
      turn: (Math.atan2(m.b, m.a) * 180) / Math.PI, lift: 0,
    };
  }
  /* Choose the picture that the card leaves from or goes home to. The sheet is the part of the page that steps back. */
  function aim(el) {
    origin?.classList.remove("is-lifted");
    for (const part of sheet) { part.style.scale = part.style.transformOrigin = ""; part.classList.remove("is-behind"); }
    origin = el;
    const quietSheet = quietSection?.querySelector(".sheet");
    sheet = !el ? [] : hero.contains(el) ? [...hero.querySelectorAll(".hero-art, .hero-copy")] : quietSection?.contains(el) && quietSheet ? [quietSheet] : [index];
    if (sheet[0] === index || sheet[0] === quietSheet) sheet[0].style.transformOrigin = `50% ${innerHeight / 2 - sheet[0].getBoundingClientRect().top}px`;
    for (const part of sheet) part.classList.add("is-behind");
  }
  function show(next) {
    pose = next;
    if (!stage.classList.contains("is-flying")) stage.classList.add("is-flying");
    const { l, t, r, b, x, y, k, turn: angle, lift } = pose;
    const dark = origin && hero.contains(origin); // a white card on the black hero fades in under its own ink
    const round = 28 * ramp(0, 0.12, lift) * (1 - ramp(0.8, 1, lift)); // square in the grid, round in the air, square on the screen
    stage.style.clipPath = `inset(${t.toFixed(2)}px ${r.toFixed(2)}px ${b.toFixed(2)}px ${l.toFixed(2)}px round ${round.toFixed(2)}px)`;
    stage.style.opacity = dark ? ramp(0, 0.1, lift) : "";
    stage.style.setProperty("--lift", clamp01(lift).toFixed(4));
    demoSlot.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${angle.toFixed(3)}deg) scale(${k.toFixed(5)})`;
    for (const part of sheet) part.style.scale = (1 - 0.035 * clamp01(lift)).toFixed(5);
    origin?.classList.toggle("is-lifted", !dark || lift > 0.1);
    for (const el of furniture) el.style.opacity = chrome.toFixed(3);
    stageTop.style.transform = `translateY(${(-10 * (1 - chrome)).toFixed(2)}px)`;
    stageBar.style.transform = `translateY(${(14 * (1 - chrome)).toFixed(2)}px)`;
  }
  /* The stage at rest carries no inline style, so nothing of the flight can break a layout later. */
  function settle() {
    leg?.end(false);
    leg = pose = null;
    chrome = 1;
    aim(null);
    for (const el of [stage, demoSlot, ...furniture]) el.style.clipPath = el.style.opacity = el.style.transform = "";
    stage.style.removeProperty("--lift");
    stage.classList.remove("is-flying");
  }
  /* True: it has landed. False: something newer took the card, from exactly where it was. */
  function fly(to, spring, speed = {}) {
    const from = pose, opening = to === FULL;
    leg?.end(false);
    return new Promise((done) => {
      const mine = (leg = { end: done, speed: {} });
      let last, clock = 0;
      const frame = (now) => {
        if (leg !== mine) return;
        const step = Math.min(40, now - (last ?? now - 1000 / 60)); // a long frame must not turn into a jump
        last = now;
        clock += step;
        const { at, v, carry, carryRate } = springAt(clock / 1000, spring);
        const next = {};
        for (const key in FULL) {
          const distance = to[key] - from[key], initial = speed[key] ?? 0;
          next[key] = from[key] + distance * at + initial * carry;
          mine.speed[key] = distance * v + initial * carryRate;
        }
        // A cancelled pull restores the controls immediately, without first fading them out.
        if (!opening || from.lift > 0 || at > 0.55) {
          chrome += ((opening ? 1 : 0) - chrome) * (1 - Math.exp(-step / (opening ? 70 : 28)));
        }
        if (reduce.matches || (Math.abs(1 - at) < 0.002 && Math.abs(v) < 0.6)) {
          leg = null;
          show(to);
          done(true);
        } else {
          show(next);
          requestAnimationFrame(frame);
        }
      };
      requestAnimationFrame(frame);
    });
  }

  async function zoomOpen(tile, originEl) {
    const el = originEl ?? artOf(tile);
    stage.showModal();
    playButton.focus({ preventScroll: true });
    // Leave the source visible until the actual stage <use> has ink, even with a cold SVG cache.
    stage.classList.add("is-flying");
    stage.style.opacity = "0";
    const current = () => stage.open && !closing && shown === tile;
    const ready = await drawn(demoSlot.firstChild, 4000, current);
    if (!current()) return;
    stage.style.opacity = "";
    if (!ready) {
      stage.close();
      announce("The drawing did not load. Choose it again to retry");
      return;
    }
    if (reduce.matches) {
      stage.classList.remove("is-flying");
      stage.animate({ opacity: [0, 1] }, 120);
      return;
    }
    await lift(el);
  }
  async function lift(el) {
    const start = placeOf(el);
    aim(el);
    chrome = 0;
    show(start);
    if (await fly(FULL, OPEN)) settle();
  }
  async function closeStage(speed = leg?.speed ?? {}) {
    if (!stage.open || closing) return;
    closing = true;
    asked += 1;
    turn += 1;
    wanted = shown;
    pull = null;
    release(demoSlot);
    kit.quiet?.stop();
    for (const old of demoSlot.getAnimations()) old.cancel();
    preview.querySelector(".ghost")?.remove();
    const back = returnEl && onScreen(returnEl) ? returnEl : null;
    if (!back) returnEl = null;
    const tile = activeSet === "ink" && !back && shown && !shown.hidden ? shown : null;
    const quietEl = activeSet === "quiet" && !back && kit.quiet.shown && !kit.quiet.shown.hidden ? kit.quiet.shown.querySelector(".q-art, .q-spot-art") : null;
    if (!pose && stage.style.opacity === "0") {
      settle();
      stage.close();
      closing = false;
      return;
    }
    const now = pose ?? FULL;
    aim(null); // the sheet is back at full size for the measure, and this task paints nothing before show()
    const el = back ?? (tile && artOf(tile)) ?? quietEl;
    // A partial tile is still its own destination. Never jump the sheet on a reversal.
    if (tile && !onScreen(el)) tile.scrollIntoView({ block: "nearest", behavior: "instant" });
    if (reduce.matches || !el || el.getBoundingClientRect().width === 0) {
      await stage.animate({ opacity: [getComputedStyle(stage).opacity, 0] }, { duration: 120, fill: "forwards" }).finished.catch(() => {});
    } else {
      const home = placeOf(el);
      aim(el);
      show(now);
      await fly(home, CLOSE, speed);
    }
    settle();
    stage.close();
    closing = false;
  }
  stage.addEventListener("close", () => {
    if (stage.open) return; // A new choice arrived before the queued close event.
    release(demoSlot);
    kit.quiet?.stop();
    settle();
    for (const el of [stage, demoSlot]) for (const old of el.getAnimations()) old.cancel();
    kit.player?.then((engine) => engine.setPlaybackRate(1)).catch(() => {});
    const target =
      returnEl && onScreen(returnEl) && !returnEl.disabled
        ? returnEl
        : activeSet === "quiet" && kit.quiet.shown && !kit.quiet.shown.hidden
          ? kit.quiet.shown
          : shown && !shown.hidden
            ? shown
            : heroRun;
    returnEl = null;
    target.focus({ preventScroll: true });
  });
  stage.addEventListener("cancel", (event) => { event.preventDefault(); void closeStage(); });

  /* The old drawing leaves in the direction of travel, and the new one follows. */
  async function travel(way, ghost) {
    ghost.classList.add("ghost");
    ghost.removeAttribute("id");
    ghost.removeAttribute("role");
    ghost.setAttribute("aria-hidden", "true");
    preview.append(ghost);
    void move(ghost, { transform: ["none", `translateX(${-24 * way}px)`], opacity: [1, 0] }, { duration: 120, easing: "ease-in", fill: "forwards" }).then(() => ghost.remove());
    await move(demoSlot, { transform: [`translateX(${24 * way}px)`, "none"], opacity: [0, 1] }, { duration: 260, delay: 120, easing: OUT, fill: "backwards" });
  }

  /* A choice opens the stage, or changes the drawing on it. An old answer never replaces a newer choice. */
  async function choose(tile, way = 1, originEl = null) {
    const ask = ++asked;
    wanted = tile;
    const { file, title } = tile.dataset;
    let text;
    try { text = await readSvg(file); } catch {
      if (ask !== asked) return;
      wanted = shown;
      const problem = `${title} did not load. Choose it again to retry`;
      say(status, problem, true);
      if (!stage.open) {
        announce(problem);
        const line = tile.querySelector(".tile-title");
        line.textContent = "Did not load. Press to try again";
        setTimeout(() => { line.textContent = title; }, 4000);
      }
      return;
    }
    // The file is in the cache now. Let <use> draw it once before it is on the stage.
    if (tile !== shown || !demoSlot.firstChild) {
      const probe = drawing(file);
      probe.setAttribute("class", "sr-only");
      document.body.append(probe);
      await drawn(probe, 300);
      setTimeout(() => probe.remove(), 1000);
    }
    if (ask !== asked || closing) return;
    endWave();
    const opened = stage.open;
    const changed = tile !== shown;
    const ghost = opened && changed && demoSlot.cloneNode(true);
    ghost && ghost.querySelector("[data-fx-active]")?.remove();
    ghost && ghost.firstChild?.removeAttribute("style");
    if (!opened) returnEl = originEl;
    else if (changed) returnEl = null;
    commit(tile, text);
    const mine = turn;
    if (!opened) {
      const flight = (arrival = zoomOpen(tile, originEl));
      await flight;
      if (arrival === flight) arrival = null;
    } else if (ghost && !reduce.matches) await travel(way, ghost);
    if (mine !== turn || !stage.open || closing || whyStill()) return;
    void playStage();
  }
  async function step(way) {
    if (arrival) await arrival;
    if (closing || !stage.open || pose) return;
    const gallery = activeSet === "quiet" ? kit.quiet : null;
    const row = (gallery?.tiles ?? tiles).filter((tile) => !tile.closest("[hidden]"));
    if (!row.length) return;
    const at = row.indexOf(gallery?.shown ?? wanted);
    const next = at < 0 ? (way > 0 ? 0 : row.length - 1) : (at + way + row.length) % row.length;
    void (gallery?.choose ?? choose)(row[next], way);
  }
  $("#stage-prev").addEventListener("click", () => step(-1));
  $("#stage-next").addEventListener("click", () => step(1));
  $("#stage-close").addEventListener("click", () => void closeStage());
  stage.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const way = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (way && event.target !== scrub) { event.preventDefault(); step(way); }
    if (event.key === " " && !event.target.closest("button, input")) { event.preventDefault(); playButton.click(); }
  });
  /* A finger that goes sideways steps. A finger that goes down takes the card along, and lets it fly home or spring back. */
  let pull = null;
  preview.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0 || closing || stage.classList.contains("is-flying") || stage.scrollTop || pull) return;
    preview.setPointerCapture(event.pointerId);
    pull = {
      id: event.pointerId, touch: event.pointerType !== "mouse", x: event.clientX, y: event.clientY,
      way: "", trail: [[event.timeStamp, 0, 0]],
    };
  });
  preview.addEventListener("pointermove", (event) => {
    if (!pull || event.pointerId !== pull.id) return;
    const dx = event.clientX - pull.x, dy = event.clientY - pull.y;
    if (!pull.way) {
      if (Math.hypot(dx, dy) < 8) return;
      pull.way = dy > Math.abs(dx) ? "down" : "side";
      if (pull.way === "down" && !reduce.matches) {
        for (const old of demoSlot.getAnimations()) old.cancel();
        preview.querySelector(".ghost")?.remove();
        const b = demoSlot.getBoundingClientRect();
        pull.cx = b.left + b.width / 2;
        pull.cy = b.top + b.height / 2;
        const back = returnEl && onScreen(returnEl)
          ? returnEl
          : activeSet === "quiet" && kit.quiet.shown && !kit.quiet.shown.hidden
            ? kit.quiet.shown.querySelector(".q-art, .q-spot-art")
            : shown && !shown.hidden
              ? artOf(shown)
              : null;
        aim(back);
      }
    }
    if (pull.way !== "down") return;
    // Keep only the recent samples, including one just outside the velocity window.
    while (pull.trail.length > 1 && event.timeStamp - pull.trail[1][0] >= 80) pull.trail.shift();
    pull.trail.push([event.timeStamp, dx, dy]);
    if (reduce.matches || pull.cx === undefined) return;
    const far = dy > 0 ? dy : dy / (1 - dy / 90); // up is a rubber band
    const part = clamp01(far / (innerHeight * 0.6)), k = 1 - 0.18 * part, gx = pull.x, gy = pull.y;
    chrome = 1 - ramp(0, 0.3, part);
    show({
      l: gx * (1 - k) + dx, r: (innerWidth - gx) * (1 - k) - dx, t: gy * (1 - k) + far, b: (innerHeight - gy) * (1 - k) - far,
      x: (gx - pull.cx) * (1 - k) + dx, y: (gy - pull.cy) * (1 - k) + far, k, turn: 0, lift: 1 - 0.4 * ramp(0, 0.7, part),
    });
  });
  async function drop(event) {
    if (!pull || event.pointerId !== pull.id) return;
    const { way, trail, touch, x, y } = pull, dx = event.clientX - x, dy = event.clientY - y;
    pull = null;
    const released = event.type === "pointerup";
    if (way === "side" && released && touch && Math.abs(dx) > 48 && Math.abs(dx) > 2 * Math.abs(dy)) step(dx < 0 ? 1 : -1);
    if (way !== "down") return;
    // A finger that rests before it lets go has no speed. Cancellation always returns the card.
    const [t0, x0, y0] = trail.findLast(([at]) => event.timeStamp - at >= 80) ?? trail[0];
    const ms = Math.max(8, event.timeStamp - t0);
    const velocity = (distance) => released ? Math.max(-3000, Math.min(3000, 1000 * distance / ms)) : 0;
    const vx = velocity(dx - x0), vy = velocity(dy - y0);
    const speed = { l: vx, r: -vx, t: vy, b: -vy, x: vx, y: vy };
    if (released && (dy > 96 || vy > 450)) return void closeStage(speed);
    if (pose && (reduce.matches || await fly(FULL, OPEN, speed))) settle();
  }
  preview.addEventListener("pointerup", drop);
  preview.addEventListener("pointercancel", drop);
  preview.addEventListener("lostpointercapture", (event) => { if (event.target === preview) void drop(event); });

  return {
    choose, follow, demoSlot, playButton, scrub, time, status, setPlaying, travel, lift,
    get closing() { return closing; },
    get active() { return activeSet === "quiet"; },
    request() {
      const ask = ++asked;
      return () => ask === asked && !closing;
    },
    activate() {
      endWave();
      activeSet = "quiet";
      returnEl = null;
      release(demoSlot);
    },
  };
}
