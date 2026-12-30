// English sentence -> its Chinese, for every sentence in the app. The word popup shows it under the
// word, because a single word's meaning is often not enough ("get", "like", "right").
import { LESSONS, itemsOf } from "./lessons.js";
import { PHRASES } from "./phrases.js";
import { reaction } from "./judge.js";

const key = (text) => (text.toLowerCase().replace(/[’‘]/g, "'").match(/[a-z']+/g) || []).join(" ");

// Every English line with its Chinese: [{ en, zh, from }]. Also used by the tests and the check list.
export function allSentences() {
  const list = Object.values(PHRASES).map(({ en, zh }) => ({ en, zh, from: "phrase" }));
  for (const lesson of LESSONS) {
    for (const step of lesson.steps) {
      for (const item of itemsOf(step)) {
        if (item.en) list.push({ en: item.en, zh: item.zh, from: lesson.id + "/" + step.id });
        for (const id of [...(item.say || []), ...(item.also || [])]) {
          const reply = reaction(item, id);
          if (reply) list.push({ ...reply, from: lesson.id + "/" + step.id + " reply" });
        }
      }
    }
  }
  return list;
}

let known = null;
export function sentenceMeaning(text) {
  known ||= new Map(allSentences().map(({ en, zh }) => [key(en), { en, zh }]));
  return known.get(key(text)) || null;
}
