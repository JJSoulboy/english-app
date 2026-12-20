// Pick n items in random order, without repeats (Fisher-Yates shuffle on a copy).
// random is a parameter so tests can pass a fixed one instead of Math.random.
export function pickRandom(list, n, random = Math.random) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, n);
}

// Harder lines unlock with practice: the first 2 sessions only level 1, then up to level 2, then all.
export function maxLevelFor(timesPractised) {
  return timesPractised < 2 ? 1 : timesPractised < 5 ? 2 : 3;
}

// n random lines no harder than maxLevel (lines without a level count as level 1).
export function pickByLevel(list, n, maxLevel, random = Math.random) {
  return pickRandom(list.filter((item) => (item.level || 1) <= maxLevel), n, random);
}
