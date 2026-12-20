import { words, matchKit } from "./match.js";
import { KIT } from "./kit.js";
import { LESSON0 } from "./lesson0.js";
import { grade } from "./grade.js";
import { pickRandom, pickByLevel, maxLevelFor } from "./pick.js";
import { LESSONS } from "./lessons.js";
import { withLessonDone, withUnclearWords, streak, today } from "./progress.js";
import { unclearWords } from "./clarity.js";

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

test("progress: first finish records times and best", () => {
  const next = withLessonDone({ days: [], lessons: {} }, 1, 7, 9, "2026-12-19");
  equal(next, { days: ["2026-12-19"], lessons: { 1: { times: 1, best: 7, of: 9 } } });
});
test("progress: unclear words are counted", () => {
  const p = withUnclearWords(withUnclearWords({ days: [], lessons: {} }, ["thank"]), ["thank", "card"]);
  equal(p.unclear, { thank: 2, card: 1 });
});
test("progress: best score never goes down, same day counted once", () => {
  let p = withLessonDone({ days: [], lessons: {} }, 1, 8, 9, "2026-12-19");
  p = withLessonDone(p, 1, 5, 9, "2026-12-19");
  equal(p.lessons[1], { times: 2, best: 8, of: 9 });
  equal(p.days, ["2026-12-19"]);
});
test("streak: counts days in a row", () => equal(streak(["2026-12-17", "2026-12-18", "2026-12-19"], "2026-12-19"), 3));
test("streak: not practised yet today still keeps yesterday's streak", () => equal(streak(["2026-12-17", "2026-12-18"], "2026-12-19"), 2));
test("streak: a gap resets it", () => equal(streak(["2026-12-15", "2026-12-19"], "2026-12-19"), 1));
test("streak: across a month end", () => equal(streak(["2026-11-30", "2026-12-01"], "2026-12-01"), 2));
test("today: uses the local date format", () => equal(today(new Date(2026, 0, 5, 23, 30)), "2026-01-05"));

test("clarity: words a stranger missed", () => equal(unclearWords("Card, please.", "Car, peas."), ["card", "please"]));
test("clarity: nothing missed when both agree", () => equal(unclearWords("No, thank you.", "no thank you"), []));
test("clarity: filler words don't count", () => equal(unclearWords("Uh, the card.", "card"), []));
test("clarity: stranger heard nothing", () => equal(unclearWords("Sorry?", ""), ["sorry"]));

test("levels: beginners start with level 1 only", () => equal([0, 1, 2, 4, 5, 20].map(maxLevelFor), [1, 1, 2, 2, 3, 3]));
test("levels: picks only lines at or below the level", () => {
  const list = [{ level: 1 }, { level: 2 }, { level: 3 }, {}];
  equal(pickByLevel(list, 10, 2).every((item) => (item.level || 1) <= 2), true);
  equal(pickByLevel(list, 10, 2).length, 3);
});
test("levels: lesson 0 has enough easy lines for a session", () =>
  equal(LESSON0.filter((item) => item.level === 1).length >= LESSONS[0].pick, true));

const failed = results.filter((r) => !r.ok);
document.getElementById("summary").textContent =
  failed.length === 0 ? "全部通过 All " + results.length + " passed" : failed.length + " failed";
document.getElementById("results").innerHTML = results
  .map((r) => "<li>" + (r.ok ? "✅ " : "❌ ") + r.name + (r.ok ? "" : " — " + r.why) + "</li>")
  .join("");
