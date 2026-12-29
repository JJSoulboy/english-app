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

// How hard "自己试试" is: which lines, how fast. The learner goes up or down with a button.
// It never gets harder by itself: practising a lot is not the same as finding it easy.
export const RUNGS = [
  { level: 1, speed: 0.75 },
  { level: 1, speed: 1 },
  { level: 2, speed: 0.75 },
  { level: 2, speed: 1 },
  { level: 3, speed: 1 },
];

// n random lines no harder than maxLevel (lines without a level count as level 1).
export function pickByLevel(list, n, maxLevel, random = Math.random) {
  return pickRandom(list.filter((item) => (item.level || 1) <= maxLevel), n, random);
}
