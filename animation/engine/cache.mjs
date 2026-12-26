/** Entries that a cache holds. The package has 30 scenes. */
export const CACHE_LIMIT = 64;

/** The promise of `load()`, once for each key. A failed load is forgotten. A full cache drops what was used longest ago. */
export function cached(cache, key, load) {
  const promise =
    cache.get(key) ??
    Promise.resolve()
      .then(load)
      .catch((err) => {
        if (cache.get(key) === promise) cache.delete(key);
        throw err;
      });
  cache.delete(key);
  cache.set(key, promise);
  if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value);
  return promise;
}
