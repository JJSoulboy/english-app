// Judge what the learner ACTUALLY said against the question they were asked, and say how to improve it.
// Rules, not AI: instant, works when the AI is off, and never makes things up. Pure functions, tested.
//
// How: 1. what kind of question is it (an offer? "do you"? card or cash?)
//      2. cut the answer into known natural pieces ("yes" + "please"); each piece has a kind
//      3. do those pieces answer that kind of question, and with the right words?
import { words } from "./match.js";

// ---------- 1. the question ----------

const TYPES = [
  ["pay", /card or cash/i],
  ["eat", /for here or to go/i],
  ["bye", /have a (great|good|nice) (day|one)/i],
  ["how", /how's it going|how are you|how is everything/i],
  ["offer", /would you like|do you need|can i get you\b/i], // they offer you something
  ["request", /can you |go ahead/i],                        // they ask you to do something
  ["did", /did you/i],
  ["have", /have you/i],
  ["do", /do you/i],
  ["are", /are you/i],
  ["is", /\bis this|isn't it/i],
  ["open", /what can i|how can i|can i get your/i],         // needs your own information
];

export function questionType(en) {
  const found = TYPES.find(([, pattern]) => pattern.test(en));
  return found ? found[0] : "statement";
}

// The natural full yes / no answer for each kind of question.
const YES = {
  offer: ["Yes, please.", "要，谢谢。"], request: ["Okay.", "好的。"], did: ["Yes, I did.", "是的，找到了。"],
  have: ["Yes, I have.", "是的，吃过。"], do: ["Yes, I do.", "是的。"], are: ["Yes, I am.", "是的，好了。"],
  is: ["Yes, it is.", "是的。"], statement: ["Okay.", "好的。"],
};
const NO = {
  offer: ["No, thank you.", "不用了，谢谢。"], did: ["No, I didn't.", "没有。"], have: ["No, I haven't.", "没有。"],
  do: ["No, I don't.", "没有。"], are: ["No, not yet.", "还没有。"], is: ["No, it isn't.", "不是。"],
};

// "Yes, I do." means 有 or 会 or 知道, depending on what was asked.
const DO_ZH = [[/\bhave\b/i, "是的，我有。", "没有。"], [/\bspeak\b/i, "是的，我会。", "不会。"], [/\bknow\b/i, "是的，我知道。", "不知道。"]];

// The full yes or no answer to THIS question, with what it means here. null if yes/no doesn't fit.
export function fullAnswer(item, yes) {
  const type = questionType(item.en);
  const found = (yes ? YES : NO)[type];
  if (!found) return null;
  const verb = type === "do" && DO_ZH.find(([pattern]) => pattern.test(item.en));
  return { en: found[0], zh: verb ? verb[yes ? 1 : 2] : found[1] };
}

// What to suggest for a phrase id at THIS question: "no" is "No, thank you." to an offer,
// but "No, I don't." to "Do you have...?". Returns { en, zh }.
export function suggest(item, phrase) {
  const type = questionType(item.en);
  if (type === "bye" && ["yes", "thank_you"].includes(phrase.id)) return { en: "Thank you, you too!", zh: "谢谢，你也是！" };
  if (type === "how" && ["yes", "thank_you"].includes(phrase.id)) return { en: "Good, thanks!", zh: "挺好的，谢谢！" };
  const full = phrase.id === "yes" ? fullAnswer(item, true) : ["no", "no_dont"].includes(phrase.id) ? fullAnswer(item, false) : null;
  return full || { en: phrase.en, zh: phrase.zh };
}

// ---------- 2. the answer ----------

const PIECES = {
  yes: ["yes", "yeah", "yep", "sure", "of course", "okay", "ok", "alright", "all right"],
  no: ["no", "nope"],
  notyet: ["not yet"],
  "tail:do": ["i do", "i do not", "i do not have one", "i have one", "i do not have a card", "i have a card"],
  "tail:did": ["i did", "i did not", "i found everything", "everything is okay", "everything was okay"],
  "tail:have": ["i have", "i have not"],
  "tail:are": ["i am", "i'm ready", "i am ready", "i'm not", "i'm not ready"],
  "tail:is": ["it is", "it is not", "that's it", "that's all", "that is all", "that's everything", "that is mine", "that's mine"],
  please: ["please"],
  thanks: ["thank you", "thanks", "thank you very much", "thank you so much", "thanks a lot"],
  fine: ["good", "great", "fine", "very good", "pretty good", "not bad", "i'm good", "i'm fine", "i'm great", "i am good", "i am fine",
    "i'm okay", "i'm doing well", "i'm doing good", "doing well", "it's good", "it's great", "it's very good", "delicious", "it's delicious"],
  andyou: ["and you", "how are you", "how about you"],
  hi: ["hi", "hello", "hey", "hi there", "good morning"],
  pay: ["card", "cash", "credit card", "debit card", "credit", "debit", "by card", "a card", "i'll pay by card", "i'll pay cash", "i'll use my card"],
  eat: ["for here", "to go", "here"],
  bye: ["you too", "bye", "bye bye", "goodbye", "have a good day", "have a nice day", "have a great day", "see you"],
  wait: ["one moment", "one minute", "one second", "just a moment", "just a minute", "just a second", "just one moment"],
  handing: ["here you go", "here it is", "here you are"],
  want: ["a bag", "one bag", "i need a bag", "i do not need a bag", "water", "some water", "a hand"],
  little: ["a little", "a little bit", "just a little", "a little english", "i speak a little english", "i speak a little bit of english",
    "i do not speak english", "i do not speak much english", "my english is not good"],
  ask: ["sorry", "pardon", "pardon me", "excuse me", "what", "again please", "can you say that again", "could you say that again",
    "can you repeat that", "could you repeat that", "slowly", "more slowly", "can you speak slowly", "could you speak slowly",
    "can you speak more slowly", "i do not understand", "i'm sorry"],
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
      return make("ask", "听不懂会问，很好！只说 What? 有点生硬，说 Sorry? 更礼貌。", { en: "Sorry?", zh: "不好意思，你说什么？" });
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

  if ((has("yes") || has("tail:do")) && has("no") && !list.includes("not")) {
    return make("off", "你同时说了「是」和「不」，对方不知道你的意思。选一个说。", example);
  }
  // Fits almost anywhere: buying time, or saying your English is limited
  if (only("wait", "please", "yes", "ask", "thanks")  && has("wait")) return make("great", "说得很好！这样对方会等你，你就有时间想一想。");
  if (only("little", "ask", "yes", "no", "hi") && has("little")) return make("great", "说得很好！对方知道以后，会说得慢一点、简单一点。");
  if (only("handing", "yes", "thanks") && has("handing") && ["request", "pay", "open", "statement"].includes(type)) {
    return make("great", "递东西给对方的时候，就是这样说的！");
  }

  switch (type) {
    case "pay":
      if (has("pay") && only("pay", "please", "yes", "thanks")) {
        return has("please") || has("thanks")
          ? make("great", "清楚又礼貌，收银员一听就懂。")
          : make("better", "回答对了！加上 please 更礼貌。", list.includes("cash") ? { en: "Cash, please.", zh: "现金。" } : { en: "Card, please.", zh: "刷卡。" });
      }
      return make("off", "对方让你选：刷卡（card）还是现金（cash）。要说出其中一个。", { en: "Card, please.", zh: "刷卡。" });
    case "eat":
      if (has("eat")) return make("great", "回答得很清楚！");
      return make("off", "对方让你选：在这里吃（for here）还是带走（to go）。", { en: "For here, please.", zh: "在这里吃。" });
    case "bye":
      if (list.join(" ").includes("you too")) return make("great", "对方祝你愉快，你也祝福了对方，非常自然！");
      if (only("thanks", "bye", "yes")) return make("better", "很有礼貌！再加一句 you too（你也是），就更像聊天了。", { en: "Thank you, you too!", zh: "谢谢，你也是！" });
      return make("off", "对方在祝你今天愉快，这时候要谢谢他。", { en: "Thank you, you too!", zh: "谢谢，你也是！" });
    case "how":
      if (has("fine") && only("fine", "thanks", "andyou", "hi", "yes")) {
        return has("thanks") || has("andyou")
          ? make("great", "说了自己很好，还谢谢对方，非常自然！")
          : make("better", "回答对了！加上 thanks 更礼貌。", { en: "Good, thanks!", zh: "挺好的，谢谢！" });
      }
      return make(only("thanks", "hi") ? "better" : "off", "对方在问好不好，先说 Good（好），再说谢谢。", { en: "Good, thanks!", zh: "挺好的，谢谢！" });
  }

  const saidYes = has("yes") && !has("no");
  const saidNo = has("no");
  const tail = [...kinds].find((kind) => kind.startsWith("tail:"));
  const full = fullAnswer(item, !(saidNo || (tail && list.includes("not"))));

  if (YES[type] && type !== "statement" && type !== "request") {
    if (has("notyet") && type === "are") return make("great", "很自然！对方会等一下再来。");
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

  // Requests, statements, open questions
  if (type === "open") {
    return make("off", "对方在等你说具体的事。还没想好，可以先请他等一下。", { en: "One moment, please.", zh: "请等一下。" });
  }
  if (only("yes", "thanks", "please", "pay", "bye", "hi") && !(only("bye", "hi"))) {
    return make("great", type === "request" ? "答应得很清楚，对方知道你听懂了！" : "回应得很自然，对方知道你听懂了！");
  }
  return make("off", "这句跟对方说的话接不上。对方说的是「" + item.zh.replace(/[。？]$/, "") + "」。", example);
}

// ---------- "say after me" ----------

const SMALL = new Set(["a", "the", "that", "you", "can", "i", "do"]); // easily swallowed, and it's fine
const SAME = { thanks: "thank", slow: "slowly", yeah: "yes", yep: "yes", 1: "one" };
const same = (word) => SAME[word] || word;

// Words of the sentence that weren't heard, as written in it ("don't", not "do not").
export function missingWords(sentence, heard) {
  const said = new Set(words(heard || "").map(same));
  return sentence.match(/[A-Za-z]+(?:'[A-Za-z]+)?/g).filter((word) =>
    words(word).some((part) => !SMALL.has(part) && !said.has(same(part))));
}

// How close was it to the phrase? guesses: what was heard, best first. plain: what a stranger with no
// hint would have heard (undefined if unknown). Same shape as review(), plus heard, label and unclear.
export function reviewRepeat(target, guesses, plain) {
  const all = missingWords(target.en, "").length;
  const [best] = guesses.map((heard) => ({ heard, missing: missingWords(target.en, heard) })).sort((a, b) => a.missing.length - b.missing.length);
  const again = { caption: "跟着说", better: target.en, zh: target.zh, unclear: [] };
  if (!best.missing.length) {
    const unclear = plain === undefined ? [] : missingWords(target.en, plain);
    return { heard: best.heard, verdict: "great", label: "说对了！", answered: true, better: "", zh: "", unclear,
      why: unclear.length ? "这句话你会说了！" : plain === undefined ? "说得很清楚！" : "说得很清楚，外国人一听就懂。" };
  }
  if (best.missing.length < all) {
    return { heard: best.heard, verdict: "better", label: "快对了！", answered: true, ...again, why: "还差「" + best.missing.join("、") + "」。" };
  }
  return { heard: best.heard, verdict: "off", label: "再试一次", answered: false, ...again, why: "听起来还不像这一句。不着急，慢慢来。" };
}

// Same, when any of a few phrases will do: the closest one counts.
export function reviewClosest(targets, guesses, plain) {
  const order = ["great", "better", "off"];
  return targets.map((target) => reviewRepeat(target, guesses, plain))
    .sort((a, b) => order.indexOf(a.verdict) - order.indexOf(b.verdict))[0];
}

// The guess that led to the result: Chrome gives several, and the first isn't always the one that matched.
export function heardFor(guesses, gradeOne, result) {
  return guesses.find((guess) => gradeOne(guess) === result) || guesses[0] || "";
}
