// Showing feedback: on one answer, on a whole step, and on the AI conversation.
import { english, line, playButton } from "./ui.js";

const GENTLE = 0.75;

const VERDICTS = {
  great: ["说得很自然", "good-label"],
  ask: ["会问，很好", "good-label"],
  better: ["可以说得更好", "fix-label"],
  unsure: ["可以这样说", "fix-label"],
  off: ["没有回答到对方", "fix-label"],
};
export const isGood = (one) => ["great", "ask"].includes(one.verdict);

// ▶ + an English sentence + its Chinese: something to listen to and copy.
export function sentenceRow(caption, en, zh) {
  const row = document.createElement("div");
  row.className = "better-row";
  const listen = playButton("", en, GENTLE);
  listen.setAttribute("aria-label", "听这句");
  row.append(line(caption, "caption"), listen, english(en, "better-en"), line(zh, "fix-zh"));
  return row;
}

// One answer: how it was, what was said, why, and a better sentence to listen to and copy.
export function answerReview(judged) {
  const box = document.createElement("div");
  box.className = "answer-review";
  const [label, style] = VERDICTS[judged.verdict];
  box.append(line(judged.label || label, "label " + style), line("你说：" + judged.heard, "you-said"), line(judged.why));
  const caption = judged.caption || { great: "想说完整一点", better: "更好的说法", ask: "更好的说法" }[judged.verdict] || "可以这样说";
  if (judged.better) box.append(sentenceRow(caption, judged.better, judged.zh));
  return box;
}

// All answers of a step: a count, then what to work on. The good ones are folded, so the next step
// isn't buried below them. brief: only what to work on.
export function stepReview(reviews, { brief = false } = {}) {
  const box = document.createElement("div");
  box.className = "review";
  if (!reviews.size) return box;
  const all = [...reviews.entries()].sort(([a], [b]) => a - b).map(([, one]) => one);
  const good = all.filter(isGood), off = all.filter((one) => one.verdict === "off"), improve = all.filter((one) => !isGood(one) && one.verdict !== "off");
  const card = (one) => {
    const el = document.createElement("div");
    el.className = "tip-card";
    el.append(line(one.asked, "fix-q"), answerReview(one));
    return el;
  };
  if (!brief) {
    const top = document.createElement("div");
    top.className = "tip-card";
    top.append(line("你的回答怎么样", "big"));
    if (good.length) top.append(line("✓ " + good.length + " 句说得很好"));
    if (improve.length) top.append(line("→ " + improve.length + " 句对方听得懂，还可以说得更好"));
    if (off.length) top.append(line("✗ " + off.length + " 句没有回答到对方"));
    if (off.length + improve.length) top.append(line("下面先看可以改进的，点 ▶ 跟着说一遍。"));
    box.append(top);
  }
  box.append(...off.map(card), ...improve.map(card));
  if (good.length && !brief) {
    const more = document.createElement("details");
    const title = document.createElement("summary");
    title.textContent = "看看说得好的 " + good.length + " 句";
    more.append(title, ...good.map(card));
    box.append(more);
  }
  return box;
}

// The AI teacher's review of a conversation: what went well, then up to 3 answers to say better, each with
// the question, what was said, a better sentence (with ▶), its Chinese, and why.
export function talkReview(feedback) {
  const box = document.createElement("div");
  box.className = "review";
  const top = document.createElement("div");
  top.className = "tip-card";
  top.append(line("你开口说了 " + feedback.turns + " 句", "big"));
  if (feedback.summary) top.append(line(feedback.summary));
  box.append(top);

  if (feedback.good.length) {
    const good = document.createElement("div");
    good.className = "tip-card";
    good.append(line("做得好", "label good-label"));
    for (const text of feedback.good) good.append(line("✓ " + text));
    box.append(good);
  }

  if (feedback.fixes.length) {
    const fixes = document.createElement("div");
    fixes.className = "tip-card";
    fixes.append(line("可以说得更好", "label fix-label"));
    for (const fix of feedback.fixes) {
      const item = document.createElement("div");
      item.className = "fix";
      item.append(
        line("对方说：" + fix.question + (fix.questionZh ? "（" + fix.questionZh + "）" : ""), "fix-q"),
        line("你说：" + fix.you, "fix-you"),
        english(fix.better, "fix-better"),
        line(fix.zh, "fix-zh"),
        playButton("听这句", fix.better, GENTLE),
      );
      if (fix.why) item.append(line(fix.why, "fix-why"));
      fixes.append(item);
    }
    box.append(fixes);
  } else if (feedback.turns) {
    box.append(line("这次没有要改的地方，太棒了！", "big"));
  }
  return box;
}
