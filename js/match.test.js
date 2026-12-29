import { words, matchKit } from "./match.js";
import { KIT } from "./kit.js";
import { LESSON0, LESSON0_STEPS } from "./lesson0.js";
import { grade } from "./grade.js";
import { pickRandom, pickByLevel, RUNGS } from "./pick.js";
import { LESSONS } from "./lessons.js";
import { loadProgress, withLessonDone, withStepDone, withUnclearWords, streak, today } from "./progress.js";
import { unclearWords } from "./clarity.js";
import { review, reviewRepeat, reviewClosest, suggest, fullAnswer } from "./review.js";
import { meaning } from "./dict.js";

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

test("difficulty: starts with easy lines, slowly; no step up makes both harder at once", () => {
  equal(RUNGS[0], { level: 1, speed: 0.75 });
  for (let i = 1; i < RUNGS.length; i++) {
    const levelUp = RUNGS[i].level - RUNGS[i - 1].level;
    const faster = RUNGS[i].speed > RUNGS[i - 1].speed;
    if (levelUp > 1 || (levelUp === 1 && faster)) throw new Error("too big a jump at " + i);
  }
});
test("levels: picks only lines at or below the level", () => {
  const list = [{ level: 1 }, { level: 2 }, { level: 3 }, {}];
  equal(pickByLevel(list, 10, 2).every((item) => (item.level || 1) <= 2), true);
  equal(pickByLevel(list, 10, 2).length, 3);
});
test("levels: lesson 0 has enough easy lines for a session", () =>
  equal(LESSON0.filter((item) => item.level === 1).length >= LESSONS[0].pick, true));

// ---- review: judging the actual answer ----
const everyPhrase = [...KIT, ...LESSONS[1].phrases];
function judge(question, heard) {
  const item = [...LESSONS[1].drills, ...LESSON0].find((drill) => drill.en.includes(question));
  const { result, said } = grade(item, [heard], everyPhrase);
  const id = said.find((one) => item.good.includes(one)) || said[0];
  const find = (wanted) => everyPhrase.find((phrase) => phrase.id === wanted);
  return review(item, heard, result, id ? find(id) : null, find(item.best));
}
const CASES = [
  // question, what was said, verdict, better sentence
  ["Do you need a bag today", "No, thank you.", "great", ""],
  ["Do you need a bag today", "no", "better", "No, thank you."],
  ["Do you need a bag today", "yes", "better", "Yes, please."],
  ["Do you need a bag today", "thank you", "better", "No, thank you."],
  ["Do you need a bag today", "card please", "off", "No, thank you."],
  ["rewards card with us", "no have card", "better", "No, I don't."],
  ["rewards card with us", "No, I don't.", "great", ""],
  ["rewards card with us", "no", "great", "No, I don't."],
  ["rewards card with us", "yes I did", "better", "Yes, I do."],
  ["rewards card with us", "no thank you", "better", "No, I don't."],
  ["rewards card with us", "yes please", "better", "Yes, I do."],
  ["Did you find everything", "yes I did", "great", ""],
  ["How's it going", "Good, thanks!", "great", ""],
  ["How's it going", "I good", "better", "Good, thanks!"],
  ["How's it going", "good", "better", "Good, thanks!"],
  ["How's it going", "yes", "off", "Good, thanks!"],
  ["Will that be card or cash", "Card, please.", "great", ""],
  ["Will that be card or cash", "I pay card", "better", "Card, please."],
  ["Will that be card or cash", "okay", "off", "Card, please."],
  ["Would you like your receipt", "thank you you too", "off", "Yes, please."],
  ["Would you like your receipt", "yes please", "great", ""],
  ["Have a great day", "thank you you too", "great", ""],
  ["Have a great day", "thank you", "better", "Thank you, you too!"],
  ["Have a great day", "thank", "better", "Thank you, you too!"],
  ["your total is", "okay", "great", ""],
  ["your total is", "One moment, please.", "great", ""],
  ["Do you need a bag today", "What?", "ask", "Sorry?"],
  ["Do you need a bag today", "Slowly, please.", "ask", ""],
  ["Do you speak English", "I speak a little English.", "great", ""],
  ["Are you ready to order", "not yet", "great", ""],
  ["what can I get started", "yes", "off", "One moment, please."],
  ["Did you find everything", "Yes, I found all of it, thank you.", "unsure", "Yes, I did."],
  ["Do you need a bag today", "banana", "unsure", "No, thank you."],
];
for (const [question, heard, verdict, better] of CASES) {
  test("review: " + question + " / " + heard, () => {
    const got = judge(question, heard);
    equal([got.verdict, got.better], [verdict, better]);
    if (!got.why) throw new Error("no explanation");
  });
}
test("the Chinese of a suggestion fits its question", () => {
  const ask = (en) => [fullAnswer({ en }, true).zh, fullAnswer({ en }, false).zh];
  equal(ask("Do you have an appointment?"), ["是的，我有。", "没有。"]);
  equal(ask("Do you speak English?"), ["是的，我会。", "不会。"]);
  equal(ask("Do you need a bag?"), ["要，谢谢。", "不用了，谢谢。"]);
});
test("every suggestion has Chinese for the sentence and for each word in it", () => {
  const tries = ["yes", "no", "no thank you", "yes please", "thank you", "card", "cash", "okay", "good", "I good", "what", "again", "no have card",
    "yes I did", "not yet", "banana", "you too", "bye", "one moment please", "I pay card", "yes I am not", "no I have not"];
  const problems = new Set();
  for (const lesson of LESSONS) {
    const all = [...KIT, ...lesson.phrases];
    const find = (id) => all.find((one) => one.id === id) || null;
    for (const item of lesson.drills) {
      const shown = [item.best, ...item.good, "sorry"].map((id) => suggest(item, find(id)));
      for (const heard of tries) {
        const { result, said } = grade(item, [heard], all);
        const got = review(item, heard, result, find(said.find((id) => item.good.includes(id)) || said[0]), find(item.best));
        if (got.better) shown.push({ en: got.better, zh: got.zh });
      }
      for (const { en, zh } of shown) {
        if (!/[\u4e00-\u9fff]/.test(zh)) problems.add("no Chinese: " + en);
        for (const word of en.match(/[A-Za-z]+(?:'[A-Za-z]+)?/g)) if (!meaning(word)) problems.add("no meaning: " + word);
      }
    }
  }
  equal([...problems], []);
});
for (const lesson of LESSONS) {
  const all = [...KIT, ...lesson.phrases];
  for (const item of lesson.drills) {
    test("review: the app never corrects its own suggestion: " + item.en, () => {
      for (const id of new Set([item.best, ...item.good])) {
        const phrase = all.find((one) => one.id === id);
        const said = suggest(item, phrase).en;
        const got = review(item, said, "good", phrase, all.find((one) => one.id === item.best));
        if (id === item.best && !["great", "ask"].includes(got.verdict)) throw new Error(said + " -> " + got.verdict + ": " + got.why);
        if (got.verdict === "off" || got.verdict === "unsure") throw new Error(said + " -> " + got.verdict);
      }
    });
  }
}

// ---- lesson 0 in small steps ----
const kitPhrase = (id) => KIT.find((phrase) => phrase.id === id);
const smallSteps = LESSON0_STEPS.filter((step) => !step.free);
for (const step of smallSteps) {
  test("small step teaches two phrases, one at a time, before using them: " + step.title, () => {
    const learned = [];
    for (const item of step.drills) {
      if (item.learn) {
        if (!kitPhrase(item.learn) || !item.when) throw new Error("bad item " + item.learn);
        learned.push(item.learn);
      } else {
        if (!item.zh || !item.tell) throw new Error("no Chinese for " + item.en);
        for (const id of item.say) if (!learned.includes(id)) throw new Error(id + " is used before it was taught");
      }
    }
    equal(learned.length, 2);
  });
  test("small step: saying what's on the screen is always right: " + step.title, () => {
    for (const item of step.drills) {
      if (item.learn) {
        const target = { ...kitPhrase(item.learn), ...item.as };
        equal(reviewRepeat(target, [target.en], target.en).verdict, "great");
        continue;
      }
      for (const id of item.say) {
        const said = suggest(item, kitPhrase(id));
        const { result } = grade(item, [said.en], KIT);
        const got = review(item, said.en, result, kitPhrase(id), kitPhrase(item.best));
        if (!["good", "ask_again"].includes(result) || !["great", "ask"].includes(got.verdict)) throw new Error(item.en + " / " + said.en + " -> " + result + ", " + got.verdict);
        if (!/[\u4e00-\u9fff]/.test(said.zh)) throw new Error("no Chinese for " + said.en);
      }
    }
  });
}
test("small steps teach the kit, and use every easy line, so the last step has nothing new", () => {
  const items = smallSteps.flatMap((step) => step.drills);
  const taught = items.filter((item) => item.learn).map((item) => item.learn);
  equal(KIT.map((phrase) => phrase.id).filter((id) => !taught.includes(id)), ["thank_you"]);
  const used = items.filter((item) => item.say);
  equal(used.filter((item) => item.level !== 1).map((item) => item.en), []);
  equal(LESSON0.filter((item) => item.level === 1 && !used.some((one) => one.en === item.en)).map((item) => item.en), []);
});

const REPEATS = [
  // phrase, what was heard, verdict, what the explanation mentions
  ["sorry", "Sorry?", "great", ""],
  ["sorry", "story", "off", ""],
  ["slowly", "slow please", "great", ""],
  ["slowly", "slowly", "better", "please"],
  ["dont_understand", "I do not understand", "great", ""],
  ["dont_understand", "I understand", "better", "don't"],
  ["one_moment", "1 moment please", "great", ""],
  ["one_moment", "one moment", "better", "please"],
  ["again", "you say that again", "great", ""],
  ["again", "can you see again", "better", "say"],
  ["little_english", "I speak little English", "great", ""],
  ["no", "no thanks", "great", ""],
  ["no", "no", "better", "thank"],
];
for (const [id, heard, verdict, mentions] of REPEATS) {
  test("say after me: " + kitPhrase(id).en + " / " + heard, () => {
    const got = reviewRepeat(kitPhrase(id), [heard]);
    equal(got.verdict, verdict);
    if (!got.why.includes(mentions)) throw new Error(got.why);
    equal([got.better, got.answered], [verdict === "great" ? "" : kitPhrase(id).en, verdict !== "off"]);
  });
}
test("say after me: the best of several guesses counts", () => equal(reviewRepeat(kitPhrase("sorry"), ["so free", "sorry"]).heard, "sorry"));
test("say after me: right with the hint, but a stranger would miss a word", () =>
  equal(reviewRepeat(kitPhrase("slowly"), ["Slowly, please."], "Slowly peas.").unclear, ["please"]));
test("say after me: a stranger heard it too", () => equal(reviewRepeat(kitPhrase("slowly"), ["Slowly, please."], "slowly please").unclear, []));
test("two phrases to choose from: judged against the closest one", () => {
  const got = reviewClosest([kitPhrase("sorry"), kitPhrase("slowly")], ["please"]);
  equal([got.verdict, got.better], ["better", "Slowly, please."]);
  equal(reviewClosest([kitPhrase("sorry"), kitPhrase("slowly")], ["banana"]).better, "Sorry?");
});
test("progress: small steps are counted, and the day too", () => {
  const next = withStepDone(withStepDone({ days: [], lessons: {}, steps: {} }, "want", "2026-12-29"), "want", "2026-12-29");
  equal(next, { days: ["2026-12-29"], lessons: {}, steps: { want: 2 } });
});
test("progress saved before small steps existed still loads, at the easiest difficulty", () => {
  const saved = JSON.stringify({ days: ["2026-12-28"], lessons: { 0: { times: 20, best: 5, of: 5 } } });
  const got = loadProgress({ getItem: () => saved });
  equal([got.steps, got.rung, got.lessons[0].times], [{}, 1, 20]);
});

const failed = results.filter((r) => !r.ok);
document.getElementById("summary").textContent =
  failed.length === 0 ? "全部通过 All " + results.length + " passed" : failed.length + " failed";
document.getElementById("results").innerHTML = results
  .map((r) => "<li>" + (r.ok ? "✅ " : "❌ ") + r.name + (r.ok ? "" : " — " + r.why) + "</li>")
  .join("");
