/**
 * Lightweight sessionStorage fetch cache for screen-level data reuse.
 */

const PREFIX = 'vl_fetch_cache:';

export function readClientCache(key) {
  if (typeof window === 'undefined' || !key) return null;
  try {
    const raw = sessionStorage.getItem(`${PREFIX}${key}`);
    if (!raw) return null;
    const row = JSON.parse(raw);
    if (!row || Date.now() > (row.expiresAt || 0)) {
      sessionStorage.removeItem(`${PREFIX}${key}`);
      return null;
    }
    return row.data ?? null;
  } catch {
    return null;
  }
}

export function writeClientCache(key, data, ttlMs = 300000) {
  if (typeof window === 'undefined' || !key) return;
  try {
    sessionStorage.setItem(
      `${PREFIX}${key}`,
      JSON.stringify({ data, expiresAt: Date.now() + ttlMs })
    );
  } catch {
    // quota
  }
}

export async function fetchWithClientCache(url, { key, ttlMs = 300000, init } = {}) {
  const cacheKey = key || url;
  const hit = readClientCache(cacheKey);
  if (hit != null) return hit;

  const res = await fetch(url, init);
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  const json = await res.json();
  writeClientCache(cacheKey, json, ttlMs);
  return json;
}
