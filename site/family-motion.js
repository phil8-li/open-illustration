// Shared motion v4 for the open-source landing pages. MIT. No dependencies.
// import { initFamily, copyText, announce } from "./family-motion.js"; initFamily();
// It never listens to the wheel or to touch, never snaps the scroll, and never changes what a visitor typed.
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (n, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
const html = document.documentElement;
const quiet = { passive: true };

/* Scroll choreography: the paper covers the hero, one beat steps through its states, the page lifts off the footer. */
export function initScroll() {
  const nav = document.querySelector("[data-nav]");
  const main = document.querySelector("main");
  const hero = document.querySelector("[data-hero]");
  const paper = document.querySelector("[data-paper]");
  const footer = document.querySelector("[data-footer]");
  const chapters = paper ? [...paper.querySelectorAll(":scope > [data-scheme]")] : [];
  const beats = [...document.querySelectorAll("[data-beat]")].map((root) => ({
    root, pin: root.querySelector(".beat-pin"),
    frames: [...root.querySelectorAll(".beat-stage > *")], buttons: [...root.querySelectorAll(".beat-nav button")],
  })).filter((beat) => beat.pin && beat.frames.length > 0);
  if (!main || !paper) return;

  // The height with the phone's address bar open. It does not change while the bar slides away, so no pin flips mid-scroll.
  const probe = document.createElement("div");
  probe.style.cssText = "position:absolute;top:0;width:0;height:100svh;visibility:hidden;pointer-events:none";
  document.body.append(probe);

  const canHover = matchMedia("(hover: hover)");
  const lean = { x: 0, y: 0, toX: 0, toY: 0, last: 0, frame: 0 };
  const settleLean = (now) => {
    const k = 1 - Math.exp(-Math.min(64, now - lean.last) / 120);
    lean.last = now;
    lean.x += (lean.toX - lean.x) * k;
    lean.y += (lean.toY - lean.y) * k;
    const done = Math.abs(lean.toX - lean.x) + Math.abs(lean.toY - lean.y) < 0.004;
    if (done) { lean.x = lean.toX; lean.y = lean.toY; }
    hero.style.setProperty("--px", lean.x.toFixed(3));
    hero.style.setProperty("--py", lean.y.toFixed(3));
    lean.frame = done ? 0 : requestAnimationFrame(settleLean);
  };
  const resetLean = () => {
    if (lean.frame) { cancelAnimationFrame(lean.frame); lean.frame = 0; }
    lean.x = lean.y = lean.toX = lean.toY = 0;
    hero?.style.setProperty("--px", "0");
    hero?.style.setProperty("--py", "0");
  };
  const leanTo = (x, y) => {
    lean.toX = clamp(x, -1, 1);
    lean.toY = clamp(y, -1, 1);
    if (!lean.frame) { lean.last = performance.now(); lean.frame = requestAnimationFrame(settleLean); }
  };
  if (hero) {
    hero.addEventListener("pointermove", ({ pointerType, clientX, clientY }) => {
      if (pointerType === "mouse" && canHover.matches && !reduce.matches) {
        leanTo((clientX / innerWidth) * 2 - 1, (clientY / innerHeight) * 2 - 1);
      }
    }, quiet);
    hero.addEventListener("pointerleave", () => { if (!reduce.matches) leanTo(0, 0); }, quiet);
  }

  let target = 0, x = 0, last = 0, frame = 0, queued = false, canUnder = false;
  const settle = (now) => {
    const k = 1 - Math.exp(-Math.min(64, now - last) / 40); // about 40 ms: follows the wheel, hides its steps
    last = now;
    x += (target - x) * k;
    if (Math.abs(target - x) < 0.0005) x = target;
    hero.style.setProperty("--hero-scale", (1 - 0.2 * x).toFixed(4));
    hero.style.setProperty("--hero-p", x.toFixed(4));
    frame = x === target ? 0 : requestAnimationFrame(settle);
  };

  const show = (beat, i) => {
    if (Number(beat.root.dataset.at ?? -1) === i) return;
    beat.root.dataset.at = i;
    // Earlier frames stay in place under the new one, so the last result holds until it is covered.
    beat.frames.forEach((el, n) => { el.classList.toggle("is-shown", n <= i); el.inert = n !== i; });
    beat.buttons.forEach((el, n) => (n === i ? el.setAttribute("aria-current", "step") : el.removeAttribute("aria-current")));
  };
  const step = (beat) => {
    const box = beat.root.getBoundingClientRect(), count = beat.frames.length;
    const at = clamp(-box.top / (box.height - beat.pin.offsetHeight)) * count;
    const old = Number(beat.root.dataset.at ?? -1);
    let i = Math.min(count - 1, Math.floor(at));
    if (old >= 0 && Math.abs(i - old) === 1 && Math.abs(at - Math.max(i, old)) < 0.06) i = old; // no flicker on a boundary
    show(beat, i);
  };

  // One read per frame. The only class that changes here is .is-under, which keeps the size and the place of the footer.
  const read = () => {
    queued = false;
    const vh = innerHeight, still = reduce.matches;
    const top = paper.getBoundingClientRect().top, end = main.getBoundingClientRect().bottom;
    if (nav) {
      const line = nav.offsetHeight;
      const probeY = line + 1;
      const under = chapters.find((el) => { const r = el.getBoundingClientRect(); return r.top <= probeY && r.bottom > probeY; });
      const on = end <= line ? "end" : top > probeY ? "stage" : under?.dataset.scheme ?? "white";
      if (nav.dataset.on !== on) nav.dataset.on = on;
    }
    if (hero) {
      target = still ? 0 : clamp(1 - top / vh);
      if (still) { x = 0; hero.style.setProperty("--hero-scale", "1"); hero.style.setProperty("--hero-p", "0"); }
      else if (!frame && target !== x) { last = performance.now(); frame = requestAnimationFrame(settle); }
    }
    for (const beat of beats) if (beat.root.classList.contains("is-pinned")) step(beat);
    if (footer) {
      // The footer goes under the page only near the end, so its pictures and its motion do not start with the first screen.
      const isUnder = footer.classList.contains("is-under");
      const under = canUnder && end < vh * (isUnder ? 2.6 : 2.2);
      if (isUnder !== under) {
        // It moves behind the page, where nobody sees it. Hide it for two frames, or browsers count a layout shift.
        if (end > vh) {
          footer.style.visibility = "hidden";
          requestAnimationFrame(() => requestAnimationFrame(() => { footer.style.visibility = ""; }));
        }
        footer.classList.toggle("is-under", under);
      }
      // A page height with half a pixel must still end at 1.
      const foot = clamp((vh - end) / Math.min(vh, footer.offsetHeight));
      footer.style.setProperty("--foot", still || foot > 0.998 ? "1.000" : foot.toFixed(3));
    }
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(read); } };

  // Layout decisions: on load, on resize and after the fonts arrive. Never during a scroll.
  const measure = () => {
    const vh = innerHeight, small = probe.offsetHeight || vh, still = reduce.matches;
    // Large text can make the bar taller. Every offset on the page follows its real height.
    if (nav) html.style.setProperty("--nav-h", `${nav.offsetHeight}px`);
    if (hero) {
      // A hero taller than the screen pins at its own bottom edge, so nothing in it is skipped.
      hero.style.setProperty("--hero-top", `${Math.min(0, vh - hero.offsetHeight)}px`);
      html.classList.toggle("hero-flows", still || hero.offsetHeight > vh + 1);
      if (still) resetLean();
    }
    // A pinned footer taller than the screen would hide its own top for good. That one scrolls normally.
    canUnder = Boolean(footer) && !still && footer.offsetHeight <= small;
    if (footer && !canUnder) footer.classList.remove("is-under");
    for (const beat of beats) {
      beat.root.style.setProperty("--steps", beat.frames.length);
      beat.root.classList.add("is-pinned");
      // Centered overflow is missing from scrollHeight, so measure the content itself.
      const need = beat.pin.firstElementChild.offsetHeight + parseFloat(getComputedStyle(beat.pin).paddingTop) + 20;
      if (still || need > small) {
        beat.root.classList.remove("is-pinned");
        delete beat.root.dataset.at;
        for (const el of beat.frames) { el.inert = false; el.classList.remove("is-shown"); }
        for (const el of beat.buttons) el.removeAttribute("aria-current");
      }
    }
    read();
  };

  for (const beat of beats) beat.buttons.forEach((button, n) => button.addEventListener("click", () => {
    const box = beat.root.getBoundingClientRect(), travel = box.height - beat.pin.offsetHeight;
    scrollTo({ top: scrollY + box.top + (travel * (n + 0.5)) / beat.frames.length, behavior: reduce.matches ? "instant" : "smooth" });
  }));

  // Keyboard focus must never sit under another layer. A pointer already hit something visible, so it never moves the page.
  let pointer = false;
  addEventListener("pointerdown", () => { pointer = true; }, { capture: true, passive: true });
  addEventListener("keydown", () => { pointer = false; }, { capture: true, passive: true });
  hero?.addEventListener("focusin", ({ target: el }) => {
    if (!pointer && paper.getBoundingClientRect().top < el.getBoundingClientRect().bottom) scrollTo({ top: 0, behavior: "instant" });
  });
  footer?.addEventListener("focusin", ({ target: el }) => {
    if (!pointer && main.getBoundingClientRect().bottom > el.getBoundingClientRect().top) scrollTo({ top: html.scrollHeight, behavior: "instant" });
  });

  addEventListener("scroll", queue, quiet);
  addEventListener("resize", measure, quiet);
  reduce.addEventListener("change", measure);
  document.fonts?.ready.then(measure);
  const sizes = new ResizeObserver(measure);
  if (nav) sizes.observe(nav);
  if (hero) sizes.observe(hero);
  if (footer) sizes.observe(footer);
  measure();
}

/* One polite live region for the whole page. */
let region;
export function announce(message) {
  if (!region) {
    region = document.createElement("p");
    region.className = "sr-only";
    region.setAttribute("role", "status");
    region.setAttribute("aria-live", "polite");
    document.body.append(region);
  }
  region.textContent = "";
  setTimeout(() => { region.textContent = message; }, 40);
}

/* Copy. data-copy="text" copies that text. data-copy with data-copy-from="#id" copies the text of that element.
   For a changing value, set button.dataset.copy. */
const labels = new WeakMap();
const rolls = new WeakMap();
/* The old label rolls up and out, the new one follows from below. The button keeps its width. */
export async function roll(slot, text, out = 90, into = 180) {
  const turn = {};
  rolls.set(slot, turn);
  const button = slot.closest("button") ?? slot;
  button.style.minWidth = `${button.offsetWidth}px`;
  if (!reduce.matches && slot.animate) {
    await slot.animate({ transform: ["none", "translateY(-70%)"], opacity: [1, 0] }, { duration: out, easing: "ease-in", fill: "forwards" }).finished.catch(() => {});
    if (rolls.get(slot) !== turn) return;
  }
  slot.textContent = text;
  if (reduce.matches || !slot.animate) return;
  slot.getAnimations().forEach((old) => old.cancel());
  slot.animate({ transform: ["translateY(70%)", "none"], opacity: [0, 1] }, { duration: into, easing: "cubic-bezier(0.16, 1, 0.3, 1)" });
}
export async function copyText(text, button) {
  let ok = true;
  try { await navigator.clipboard.writeText(text); } catch { ok = false; }
  announce(ok ? "Copied to the clipboard" : "Copy failed. Select the text and copy it.");
  const slot = button?.querySelector("[data-copy-label]") ?? button;
  if (!slot) return ok;
  const saved = labels.get(slot) ?? { text: slot.textContent };
  clearTimeout(saved.timer);
  roll(slot, ok ? "Copied" : "Copy failed");
  saved.timer = setTimeout(() => { roll(slot, saved.text); labels.delete(slot); }, 1800);
  labels.set(slot, saved);
  return ok;
}
export function initCopy() {
  // Code blocks are static, so their buttons are ready now. A repo enables its other copy buttons itself.
  for (const button of document.querySelectorAll("button.copy:disabled")) button.disabled = false;
  document.addEventListener("click", (event) => {
    const button = event.target.closest?.("[data-copy]");
    if (!button) return;
    const from = button.dataset.copyFrom;
    copyText(from ? document.querySelector(from)?.textContent.trim() ?? "" : button.dataset.copy, button);
  });
}

/* A row of choices. Buttons carry data-value; the row fires "tabs:change" with { value }. */
export function initTabs() {
  for (const row of document.querySelectorAll("[data-tabs]")) {
    row.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-value]");
      if (!button) return;
      for (const item of row.querySelectorAll("button[data-value]")) item.setAttribute("aria-pressed", String(item === button));
      row.dispatchEvent(new CustomEvent("tabs:change", { bubbles: true, detail: { value: button.dataset.value } }));
    });
  }
}

/* Reveal once. Only items still below the fold are hidden, and there is no timer that shows everything early. */
export function initReveal() {
  if (reduce.matches || !("IntersectionObserver" in window)) return;
  const observer = new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) if (isIntersecting) { target.classList.add("is-in"); observer.unobserve(target); }
  }, { threshold: 0.05 });
  for (const el of document.querySelectorAll("[data-reveal]")) {
    if (el.getBoundingClientRect().top > innerHeight) { el.classList.add("will-rise"); observer.observe(el); }
  }
}

/* The footer panels close with Escape or a press outside them. */
export function initFolds() {
  const open = () => document.querySelectorAll(".end details[open]");
  addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    for (const el of open()) { if (el.contains(document.activeElement)) el.querySelector("summary").focus(); el.open = false; }
  });
  addEventListener("pointerdown", (event) => { for (const el of open()) if (!el.contains(event.target)) el.open = false; }, quiet);
}

export function initFamily() {
  initReveal();
  html.classList.add("motion-ready");
  initScroll();
  initCopy();
  initTabs();
  initFolds();
}
