// "Would a stranger understand?" The server hears each recorded answer twice: with the lesson's
// phrases as a hint (did they say the right thing?) and with no hint (what someone with no context hears).
// Pure functions, so they can be tested without a mic.
import { words } from "./match.js";

const FILLER = new Set(["a", "an", "the", "uh", "um", "oh", "ah"]);

// Words the hinted transcript has but the no-hint one doesn't, as written ("don't", not "do not"):
// probably unclear to a stranger.
export function unclearWords(heard, plain) {
  const plainWords = new Set(words(plain || ""));
  const written = (heard || "").toLowerCase().replace(/[’‘]/g, "'").match(/[a-z]+(?:'[a-z]+)?/g) || [];
  return [...new Set(written)].filter((word) => words(word).some((part) => !plainWords.has(part) && !FILLER.has(part)));
}
