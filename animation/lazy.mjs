/**
 * Standalone on-demand single-illustration animation loader for Open Illustration.
 *
 * Allows an app embedding one illustration to load ONLY that single story module
 * on first interaction — never importing all 28 stories or `animation/manifest.json`
 * and never fetching story code at all when `prefers-reduced-motion: reduce` is active.
 */

import { IllustrationMotionPlayer, prefersReducedMotion } from "./engine/player.mjs";

const STYLE_STORY_DIRS = {
  ink: "../styles/command-space-ink/animation/stories",
  filled: "../styles/command-space-filled/animation/stories",
  study: "../styles/interface-studies/animation/stories",
};

const VALID_STORY_NAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const defaultStoryCache = new Map();
const customLoaderCaches = new WeakMap();

function getCacheForLoader(loader) {
  if (!loader) return defaultStoryCache;
  let cache = customLoaderCaches.get(loader);
  if (!cache) {
    cache = new Map();
    customLoaderCaches.set(loader, cache);
  }
  return cache;
}

/**
 * Map a validated `<style>/<name>` story key (`ink/*`, `filled/*`, `study/*`)
 * to its relative ES module path under `../styles/...`.
 * Returns `null` for malformed keys or path-traversal attempts.
 */
export function storyModuleRelativePath(storyKey) {
  if (typeof storyKey !== "string") return null;
  const parts = storyKey.split("/");
  if (parts.length !== 2) return null;
  const [style, name] = parts;
  if (!Object.hasOwn(STYLE_STORY_DIRS, style) || !VALID_STORY_NAME_RE.test(name)) return null;
  return `${STYLE_STORY_DIRS[style]}/${name}.mjs`;
}

/**
 * Dynamically import ONLY the requested story module, cache successful loads,
 * evict failures so retry recovers cleanly, and validate `story.animate`.
 */
export async function loadIllustrationStory(storyKey, { loader } = {}) {
  const relPath = storyModuleRelativePath(storyKey);
  if (!relPath) {
    throw new Error(`Invalid illustration story key: "${String(storyKey)}"`);
  }

  const cache = getCacheForLoader(loader);
  if (!cache.has(storyKey)) {
    const promise = Promise.resolve()
      .then(() => {
        if (typeof loader === "function") {
          return loader(storyKey, relPath);
        }
        return import(new URL(relPath, import.meta.url).href);
      })
      .then((mod) => {
        const story = mod?.default ?? mod;
        if (!story || typeof story.animate !== "function") {
          throw new Error(`Illustration story "${storyKey}" must export an animate(stage, ctx) function`);
        }
        return story;
      })
      .catch((err) => {
        if (cache.get(storyKey) === promise) cache.delete(storyKey);
        throw err;
      });
    cache.set(storyKey, promise);
  }

  return cache.get(storyKey);
}

/** Clear cached lazy story modules (default cache, or a specific custom loader's cache). */
export function clearStoryCache(loader = null) {
  if (loader) {
    customLoaderCaches.get(loader)?.clear();
    return;
  }
  defaultStoryCache.clear();
}

/**
 * `IllustrationMotionPlayer` subclass that loads each story module strictly on demand
 * on first interaction, skipping module loads entirely under `prefers-reduced-motion: reduce`
 * or `lowPower`, or when disabled.
 */
export class LazyIllustrationPlayer extends IllustrationMotionPlayer {
  constructor({ storyLoader = null, stories = {}, ...options } = {}) {
    super({ ...stories }, options);
    this._storyLoader = typeof storyLoader === "function" ? storyLoader : null;
  }

  _canBindStory(storyKey) {
    return Boolean(this.stories[storyKey] || storyModuleRelativePath(storyKey));
  }

  async ensureStoryLoaded(storyKey) {
    if (this._destroyed) return null;
    if (typeof this.stories[storyKey]?.animate === "function") {
      return this.stories[storyKey];
    }
    const story = await loadIllustrationStory(
      storyKey,
      this._storyLoader ? { loader: this._storyLoader } : {}
    );
    if (!this._destroyed) {
      this.stories[storyKey] = story;
    }
    return story;
  }

  async playSlot(slot, opts = {}) {
    const seekMs = opts.seekMs ?? null;
    if (prefersReducedMotion() || !this._mayPlay(slot, seekMs !== null)) return null;

    const storyKey = this._storyKeyOf(slot);
    if (!storyKey || !this._pictureOf(slot)) return null;

    if (typeof this.stories[storyKey]?.animate !== "function") {
      const token = Symbol("lazy-story");
      const effectiveIntent = seekMs !== null ? "seek" : opts.intent ?? "programmatic";
      this._setPendingBuild(slot, { token, intent: effectiveIntent });

      this._warm();
      let story;
      try {
        story = await this.ensureStoryLoaded(storyKey);
      } catch (err) {
        if (this.pendingBuilds.get(slot)?.token === token) {
          this._deletePendingBuild(slot);
        }
        console.error(`[open-illustration] Failed to load story "${storyKey}":`, err);
        return null;
      }

      const pending = this.pendingBuilds.get(slot);
      if (!pending || pending.token !== token) return null;
      this._deletePendingBuild(slot);

      if (prefersReducedMotion() || !this._mayPlay(slot, seekMs !== null)) return null;
      if (effectiveIntent === "hover" && !this._isSlotHovered(slot)) {
        return null;
      }
      if (!story) return null;
    }

    return super.playSlot(slot, opts);
  }
}

/**
 * Create an on-demand lazy illustration player.
 */
export function createLazyIllustrationPlayer(options) {
  return new LazyIllustrationPlayer(options);
}

/**
 * One-call convenience helper for single-illustration consumers.
 * Binds one host/slot with a dedicated lazy player and returns an idempotent `detach()`
 * function that unbinds the host and destroys the player (leaving zero listeners or runs).
 */
export function attachIllustrationAnimation(host, slot, storyKey, opts = {}) {
  if (!storyModuleRelativePath(storyKey)) {
    throw new Error(`Invalid illustration story key: "${String(storyKey)}"`);
  }
  if (!host || !slot || !slot.firstElementChild) {
    return () => {};
  }

  const { playbackRate = 1, clickToReplay = false } = opts;
  const player = createLazyIllustrationPlayer(opts);

  if (playbackRate !== 1) {
    player.setPlaybackRate(playbackRate);
  }

  const unbind = player.bindHost(host, slot, storyKey);

  let clickAc = null;
  let onClick = null;
  if (clickToReplay) {
    clickAc = typeof AbortController !== "undefined" ? new AbortController() : null;
    onClick = () => {
      if (!player.enabled || prefersReducedMotion()) return;
      player.playSlot(slot, { restart: true, releaseAfterHold: true });
    };
    host.addEventListener("click", onClick, clickAc ? { signal: clickAc.signal } : undefined);
  }

  let detached = false;
  const detach = () => {
    if (detached) return;
    detached = true;
    clickAc?.abort();
    if (onClick) host.removeEventListener?.("click", onClick);
    unbind();
    player.destroy();
  };
  detach.player = player;
  return detach;
}
