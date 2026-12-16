// Decide how the learner's spoken answer to one drill went. Pure function: easy to test.
import { matchKit } from "./match.js";
import { ASK_AGAIN } from "./kit.js";

// Returns { result, said, slow }
//   result: "silent"    nothing heard
//           "good"      the learner said a kit phrase that fits this line
//           "ask_again" the learner asked the stranger to repeat (always fine: that's the point of Lesson 0)
//           "miss"      heard something, but no fitting kit phrase
//   said:   kit ids found in what the learner said
//   slow:   true if the learner asked for slower speech
export function grade(item, guesses, kit) {
  if (guesses.length === 0) return { result: "silent", said: [], slow: false };
  const said = matchKit(guesses, kit);
  const slow = said.includes("slowly");
  if (said.some((id) => item.good.includes(id))) return { result: "good", said, slow };
  if (said.some((id) => ASK_AGAIN.includes(id))) return { result: "ask_again", said, slow };
  return { result: "miss", said, slow };
}
