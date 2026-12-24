import { CATALOG_LICENSE, CATALOG_SCHEMA_VERSION, CATALOG_VERSION, illustrationAliases, illustrationAsset, illustrationFormatFor, illustrationNames, illustrationSizeFor, illustrationVariantWidths, illustrationWidths, } from "./ink-core.js";
import { illustrationGuide } from "./ink-guide.js";
// The renderers import ./ink-core.js instead, so the meaning data loads only for a host that asks for the catalog.
export * from "./ink-core.js";
export * from "./ink-guide.js";
export function getCatalogManifest() {
    const assets = illustrationNames.map(name => {
        const format = illustrationFormatFor(name);
        return {
            name, ...illustrationAsset(name), format, defaultSize: illustrationSizeFor(name), variantWidths: illustrationVariantWidths[format],
            ...illustrationGuide[name],
        };
    });
    return {
        version: CATALOG_VERSION, schemaVersion: CATALOG_SCHEMA_VERSION, license: CATALOG_LICENSE,
        aliases: illustrationAliases, widths: illustrationWidths, variantWidths: illustrationVariantWidths,
        count: assets.length, assets,
    };
}
