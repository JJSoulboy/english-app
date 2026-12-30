// Rules for the full checkout conversation: judge what the learner ACTUALLY said against the question,
// and say how to improve it. (Small steps use judge.js: there the phrases to say are known.)
// Rules, not AI: instant, works when the AI is off, and never makes things up. Pure functions, tested.
//
// How: 1. what kind of question is it (an offer? "do you"? card or cash?)
//      2. cut the answer into known natural pieces ("yes" + "please"); each piece has a kind
//      3. do those pieces answer that kind of question, and with the right words?
import { words } from "./match.js";
import { grade } from "./grade.js";
import { unclearWords } from "./clarity.js";
import { PHRASES, RESCUE } from "./phrases.js";

// ---------- 1. the question ----------

const TYPES = [
  ["pay", /card or cash/i],
  ["bye", /have a (great|good|nice) (day|one)/i],
  ["how", /how's it going|how are you/i],
  ["offer", /would you like|do you need/i], // they offer you something
  ["request", /go ahead/i],                 // they ask you to do something
  ["did", /did you/i],
  ["have", /do you have/i],
];

export function questionType(en) {
  const found = TYPES.find(([, pattern]) => pattern.test(en));
  return found ? found[0] : "statement";
}

// The natural full yes / no answer for each kind of question, and what it means there.
const YES = {
  offer: { en: "Yes, please.", zh: "要，谢谢。" }, did: { en: "Yes, I did.", zh: "是的，都找到了。" }, have: { en: "Yes, I do.", zh: "是的，我有。" },
  request: { en: "Okay.", zh: "好的。" }, statement: { en: "Okay.", zh: "好的。" },
};
const NO = {
  offer: { en: "No, thank you.", zh: "不用了，谢谢。" }, did: { en: "No, I didn't.", zh: "没有，没找到。" }, have: { en: "No, I don't.", zh: "不，我没有。" },
};

// The full yes or no answer to THIS question. null if yes/no doesn't fit.
export const fullAnswer = (item, yes) => (yes ? YES : NO)[questionType(item.en)] || null;

// What to suggest for a phrase id at THIS question: "no" is "No, thank you." to an offer,
// but "No, I don't." to "Do you have...?". Returns { en, zh }.
export function suggest(item, phrase) {
  const type = questionType(item.en);
  if (type === "bye" && ["yes", "thank_you"].includes(phrase.id)) return PHRASES.you_too;
  if (type === "how" && ["yes", "thank_you"].includes(phrase.id)) return PHRASES.good_thanks;
  const full = phrase.id === "yes" ? fullAnswer(item, true) : ["no", "no_dont"].includes(phrase.id) ? fullAnswer(item, false) : null;
  return full || { en: phrase.en, zh: phrase.zh };
}

// ---------- 2. the answer ----------

const PIECES = {
  yes: ["yes", "yeah", "yep", "sure", "of course", "okay", "ok", "alright", "all right"],
  no: ["no", "nope"],
  "tail:have": ["i do", "i do not", "i do not have one", "i have one", "i do not have a card", "i have a card"],
  "tail:did": ["i did", "i did not", "i found everything", "everything is okay", "everything was okay"],
  please: ["please"],
  thanks: ["thank you", "thanks", "thank you very much", "thank you so much", "thanks a lot"],
  fine: ["good", "great", "fine", "very good", "pretty good", "not bad", "i'm good", "i'm fine", "i'm great", "i am good", "i am fine",
    "i'm okay", "i'm doing well", "i'm doing good", "doing well"],
  andyou: ["and you", "how are you", "how about you"],
  hi: ["hi", "hello", "hey", "hi there", "good morning"],
  pay: ["card", "cash", "credit card", "debit card", "credit", "debit", "by card", "a card", "i'll pay by card", "i'll pay cash", "i'll use my card"],
  bye: ["you too", "bye", "bye bye", "goodbye", "have a good day", "have a nice day", "have a great day", "see you"],
  wait: ["one moment", "one minute", "one second", "just a moment", "just a minute", "just a second", "just one moment"],
  handing: ["here you go", "here it is", "here you are"],
  want: ["a bag", "one bag", "i need a bag", "i do not need a bag", "water", "some water", "a hand"],
  little: ["a little", "a little bit", "just a little", "a little english", "i speak a little english", "i speak a little bit of english",
    "i do not speak english", "i do not speak much english", "my english is not good"],
  ask: ["sorry", "pardon", "pardon me", "excuse me", "what", "again please", "can you say that again", "could you say that again",
    "can you repeat that", "could you repeat that", "slowly", "more slowly", "can you speak slowly", "could you speak slowly",
    "can you speak more slowly", "please speak slowly", "speak slowly", "i do not understand", "i'm sorry", "can you write it down",
    "write it down", "can you help me", "help me", "do you speak chinese", "can you show me", "show me"],
  filler: ["oh", "um", "uh", "well", "so", "and", "but"],
};
const LOOKUP = new Map(Object.entries(PIECES).flatMap(([kind, list]) => list.map((text) => [words(text).join(" "), kind])));
const LONGEST = Math.max(...[...LOOKUP.keys()].map((text) => text.split(" ").length));

// Cut the whole answer into known pieces, longest first. Returns [{ text, kind }], or null if some
// part isn't a known natural piece ("no have card").
export function pieces(wordList) {
  if (wordList.length === 0) return [];
  for (let n = Math.min(LONGEST, wordList.length); n > 0; n--) {
    const text = wordList.slice(0, n).join(" ");
    if (!LOOKUP.has(text)) continue;
    const rest = pieces(wordList.slice(n));
    if (rest) return [{ text, kind: LOOKUP.get(text) }, ...rest];
  }
  return null;
}

// Mistakes that are common for Chinese speakers and certain enough to explain without AI.
const MISTAKES = [
  [/\bno have\b/, "「没有」要说 I don't have，不说 no have。"],
  [/^(hi |hello )?i (good|fine|okay|great)\b/, "I 后面要有 am：I'm good（我很好）。也可以只说 Good。"],
  [/\bno (need|want|understand|know|speak|like)\b/, "「不……」要用 don't：I don't need，不说 no need。"],
  [/\bi (pay|use) (card|cash)\b/, "付款时直接说 Card, please. 最自然。"],
  [/^thank( |$)(?!you)/, "thank 后面要有 you：Thank you。或者说 Thanks。"],
];

// ---------- 3. put together ----------

// result: from grade(). matched: the lesson phrase it matched (or null). best: the suggested phrase.
// Returns { verdict, better, zh, why, answered }
//   verdict: "great"  natural answer to this question (better: at most a fuller way to say the same)
//            "better" understood, but here's a more natural way
//            "ask"    asked the other person to repeat (a good move)
//            "off"    doesn't answer this question
//            "unsure" the rules can't tell; only offer a safe example
export function review(item, heard, result, matched, best) {
  const type = questionType(item.en);
  const list = words(heard);
  const found = pieces(list);
  const kinds = new Set((found || []).map((piece) => piece.kind).filter((kind) => kind !== "filler"));
  const has = (kind) => kinds.has(kind);
  const only = (...allowed) => kinds.size > 0 && [...kinds].every((kind) => allowed.includes(kind));
  const example = suggest(item, best);
  const make = (verdict, why, to = null) =>
    ({ verdict, why, better: to ? to.en : "", zh: to ? to.zh : "", answered: verdict !== "off" && !(verdict === "unsure" && result === "miss") });

  // Asking to repeat
  if (found && has("ask") && only("ask", "please", "thanks")) {
    if (list.join(" ") === "what") {
      return make("ask", "听不懂会问，很好！只说 What? 有点生硬，说 Sorry? 更礼貌。", PHRASES.sorry);
    }
    return make("ask", "听不懂的时候这样问，又清楚又礼貌，对方会再说一遍。");
  }
  if (!found && result === "ask_again" && matched) {
    return make("ask", "对方能明白你没听懂。说完整一点更清楚。", { en: matched.en, zh: matched.zh });
  }

  if (!found) {
    const mistake = MISTAKES.find(([pattern]) => pattern.test(list.join(" ")));
    const to = matched ? suggest(item, matched) : example;
    if (mistake && result === "good") return make("better", "对方听得懂。" + mistake[1], to);
    if (result === "good") return make("unsure", "对方应该听得懂。还有更简单、更常用的说法。", to);
    return make("unsure", "我不确定这句有没有回答对方。", example);
  }

  if ((has("yes") || has("tail:have")) && has("no") && !list.includes("not")) {
    return make("off", "你同时说了「是」和「不」，对方不知道你的意思。选一个说。", example);
  }
  // Fits almost anywhere: buying time, or saying your English is limited
  if (only("wait", "please", "yes", "ask", "thanks")  && has("wait")) return make("great", "说得很好！这样对方会等你，你就有时间想一想。");
  if (only("little", "ask", "yes", "no", "hi") && has("little")) return make("great", "说得很好！对方知道以后，会说得慢一点、简单一点。");
  if (only("handing", "yes", "thanks") && has("handing") && ["request", "pay", "statement"].includes(type)) {
    return make("great", "递东西给对方的时候，就是这样说的！");
  }

  switch (type) {
    case "pay":
      if (has("pay") && only("pay", "please", "yes", "thanks")) {
        return has("please") || has("thanks")
          ? make("great", "清楚又礼貌，收银员一听就懂。")
          : make("better", "回答对了！加上 please 更礼貌。", list.includes("cash") ? PHRASES.cash : PHRASES.card);
      }
      return make("off", "对方让你选：刷卡（card）还是现金（cash）。要说出其中一个。", PHRASES.card);
    case "bye":
      if (list.join(" ").includes("you too")) return make("great", "对方祝你愉快，你也祝福了对方，非常自然！");
      if (only("thanks", "bye", "yes")) return make("better", "很有礼貌！再加一句 you too（你也是），就更像聊天了。", PHRASES.you_too);
      return make("off", "对方在祝你今天愉快，这时候要说谢谢。", PHRASES.you_too);
    case "how":
      if (has("fine") && only("fine", "thanks", "andyou", "hi", "yes")) {
        return has("thanks") || has("andyou")
          ? make("great", "说了自己很好，还谢谢对方，非常自然！")
          : make("better", "回答对了！加上 thanks 更礼貌。", PHRASES.good_thanks);
      }
      return make(only("thanks", "hi") ? "better" : "off", "对方在问好不好，先说 Good（好），再说谢谢。", PHRASES.good_thanks);
  }

  const saidYes = has("yes") && !has("no");
  const saidNo = has("no");
  const tail = [...kinds].find((kind) => kind.startsWith("tail:"));
  const full = fullAnswer(item, !(saidNo || (tail && list.includes("not"))));

  if (YES[type] && type !== "statement" && type !== "request") {
    if (has("want") && type === "offer") return make("great", "回答得很清楚！");
    if (!only("yes", "no", "please", "thanks", tail || "yes")) {
      return make("off", "这句没有回答对方的问题。对方想知道「" + item.zh.replace(/[。？]$/, "") + "」，要说「是」还是「不」。", example);
    }
    if (tail) {
      return tail === "tail:" + type
        ? make("great", "回答很完整，语法也对！")
        : make("better", "意思对了。对方怎么问，就怎么答，后面的词要跟问题一样。", full);
    }
    if (!saidYes && !saidNo) {
      return make("better", "很有礼貌！不过只说谢谢，对方不知道你是「要」还是「不要」。先说 Yes 或 No。", example);
    }
    if (type === "offer") {
      return has("please") || has("thanks")
        ? make("great", saidYes ? "Yes 加 please / thank you，清楚又礼貌！" : "拒绝得很有礼貌，非常自然！")
        : make("better", saidYes ? "回答对了！别人要给你东西的时候，加上 please 更礼貌。" : "回答对了！只说 No 有点硬，加上 thank you 更礼貌。", full);
    }
    if (saidNo && has("thanks")) {
      return make("better", "对方听得懂。No, thank you 是用来谢绝东西的；这里是问你「是不是 / 有没有」，用下面这句更准确。", full);
    }
    if (saidYes && has("please")) {
      return make("better", "对方听得懂。Yes, please 是「请给我」的意思；这里是问你「是不是 / 有没有」，用下面这句更准确。", full);
    }
    return make("great", "简短、清楚，外国人平时也这样说。", full);
  }

  // Requests and statements
  if (only("yes", "thanks", "please", "pay", "bye", "hi") && !(only("bye", "hi"))) {
    return make("great", type === "request" ? "答应得很清楚，对方知道你听懂了！" : "回应得很自然，对方知道你听懂了！");
  }
  return make("off", "这句跟对方说的话接不上。对方说的是「" + item.zh.replace(/[。？]$/, "") + "」。", example);
}

// ---------- 4. one spoken answer, from what was heard to the feedback ----------

export const CHAT_PHRASES = [...RESCUE, "yes", "no", "no_dont", "good_thanks", "okay", "card", "cash", "you_too", "thank_you"].map((id) => PHRASES[id]);

// guesses: what was heard, best first. plain: what a stranger with no hint would have heard (undefined if unknown).
// Same shape as judge(): { verdict, why, better, zh, answered, said, heard, unclear }.
export function reviewChat(item, guesses, plain) {
  const { result, said } = grade(item, guesses, CHAT_PHRASES);
  // Browsers give several guesses, and the first isn't always the one that matched.
  const heard = guesses.find((guess) => grade(item, [guess], CHAT_PHRASES).result === result) || guesses[0];
  const id = said.find((one) => item.good.includes(one)) || said[0];
  const judged = review(item, heard, result, id ? PHRASES[id] : null, PHRASES[item.best]);
  const strangerMissed = plain !== undefined && ["good", "ask_again"].includes(result)
    && grade(item, plain ? [plain] : [], CHAT_PHRASES).result !== result;
  if (judged.verdict === "ask" && !judged.better && PHRASES[id]?.win) judged.why = PHRASES[id].win;
  return { ...judged, understood: judged.answered, said: id, heard, unclear: strangerMissed ? unclearWords(heard, plain) : [] };
}
