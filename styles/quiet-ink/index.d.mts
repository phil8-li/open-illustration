import type { QuietInkRecipe, SetKindName } from "./recipe.mjs";

export declare const SET_NAME: "quiet-ink";
export declare const SET_ID_PREFIX: "quiet";
export declare const quietInkRecipe: QuietInkRecipe;
export declare const quietInkCatalog: Readonly<Record<string, QuietInkCatalogRecord>>;
export declare const quietInkProvenance: Readonly<{
  readonly version: 1;
  readonly set: "quiet-ink";
  readonly assets: Readonly<Record<string, unknown>>;
}>;

export type ListSpotToken = "list-spot";

export type ListSpotAllowedPlacement = "how-to-list" | "checklist" | "first-run-checklist";
export type ListSpotRefusedPlacement =
  | "menu"
  | "table-row"
  | "dialog"
  | "settings"
  | "search-field"
  | "search-no-results";
export type ListSpotPlacement = ListSpotAllowedPlacement | ListSpotRefusedPlacement;

export type ListSpotVerb =
  | "write"
  | "file-away"
  | "ask"
  | "assign"
  | "mention"
  | "invite"
  | "comment"
  | "schedule"
  | "share"
  | "search"
  | "record"
  | "undo";

export interface QuietInkCatalogRecord {
  readonly id?: `quiet/${string}`;
  readonly kind: SetKindName;
  readonly src: string;
  readonly width?: number;
  readonly height?: number;
  readonly title?: string;
  readonly description?: string;
  readonly keywords?: readonly string[];
  readonly alt?: string;
  readonly icon?: string | null;
  readonly motion?: string | null;
  readonly status?: "planned" | "pending-review" | "released" | "registered";
}

export interface QuietInkEntry {
  readonly id: string;
  readonly name: string;
  readonly kind: SetKindName;
  readonly token: ListSpotToken | SetKindName;
  readonly src: string;
  readonly width: number;
  readonly height: number;
  readonly frameWidth: number;
  readonly frameHeight: number;
  readonly title: string;
  readonly description: string;
  readonly keywords: readonly string[];
  readonly alt: string;
  readonly icon: string | null;
  readonly motion: string | null;
  readonly status: string;
}

export interface ListSpotSpec {
  readonly id: `quiet/${ListSpotVerb}`;
  readonly name: ListSpotVerb;
  readonly kind: "spot";
  readonly token: ListSpotToken;
  readonly src: `spot/${ListSpotVerb}.svg`;
  readonly width: number;
  readonly height: number;
  readonly title: string;
  readonly description: string;
  readonly keywords: readonly string[];
  readonly icon: string | null;
}

export interface ListSpotFrame {
  readonly token: ListSpotToken;
  readonly width: number;
  readonly height: number;
  readonly viewBox: readonly [number, number];
  readonly aspectRatio: "1 / 1";
}

export interface ListSpotQuery {
  placement?: ListSpotPlacement;
  text?: string;
  name?: string;
  targetWidth?: number;
  includePlanned?: boolean;
}

export interface ListSpotMatch {
  readonly name: string;
  readonly id: string;
  readonly score: number;
  readonly reasons: readonly string[];
  readonly entry: QuietInkEntry;
}

export interface ListSpotAsset {
  readonly id: string;
  readonly name: string;
  readonly kind: "spot";
  readonly token: ListSpotToken;
  readonly src: string;
  readonly width: number;
  readonly height: number;
  readonly viewBox: string;
  readonly alt: string;
}

export interface ListSpotHtmlResult extends ListSpotAsset {
  readonly decorative: boolean;
  readonly html: string;
}

export declare const LIST_SPOT_TOKEN: ListSpotToken;
export declare const LIST_SPOT_SIZE: Readonly<{
  readonly token: ListSpotToken;
  readonly kind: "spot";
  readonly width: number;
  readonly height: number;
  readonly minWidth: 32;
  readonly maxWidth: 48;
  readonly viewBox: readonly [number, number];
  readonly aspectRatio: "1 / 1";
  readonly textSizePt: readonly [15, 16];
  readonly motion: "still";
}>;

export declare const LIST_SPOT_ALLOWED_PLACEMENTS: readonly ListSpotAllowedPlacement[];
export declare const LIST_SPOT_REFUSED_PLACEMENTS: readonly ListSpotRefusedPlacement[];
export declare const LIST_SPOT_PLACEMENTS: readonly ListSpotPlacement[];
export declare const LIST_SPOT_VERBS: readonly ListSpotVerb[];
export declare const listSpotSpecs: Readonly<Record<ListSpotVerb, ListSpotSpec>>;

export declare function isListSpotPlacementAllowed(placement: ListSpotPlacement): boolean;
export declare function listSpotSizeFor(
  entryOrKind?: SetKindName | { kind: SetKindName },
  options?: { token?: ListSpotToken; targetWidth?: number }
): ListSpotFrame;
export declare function getQuietInkIllustration(
  nameOrId: string,
  options?: { catalog?: Readonly<Record<string, QuietInkCatalogRecord>> }
): QuietInkEntry | null;
export declare function getListSpot(
  nameOrId: string,
  options?: { includePlanned?: boolean; catalog?: Readonly<Record<string, QuietInkCatalogRecord>> }
): QuietInkEntry | null;
export declare function listQuietInk(options?: {
  kind?: SetKindName;
  placement?: ListSpotPlacement;
  includePlanned?: boolean;
  catalog?: Readonly<Record<string, QuietInkCatalogRecord>>;
}): QuietInkEntry[];
export declare function findListSpots(
  query?: ListSpotQuery,
  options?: { limit?: number; catalog?: Readonly<Record<string, QuietInkCatalogRecord>> }
): ListSpotMatch[];
export declare function selectListSpotAsset(
  nameOrId: string,
  options?: {
    assetBase?: string;
    placement?: ListSpotPlacement;
    token?: ListSpotToken;
    targetWidth?: number;
    catalog?: Readonly<Record<string, QuietInkCatalogRecord>>;
  }
): ListSpotAsset;
export declare function renderListSpotHtml(
  nameOrId: string,
  options?: {
    assetBase?: string;
    placement?: ListSpotPlacement;
    token?: ListSpotToken;
    targetWidth?: number;
    alt?: string;
    decorative?: boolean;
    className?: string;
    catalog?: Readonly<Record<string, QuietInkCatalogRecord>>;
  }
): ListSpotHtmlResult;
export declare function getQuietInkManifest(options?: {
  catalog?: Readonly<Record<string, QuietInkCatalogRecord>>;
}): Readonly<{
  readonly set: "quiet-ink";
  readonly version: 1;
  readonly idPrefix: "quiet";
  readonly count: number;
  readonly counts: Readonly<Record<SetKindName, number>>;
  readonly listSpotToken: ListSpotToken;
  readonly plannedListSpots: number;
}>;
