// Did the learner say a phrase that fits here? If not quite: what's missing, or what did they say instead?
// Used in every small step and in "on your own". (The full checkout conversation has its own rules: review.js.)
// Pure functions, no browser, tested in match.test.js.
import { words } from "./match.js";
import { PHRASES, RESCUE } from "./phrases.js";

const SMALL = new Set(["a", "an", "the", "that", "you", "can", "i", "do", "is", "am", "are", "it", "of", "my", "me", "in"]); // easily swallowed, and it's fine
const POLITE = new Set(["please", "thank", "sorry", "excuse"]);
// Different words for the same thing, and words that sound the same to speech recognition.
const SAME = { thanks: "thank", slow: "slowly", slower: "slowly", yeah: "yes", yep: "yes", nope: "no", ok: "okay", 1: "one", right: "write",
  their: "there", two: "too", to: "too", restroom: "bathroom", toilet: "bathroom", washroom: "bathroom" };
const ENDINGS = { m: "am", s: "is", re: "are", ll: "will", ve: "have", d: "would" };

// "It's over there." -> ["it", "is", "over", "there"]
function tokens(text) {
  return words(text)
    .flatMap((word) => {
      const [stem, ending] = word.split("'");
      return ENDINGS[ending] ? [stem, ENDINGS[ending]] : [word];
    })
    .map((word) => (Object.hasOwn(SAME, word) ? SAME[word] : word));
}
const important = (text) => tokens(text).filter((word) => !SMALL.has(word));

// The pieces that matter: not "can you", and not the learner's own name, which can be anything.
const piecesOf = (phrase) => {
  const all = phrase.parts ? phrase.parts.map(([en]) => en) : [phrase.en];
  return (phrase.own ? all.slice(0, -1) : all).filter((piece) => important(piece).length);
};
const onlyPolite = (piece) => important(piece).every((word) => POLITE.has(word));

const bare = (piece) => piece.replace(/[.,?!]+$/, "");

// The pieces of a phrase that weren't heard: "Please speak slowly." heard as "slowly" -> ["Please", "speak"]
export function missingPieces(phrase, heard) {
  const said = new Set(tokens(heard || ""));
  return piecesOf(phrase)
    .filter((piece) => important(piece).some((word) => !said.has(word)))
    .map(bare);
}

const list = (pieces) => "「" + pieces.join(" … ") + "」";

// item: what was asked (see lesson-help.js). guesses: what was heard, best first.
// plain: what a stranger with no hint would have heard (undefined if unknown).
// Returns { verdict, label, why, better, zh, caption, answered, understood, said, heard, unclear }
//   verdict: "great" fits · "ask" asked for help or time · "better" understood, or nearly · "off" · "unsure" can't tell
//   answered: good enough to go on. understood: the other person would get it, so they react.
export function judge(item, guesses, plain) {
  const fits = [...item.say, ...(item.also || [])];
  const rescue = item.en ? RESCUE : []; // nobody said anything yet: nothing to ask about
  const best = PHRASES[item.say[0]];

  // Which phrase did they say completely? The longest one ("Sorry, I don't know" is not just "Sorry").
  // The small words only decide between twins: "Can YOU write it down?" and "I can write it down."
  const match = (phrase, heard) => {
    const said = tokens(heard), all = tokens(phrase.own ? piecesOf(phrase).join(" ") : phrase.en);
    const small = all.filter((word) => SMALL.has(word));
    return all.length - small.length + 0.1 * small.filter((word) => said.includes(word)).length + (fits.includes(phrase.id) ? 0.05 : 0);
  };
  const complete = Object.values(PHRASES)
    .flatMap((phrase) => guesses.map((heard) => ({ phrase, heard })))
    .filter(({ phrase, heard }) => missingPieces(phrase, heard).length === 0)
    .sort((a, b) => match(b.phrase, b.heard) - match(a.phrase, a.heard))[0];
  const id = complete?.phrase.id;

  if (complete && (fits.includes(id) || rescue.includes(id))) {
    const { phrase, heard } = complete;
    const unclear = plain === undefined ? [] : missingPieces(phrase, plain);
    const asked = !fits.includes(id);
    return { verdict: asked ? "ask" : "great", label: asked ? "会求助，很好！" : "说对了！", answered: true, understood: true, said: id, heard, unclear,
      better: "", zh: "", why: phrase.win || (unclear.length ? "这句你会说了！" : "说得很清楚！") };
  }

  // Not complete. The closest phrase that fits: fewest missing pieces, but its key word must be there.
  const close = fits
    .flatMap((one) => guesses.map((heard) => ({ phrase: PHRASES[one], heard, missing: missingPieces(PHRASES[one], heard) })))
    .sort((a, b) => a.missing.length / piecesOf(a.phrase).length - b.missing.length / piecesOf(b.phrase).length);
  const key = close.find(({ phrase, heard, missing }) => missing.length && phrase.needs.every((group) => group.some((word) => words(heard).includes(word))));
  if (key) {
    const { phrase, heard, missing } = key;
    return { verdict: "better", label: "对方听得懂！", answered: true, understood: true, said: phrase.id, heard, unclear: [],
      caption: "完整的说法", better: phrase.en, zh: phrase.zh, why: missing.every(onlyPolite) ? "加上" + list(missing) + "更有礼貌。" : "说完整就更好了，还差" + list(missing) + "。" };
  }

  // They said another phrase they know: tell them what that one means.
  if (complete) {
    const yesNo = ["yes", "no", "yes_please", "no_thanks", "no_dont", "yes_did", "okay"].includes(id);
    const open = /\b(what|where|who|when|which|how)\b/i.test(item.en || "");
    return { verdict: "off", label: "意思不对", answered: false, said: id, heard: complete.heard, unclear: [], caption: "这里可以说", better: best.en, zh: best.zh,
      why: yesNo && open ? "对方问的不是「是不是」，不能只回答 Yes 或 No。" : "你说的意思是「" + complete.phrase.zh.replace(/[。！]$/, "") + "」。" };
  }

  // Part of the phrase, more than just "please"
  const part = close.find(({ phrase, heard }) => {
    const missing = missingPieces(phrase, heard);
    return piecesOf(phrase).some((piece) => !missing.includes(bare(piece)) && !onlyPolite(piece));
  });
  if (part) {
    return { verdict: "better", label: "快对了！", answered: true, understood: false, said: part.phrase.id, heard: part.heard, unclear: [],
      caption: "跟着说", better: part.phrase.en, zh: part.phrase.zh, why: "还差" + list(part.missing) + "。" };
  }
  return { verdict: "unsure", label: "再试一次", answered: false, said: null, heard: guesses[0], unclear: [],
    caption: "跟着说", better: best.en, zh: best.zh, why: "听起来还不像这一句。不着急，慢慢来。" };
}

// What the other person does next: answers, or (null) says it again, slowly.
export function reaction(item, said) {
  const then = item.then && (Array.isArray(item.then) ? (item.say.includes(said) || item.also?.includes(said) ? item.then : null) : item.then[said]);
  const reply = then || PHRASES[said]?.reply;
  return reply ? { en: reply[0], zh: reply[1] } : null;
}
