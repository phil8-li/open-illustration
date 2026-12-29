const drawn = (scenes) => Object.fromEntries(Object.entries(scenes).map(([name, { svg, png = svg, ...scene }]) => [name, {
        ...scene, src: `/illustrations/${name}-v${svg}.svg`, rasterSrc: `/illustrations/${name}-v${png}.png`, width: 1448, height: 1086,
    }]));
export const illustrationCatalog = drawn({
    "add-note-micro": { "id": "A20", "title": "Make the first mark", "description": "A short pencil makes the first stroke on a note page.", "svg": 2 },
    "first-project-micro": { "id": "A19", "title": "A home for the first page", "description": "A hand places the first page into a project folder.", "svg": 2 },
    "artifacts": { "id": "A01", "title": "Give an idea a shape", "description": "A helpful paperclip holds project work steady.", "svg": 3, "png": 2 },
    "memory": { "id": "A02", "title": "Keep what matters", "description": "A person deliberately marks a useful place in a notebook.", "svg": 3, "png": 2 },
    "team": { "id": "A03", "title": "Invite someone to join", "description": "Two people exchange a project invitation.", "svg": 3, "png": 2 },
    "welcome": { "id": "A04", "title": "A place to begin", "description": "A person enters through an open door held by a pencil.", "svg": 3, "png": 2 },
    "context": { "id": "A05", "title": "Bring context together", "description": "Hands gather relevant pages into one clip.", "svg": 3, "png": 2 },
    "first-project": { "id": "A06", "title": "Start a small place", "description": "A person opens a project folder for its first contribution.", "svg": 3, "png": 2 },
    "share": { "id": "A07", "title": "Choose what to share", "description": "A hand selects one page to display while the notebook stays closed.", "svg": 3, "png": 2 },
    "collaboration": { "id": "A08", "title": "Different things, useful together", "description": "A paperclip and a pencil hold one piece of work together.", "svg": 3, "png": 2 },
    "sign-in": { "id": "A09", "title": "Unlock your work", "description": "A hand turns a key in the lock on personal work.", "svg": 3, "png": 2 },
    "notifications": { "id": "A10", "title": "Pick up an update", "description": "A hand lifts a project update from an inbox beside a bell.", "svg": 3, "png": 2 },
    "chats": { "id": "A11", "title": "Start a conversation", "description": "Two hands bring speech bubbles together in conversation.", "svg": 3, "png": 2 },
    "recents": { "id": "A12", "title": "Pick up where you left off", "description": "A hand returns to a bookmarked project folder.", "svg": 3, "png": 2 },
    "automations": { "id": "A13", "title": "Choose when work happens", "description": "A hand places a project task on a calendar beside a clock.", "svg": 3, "png": 2 },
    "note-taking": { "id": "A21", "title": "Catch the thought", "description": "A clip-top pen finishes a quick shorthand stroke on an open spiral steno notepad with staggered index tabs.", "svg": 1 },
    "document-writing": { "id": "A22", "title": "Shape the draft", "description": "A focused writer guides an oversized split-nib fountain pen across a tall standing manuscript page.", "svg": 1 },
    "legal-work": { "id": "A23", "title": "Weigh the terms", "description": "A hand-drawn balance scale weighs two folded legal folios beside a closed ribbed-spine law volume.", "svg": 1 },
    "welcome-canvas": { "id": "A14", "title": "Room for your work", "description": "A person opens a workroom with project pages, references and conversations ready to continue.", "svg": 2 },
    "chats-canvas": { "id": "A15", "title": "Talk through the work", "description": "People discuss a project with references and shared conversation in view.", "svg": 2 },
    "notifications-canvas": { "id": "A16", "title": "From update to understanding", "description": "A person reviews a project update alongside the work it refers to.", "svg": 2 },
    "recents-canvas": { "id": "A17", "title": "Return to a project", "description": "A person reopens a bookmarked project and lays out its working pages.", "svg": 2 },
    "automations-canvas": { "id": "A18", "title": "Give work a schedule", "description": "A person arranges recurring work around a calendar and its results.", "svg": 2 },
    "loading": { "id": "A24", "title": "Give it a moment", "description": "Sand falls through the neck of a wooden timer onto a small mound.", "svg": 2 },
    "load-error": { "id": "A25", "title": "A wheel came loose", "description": "A loose wheel stands beside a handcart with an exposed axle.", "svg": 3 },
    "offline": { "id": "A26", "title": "The line came loose", "description": "A string has slipped off one of two tin-can telephones and rests slack between them.", "svg": 2 },
    "empty": { "id": "A27", "title": "Room for the first thing", "description": "An open lidded pot stands empty with its lid resting against the side.", "svg": 2 },
    "loading-micro": { "id": "A28", "title": "A moment to wait", "description": "A simple sand timer with a falling sand drop above a small mound.", "svg": 3 },
    "load-error-micro": { "id": "A29", "title": "One wheel off", "description": "A small tilted cart rests on one wheel beside an exposed axle and a loose wheel.", "svg": 3 },
    "offline-micro": { "id": "A30", "title": "A loose line", "description": "Two small tin cans face across a snapped line with open space in the middle.", "svg": 2 },
    "search": { "id": "A31", "title": "Shine a light on it", "description": "A flashlight finds a page in a small pile of notes.", "svg": 1 },
    "missing-page": { "id": "A32", "title": "This page is missing", "description": "A hand holds up a document page with a jigsaw piece missing from its corner.", "svg": 1 },
    "all-done": { "id": "A33", "title": "Every box is ticked", "description": "A clipboard has all boxes ticked, and the pencil rests.", "svg": 1 },
    "add-link-micro": { "id": "A34", "title": "Two pages, one link", "description": "Two sheets are joined by two links of a chain.", "svg": 1 },
    "invite-micro": { "id": "A35", "title": "Come on in", "description": "A card with two eyes pops out of a wax-sealed invitation envelope.", "svg": 1 },
});
export const illustrationNames = Object.keys(illustrationCatalog);
export const illustrationWidths = { "micro-spot": 64, inline: 112, compact: 160, spot: 224, hero: 400, canvas: 520 };
export const microSpotIllustrations = {
    "create-project": "first-project-micro",
    "add-note": "add-note-micro",
    wait: "loading-micro",
    retry: "load-error-micro",
    reconnect: "offline-micro",
    "add-link": "add-link-micro",
    invite: "invite-micro",
};
export function oneOf(value, field, allowed) {
    if (allowed.includes(value))
        return value;
    throw new Error(`Unknown ${field} "${String(value)}". Use one of: ${allowed.join(", ")}`);
}
export function isMicroSpotIllustration(name) {
    const canonical = resolveIllustrationName(name);
    return Object.values(microSpotIllustrations).some((master) => master === canonical);
}
export function illustrationSizeFor(name, requested) {
    const canonical = resolveIllustrationName(name);
    const micro = isMicroSpotIllustration(canonical);
    const size = oneOf(requested ?? (micro ? "micro-spot" : "spot"), "illustration size", Object.keys(illustrationWidths));
    if (micro !== (size === "micro-spot")) {
        throw new Error(`Illustration ${canonical} cannot use ${size}: micro-spots require a dedicated micro master and frame`);
    }
    return size;
}
export function illustrationAsset(name) {
    return illustrationCatalog[resolveIllustrationName(name)];
}
export const CATALOG_SCHEMA_VERSION = 1;
export const CATALOG_VERSION = "1.1.0";
export const CATALOG_LICENSE = "MIT";
export const illustrationVariantWidths = {
    "micro-spot": [128, 192],
    compact: [320, 448, 800],
    canvas: [320, 640, 1040],
};
export const illustrationAliases = {
    ...microSpotIllustrations,
    "empty-notes": "add-note-micro",
    "empty-project": "first-project",
    doorway: "welcome",
};
export function resolveIllustrationName(input) {
    if (typeof input === "string") {
        if (Object.hasOwn(illustrationCatalog, input))
            return input;
        if (Object.hasOwn(illustrationAliases, input))
            return illustrationAliases[input];
    }
    throw new Error(`Unknown illustration "${input}". Try "welcome", "add-note" or "chats-canvas".`);
}
export function illustrationFormatFor(ref) {
    const name = resolveIllustrationName(ref);
    if (isMicroSpotIllustration(name))
        return "micro-spot";
    return name.endsWith("-canvas") ? "canvas" : "compact";
}
function assetDirectory(base) {
    const normalized = base.replace(/[\u0000-\u001f]/g, "").trim();
    if (/^[a-z][a-z\d+.-]*:/i.test(normalized) && !/^https?:\/\//i.test(normalized)) {
        throw new Error("Use an HTTP(S) URL or a relative path for illustration assets");
    }
    return normalized.replace(/\/+$/, "");
}
function assetDirectories(options) {
    const base = assetDirectory(options.assetBase ?? "/illustrations");
    return { base, variants: assetDirectory(options.variantBase ?? `${base}/variants`) };
}
function rasterPath(base, name, width, format, tone) {
    const suffix = tone === "light-ink" ? "-dark" : "";
    return `${base}/${format}/${name}-${width}w${suffix}.${format}`;
}
function positive(value, option) {
    if (!Number.isFinite(value) || value <= 0)
        throw new RangeError(`${option} must be finite and positive`);
    return value;
}
export function roundTargetWidth(targetWidth) {
    return Math.max(1, Math.round(positive(targetWidth, "targetWidth")));
}
export function widthFits(format, displayWidth) {
    return format === "micro-spot" ? displayWidth <= 96 : displayWidth > 72;
}
export function selectIllustrationVariant(ref, options = {}) {
    const { targetWidth, dpr = 1, format: requested = "auto", tone = "ink" } = options;
    const name = resolveIllustrationName(ref);
    const asset = illustrationAsset(name);
    const format = illustrationFormatFor(name);
    const size = illustrationSizeFor(name, options.size);
    let displayWidth = illustrationWidths[size];
    if (targetWidth !== undefined) {
        displayWidth = roundTargetWidth(targetWidth);
        if (!widthFits(format, displayWidth)) {
            throw new RangeError(`Illustration ${name} cannot use targetWidth ${targetWidth} (rounds to ${displayWidth}px): micro-spots require rounded displayWidth <= 96px and full scenes > 72px. Try findIllustrations({ targetWidth: ${displayWidth} }) for scenes that fit.`);
        }
    }
    const displayHeight = Math.round(displayWidth * 0.75);
    const density = Math.min(options.saveData ? 1 : 4, Math.max(1, positive(dpr, "dpr")));
    const widths = illustrationVariantWidths[format];
    const width = widths.find(w => w >= displayWidth * density) ?? widths[widths.length - 1];
    oneOf(requested, "media format", ["auto", "svg", "svg-optimized", "webp", "png"]);
    const mediaFormat = requested === "auto" ? "webp" : requested;
    oneOf(tone, "illustration tone", ["ink", "light-ink"]);
    const { base, variants } = assetDirectories(options);
    const masterRasterSrc = `${base}/${asset.rasterSrc.split("/").at(-1)}`;
    const png = rasterPath(variants, name, width, "png", tone);
    const spare = widths.find(w => w > width) ?? widths[widths.length - 2];
    const vector = mediaFormat === "svg" || mediaFormat === "svg-optimized";
    const svgBase = mediaFormat === "svg" ? base : `${variants}/svg`;
    const src = vector ? `${svgBase}/${asset.src.split("/").at(-1)}` : rasterPath(variants, name, width, mediaFormat, tone);
    return {
        name, resolvedFromAlias: ref === name ? null : ref,
        id: asset.id, format, size, displayWidth, displayHeight,
        naturalWidth: vector ? asset.width : width,
        naturalHeight: vector ? asset.height : width * 0.75,
        dpr: density, mediaFormat, tone, src,
        fallbackSrc: mediaFormat !== "png" ? png : tone === "ink" ? masterRasterSrc : rasterPath(variants, name, spare, "png", tone),
        masterRasterSrc, license: CATALOG_LICENSE, catalogVersion: CATALOG_VERSION,
    };
}
export function buildIllustrationSrcSet(ref, options = {}) {
    const { format = "webp" } = options;
    if (format !== "webp" && format !== "png")
        throw new Error("A srcset requires webp or png");
    const { name, format: composition, displayWidth, naturalWidth, tone } = selectIllustrationVariant(ref, options);
    const { variants } = assetDirectories(options);
    const srcSet = illustrationVariantWidths[composition].filter(width => !options.saveData || width <= naturalWidth).map(width => {
        const path = rasterPath(variants, name, width, format, tone).replace(/[\s,]/g, encodeURIComponent);
        return `${path} ${width}w`;
    }).join(", ");
    return { srcSet, sizes: `(max-width: ${displayWidth}px) 100vw, ${displayWidth}px` };
}
