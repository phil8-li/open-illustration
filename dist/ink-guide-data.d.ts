import type { IllustrationName } from "./ink-core.js";
import type { IllustrationGuideEntry } from "./ink-guide.js";
export declare const pendingScenes: readonly ["search", "missing-page", "all-done", "add-link-micro", "invite-micro"];
export declare const illustrationContexts: readonly ["micro", "inline", "empty", "onboarding", "full-page", "loading", "success", "error", "recovery"];
export declare const illustrationIntents: readonly ["welcome", "start", "create", "write", "organize", "remember", "resume", "invite", "collaborate", "converse", "share", "notify", "schedule", "review", "sign-in", "wait", "retry", "reconnect", "search", "recover", "finish", "connect"];
export declare const illustrationEmotions: readonly ["calm", "warm", "focused", "proud", "curious"];
export declare const illustrationGuide: Readonly<Record<IllustrationName, IllustrationGuideEntry>>;
