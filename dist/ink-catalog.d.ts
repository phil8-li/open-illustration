import { illustrationAsset, type IllustrationFormat, type IllustrationName, type IllustrationSize } from "./ink-core.js";
import { type IllustrationGuideEntry } from "./ink-guide.js";
export * from "./ink-core.js";
export * from "./ink-guide.js";
export * from "./ink-state.js";
export type IllustrationManifestAsset = ReturnType<typeof illustrationAsset> & {
    name: IllustrationName;
    format: IllustrationFormat;
    defaultSize: IllustrationSize;
    variantWidths: readonly number[];
};
export declare function getCatalogManifest(): {
    readonly version: "1.1.0";
    readonly schemaVersion: 1;
    readonly license: "MIT";
    readonly aliases: {
        readonly "empty-notes": "add-note-micro";
        readonly "empty-project": "first-project";
        readonly doorway: "welcome";
        readonly "create-project": "first-project-micro";
        readonly "add-note": "add-note-micro";
        readonly wait: "loading-micro";
        readonly retry: "load-error-micro";
        readonly reconnect: "offline-micro";
        readonly "add-link": "add-link-micro";
        readonly invite: "invite-micro";
    };
    readonly widths: Record<IllustrationSize, number>;
    readonly variantWidths: {
        readonly "micro-spot": readonly [128, 192];
        readonly compact: readonly [320, 448, 800];
        readonly canvas: readonly [320, 640, 1040];
    };
    readonly count: number;
    readonly assets: (IllustrationManifestAsset & IllustrationGuideEntry)[];
};
