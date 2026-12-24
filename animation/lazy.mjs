/**
 * Animation for one scene at a time: the story and the code that plays it load on the first play, never the other
 * stories or `animation/manifest.json`, and never with reduced motion or low power.
 */

import { cached } from "./engine/cache.mjs";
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
  if (!customLoaderCaches.has(loader)) customLoaderCaches.set(loader, new Map());
  return customLoaderCaches.get(loader);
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

function checkedPath(storyKey) {
  const relPath = storyModuleRelativePath(storyKey);
  if (relPath) return relPath;
  throw new Error(`Invalid illustration story key: "${String(storyKey)}". Use a style and a scene, for example "ink/welcome", "filled/team" or "study/banner-in-context"`);
}

/** Import only this story, once. It must have `animate(stage, ctx)`. */
export async function loadIllustrationStory(storyKey, { loader } = {}) {
  const relPath = checkedPath(storyKey);

  return cached(getCacheForLoader(loader), storyKey, async () => {
    const mod = await (typeof loader === "function" ? loader(storyKey, relPath) : import(new URL(relPath, import.meta.url).href));
    const story = mod?.default ?? mod;
    if (typeof story?.animate !== "function") {
      throw new Error(`Illustration story "${storyKey}" must export an animate(stage, ctx) function`);
    }
    return story;
  });
}

/** Clear cached lazy story modules (default cache, or a specific custom loader's cache). */
export function clearStoryCache(loader = null) {
  if (loader) {
    customLoaderCaches.get(loader)?.clear();
    return;
  }
  defaultStoryCache.clear();
}

/** An `IllustrationMotionPlayer` that loads each story on the first play. */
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

/** Bind one scene with a player of its own. `detach()` removes the binding and destroys the player, and can run twice. */
export function attachIllustrationAnimation(host, slot, storyKey, opts = {}) {
  checkedPath(storyKey);
  if (!host || !slot || !slot.firstElementChild) {
    return () => {};
  }

  const { playbackRate = 1, clickToReplay = false } = opts;
  const player = createLazyIllustrationPlayer(opts);

  if (playbackRate !== 1) {
    player.setPlaybackRate(playbackRate);
  }

  const unbind = player.bindHost(host, slot, storyKey);

  // `playSlot` asks for reduced motion and a stopped player itself.
  const onClick = () => void player.playSlot(slot, { restart: true, releaseAfterHold: true });
  if (clickToReplay) host.addEventListener("click", onClick);

  let detached = false;
  const detach = () => {
    if (detached) return;
    detached = true;
    host.removeEventListener?.("click", onClick);
    unbind();
    player.destroy();
  };
  detach.player = player;
  return detach;
}
