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
