/**
 * An error in a scene program. `path` is the place in the program, for example `parts.light.at`,
 * and `at` is the place in the picture when there is one.
 */
export class SceneError extends Error {
  constructor(code, path, text, { scene, at, hint } = {}) {
    super(`${scene ? `${scene}: ` : ""}${path} ${text}${hint ? `. ${hint}` : ""} [${code}]`);
    this.name = "SceneError";
    Object.assign(this, { code, scene, path, at, hint, text });
  }
}

/** Throw every problem at once. The first one is the message, `errors` has them all. */
export function throwAll(errors, scene) {
  if (!errors.length) return;
  const [first] = errors;
  const error = new SceneError(first.code, first.path, first.text, { ...first, scene });
  if (errors.length > 1) error.message += `, and ${errors.length - 1} more: ${errors.slice(1).map((e) => `${e.path} ${e.text} [${e.code}]`).join("; ")}`;
  error.errors = errors;
  throw error;
}

export const choose = (names) => `Choose from ${names.join(", ")}`;
