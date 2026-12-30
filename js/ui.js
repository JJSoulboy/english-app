// Shared screen helpers: drawing characters, swapping screens, the step guide, small widgets.
import { speak } from "./speech.js";
import { meaning } from "./dict.js";
import { sentenceMeaning } from "./sentences.js";
import { defineWord } from "./talk.js";

export const app = document.getElementById("app");

// Each place gets its own background colour, so the scenes feel different.
const PLACE_COLOURS = {
  "超市收银": "#1f9d8b", "超市": "#1f9d8b", "商店": "#2f7fd6", "鞋店": "#2f7fd6", "商场": "#6a5fc1", "面包店": "#b0702a",
  "餐厅": "#d9702a", "咖啡店": "#a0603a", "街上": "#56708a", "公交车": "#8a6d1f", "邻居": "#4f8a4a", "门口": "#8a6d1f",
  "药店": "#c9436a", "诊所": "#3a87ad", "电话": "#2f7fd6", "银行": "#4a5fb0", "前台": "#4a5fb0", "办事处": "#4a5fb0",
};
export const placeColour = (place) => PLACE_COLOURS[place] || "#1f9d8b";

export const ICON = {
  play: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>`,
  mic: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="2.5" width="6" height="12" rx="3" fill="currentColor"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`,
  star: `<svg class="star" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 6l13 27 30 4-22 21 5 30-26-14-26 14 5-30L7 37l30-4z" fill="#ffc93c"/><path d="M50 6v76l-26 14 5-30L7 37l30-4z" fill="#000" opacity=".08"/></svg>`,
};

// Arrows for finding the way. "straight-left" is two arrows: straight on, then left.
const ARROWS = {
  straight: `<path d="M24 41V9M11 21 24 8l13 13"/>`,
  left: `<path d="M41 24H9M21 11 8 24l13 13"/>`,
  right: `<path d="M7 24h32M27 11l13 13-13 13"/>`,
  there: `<path d="M24 43s13-12 13-23a13 13 0 1 0-26 0c0 11 13 23 13 23z"/><circle cx="24" cy="20" r="4"/>`,
};
export const SIGN_NAMES = {
  straight: "直走", left: "左边", right: "右边", there: "在那边",
  "straight-left": "直走再左转", "straight-right": "直走再右转", "left-right": "左转再右转",
};
export const arrows = (sign) => sign.split("-").map((one) => `<svg class="arrow" viewBox="0 0 48 48" aria-hidden="true">${ARROWS[one]}</svg>`).join("");

// The cartoon stranger: shirt in the scene's colour, a mouth that moves while talking.
export function person(shirt) {
  return `
    <svg class="person" viewBox="0 0 120 140" aria-hidden="true">
      <ellipse cx="60" cy="135" rx="46" ry="5" fill="#000" opacity=".15"/>
      <path d="M12 136c0-30 21-50 48-50s48 20 48 50z" fill="${shirt}"/>
      <path d="M12 136c0-30 21-50 48-50-14 10-22 28-22 50z" fill="#000" opacity=".12"/>
      <path d="M48 86h24l-12 14z" fill="#fff" opacity=".9"/>
      <circle cx="60" cy="52" r="31" fill="#f4c7a1"/>
      <path d="M29 52c0-21 14-34 31-34s31 13 31 32c-9-10-24-14-37-11-11 2-18 7-25 13z" fill="#3b2a24"/>
      <circle cx="49" cy="57" r="3.5" fill="#24172f"/>
      <circle cx="71" cy="57" r="3.5" fill="#24172f"/>
      <circle cx="43" cy="66" r="4.5" fill="#ff8f7a" opacity=".5"/>
      <circle cx="77" cy="66" r="4.5" fill="#ff8f7a" opacity=".5"/>
      <ellipse class="mouth" cx="60" cy="70" rx="7" ry="3" fill="#8a2a2a"/>
    </svg>`;
}

// The learner: hair in a bun, smiling. Shown on the home screen answering the stranger.
export function learner(shirt) {
  return `
    <svg class="person" viewBox="0 0 120 140" aria-hidden="true">
      <ellipse cx="60" cy="135" rx="46" ry="5" fill="#000" opacity=".15"/>
      <path d="M12 136c0-30 21-50 48-50s48 20 48 50z" fill="${shirt}"/>
      <path d="M108 136c0-30-21-50-48-50 14 10 22 28 22 50z" fill="#000" opacity=".1"/>
      <path d="M50 86h20l-10 12z" fill="#fff" opacity=".9"/>
      <circle cx="60" cy="19" r="13" fill="#24181a"/>
      <circle cx="60" cy="54" r="30" fill="#f1c09a"/>
      <path d="M30 56c0-21 13-34 30-34s30 13 30 34c-5-10-14-17-30-17s-25 7-30 17z" fill="#24181a"/>
      <circle cx="50" cy="59" r="3.3" fill="#24172f"/>
      <circle cx="70" cy="59" r="3.3" fill="#24172f"/>
      <circle cx="44" cy="68" r="4.5" fill="#ff8f7a" opacity=".5"/>
      <circle cx="76" cy="68" r="4.5" fill="#ff8f7a" opacity=".5"/>
      <path d="M52 70q8 7 16 0" stroke="#8a2a2a" stroke-width="3" fill="none" stroke-linecap="round"/>
    </svg>`;
}

let screenCount = 0; // bumps on every screen change, so late replies for an old screen are ignored

export function show(html) {
  screenCount++;
  closeSheet();
  app.innerHTML = html;
  wordifyAll(app);
  window.scrollTo(0, 0);
  return screenCount;
}

export const currentScreen = () => screenCount;

// Make sure everything from `first` down to `last` is on screen; scroll only if it isn't.
export function reveal(first, last = first) {
  const top = first.getBoundingClientRect().top, bottom = last.getBoundingClientRect().bottom, gap = 12;
  if (top >= 0 && bottom <= innerHeight) return;
  const fits = bottom - top + 2 * gap <= innerHeight;
  const behavior = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  // Fits: scroll just enough to see all of it. Too tall: start at its top.
  window.scrollBy({ top: fits && top >= 0 ? bottom - innerHeight + gap : top - gap, behavior });
}

export function on(id, handler) {
  document.getElementById(id).addEventListener("click", handler);
}

// A <p> whose text is set safely (heard speech and server text never go into innerHTML).
// English words in it become tappable (see wordify), except in warnings.
export function line(text, className = "") {
  const p = document.createElement("p");
  if (className.includes("warn")) p.textContent = text;
  else p.append(wordify(text));
  p.className = className;
  return p;
}

// ---------- tap a word: hear it and see its Chinese meaning ----------

// Text -> the same text with each English word as a small button (other text unchanged).
export function wordify(text) {
  const fragment = document.createDocumentFragment();
  // A word plus the punctuation right after it ("today?") stay together, so a line never starts with "?".
  for (const part of String(text).split(/([A-Za-z]+(?:['’][A-Za-z]+)?[^\sA-Za-z\u4e00-\u9fff]*)/)) {
    if (!part) continue;
    const match = part.match(/^([A-Za-z]+(?:['’][A-Za-z]+)?)(.*)$/);
    if (!match) {
      fragment.append(part);
      continue;
    }
    const button = document.createElement("button");
    button.type = "button";
    button.className = "w";
    button.lang = "en";
    button.textContent = match[1];
    const together = document.createElement("span");
    together.className = "nowrap";
    together.append(button, match[2]);
    fragment.append(together);
  }
  return fragment;
}

// Elements written in screen templates with data-words get tappable words too.
export function wordifyAll(root) {
  root.querySelectorAll("[data-words]").forEach((el) => el.replaceChildren(wordify(el.textContent)));
}

// A panel that slides up from the bottom: a word's meaning, or help for this page. Tap outside to close.
let sheet = null;

export function closeSheet() {
  if (sheet) sheet.hidden = true;
}

export function openSheet(label, ...content) {
  if (!sheet) {
    sheet = document.createElement("div");
    sheet.className = "sheet";
    sheet.innerHTML = `<div class="sheet-card" role="dialog"></div>`;
    sheet.addEventListener("click", (event) => {
      if (event.target === sheet || event.target.closest(".sheet-close")) closeSheet();
    });
    document.body.append(sheet);
  }
  const card = sheet.firstElementChild;
  card.setAttribute("aria-label", label);
  card.replaceChildren(...content);
  card.scrollTop = 0;
  sheet.hidden = false;
}

export function closeButton() {
  const button = document.createElement("button");
  button.className = "tool sheet-close";
  button.textContent = "关闭";
  return button;
}

let lookupTurn = 0;

export async function showWord(word, sentence) {
  const turn = ++lookupTurn;
  const title = document.createElement("p");
  title.className = "sheet-word";
  title.lang = "en";
  title.textContent = word;
  const zh = document.createElement("p");
  zh.className = "sheet-zh";
  const row = document.createElement("div");
  row.className = "row";
  row.append(playButton("再听一遍", word, 0.8), closeButton());
  const whole = sentenceMeaning(sentence);
  const context = [];
  if (whole && whole.en.split(" ").length > 1) {
    context.push(line("整句：" + whole.en, "sheet-sentence"), line(whole.zh, "sheet-sentence-zh"));
  }
  openSheet("单词", title, zh, ...context, row);
  speak(word, 0.8);
  zh.textContent = meaning(word) || "查询中……";
  if (meaning(word)) return;
  const found = await defineWord(word, sentence);
  if (turn === lookupTurn) zh.textContent = found || "（暂时没有这个词的解释）";
}

// One listener for every word on every screen. Capture phase, so a tapped word never also
// triggers the button or row around it.
document.addEventListener("click", (event) => {
  const word = event.target.closest?.(".w");
  if (!word) return;
  event.stopPropagation();
  event.preventDefault();
  showWord(word.textContent, word.closest(".nowrap")?.parentElement?.textContent || word.textContent);
}, true);

export function english(text, className = "en") {
  const p = line(text, className);
  p.lang = "en";
  return p;
}

// A "▶ label" button that speaks text.
export function playButton(label, text, rate) {
  const button = document.createElement("button");
  button.className = "tool";
  button.innerHTML = ICON.play;
  button.append(label);
  button.addEventListener("click", () => speak(text, rate));
  return button;
}

let talkTurn = 0; // so an old line finishing doesn't stop the animation of a newer one

// The stranger says a line: mouth and sound bars move until the voice stops.
// Resolves true when this line finished and no newer line has started since.
export function strangerSays(text, rate) {
  const stranger = document.getElementById("stranger");
  const turn = ++talkTurn;
  stranger?.classList.add("talking");
  return speak(text, rate).then(() => {
    if (turn !== talkTurn) return false;
    stranger?.classList.remove("talking");
    return true;
  });
}

// A line someone says, as text: English with tappable words, and its Chinese under it.
export function showLine(box, { en, zh }) {
  box.replaceChildren(english(en, "line-en"), line(zh || "", "line-zh"));
  box.hidden = false;
}

// ▶ + one phrase + its Chinese: something to listen to, then say.
export function phraseRow({ en, zh, own }) {
  const row = document.createElement("div");
  row.className = "hint-row";
  row.append(playButton("", en, 0.75), english(en), line(zh + (own ? "（换成你的名字）" : ""), "zh"));
  return row;
}

// The step guide: numbered steps with the current one highlighted, and one sentence
// saying what is happening and what to do now.
export function stepsHTML(labels) {
  return `
    <ol class="steps" id="steps">
      ${labels.map((label, i) => `<li data-step="${i + 1}"><b>${i + 1}</b>${label}</li>`).join("")}
    </ol>
    <p class="now" id="now" aria-live="polite"></p>`;
}

export function setStep(step, text) {
  const steps = document.getElementById("steps");
  if (!steps) return;
  for (const item of steps.children) {
    const n = Number(item.dataset.step);
    item.className = n < step ? "step-past" : n === step ? "step-now" : ""; // not "done": that's the finished-lesson screen
  }
  document.getElementById("now").textContent = text;
}
