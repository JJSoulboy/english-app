import { words, matchKit } from "./match.js";
import { KIT } from "./kit.js";
import { LESSON0 } from "./lesson0.js";
import { grade } from "./grade.js";
import { pickRandom } from "./pick.js";
import { LESSONS } from "./lessons.js";

const results = [];

function test(name, fn) {
  try {
    fn();
    results.push({ name, ok: true });
  } catch (error) {
    results.push({ name, ok: false, why: error.message });
  }
}

function equal(actual, expected) {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  if (a !== b) throw new Error("expected " + b + ", got " + a);
}

test("words: lowercase, no punctuation", () => equal(words("Sorry?"), ["sorry"]));
test("words: expands n't", () => equal(words("I don't understand."), ["i", "do", "not", "understand"]));
test("words: curly apostrophe from phone keyboards", () => equal(words("I don’t"), ["i", "do", "not"]));

for (const phrase of KIT) {
  test("kit phrase matches its own text: " + phrase.en, () => {
    if (!matchKit([phrase.en], KIT).includes(phrase.id)) throw new Error("no match");
  });
}

test("one answer can match two phrases", () => equal(matchKit(["No, thank you."], KIT), ["no", "thank_you"]));
test("needs every group: 'English' alone is not 'a little English'", () => equal(matchKit(["English"], KIT), []));
test("loose: 'slow please' counts as 'Slowly, please.'", () => equal(matchKit(["slow please"], KIT), ["slowly"]));
test("looks at every guess, not just the first", () => equal(matchKit(["so free", "sorry"], KIT), ["sorry"]));
test("'I don't know' is not 'No'", () => equal(matchKit(["I don't know"], KIT), []));
test("unrelated words match nothing", () => equal(matchKit(["banana"], KIT), []));
test("nothing heard matches nothing", () => equal(matchKit([], KIT), []));

for (const lesson of LESSONS) {
  const ids = [...KIT, ...lesson.phrases].map((phrase) => phrase.id);
  for (const item of lesson.drills) {
    test("lesson " + lesson.number + " uses real phrase ids: " + item.en, () => {
      for (const id of [...item.good, item.best]) {
        if (!ids.includes(id)) throw new Error("unknown phrase id " + id);
      }
    });
  }
  for (const phrase of lesson.phrases) {
    test("lesson " + lesson.number + " phrase matches its own text: " + phrase.en, () => {
      if (!matchKit([phrase.en], lesson.phrases).includes(phrase.id)) throw new Error("no match");
    });
  }
}

const bag = LESSON0[0]; // "Do you need a bag?"
test("grade: nothing heard is silent", () => equal(grade(bag, [], KIT).result, "silent"));
test("grade: 'no thanks' fits the bag question", () => equal(grade(bag, ["no thanks"], KIT).result, "good"));
test("grade: 'sorry' is asking again", () => equal(grade(bag, ["sorry"], KIT).result, "ask_again"));
test("grade: 'What?' counts as asking again", () => equal(grade(bag, ["What?"], KIT).result, "ask_again"));
test("grade: 'slowly please' asks for slow", () => equal(grade(bag, ["slowly please"], KIT).slow, true));
test("grade: a fitting answer beats asking again", () => equal(grade(bag, ["sorry no thank you"], KIT).result, "good"));
test("grade: unrelated words are a miss", () => equal(grade(bag, ["banana"], KIT).result, "miss"));

test("pickRandom: gives n items, no repeats", () => {
  const picked = pickRandom([1, 2, 3, 4, 5], 3);
  equal(picked.length, 3);
  equal(new Set(picked).size, 3);
});
test("pickRandom: n bigger than the list gives the whole list", () => equal(pickRandom([1, 2], 5).length, 2));
test("pickRandom: does not change the original list", () => {
  const list = [1, 2, 3];
  pickRandom(list, 2);
  equal(list, [1, 2, 3]);
});
test("pickRandom: same random numbers give the same order", () =>
  equal(pickRandom([1, 2, 3, 4], 4, () => 0), [2, 3, 4, 1]));

const checkout = LESSONS[1];
const checkoutPhrases = [...KIT, ...checkout.phrases];
test("checkout: 'card please' answers 'card or cash?'", () =>
  equal(grade(checkout.drills[5], ["card please"], checkoutPhrases).result, "good"));
test("checkout: 'you too' answers 'have a great day'", () =>
  equal(grade(checkout.drills[8], ["thank you you too"], checkoutPhrases).result, "good"));

const failed = results.filter((r) => !r.ok);
document.getElementById("summary").textContent =
  failed.length === 0 ? "全部通过 All " + results.length + " passed" : failed.length + " failed";
document.getElementById("results").innerHTML = results
  .map((r) => "<li>" + (r.ok ? "✅ " : "❌ ") + r.name + (r.ok ? "" : " — " + r.why) + "</li>")
  .join("");
