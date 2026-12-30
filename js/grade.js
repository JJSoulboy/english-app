// First look at an answer in the checkout conversation: which known phrases are in it, and do they fit?
import { matchKit } from "./match.js";
import { ASK_AGAIN } from "./phrases.js";

// Returns { result, said, slow }
//   result: "silent"    nothing heard
//           "good"      the learner said a phrase that fits this line
//           "ask_again" the learner asked for help or a repeat (always fine: that's the point of Lesson 0)
//           "miss"      heard something, but no fitting phrase
//   said:   phrase ids found in what the learner said
//   slow:   true if the learner asked for slower speech
export function grade(item, guesses, kit) {
  if (guesses.length === 0) return { result: "silent", said: [], slow: false };
  const said = matchKit(guesses, kit);
  const slow = said.includes("slowly");
  if (said.some((id) => item.good.includes(id))) return { result: "good", said, slow };
  if (said.some((id) => ASK_AGAIN.includes(id))) return { result: "ask_again", said, slow };
  return { result: "miss", said, slow };
}
