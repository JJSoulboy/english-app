// All unit tests for the parts without a browser: open tests.html to run them.
import { words, matchKit } from "./match.js";
import { grade } from "./grade.js";
import { PHRASES, RESCUE, BOOK } from "./phrases.js";
import { LESSONS, itemsOf } from "./lessons.js";
import { CHECKOUT } from "./lesson-shop.js";
import { allSentences, sentenceMeaning } from "./sentences.js";
import { meaning } from "./dict.js";
import { judge, missingPieces, reaction } from "./judge.js";
import { reviewChat, suggest, fullAnswer, CHAT_PHRASES } from "./review.js";
import { unclearWords } from "./clarity.js";
import { pickRandom } from "./pick.js";
import { loadProgress, nextStep, practised, stepKey, streak, today, withStepDone, withUnclearWords } from "./progress.js";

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

const steps = LESSONS.flatMap((lesson) => lesson.steps.map((step) => ({ lesson, step, name: lesson.id + "/" + step.id })));
const chinese = /[一-鿿]/;

// ---------- the content: every sentence, its Chinese, and the order things are taught ----------

test("every sentence has a full Chinese translation (no English left in it, except names)", () => {
  const bad = allSentences().filter(({ zh }) => !chinese.test(zh) || /[A-Za-z]{2,}/.test(zh.replace(/Tom|Amy/g, "")));
  equal(bad.map(({ en, zh }) => en + " = " + zh), []);
});
test("a question is translated as a question, a statement as a statement", () => {
  const same = { "?": "？", "!": "！", ".": "。" };
  equal(allSentences().filter(({ en, zh }) => same[en.at(-1)] !== zh.at(-1)).map(({ en, zh }) => en + " = " + zh), []);
});
test("the same English always has the same Chinese (您 or 你, depending on who talks)", () => {
  const seen = new Map(), bad = [];
  for (const { en, zh } of allSentences()) {
    const plain = zh.replace(/您/g, "你").replace(/[。！？，]/g, "");
    if (seen.has(en) && seen.get(en) !== plain) bad.push(en + ": " + seen.get(en) + " / " + plain);
    seen.set(en, plain);
  }
  equal(bad, []);
});
test("every word in every sentence has a Chinese meaning", () => {
  const missing = new Set();
  for (const { en } of allSentences()) for (const word of en.match(/[A-Za-z]+(?:'[A-Za-z]+)?/g)) if (!meaning(word)) missing.add(word);
  equal([...missing], []);
});
test("phrases: the pieces add up to the phrase, and each has Chinese", () => {
  const bad = Object.values(PHRASES).filter(({ en, parts }) => parts && (parts.map(([piece]) => piece).join(" ") !== en || parts.some(([, zh]) => !chinese.test(zh))));
  equal(bad.map(({ en }) => en), []);
});
test("lessons 0 and 1 have no question that yes or no would answer", () => {
  const yesNo = /(^|[.!,] )(do|does|did|is|are|was|can|could|would|will|have|has)\b[^.!]*\?/i;
  const asked = steps.filter(({ lesson }) => lesson.number < 2).flatMap(({ step }) => itemsOf(step)).filter((item) => item.en && item.say);
  equal(asked.filter((item) => yesNo.test(item.en)).map((item) => item.en), []);
});
test("the learner also starts conversations, in most lessons", () =>
  equal(LESSONS.filter((lesson) => lesson.steps.some((step) => itemsOf(step).some((item) => item.scene))).map((lesson) => lesson.id), ["help", "way", "shop"]));
test("every phrase in the phrase book exists", () => equal(BOOK.flatMap(({ ids }) => ids).filter((id) => !PHRASES[id]), []));

const learned = new Set();
for (const { step, name } of steps) {
  const items = itemsOf(step);
  test(name + ": complete, and nothing is asked before it's taught", () => {
    for (const item of items) {
      if (item.learn) {
        const phrase = PHRASES[item.learn];
        if (!phrase?.when || !phrase.win || !phrase.needs) throw new Error("incomplete phrase " + item.learn);
        learned.add(item.learn);
        continue;
      }
      if (!item.place) throw new Error("no place: " + (item.en || item.scene));
      if (item.pick) {
        if (!item.pick.includes(item.sign)) throw new Error("the right arrow is missing: " + item.en);
        continue;
      }
      if (!item.en && !(item.scene && item.tell)) throw new Error("nothing says what to do");
      if (!step.free && !/：$/.test(item.tell || "")) throw new Error("no instruction: " + item.en);
      if (item.sign && !item.goal) throw new Error("the arrow points to nothing: " + item.en);
      if (item.best) continue; // checkout conversation: judged by review.js, tested below
      for (const id of [...item.say, ...(item.also || [])]) if (!PHRASES[id]) throw new Error("unknown phrase " + id);
      for (const id of item.say) if (!learned.has(id)) throw new Error(id + " is asked before it's taught");
    }
  });
  if (!step.free) test(name + ": every phrase learned here is used here", () => {
    const used = items.flatMap((item) => [...(item.say || []), item.sign || ""]);
    equal(items.filter((item) => item.learn && !used.includes(item.learn)).map((item) => item.learn), []);
  });
}

// ---------- judging an answer in the small steps ----------

const talkItems = steps.flatMap(({ step }) => itemsOf(step)).filter((item) => item.say && !item.best);
test("saying what's on the screen is always right, and the other person reacts", () => {
  for (const item of talkItems) {
    for (const id of [...item.say, ...(item.also || [])]) {
      const got = judge(item, [PHRASES[id].en], PHRASES[id].en);
      if (got.verdict !== "great" || got.said !== id || got.unclear.length) throw new Error((item.en || item.scene) + " / " + PHRASES[id].en + " -> " + got.verdict + " " + got.said);
      if (!reaction(item, id) && !RESCUE.includes(id)) throw new Error("no reaction to " + PHRASES[id].en + " after " + (item.en || item.scene));
    }
  }
});
test("asking for help or time is always fine when someone talks to you", () => {
  for (const item of talkItems.filter((one) => one.en)) {
    for (const id of RESCUE) {
      const got = judge(item, [PHRASES[id].en]);
      if (!["great", "ask"].includes(got.verdict)) throw new Error(item.en + " / " + PHRASES[id].en + " -> " + got.verdict);
    }
  }
});
const find = (text) => talkItems.find((item) => (item.en || item.scene).includes(text));
const say = (id) => ({ say: [id] }); // "say after me"
const JUDGED = [
  // where, what was heard, verdict, what the explanation says
  [say("sorry"), "sorry", "great", ""],
  [say("sorry"), "story", "unsure", "还不像"],
  [say("slowly"), "speak slowly", "better", "加上「Please」"],
  [say("slowly"), "slowly", "better", "还差「Please … speak」"],
  [say("write"), "can you right it down", "great", ""],
  [say("dont_understand"), "I do not understand", "great", ""],
  [say("dont_understand"), "I understand", "better", "I don't"],
  [say("dont_understand"), "I no understand", "better", "I don't"],
  [say("one_moment"), "1 moment please", "great", ""],
  [say("where_bathroom"), "where is bathroom", "great", ""],
  [say("where_bathroom"), "where is the restroom", "great", ""],
  [say("where_bathroom"), "bathroom", "better", "还差「Where is」"],
  [say("where_exit"), "where is the", "better", "还差「the exit」"],
  [say("good_you"), "good thanks", "better", "And you"],
  [say("good_you"), "I'm good thanks and you", "great", ""],
  [say("you_too"), "thank you you two", "great", ""],
  [say("my_name"), "my name is Li Mei", "great", ""],
  [say("over_there"), "over there", "great", ""],
  [say("write"), "I can write it down", "off", "我可以写下来"],
  [say("write"), "can write it down", "great", ""],
  [say("write_mine"), "can you write it down", "off", "可以写下来吗"],
  [say("how_much"), "how much", "better", "还差「is this」"],
  [say("left"), "turn right", "off", "往右转"],
  [find("Where is the elevator"), "turn left", "great", ""],
  [find("Where is the elevator"), "turn right", "off", "往右转"],
  [find("Where is the elevator"), "it's over there", "great", ""],
  [find("How do I get to the post office"), "sorry I don't know", "great", ""],
  [find("How do I get to the post office"), "sorry", "ask", "再说一遍"],
  [find("What's your name"), "yes", "off", "Yes 或 No"],
  [find("What's your name"), "my name is Li Mei", "great", ""],
  [find("Where are you from"), "China", "better", "I'm from"],
  [find("What's your phone number"), "do you speak Chinese", "ask", "会中文的人"],
  [find("想去洗手间"), "sorry", "off", "你说什么"],
  [find("Do you need a bag"), "yes", "better", "加上「please」"],
  [find("Do you need a bag"), "banana", "unsure", ""],
  [find("Please fill out this form"), "I like green tea", "unsure", ""],
  [find("Card or cash"), "please", "unsure", ""],
  [find("How do I get to the post office"), "I know", "better", "还差"],
];
for (const [item, heard, verdict, says] of JUDGED) {
  test("judge: " + (item.en || item.scene || PHRASES[item.say[0]].en) + " / " + heard, () => {
    const got = judge(item, [heard]);
    equal(got.verdict, verdict);
    if (!got.why.includes(says)) throw new Error(got.why);
    if (got.verdict !== "great" && got.verdict !== "ask" && !(got.better && got.zh)) throw new Error("no better sentence");
  });
}
test("judge: nearly right is fine to go on, but the other person wouldn't understand it yet", () => {
  const nearly = judge(say("where_exit"), ["where is the"]), short = judge(say("where_exit"), ["exit"]);
  equal([nearly.answered, nearly.understood, short.answered, short.understood], [true, false, true, true]);
});
test("judge: the best of several guesses counts", () => equal(judge(say("sorry"), ["so free", "sorry"]).heard, "sorry"));
test("judge: two phrases to choose from, judged against the closest", () =>
  equal(judge({ say: ["sorry", "slowly"] }, ["speak slowly"]).better, "Please speak slowly."));
test("judge: right with the hint, but a stranger would miss a piece", () => equal(judge(say("slowly"), ["Please speak slowly."], "Please speak sloppy.").unclear, ["slowly"]));
test("judge: 'Sorry, I don't know' is not just 'Sorry'", () => equal(judge(find("How do I get to the post office"), ["sorry I don't know"]).said, "dont_know"));
test("pieces: which part is missing", () => equal(missingPieces(PHRASES.help, "help me"), ["Excuse me"]));

// ---------- the full checkout conversation ----------

test("words: lowercase, no punctuation", () => equal(words("Sorry?"), ["sorry"]));
test("words: expands n't, also with a phone's curly apostrophe", () => equal(words("I don’t understand."), ["i", "do", "not", "understand"]));
for (const phrase of CHAT_PHRASES) test("phrase matches its own text: " + phrase.en, () => equal(matchKit([phrase.en], CHAT_PHRASES).includes(phrase.id), true));
test("needs every group: 'speak' alone is not 'Do you speak Chinese?'", () => equal(matchKit(["speak"], CHAT_PHRASES), []));
test("looks at every guess, not just the first", () => equal(matchKit(["so free", "sorry"], CHAT_PHRASES), ["sorry"]));
test("unrelated words match nothing", () => equal(matchKit(["banana"], CHAT_PHRASES), []));

const line = (text) => CHECKOUT.find((item) => item.en.includes(text));
test("grade: nothing heard is silent", () => equal(grade(line("bag"), [], CHAT_PHRASES).result, "silent"));
test("grade: a fitting answer beats asking again", () => equal(grade(line("bag"), ["sorry no thank you"], CHAT_PHRASES).result, "good"));

const CASES = [
  // question, what was said, verdict, better sentence
  ["need a bag", "No, thank you.", "great", ""],
  ["need a bag", "no", "better", "No, thank you."],
  ["need a bag", "yes", "better", "Yes, please."],
  ["need a bag", "thank you", "better", "No, thank you."],
  ["need a bag", "card please", "off", "No, thank you."],
  ["need a bag", "What?", "ask", "Sorry?"],
  ["need a bag", "Please speak slowly.", "ask", ""],
  ["need a bag", "Do you speak Chinese?", "ask", ""],
  ["need a bag", "banana", "unsure", "No, thank you."],
  ["rewards card", "no have card", "better", "No, I don't."],
  ["rewards card", "No, I don't.", "great", ""],
  ["rewards card", "no", "great", "No, I don't."],
  ["rewards card", "yes I did", "better", "Yes, I do."],
  ["rewards card", "no thank you", "better", "No, I don't."],
  ["rewards card", "yes please", "better", "Yes, I do."],
  ["Did you find everything", "yes I did", "great", ""],
  ["Did you find everything", "Yes, I found all of it, thank you.", "unsure", "Yes, I did."],
  ["How's it going", "Good, thanks!", "great", ""],
  ["How's it going", "Good, thanks. And you?", "great", ""],
  ["How's it going", "I good", "better", "Good, thanks!"],
  ["How's it going", "good", "better", "Good, thanks!"],
  ["How's it going", "yes", "off", "Good, thanks!"],
  ["card or cash", "Card, please.", "great", ""],
  ["card or cash", "I pay card", "better", "Card, please."],
  ["card or cash", "okay", "off", "Card, please."],
  ["your receipt", "thank you you too", "off", "Yes, please."],
  ["your receipt", "yes please", "great", ""],
  ["Have a great day", "thank you you too", "great", ""],
  ["Have a great day", "thank you", "better", "Thank you, you too!"],
  ["Have a great day", "thank", "better", "Thank you, you too!"],
  ["your total is", "okay", "great", ""],
  ["your total is", "One moment, please.", "great", ""],
];
for (const [question, heard, verdict, better] of CASES) {
  test("review: " + question + " / " + heard, () => {
    const got = reviewChat(line(question), [heard]);
    equal([got.verdict, got.better], [verdict, better]);
    if (!got.why || (got.better && !chinese.test(got.zh))) throw new Error("no explanation, or no Chinese");
  });
}
test("review: the app never corrects its own suggestions, and each word in them has a meaning", () => {
  for (const item of CHECKOUT) {
    for (const id of item.say) {
      const { en, zh } = suggest(item, PHRASES[id]);
      const got = reviewChat(item, [en], en);
      if (!["great", "ask"].includes(got.verdict) || got.unclear.length) throw new Error(item.en + " / " + en + " -> " + got.verdict);
      if (!chinese.test(zh)) throw new Error("no Chinese: " + en);
      for (const word of en.match(/[A-Za-z]+(?:'[A-Za-z]+)?/g)) if (!meaning(word)) throw new Error("no meaning: " + word);
    }
  }
});
test("review: the Chinese of a yes or no fits its question", () => {
  const ask = (text) => [fullAnswer(line(text), true).zh, fullAnswer(line(text), false).zh];
  equal(ask("rewards card"), ["是的，我有。", "不，我没有。"]);
  equal(ask("need a bag"), ["要，谢谢。", "不用了，谢谢。"]);
  equal(ask("Did you find"), ["是的，都找到了。", "没有，没找到。"]);
});
test("review: right with the hint, but unclear to a stranger", () => equal(reviewChat(line("card or cash"), ["Card, please."], "Car peas.").unclear, ["card", "please"]));

// ---------- small things ----------

test("word popup: finds the whole sentence's Chinese, also inside a longer line", () => {
  equal(sentenceMeaning("Turn left.").zh, "往左转。");
  equal(sentenceMeaning("对方说的是：Where is the milk?（牛奶在哪里？）").zh, "牛奶在哪里？");
  equal(sentenceMeaning("something else"), null);
});
test("clarity: words a stranger missed, as written", () => equal(unclearWords("I don't understand.", "I understand"), ["don't"]));
test("clarity: nothing missed when both agree", () => equal(unclearWords("No, thank you.", "no thank you"), []));
test("clarity: stranger heard nothing", () => equal(unclearWords("Sorry?", ""), ["sorry"]));

test("pickRandom: gives n items, no repeats, and leaves the list alone", () => {
  const list = [1, 2, 3, 4, 5];
  const picked = pickRandom(list, 3);
  equal([picked.length, new Set(picked).size, list], [3, 3, [1, 2, 3, 4, 5]]);
});
test("pickRandom: same random numbers give the same order", () => equal(pickRandom([1, 2, 3, 4], 4, () => 0), [2, 3, 4, 1]));

const empty = { days: [], lessons: {}, steps: {} };
test("progress: steps are counted, and the day too", () => {
  const next = withStepDone(withStepDone(empty, "help/lost", "2026-12-30"), "help/lost", "2026-12-30");
  equal([next.steps, next.days, practised(next)], [{ "help/lost": 2 }, ["2026-12-30"], 2]);
});
test("progress: what's next is the first step not done; when all are done, the one practised least", () => {
  equal([nextStep(empty, LESSONS).lesson.id, nextStep(empty, LESSONS).step], ["help", 0]);
  const first = LESSONS[0].steps;
  const all = Object.fromEntries(first.map((step) => [stepKey(LESSONS[0], step), 1]));
  equal([nextStep({ ...empty, steps: all }, LESSONS).lesson.id, nextStep({ ...empty, steps: all }, LESSONS).step], ["way", 0]);
  const done = Object.fromEntries(steps.map(({ name }) => [name, name === "you/who" ? 1 : 2]));
  equal([nextStep({ ...empty, steps: done }, LESSONS).lesson.id, nextStep({ ...empty, steps: done }, LESSONS).step], ["you", 1]);
});
test("progress saved by older versions still loads and counts", () => {
  const saved = JSON.stringify({ days: ["2026-12-28"], lessons: { 0: { times: 20, best: 5, of: 5 } }, steps: { unheard: 2 }, rung: 3 });
  const got = loadProgress({ getItem: () => saved });
  equal([practised(got), nextStep(got, LESSONS).step], [22, 0]);
});
test("progress: unclear words are counted", () => equal(withUnclearWords(withUnclearWords(empty, ["thank"]), ["thank", "card"]).unclear, { thank: 2, card: 1 }));
test("streak: counts days in a row, keeps yesterday's", () => {
  equal(streak(["2026-12-17", "2026-12-18", "2026-12-19"], "2026-12-19"), 3);
  equal(streak(["2026-12-17", "2026-12-18"], "2026-12-19"), 2);
});
test("streak: a gap resets it, a month end doesn't", () => {
  equal(streak(["2026-12-15", "2026-12-19"], "2026-12-19"), 1);
  equal(streak(["2026-11-30", "2026-12-01"], "2026-12-01"), 2);
});
test("today: uses the local date format", () => equal(today(new Date(2026, 0, 5, 23, 30)), "2026-01-05"));

const failed = results.filter((r) => !r.ok);
document.getElementById("summary").textContent =
  failed.length === 0 ? "全部通过 All " + results.length + " passed" : failed.length + " failed";
document.getElementById("results").innerHTML = results
  .map((r) => "<li>" + (r.ok ? "✅ " : "❌ ") + r.name + (r.ok ? "" : " — " + r.why) + "</li>")
  .join("");
