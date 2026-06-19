/**
 * Fisher–Yates shuffle (in-place copy).
 */
export function shuffleArray(items) {
  const array = [...items];
  for (let i = array.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

/**
 * @param {Array<{ key: string, label?: string, emoji?: string, image?: string }>} pairs
 */
export function createDeck(pairs) {
  const doubled = shuffleArray(pairs.flatMap((pair) => [pair, pair]));
  return doubled.map((pair, index) => ({
    id: index,
    pairKey: pair.key,
    label: pair.label || pair.key,
    emoji: pair.image ? null : (pair.emoji || '?'),
    image: pair.image || null,
    isFlipped: false,
    isMatched: false,
  }));
}

export function formatTime(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function getBestScore(storageKey) {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.moves !== 'number' || typeof parsed?.timeSeconds !== 'number') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveBestScore(storageKey, moves, timeSeconds) {
  const current = getBestScore(storageKey);
  const candidate = { moves, timeSeconds, date: new Date().toISOString() };

  const isBetter =
    !current ||
    moves < current.moves ||
    (moves === current.moves && timeSeconds < current.timeSeconds);

  if (isBetter && typeof window !== 'undefined') {
    localStorage.setItem(storageKey, JSON.stringify(candidate));
    return candidate;
  }

  return current;
}
