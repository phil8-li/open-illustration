/* Loaded on first contact. A chapter can use the same still, film and strip independently. */
import { announce, roll } from "./family-motion.js";

const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const saves = () => navigator.connection?.saveData === true;
const stage = document.querySelector("#stage");
const covered = () => document.hidden || stage?.open;
const files = new Map();
function load(path) {
  if (!files.has(path)) {
    files.set(path, fetch(path).then(async (response) => {
      if (!response.ok) throw new Error(`${path}: ${response.status}`);
      if (path.endsWith(".json")) return response.json();
      const text = await response.text();
      if (!/^\s*<svg\b[\s\S]*<\/svg>\s*$/.test(text)) throw new Error(`Not a drawing: ${path}`);
      return text;
    }).catch((error) => { files.delete(path); throw error; }));
  }
  return files.get(path);
}

async function drawing(path) {
  const template = document.createElement("template");
  template.innerHTML = await load(path);
  const svg = template.content.querySelector("svg");
  svg.setAttribute("aria-hidden", "true");
  svg.querySelector('[id="ink"]')?.removeAttribute("id");
  return svg;
}

function near(node, setup) {
  const observer = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    setup();
  }, { rootMargin: "320px" });
  observer.observe(node);
}

function inView(art) {
  const { top, bottom, height } = art.getBoundingClientRect();
  return height > 0 && Math.min(innerHeight, bottom) - Math.max(0, top) >= height / 4;
}

// A button can still be visible when the drawing just above it is not. Only
// an explicit play may move the page. Stop waiting if the scroll is interrupted.
function bringIntoView(art) {
  return new Promise((resolve) => {
    const observer = new IntersectionObserver(() => { if (inView(art)) finish(); }, { threshold: .25 });
    const timeout = setTimeout(finish, 1000);
    function finish() {
      clearTimeout(timeout);
      observer.disconnect();
      resolve();
    }
    observer.observe(art);
    art.scrollIntoView({ block: "center", behavior: "smooth" });
  });
}

// Share the floor across both engines. A new request supersedes any waiting request,
// but never starts a second player while the previous one is settling.
let current, waiting;
function stop(owner, immediate = false) {
  if (waiting && (!owner || owner === waiting.owner)) {
    waiting.owner.label(false);
    waiting = null;
  }
  if (!current || (owner && owner !== current.owner)) return;
  const session = current;
  session.returning = true;
  session.owner.label(false);
  session.end(immediate);
  return session.done;
}

async function request(owner, mode, ms) {
  if (reduce.matches || covered()) return;
  if (saves()) return owner.status("Motion is off while data saver is on.");
  owner.status("");
  if (mode === "hover" && !inView(owner.art)) return;
  if (mode === "hover" && (waiting ?? current)?.mode === "play") return;
  if (mode === "seek" && current?.owner === owner && !current.returning) {
    if (current.seek) {
      current.mode = mode;
      owner.label(false);
      current.seek(ms);
      return;
    }
    // During a lazy build, keep the last drag position instead of restarting the load.
    if (current.mode === "seek") {
      current.pendingTime = ms;
      return;
    }
  }
  const prior = stop(null, mode === "seek" && current?.owner === owner);
  const next = waiting = { owner, mode };
  const scroll = mode === "play" && !inView(owner.art) ? bringIntoView(owner.art) : null;
  owner.label(mode === "play");
  await Promise.all([prior, scroll]);
  if (waiting !== next) return;
  if (mode !== "seek" && !inView(owner.art)) return stop(owner);
  waiting = null;
  let resolve;
  const session = current = {
    owner, mode: next.mode, done: new Promise((done) => { resolve = done; }),
    end() { session.finish(); },
    finish() {
      if (current !== session) return;
      current = null;
      if (waiting?.owner !== owner) owner.label(false);
      owner.rest();
      resolve();
    },
  };
  owner.label(session.mode === "play");
  try {
    await owner.start(session, ms);
    if (current === session && session.pendingTime != null) session.seek(session.pendingTime);
  } catch (error) {
    if (current !== session) return;
    session.end(true);
    owner.status("The animation did not load. Press Play to try again.");
    console.warn("[open-illustration] Could not play the story:", error);
  }
}

// Ink: the host handles intent for both kinds of film, so bind only the slot here.
async function ink(session, art, film, ms, mark) {
  const { createLazyIllustrationPlayer } = await import("../animation/lazy.mjs");
  if (current !== session) return;
  const player = createLazyIllustrationPlayer({ pauseOffscreen: false });
  player.bindHost(new EventTarget(), art, film.story, { playOnClick: false });
  session.end = () => { player.destroy(); session.finish(); };
  const run = await player.playSlot(art, { seekMs: ms });
  if (current !== session) return;
  if (!run) throw new Error(film.story);
  run.onDone(() => { player.destroy(); session.finish(); });
  const tick = (time) => mark(time, run.story.beats);
  run.onTime(tick);
  session.seek = (time) => run.seek(time);
  session.end = (cut) => cut ? run.cancel() : run.release({ force: true });
  tick(run.currentTime);
}

// Quiet Ink seeking paints once, without starting an animation clock.
function seekQuiet(session, svg, motion, playMotion, story, ms, mark) {
  const base = svg.firstElementChild;
  const defs = document.createElementNS(svg.namespaceURI, "defs");
  svg.append(defs);
  let paint;
  playMotion({ svg, defs, uid: "chapter-scrub", layers: { base } }, {
    tween({ onUpdate }) { paint = onUpdate; },
  }, motion);
  const layers = svg.lastElementChild;
  let time, frame;
  session.seek = (value) => {
    time = value;
    paint(time / motion.durationMs, time);
    mark(time);
  };
  session.seek(ms);
  // Hand the frozen pose back to the very same return curve as a playing story.
  session.end = (cut) => {
    if (cut) return finish();
    if (frame != null) return;
    const exit = story.beginExit(time), start = performance.now();
    function tick(now) {
      if (now - start >= exit.durationMs) return finish();
      session.seek(exit.timeAt(now - start));
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  };
  function finish() {
    cancelAnimationFrame(frame);
    paint(0, 0);
    layers.remove();
    defs.remove();
    session.finish();
  }
}

async function quiet(session, svg, name, film, ms, mark, entrance) {
  const [motion, { createInterruptibleStory }, { playMotion }] = await Promise.all([
    load(`./styles/quiet-ink/motion/${name}.json`),
    import("../animation/engine/interruptible.mjs"),
    import("../animation/engine/motion-player.mjs"),
  ]);
  if (current !== session) return;
  const story = createInterruptibleStory(motion, { exclusiveGroup: "story" });
  if (ms != null) return seekQuiet(session, svg, motion, playMotion, story, ms, mark);

  // The player owns all movement. Its layers are mounted on intersection, not on
  // button press. Start the labels and the comparison entrance at that same moment.
  let started = false, effect;
  const cues = [];
  const observer = new MutationObserver(() => {
    if (svg.childElementCount === 1) return finish();
    if (started) return;
    started = true;
    mark(0);
    for (const time of film.frames) cues.push(setTimeout(() => mark(time), time));
    effect = entrance?.animate([
      { opacity: 0, transform: "scale(.75)" },
      { opacity: 1, transform: "none" },
    ], { duration: motion.durationMs, easing: "ease-out" });
  });
  function finish() {
    observer.disconnect();
    cues.forEach(clearTimeout);
    effect?.cancel();
    session.finish();
  }
  observer.observe(svg, { childList: true });
  const run = story.mount(svg);
  session.end = (cut) => {
    if (cut || !started) {
      if (covered()) run.setCovered(true);
      run.detach();
      finish();
    } else {
      run.exit();
      cues.forEach(clearTimeout);
      if (effect) {
        // Carry the entrance to full size with the exit instead of snapping to 100%.
        const { transform, opacity } = getComputedStyle(entrance);
        effect.cancel();
        entrance.animate([{ transform, opacity }, { transform: "none", opacity: 1 }], {
          duration: 180, easing: "ease-out",
        });
        effect = null;
      }
    }
  };
}

function filmStatus(root) {
  let line = root.querySelector("[data-film-status]");
  if (!line) {
    line = document.createElement("p");
    line.className = "say";
    line.setAttribute("role", "status");
    root.append(line);
  }
  return (text) => {
    line.textContent = text;
    line.classList.toggle("is-shown", Boolean(text));
  };
}

const names = ["Notice", "Prepare", "Act", "Result", "Rest"];
const seconds = (ms) => `${(ms / 1000).toFixed(2)} s`;
function bindFilm(root, films) {
  const find = (selector) => root.querySelector(selector);
  const art = find(".film-art"), entrance = find("[data-entrance]");
  const play = find("[data-film-play]"), buttonLabel = play.querySelector("span") ?? play;
  const strip = find(".film-strip"), frames = [...root.querySelectorAll(".film-strip button")];
  const beat = find("[data-film-beat]"), note = find("[data-film-note]"), time = find("[data-film-time]");
  const tabs = find("[data-tabs]");
  let scene, film, picked = -1, intent, pinned = false, version = 0;

  function mark(ms, storyBeats) {
    if (!frames.length) return;
    const index = Math.max(0, (film.phases ?? film.frames).findLastIndex((start) => start <= ms));
    if (beat) {
      const cue = storyBeats?.findLast(({ at }) => at <= ms)?.label ?? film.beats[index];
      const caption = `${names[index]} · ${cue}`;
      if (beat.textContent !== caption) beat.textContent = caption;
    }
    if (picked === index) return;
    picked = index;
    frames.forEach((frame, i) => frame.setAttribute("aria-pressed", String(i === index)));
    if (strip.scrollWidth > strip.clientWidth && !drag) {
      const frame = frames[index].getBoundingClientRect(), box = strip.getBoundingClientRect();
      strip.scrollTo({ left: strip.scrollLeft + frame.left - box.left + (frame.width - box.width) / 2, behavior: "smooth" });
    }
  }
  const owner = {
    art, status: filmStatus(root),
    label(value) {
      if (pinned === value) return;
      pinned = value;
      roll(buttonLabel, (value ? "Stop" : "Play") + (entrance ? " both" : ""));
    },
    rest() {
      picked = -1;
      frames.forEach((frame) => frame.setAttribute("aria-pressed", "false"));
      if (beat) beat.textContent = reduce.matches || saves() ? "Five moments from the film." : "Tap or drag a frame to scrub.";
    },
    start(session, ms) {
      return film.story ? ink(session, art, film, ms, mark)
        : quiet(session, art.firstElementChild, scene, film, ms, mark, entrance);
    },
  };
  function preference() {
    play.hidden = reduce.matches;
    art.hidden = reduce.matches && !!strip;
    if (strip && film) strip.setAttribute("aria-label", `Five moments from this film. ${reduce.matches || saves() ? film.label : "Choose one to hold it."}`);
    for (const frame of frames) frame.disabled = reduce.matches || saves();
    if (picked === -1) owner.rest();
  }
  async function select(name) {
    if (!films[name] || (scene === name && !play.disabled)) return;
    const turn = ++version;
    clearTimeout(intent);
    play.disabled = true;
    try {
      const [svg] = await Promise.all([drawing(films[name].svg), stop(owner)]);
      if (turn !== version) return;
      scene = root.dataset.film = name;
      film = films[name];
      root.dataset.frames = film.frames.join(",");
      art.replaceChildren(svg);
      if (entrance) entrance.replaceChildren(svg.cloneNode(true));
      art.setAttribute("aria-label", film.label);
      if (note) note.textContent = film.label;
      if (time) time.textContent = `${(film.duration / 1000).toFixed(1)} s`;
      if (frames.length) {
        strip.hidden = false;
        strip.scrollLeft = 0;
        frames.forEach((frame, i) => {
          const image = new Image(400, 300);
          image.alt = "";
          image.draggable = false;
          image.src = `./site/assets/chapters/${name}-${i + 1}.webp`;
          frame.querySelector(".frame-art").replaceChildren(image);
          frame.querySelector("time").textContent = seconds(film.frames[i]);
          frame.setAttribute("aria-label", `${names[i]}, ${seconds(film.frames[i])}. ${film.beats[i]}`);
        });
      }
      owner.status("");
      picked = -1;
      preference();
      play.disabled = false;
      if (turn > 1) announce(film.label);
    } catch (error) {
      if (turn !== version) return;
      if (scene) {
        for (const choice of tabs.querySelectorAll("button")) {
          choice.setAttribute("aria-pressed", String(choice.dataset.value === scene));
        }
      }
      play.disabled = false;
      owner.status("The drawing did not load. Press Play or choose it again to retry.");
      console.warn("[open-illustration] Could not load the drawing:", error);
    }
  }
  tabs?.querySelectorAll("button").forEach((choice) => { choice.disabled = false; });
  tabs?.addEventListener("tabs:change", (event) => select(event.detail.value));
  play.addEventListener("click", async () => {
    clearTimeout(intent);
    if (!scene) {
      await select(tabs?.querySelector('[aria-pressed="true"]')?.dataset.value ?? root.dataset.film);
      if (!scene) return;
    }
    if (pinned) return stop(owner);
    const preview = waiting ?? current;
    if (preview?.owner === owner && preview.mode === "hover" && !preview.returning) {
      preview.mode = "play";
      owner.label(true);
    } else request(owner, "play");
  });
  art.addEventListener("pointerenter", (event) => {
    if (event.pointerType !== "mouse" || play.disabled || pinned || saves() || reduce.matches) return;
    intent = setTimeout(() => request(owner, "hover"), 50);
  });
  function leave(event) {
    clearTimeout(intent);
    if (event.relatedTarget instanceof Node && (play.contains(event.relatedTarget) || art.contains(event.relatedTarget))) return;
    if ((waiting ?? current)?.mode === "hover") stop(owner);
  }
  art.addEventListener("pointerleave", leave);
  play.addEventListener("pointerleave", leave);
  function seek(frame, speak) {
    if (!frame || frame.disabled || play.disabled) return;
    const index = frames.indexOf(frame);
    request(owner, "seek", film.frames[index]);
    if (speak) announce(frame.getAttribute("aria-label"));
  }
  for (const frame of frames) frame.addEventListener("click", () => seek(frame, true));
  // Drag between the frame centres. Native touch scrolling wins on a narrow strip;
  // taps and keyboard activation always seek the exact sample printed below the frame.
  let drag;
  strip?.addEventListener("pointerdown", (event) => {
    if (event.button || play.disabled || !frames.length || frames[0].disabled || !event.isPrimary) return;
    if (event.pointerType === "touch" && strip.scrollWidth > strip.clientWidth) return;
    drag = { id: event.pointerId, x: event.clientX };
  });
  strip?.addEventListener("pointermove", (event) => {
    if (drag?.id !== event.pointerId || !event.buttons) return;
    if (Math.abs(event.clientX - drag.x) < 4 && !strip.hasPointerCapture(drag.id)) return;
    strip.setPointerCapture(drag.id);
    const first = frames[0].getBoundingClientRect(), last = frames.at(-1).getBoundingClientRect();
    const u = (event.clientX - first.left - first.width / 2) / (last.left - first.left);
    const position = Math.min(4, Math.max(0, u * 4));
    const i = Math.min(3, Math.floor(position));
    const [a, b] = film.frames.slice(i, i + 2);
    request(owner, "seek", a + (b - a) * (position - i));
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    strip?.addEventListener(type, () => { drag = null; });
  }
  const visibility = new IntersectionObserver(([entry]) => {
    if (entry.intersectionRatio < .25) {
      clearTimeout(intent);
      if (current?.owner === owner && !current.returning) stop(owner, !entry.isIntersecting);
    }
  }, { threshold: [0, .25] });
  visibility.observe(art);
  reduce.addEventListener("change", preference);
  select(root.dataset.film);
  return { select, stop: () => stop(owner) };
}

function places(root) {
  const tabs = root.querySelector("[data-tabs]");
  const result = root.querySelector("[data-result]"), note = root.querySelector("[data-result-note]");
  const code = root.querySelector("[data-placement]");
  for (const button of tabs.querySelectorAll("button")) button.disabled = false;
  tabs.addEventListener("tabs:change", async ({ detail: { value: placement } }) => {
    code.textContent = placement;
    try {
      const { findIllustrations } = await import("../dist/ink-catalog.js");
      const matches = findIllustrations({ context: "micro", targetWidth: 64, placement });
      result.textContent = JSON.stringify(matches.map(({ name }) => name)).replaceAll(",", ", ");
      if (note) note.textContent = matches.length ? `${matches.length} drawings fit this place.` : "No drawing for this place.";
      announce(`${placement}: ${matches.length} matches.`);
    } catch {
      if (note) note.textContent = "";
      result.textContent = "Could not load the catalog. Try again.";
      announce(result.textContent);
    }
  });
}

// Every chapter uses the site's native pressed-button groups. Enable only the
// controls that have a working handler, not every button in the chapter.
function choices(group, choose) {
  for (const button of group.querySelectorAll("button[data-value]")) button.disabled = false;
  group.addEventListener("tabs:change", (event) => choose(event.detail.value));
}

function plan(root, { why }) {
  const art = root.querySelector(".film-art"), panel = root.querySelector("[data-plan]");
  const toggle = root.querySelector("[data-plan-toggle]"), tabs = root.querySelector("[data-tabs]");
  const rows = [...root.querySelectorAll("[data-plan-row]")];
  const holder = root.querySelector(".story-show");
  const overlay = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  overlay.setAttribute("aria-hidden", "true");
  overlay.style.cssText = "position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none";
  const path = document.createElementNS(overlay.namespaceURI, "path");
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", "currentColor");
  const pin = document.createElementNS(overlay.namespaceURI, "circle");
  pin.setAttribute("r", "3.5");
  pin.setAttribute("fill", "currentColor");
  overlay.append(path);
  holder.append(overlay);
  const first = root.querySelector("[data-plan-first]");
  const status = filmStatus(holder);
  let scene, serial = 0, target, original, final, showingFirst = false;

  function compare(show, speak) {
    showingFirst = show;
    const version = show ? why.first : scene;
    art.replaceChildren(show ? original : final);
    art.setAttribute("aria-label", version.label);
    const label = first.querySelector("span") ?? first;
    label.textContent = show ? "Show the final folder" : "Show the first try";
    if (speak) announce(show ? `First try. ${version.label} 0 of 3 matched the plan.` : `Final. ${version.label}. 3 of 3 matched the plan.`);
    point();
  }
  first.addEventListener("click", () => compare(!showingFirst, true));

  function point(row) {
    target = row;
    const svg = art.querySelector("svg");
    if (!row || !svg || panel.hidden) {
      pin.remove();
      return path.removeAttribute("d");
    }
    // Transform the authored point, not its percentage of a potentially letterboxed slot.
    const coordinates = (showingFirst ? why.first : scene).targets[rows.indexOf(row)];
    const point = new DOMPoint(...coordinates).matrixTransform(svg.getScreenCTM());
    const box = overlay.getBoundingClientRect(), label = row.getBoundingClientRect();
    const image = svg.getBoundingClientRect();
    const stacked = label.top >= image.bottom;
    const side = stacked ? label.right + 4 : label.right <= image.left ? label.right + 4 : label.left - 4;
    const x = side - box.left, y = label.top + label.height / 2 - box.top;
    let elbow = stacked ? `V${image.bottom - box.top}` : "";
    const button = toggle.getBoundingClientRect();
    if (!stacked && button.left > image.right && button.right < label.left) {
      const bypass = label.top < button.top ? button.top - 6 : button.bottom + 6;
      elbow = `V${bypass - box.top}H${image.right - box.left}`;
    }
    const cx = point.x - box.left, cy = point.y - box.top;
    path.setAttribute("d", `M${x} ${y}${elbow}L${cx} ${cy}`);
    pin.setAttribute("cx", cx);
    pin.setAttribute("cy", cy);
    overlay.append(pin);
  }
  for (const row of rows) {
    row.addEventListener("pointerenter", () => point(row));
    row.addEventListener("focusin", () => point(row));
    row.addEventListener("pointerleave", () => point(rows.find((item) => item.contains(document.activeElement))));
    row.addEventListener("focusout", () => point());
  }
  new ResizeObserver(() => point(target)).observe(holder);

  function reveal(show, speak) {
    if (!show && showingFirst) compare(false, false);
    panel.hidden = !show;
    toggle.setAttribute("aria-expanded", String(show));
    const index = [...tabs.querySelectorAll("button[data-value]")].findIndex((button) => button.getAttribute("aria-pressed") === "true");
    const prompt = `Drawing ${index + 1} of 3, without a description. Press Show the plan to read it.`;
    art.setAttribute("aria-label", show ? scene.label : prompt);
    const label = toggle.querySelector("span") ?? toggle;
    const action = show ? "Hide the plan" : "Show the plan";
    if (speak || serial > 1 || label.textContent !== action) roll(label, action);
    if (!show) point();
    if (speak) announce(show ? `Plan shown. ${scene.label}. ${scene.rows[0]}` : "Plan hidden.");
  }
  async function select(name) {
    const request = ++serial;
    toggle.disabled = true;
    reveal(false, false);
    try {
      const [svg, prior] = await Promise.all([
        drawing(why[name].svg),
        name === "empty-folder" ? drawing(why.first.svg).catch(() => null) : null,
      ]);
      if (request !== serial) return;
      final = svg;
      original = prior;
      first.hidden = first.disabled = !original;
      status("");
      scene = why[name];
      art.replaceChildren(svg);
      if (request > 1 && !reduce.matches) svg.animate({ opacity: [0, 1] }, { duration: 180 });
      rows.forEach((row, i) => { row.querySelector("[data-plan-text]").textContent = scene.rows[i]; });
      const review = root.querySelector("[data-plan-review]");
      if (review) review.textContent = scene.review;
      toggle.disabled = false;
      if (request > 1) announce(art.getAttribute("aria-label"));
    } catch {
      if (request !== serial) return;
      if (scene) {
        for (const tab of tabs.querySelectorAll("button[data-value]")) {
          tab.setAttribute("aria-pressed", String(why[tab.dataset.value] === scene));
        }
        reveal(false, false);
        toggle.disabled = false;
      }
      status("The drawing did not load. Choose it again to retry.");
    }
  }
  toggle.addEventListener("click", () => reveal(panel.hidden, true));
  choices(tabs, select);
  select("move-a-card");
}

// These frames share the same five samples as the motion chapter. No player or
// animation data is needed when motion is reduced.
function stillStrip(strip, name, film) {
  strip.setAttribute("aria-label", `Five moments: ${film.label}`);
  strip.replaceChildren(...film.frames.map((ms, i) => {
    const item = document.createElement("li"), time = document.createElement("time");
    const image = new Image(400, 300);
    image.alt = film.beats[i];
    image.src = `./site/assets/chapters/${name}-${i + 1}.webp`;
    image.className = "frame-art";
    time.textContent = seconds(ms);
    item.append(image, time);
    return item;
  }));
}

function make(root, { make, motion }) {
  const view = root.querySelector("[data-make-view]"), film = root.querySelector("[data-film]");
  const check = root.querySelector("[data-make-check]"), output = root.querySelector("[data-verdict]");
  const steps = root.querySelector("[data-make-steps]"), strip = film.querySelector(".film-strip");
  const code = root.querySelectorAll("[data-make-code] [data-step]");
  const pressureRow = root.querySelector("[data-pressure]"), tiltRow = root.querySelector("[data-tilt]");
  const status = filmStatus(root.querySelector("[data-make-demo]"));
  let version = 0, player, pressure = 1, tilt = -7;
  let shown = { step: "message", pressure, tilt };
  function syncControls() {
    pressure = shown.pressure;
    tilt = shown.tilt;
    for (const [group, value] of [[steps, shown.step], [pressureRow, pressure], [tiltRow, tilt]]) {
      for (const button of group.querySelectorAll("button[data-value]")) {
        button.setAttribute("aria-pressed", String(button.dataset.value === String(value)));
      }
    }
  }
  function preference() {
    if (!player) return;
    strip.hidden = !reduce.matches;
    if (reduce.matches && !strip.childElementCount) stillStrip(strip, "move-a-card", motion["move-a-card"]);
  }
  async function show(step) {
    const turn = ++version;
    const ink = step === "ink", movie = step === "motion";
    const verdict = make.check[`${pressure}:${tilt}`];
    const svg = ink ? verdict.svg : make[step];
    const description = { pose: "The silhouettes of the columns, card and hand", gesture: "Seven brush paths and the outline of the card", ink: "A hand sets the card down in a column" };
    let picture;
    try {
      const settle = movie ? null : player?.stop();
      if (movie) await load(motion["move-a-card"].svg);
      if (description[step]) picture = await drawing(svg);
      await settle;
    } catch {
      if (turn !== version) return;
      syncControls();
      status("The drawing did not load. Choose the step again to retry.");
      return;
    }
    if (turn !== version) return;
    for (const line of code) {
      if (line.dataset.step.split(" ").includes(step)) line.setAttribute("aria-current", "step");
      else line.removeAttribute("aria-current");
    }
    shown = { step, pressure, tilt };
    syncControls();
    status("");
    check.hidden = !ink;
    film.hidden = !movie;
    view.hidden = movie;
    if (movie) {
      player ??= bindFilm(film, motion);
      preference();
    } else if (picture) {
      view.replaceChildren(picture);
      view.setAttribute("role", "img");
      view.setAttribute("aria-label", description[step]);
    } else {
      view.removeAttribute("role");
      view.removeAttribute("aria-label");
      view.textContent = make.sentence;
    }
    if (ink) {
      const metrics = verdict.rows.map(([key, value]) => `${key} ${value}`).join(" · ");
      const delivery = verdict.issues.includes("DELIVERY_MUDDY") ? " Also muddy at small size." : "";
      output.textContent = `${verdict.verdict}${delivery} ${metrics}`;
      announce(output.textContent);
    } else if (turn > 1) announce(description[step] ?? (movie ? motion["move-a-card"].label : make.sentence));
  }
  choices(steps, show);
  choices(pressureRow, (value) => { pressure = Number(value); show("ink"); });
  choices(tiltRow, (value) => { tilt = Number(value); show("ink"); });
  reduce.addEventListener("change", preference);
  show("message");
}

// Open Icon Library, catalog/message-circle/story.mjs (MIT). Same tail pivot,
// stagger and inOut curves; the browser plays the sampled keys beside the film.
function typeReply(svg, motion, keys) {
  const path = svg.querySelector("path"), box = path.getBBox();
  const radius = Number(path.getAttribute("d").match(/A\s*([\d.]+)/)[1]);
  const x = box.x + radius, y = box.y + radius;
  const body = document.createElementNS(svg.namespaceURI, "g");
  body.style.transformOrigin = `${box.x + box.width}px ${box.y + box.height}px`;
  body.append(path);
  svg.append(body);
  const options = { duration: motion.duration, fill: "both" };
  const samples = Array.from({ length: motion.duration / 10 + 1 }, (_, i) => 10 * i);
  const rotate = keys(motion.rotate, motion.ease);
  const effects = [body.animate(samples.map((ms) => ({ transform: `rotate(${rotate(ms)}deg)` })), options)];
  motion.offsets.forEach((dx, index) => {
    const dot = document.createElementNS(svg.namespaceURI, "circle");
    dot.setAttribute("cx", (x + dx).toFixed(2));
    dot.setAttribute("fill", "currentColor");
    dot.setAttribute("stroke", "none");
    body.append(dot);
    const delay = index * motion.stagger;
    const grow = keys([[0, 0], [motion.start + delay, 0], [motion.end + delay, 1]], motion.ease);
    effects.push(dot.animate(samples.map((ms) => ({
      r: `${motion.radius * grow(ms)}px`, cy: `${y + motion.rise * (1 - grow(ms))}px`,
    })), options));
  });
  return () => {
    for (const effect of effects) effect.cancel();
    body.replaceWith(path);
  };
}

function pairs(root, { origin }) {
  const pair = root.querySelector("[data-pair]"), icon = root.querySelector("[data-pair-icon]");
  const slots = [...root.querySelectorAll("[data-pair-art]")];
  const play = root.querySelector("[data-film-play]"), strip = root.querySelector(".film-strip");
  const chat = origin["message-circle"], tabs = root.querySelector("[data-tabs]");
  let version = 0, pinned = false, shown;
  const owner = {
    art: slots[1], status: filmStatus(root),
    label(active) {
      if (pinned === active) return;
      pinned = active;
      roll(play.querySelector("span") ?? play, active ? "Stop both" : "Play both");
    },
    rest() {},
    async start(session) {
      const { keys } = await import("../animation/engine/physics.mjs");
      if (current !== session) return;
      let cleanup;
      await quiet(session, slots[1].firstElementChild, "no-conversations", chat.film, null, () => {
        if (!cleanup) {
          cleanup = typeReply(icon.querySelector("svg"), chat.motion, keys);
          announce("Three dots rise in the message icon.");
        }
      });
      session.done.then(() => cleanup?.());
    },
  };
  const links = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  links.setAttribute("aria-hidden", "true");
  links.style.cssText = "position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none";
  const path = document.createElementNS(links.namespaceURI, "path");
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", "currentColor");
  links.append(path);
  pair.append(links);
  function connect() {
    const landmarks = origin[shown]?.landmarks;
    if (!landmarks) return path.removeAttribute("d");
    const box = links.getBoundingClientRect();
    const points = [icon, ...slots].map((slot, i) => {
      const p = new DOMPoint(...landmarks[i]).matrixTransform(slot.querySelector("svg").getScreenCTM());
      return `${p.x - box.left} ${p.y - box.top}`;
    });
    path.setAttribute("d", `M${points.join("L")}`);
  }
  function preference() {
    const message = shown === "message-circle";
    play.hidden = !message || reduce.matches;
    strip.hidden = !message || !reduce.matches;
    if (!strip.hidden && !strip.childElementCount) stillStrip(strip, "no-conversations", chat.film);
  }
  async function select(name) {
    const turn = ++version, choice = origin[name];
    play.disabled = true;
    pair.setAttribute("aria-busy", "true");
    let pictures;
    try {
      [pictures] = await Promise.all([Promise.all(choice.art.map(drawing)), stop(owner)]);
    } catch {
      if (turn !== version) return;
      pair.removeAttribute("aria-busy");
      if (shown) {
        for (const tab of tabs.querySelectorAll("button[data-value]")) {
          tab.setAttribute("aria-pressed", String(tab.dataset.value === shown));
        }
      }
      play.disabled = !shown;
      owner.status("The pair did not load. Choose it again to retry.");
      return;
    }
    if (turn !== version) return;
    pair.removeAttribute("aria-busy");
    owner.status("");
    shown = pair.dataset.pair = name;
    icon.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${choice.icon}</svg>`;
    icon.setAttribute("role", "img");
    const tab = tabs.querySelector(`button[data-value="${name}"]`);
    icon.setAttribute("aria-label", `${tab.textContent.trim()} icon`);
    slots.forEach((slot, i) => {
      slot.hidden = !pictures[i];
      if (!pictures[i]) return slot.replaceChildren();
      slot.replaceChildren(pictures[i]);
      slot.dataset.kind = choice.art[i].split("/").at(-2);
      slot.setAttribute("aria-label", choice.labels[i]);
    });
    root.querySelector("[data-pair-note]").textContent = choice.labels[2];
    play.disabled = false;
    preference();
    connect();
    if (turn > 1) announce(choice.labels[2]);
  }
  play.addEventListener("click", () => {
    if (pinned) return stop(owner);
    request(owner, "play");
  });
  const visibility = new IntersectionObserver(([entry]) => {
    if (current?.owner === owner && entry.intersectionRatio < .25 && !inView(slots[1])) {
      stop(owner, !entry.isIntersecting);
    }
  }, { threshold: [0, .25] });
  visibility.observe(slots[1]);
  new ResizeObserver(connect).observe(pair);
  reduce.addEventListener("change", preference);
  choices(tabs, select);
  // Fetch the other pairs after the first one, so that a choice shows at once.
  select("message-circle").then(() => {
    if (saves()) return;
    for (const { art } of Object.values(origin)) for (const path of art) load(path).catch(() => {});
  });
}

function surface(root) {
  choices(root.querySelector("[data-ground]"), (value) => {
    root.dataset.surface = value;
    root.dataset.scheme = value === "night" ? "night" : "white";
    dispatchEvent(new Event("scroll")); // Refresh the nav as well as the drawing.
    announce(value === "night" ? "White ink on black." : "Black ink on white.");
  });
}

let initialized;
export function initChapters() {
  return initialized ??= load(new URL("./chapters-data.json", import.meta.url).href).then((data) => {
    const halt = () => { if (covered() || reduce.matches) stop(null, true); };
    document.addEventListener("visibilitychange", halt);
    reduce.addEventListener("change", halt);
    if (stage) new MutationObserver(halt).observe(stage, { attributes: true, attributeFilter: ["open"] });
    for (const slot of document.querySelectorAll("[data-story] [data-svg]")) {
      near(slot, async () => {
        try { slot.replaceChildren(await drawing(slot.dataset.svg)); }
        catch { slot.textContent = slot.getAttribute("aria-label") ?? "Drawing unavailable"; }
      });
    }
    for (const film of document.querySelectorAll("#motion [data-film]")) {
      near(film, () => bindFilm(film, data.motion));
    }
    const whyRoot = document.querySelector("#why");
    if (whyRoot) near(whyRoot, () => plan(whyRoot, data));
    const makeRoot = document.querySelector("#make");
    if (makeRoot) near(makeRoot, () => make(makeRoot, data));
    const originRoot = document.querySelector("#origin");
    if (originRoot) near(originRoot, () => pairs(originRoot, data));
    const differentRoot = document.querySelector("#different");
    if (differentRoot) near(differentRoot, () => surface(differentRoot));
    const demo = document.querySelector("#places");
    if (demo) places(demo);
  }).catch((error) => { initialized = null; throw error; });
}
