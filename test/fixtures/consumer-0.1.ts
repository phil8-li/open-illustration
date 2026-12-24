// Strict NodeNext consumer written against the 0.1.0 (start-SHA) public API.
// Every public function and type exported at 0.1.0 must keep compiling cleanly.

import * as React from "react";
import {
  CATALOG_LICENSE,
  CATALOG_SCHEMA_VERSION,
  CATALOG_VERSION,
  buildIllustrationSrcSet,
  getCatalogManifest,
  illustrationAliases,
  illustrationAsset,
  illustrationCatalog,
  illustrationFormatFor,
  illustrationNames,
  illustrationSizeFor,
  illustrationVariantWidths,
  illustrationWidths,
  isMicroSpotIllustration,
  microSpotIllustrations,
  resolveIllustrationName,
  selectIllustrationVariant,
  type IllustrationAlias,
  type IllustrationFormat,
  type IllustrationManifestAsset,
  type IllustrationMediaFormat,
  type IllustrationName,
  type IllustrationRef,
  type IllustrationSize,
  type IllustrationTone,
  type IllustrationVariant,
  type IllustrationVariantOptions,
  type MicroSpotAction,
} from "@phil8-li/open-illustration/catalog";

import {
  renderIllustrationHtml,
  type IllustrationHtmlOptions,
} from "@phil8-li/open-illustration/html";

import {
  renderEmailIllustrationHtml,
  type EmailIllustrationOptions,
} from "@phil8-li/open-illustration/email";

import {
  Illustration,
  IllustrationFrame,
  MicroSpotIllustration,
  illustrationAsset as reactIllustrationAsset,
  illustrationCatalog as reactIllustrationCatalog,
  illustrationNames as reactIllustrationNames,
  illustrationSizeFor as reactIllustrationSizeFor,
  microSpotIllustrations as reactMicroSpotIllustrations,
  type IllustrationProps,
  type MicroSpotIllustrationProps,
} from "@phil8-li/open-illustration/react";

import {
  IllustrationFrame as FilledFrame,
  LegacyIllustration,
  illustrationNames as filledNames,
  type IllustrationName as FilledIllustrationName,
  type IllustrationSize as FilledIllustrationSize,
} from "@phil8-li/open-illustration/react/filled";

import {
  LazyIllustrationPlayer,
  attachIllustrationAnimation,
  clearStoryCache,
  createLazyIllustrationPlayer,
  loadIllustrationStory,
  storyModuleRelativePath,
  type AttachAnimationOptions,
  type DetachAnimation,
  type IllustrationStory,
  type LazyPlayerOptions,
  type PlaySlotOptions,
  type PlayerStats,
  type StoryLoader,
} from "@phil8-li/open-illustration/animation/lazy";

export function verifyConsumer01() {
const name: IllustrationName = "welcome";
const alias: IllustrationAlias = "doorway";
const ref: IllustrationRef = alias;
const size: IllustrationSize = illustrationSizeFor(ref, "spot");
const format: IllustrationFormat = illustrationFormatFor(name);
const media: IllustrationMediaFormat = "webp";
const tone: IllustrationTone = "ink";
const action: MicroSpotAction = "add-note";

const resolved: IllustrationName = resolveIllustrationName(name);
const micro: boolean = isMicroSpotIllustration(name);
const asset = illustrationAsset(name);
const variantOpts: IllustrationVariantOptions = {
  size,
  targetWidth: 224,
  dpr: 2,
  format: media,
  tone,
  assetBase: "/illustrations",
  variantBase: "/illustrations/variants",
};
const variant: IllustrationVariant = selectIllustrationVariant(ref, variantOpts);
const srcSet = buildIllustrationSrcSet(ref, { size, format: "webp", tone });
const manifest = getCatalogManifest();
const manifestAsset: IllustrationManifestAsset = manifest.assets[0];

const htmlOpts: IllustrationHtmlOptions = {
  name,
  size: "spot",
  delivery: "picture",
  darkTone: "light-ink",
  alt: "Open doorway",
  decorative: false,
  loading: "lazy",
  decoding: "async",
  caption: "Welcome",
  fallbackText: "Doorway",
  className: "card-art",
  id: "welcome-1",
  assetBase: "/illustrations",
};
const htmlOut = renderIllustrationHtml(htmlOpts);

const emailOpts: EmailIllustrationOptions = {
  name,
  size: "spot",
  width: 224,
  dpr: 2,
  tone: "ink",
  assetBase: "https://cdn.example.org/illustrations",
  alt: "Welcome",
  align: "center",
  surface: "paper-card",
  backgroundColor: "#fdfbf6",
  borderRadius: 12,
  padding: 16,
  caption: "Welcome",
  allowRelativeUrl: false,
};
const emailOut = renderEmailIllustrationHtml(emailOpts);

const reactProps: IllustrationProps = {
  name,
  size: "spot",
  targetWidth: 224,
  assetBase: "/illustrations",
  delivery: "svg-optimized",
  tone: "ink",
  darkTone: "none",
  dpr: 2,
  loading: "lazy",
  decoding: "async",
  label: "Welcome",
  fallback: null,
  onError: () => {},
};
const microProps: MicroSpotIllustrationProps = {
  action,
  assetBase: "/illustrations",
  delivery: "picture",
};
const el1 = React.createElement(Illustration, reactProps);
const el2 = React.createElement(MicroSpotIllustration, microProps);
const el3 = React.createElement(IllustrationFrame, { size: "spot" }, el1);

const filledName: FilledIllustrationName = filledNames[0];
const filledSize: FilledIllustrationSize = "spot";
const el4 = React.createElement(LegacyIllustration, { name: filledName, size: filledSize, label: "Filled" });
const el5 = React.createElement(FilledFrame, { size: filledSize }, el4);

const loader: StoryLoader = async (storyKey, relPath) => {
  const loaded: IllustrationStory = await loadIllustrationStory(storyKey);
  void relPath;
  return loaded;
};
const lazyOpts: LazyPlayerOptions = {
  baseUrl: ".",
  pauseOffscreen: true,
  respectVisibility: true,
  storyLoader: loader,
};
const player = new LazyIllustrationPlayer(lazyOpts);
const player2 = createLazyIllustrationPlayer({ baseUrl: "." });
const stats: PlayerStats = player.getStats();
const playOpts: PlaySlotOptions = { restart: true, releaseAfterHold: false, seekMs: null, intent: "hover" };
const attachOpts: AttachAnimationOptions = { baseUrl: ".", playbackRate: 1, clickToReplay: true };
const rel: string | null = storyModuleRelativePath("ink/welcome");
clearStoryCache(loader);

return {
  CATALOG_LICENSE,
  CATALOG_SCHEMA_VERSION,
  CATALOG_VERSION,
  illustrationAliases,
  illustrationCatalog,
  illustrationNames,
  illustrationVariantWidths,
  illustrationWidths,
  microSpotIllustrations,
  reactIllustrationAsset,
  reactIllustrationCatalog,
  reactIllustrationNames,
  reactIllustrationSizeFor,
  reactMicroSpotIllustrations,
  format,
  resolved,
  micro,
  asset,
  variant,
  srcSet,
  manifestAsset,
  htmlOut,
  emailOut,
  el1,
  el2,
  el3,
  el4,
  el5,
  player2,
  stats,
  playOpts,
  attachOpts,
  rel,
  attachIllustrationAnimation,
};
}
export type CheckDetach = DetachAnimation;
