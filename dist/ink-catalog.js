import { CATALOG_LICENSE, CATALOG_SCHEMA_VERSION, CATALOG_VERSION, illustrationAliases, illustrationAsset, illustrationFormatFor, illustrationNames, illustrationSizeFor, illustrationVariantWidths, illustrationWidths, } from "./ink-core.js";
import { illustrationGuide } from "./ink-guide.js";
export * from "./ink-core.js";
export * from "./ink-guide.js";
export * from "./ink-state.js";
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
