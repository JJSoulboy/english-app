// "Would a stranger understand?" The server hears each recorded answer twice: with the lesson's
// phrases as a hint (did they say the right thing?) and with no hint (what someone with no context hears).
// Pure functions, so they can be tested without a mic.
import { words } from "./match.js";

const FILLER = new Set(["a", "an", "the", "uh", "um", "oh", "ah"]);

// Words the hinted transcript has but the no-hint one doesn't: probably unclear to a stranger.
export function unclearWords(heard, plain) {
  const plainWords = new Set(words(plain || ""));
  return [...new Set(words(heard || ""))].filter((word) => !plainWords.has(word) && !FILLER.has(word));
}
