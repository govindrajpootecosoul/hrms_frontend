const inflight = new Map();
const lastFetchAt = new Map();

/**
 * Deduplicate identical API calls across remounts / sibling components.
 * Returns null when skipped due to min gap or duplicate in-flight request.
 */
export async function dedupedFetch(key, minGapMs, fetchFn) {
  const now = Date.now();
  if (inflight.has(key)) return inflight.get(key);

  const last = lastFetchAt.get(key) || 0;
  if (now - last < minGapMs) return null;

  const promise = Promise.resolve()
    .then(fetchFn)
    .finally(() => {
      inflight.delete(key);
      lastFetchAt.set(key, Date.now());
    });

  inflight.set(key, promise);
  return promise;
}
