import type { IllustrationStory } from "./engine/player.mjs";

/** All 28 stories: ink, then filled, then the interface study. */
export const storyList: IllustrationStory[];
/** The same stories by `<style>/<name>`. */
export const storiesByKey: Record<string, IllustrationStory>;
export default storiesByKey;
