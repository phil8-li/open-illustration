import type { IllustrationStory } from "./engine/player.mjs";

/** All 30 stories, in the order of the catalog. */
export const storyList: IllustrationStory[];
/** The same stories by `ink/<name>`. */
export const storiesByKey: Record<string, IllustrationStory>;
export default storiesByKey;
