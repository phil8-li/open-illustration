import { illustrationCatalog, oneOf, roundTargetWidth } from "./ink-core.js";
export const illustrationStates = Object.freeze(["loading", "empty", "offline", "error"]);
const scenes = {
    loading: ["loading", "loading-micro"],
    empty: ["empty", null],
    offline: ["offline", "offline-micro"],
    error: ["load-error", "load-error-micro"],
};
export function resolveStateIllustration(state, options = {}) {
    if (!options || typeof options !== "object" || Array.isArray(options))
        throw new Error("options must be an object");
    for (const field of Reflect.ownKeys(options))
        oneOf(field, "option", ["targetWidth"]);
    const { targetWidth } = options;
    const micro = targetWidth !== undefined && roundTargetWidth(targetWidth) <= 72;
    const key = state;
    if (!illustrationStates.includes(key))
        return { state: "unknown", name: null, retry: true };
    const scene = scenes[key][micro ? 1 : 0];
    const name = scene && Object.hasOwn(illustrationCatalog, scene) ? scene : null;
    return { state: key, name, retry: key === "offline" || key === "error" };
}
