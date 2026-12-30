// Help on every page: the 帮助 button opens a panel that says what this page is for and what to press.
// All in Chinese, and it can be read aloud, because the learner may not read any English.
import { ICON, closeButton, on, openSheet } from "./ui.js";
import { speak } from "./speech.js";

const MIC = "按红色话筒，等它变成「请说！」再开口。第一次手机会问能不能用话筒，点「允许」。";
const SKIP = "太难了？按「下一句」跳过去，没关系。";
const WORDS = "有虚线的英文单词都可以点：会读给你听，还有中文意思。";

const HELP = {
  home: ["怎么开始", [
    "按白色的大按钮，就从该学的地方开始。每一小步只学两句，两三分钟。",
    "现在就要跟人说英语？打开「急用句子」，点一句，手机帮你说。",
    "没有声音？看看手机侧面的静音开关，再把音量调大。",
  ]],
  path: ["这一课怎么学", [
    "从上往下，一步一步来。写着「从这里开始」或「下一步」的，就是现在该学的。",
    "学过的有 ✓，想复习就再点一次。",
    "最后一步是自己试试：不会的时候，可以看中文，也可以看提示。",
  ]],
  learn: ["学一句", [
    "先听。没听清，按「再听」或者「慢一点」。",
    "下面的小块是把这句话拆开：点一块，听一块。",
    MIC + "跟着说一遍就行。",
    WORDS,
    "说不好没关系，按「下一句」就可以往下走。",
  ]],
  talk: ["回答对方", [
    "上面是对方说的英语，下面有中文意思。",
    "中间的方框里是你可以说的话：点 ▶ 听一听。",
    MIC,
    WORDS,
    SKIP,
  ]],
  start: ["你先开口", [
    "这里没有人先说话。先看中文，知道你在哪里、想做什么。",
    "方框里是你可以说的话：点 ▶ 听一听。",
    MIC + "说完，对方会回答你。",
    SKIP,
  ]],
  listen: ["听懂往哪边走", [
    "听对方说往哪边走，然后点对的箭头。",
    "没听清，按「再听」或者「慢一点」。",
    "点错了没关系，再听一遍，再点一次。",
  ]],
  free: ["自己试试", [
    "先听听看。听不懂，按「看中文意思」。",
    "不知道说什么，按话筒下面的「不知道说什么？」。",
    "什么时候都可以说 Sorry? 或者 Please speak slowly. 对方会再说一遍。",
    MIC,
    SKIP,
  ]],
  chat: ["和 AI 说话", [
    "AI 扮演店里的人，每次说的都不一样。听完，按红色话筒用英语回答。",
    "听不懂，按「看中文意思」，或者说 Sorry?",
    "说错了没关系，说完以后会告诉你哪里可以说得更好。",
  ]],
  book: ["急用句子", [
    "点一句中文，手机会大声说出英语，屏幕上也有大字，可以给对方看。",
    "把音量调大，对方才听得清。",
  ]],
};

// The button for a page's top bar, and what makes it work. go: { book, mic } open the other two help pages.
export const helpButton = `<button id="help" class="tool small">帮助</button>`;

export function wireHelp(page, go) {
  on("help", () => {
    const [title, tips] = HELP[page];
    const heading = document.createElement("h2");
    heading.textContent = title;
    const listEl = document.createElement("ul");
    listEl.className = "tips";
    for (const tip of tips) {
      const item = document.createElement("li");
      item.textContent = tip;
      listEl.append(item);
    }
    const row = document.createElement("div");
    row.className = "row";
    const button = (label, run) => {
      const el = document.createElement("button");
      el.className = "tool";
      el.innerHTML = label;
      el.addEventListener("click", run);
      return el;
    };
    row.append(button(ICON.play + "念给我听", () => speak(title + "。" + tips.join(""), 1, "zh-CN")));
    if (page !== "book") row.append(button("急用句子", go.book));
    row.append(button("话筒不能用？", go.mic), closeButton());
    openSheet("帮助", heading, listEl, row);
  });
}
