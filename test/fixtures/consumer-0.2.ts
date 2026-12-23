// Strict NodeNext consumer exercising the new 0.2.0 public API.

import * as React from "react";
import {
  findIllustrations,
  getCatalogManifest,
  illustrationContexts,
  illustrationEmotions,
  illustrationGuide,
  illustrationIntents,
  selectIllustrationVariant,
  type IllustrationContext,
  type IllustrationDensity,
  type IllustrationEmotion,
  type IllustrationGuideEntry,
  type IllustrationIntent,
  type IllustrationMatch,
  type IllustrationQuery,
  type IllustrationVariantOptions,
} from "@phil8-li/open-illustration/catalog";

import { renderIllustrationHtml } from "@phil8-li/open-illustration/html";
import { Illustration } from "@phil8-li/open-illustration/react";
import {
  attachIllustrationAnimation,
  createLazyIllustrationPlayer,
  type LazyPlayerOptions,
} from "@phil8-li/open-illustration/animation/lazy";
import { storyList, storiesByKey } from "@phil8-li/open-illustration/animation";
import {
  INTENT_MS,
  IllustrationMotionPlayer,
  LEAVE_RATE,
  prefersReducedMotion,
  type PlayerOptions,
} from "@phil8-li/open-illustration/animation/engine/player.mjs";

export function verifyConsumer02() {
const context: IllustrationContext = illustrationContexts[0];
const intent: IllustrationIntent = illustrationIntents[0];
const emotion: IllustrationEmotion = illustrationEmotions[0];
const entry: IllustrationGuideEntry = illustrationGuide.welcome;
const density: IllustrationDensity = entry.density;

const query: IllustrationQuery = {
  context: "empty",
  intent: ["write", "create"],
  emotion: "focused",
  maxDensity: "medium",
  targetWidth: 320,
  text: "notes",
};
const matches: IllustrationMatch[] = findIllustrations(query, { limit: 3 });

const saveDataOpts: IllustrationVariantOptions = {
  size: "spot",
  dpr: 2,
  saveData: true,
  assetBase: "/illustrations/artwork",
  variantBase: "/illustrations/variants",
};
const variant = selectIllustrationVariant("welcome", saveDataOpts);
const manifest = getCatalogManifest();
const firstAssetIntent = manifest.assets[0].intent;

const maskHtml = renderIllustrationHtml({
  name: "welcome",
  size: "spot",
  delivery: "mask",
  saveData: true,
  assetBase: "/illustrations/artwork",
  variantBase: "/illustrations/variants",
  alt: entry.alt,
});

const maskReact = React.createElement(Illustration, {
  name: "welcome",
  size: "spot",
  delivery: "mask",
  saveData: true,
  assetBase: "/illustrations/artwork",
  variantBase: "/illustrations/variants",
});

const lazyLowPower: LazyPlayerOptions = {
  baseUrl: ".",
  lowPower: () => false,
};
const lazyPlayer = createLazyIllustrationPlayer(lazyLowPower);

const playerOpts: PlayerOptions = {
  baseUrl: ".",
  lowPower: true,
};
const fullPlayer = new IllustrationMotionPlayer(storiesByKey, playerOpts);

return {
  context,
  intent,
  emotion,
  density,
  matches,
  variant,
  firstAssetIntent,
  maskHtml,
  maskReact,
  lazyPlayer,
  fullPlayer,
  storyList,
  INTENT_MS,
  LEAVE_RATE,
  prefersReducedMotion,
  attachIllustrationAnimation,
};
}
