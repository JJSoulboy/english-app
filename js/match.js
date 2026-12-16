// Pure functions (no browser APIs), so they can be tested on their own.

// "I don’t understand." -> ["i", "do", "not", "understand"]
export function words(text) {
  return text
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/n't\b/g, " not")
    .replace(/[^a-z0-9' ]+/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

export function phraseMatches(phrase, wordList) {
  return phrase.needs.every((group) => group.some((word) => wordList.includes(word)));
}

// guesses: what the speech recognizer thinks the learner said (several guesses).
// Returns the ids of every kit phrase found in any guess, in kit order.
export function matchKit(guesses, kit) {
  const found = new Set();
  for (const guess of guesses) {
    const wordList = words(guess);
    for (const phrase of kit) {
      if (phraseMatches(phrase, wordList)) found.add(phrase.id);
    }
  }
  return kit.filter((phrase) => found.has(phrase.id)).map((phrase) => phrase.id);
}
