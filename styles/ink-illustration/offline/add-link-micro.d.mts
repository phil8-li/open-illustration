export declare const name: "add-link-micro";
export declare const width: number;
export declare const height: number;
export declare const stillSvg: string;
export declare const animatedSvg: string;

export interface OfflineIllustrationOptions {
  animated?: boolean;
  size?: "micro-spot" | "inline" | "compact" | "spot" | "hero" | "canvas";
  targetWidth?: number;
  alt?: string;
  decorative?: boolean;
  className?: string;
  id?: string;
  idPrefix?: string;
  tone?: "ink" | "light-ink";
}

export interface OfflineIllustrationResult {
  html: string;
  width: number;
  height: number;
  decorative: boolean;
  alt: string;
}

export declare function renderOfflineHtml(options?: OfflineIllustrationOptions): OfflineIllustrationResult;
