/** An error in a scene file. `where` is the path to the bad value, for example `parts.pencil.strokes[2]`. */
export class SceneError extends Error {
  constructor(code, where, message) {
    super(`${where}: ${message} (${code})`);
    this.name = "SceneError";
    this.code = code;
    this.where = where;
  }
}
