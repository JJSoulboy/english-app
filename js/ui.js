// Shared screen helpers: drawing characters, swapping screens, the step guide, small widgets.
import { speak } from "./speech.js";
import { meaning } from "./dict.js";
import { defineWord } from "./talk.js";

export const app = document.getElementById("app");

// Each place gets its own background colour, so drills feel like different scenes.
export const SCENE_COLOURS = {
  "超市收银": "#1f9d8b",
  "超市": "#1f9d8b",
  "商店": "#2f7fd6",
  "餐厅": "#e9802f",
  "街上": "#56708a",
  "药店": "#d6456a",
  "电话": "#2f7fd6",
  "快递": "#b07a1f",
  "门口": "#b07a1f",
  "医生诊所": "#3a8fb7",
  "咖啡店": "#a0603a",
  "公交": "#e0a21a",
  "邻居": "#4f9a4a",
  "银行": "#4a5fb0",
};

export const ICON = {
  play: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>`,
  mic: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="2.5" width="6" height="12" rx="3" fill="currentColor"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`,
  star: `<svg class="star" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 6l13 27 30 4-22 21 5 30-26-14-26 14 5-30L7 37l30-4z" fill="#ffc93c"/><path d="M50 6v76l-26 14 5-30L7 37l30-4z" fill="#000" opacity=".08"/></svg>`,
};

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
  if (sheet) sheet.hidden = true;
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

let sheet = null;
let lookupTurn = 0;

function wordSheet() {
  if (sheet) return sheet;
  sheet = document.createElement("div");
  sheet.className = "sheet";
  sheet.hidden = true;
  sheet.innerHTML = `
    <div class="sheet-card" role="dialog" aria-label="单词">
      <p class="sheet-word" lang="en"></p>
      <p class="sheet-zh"></p>
      <div class="row">
        <button class="tool sheet-play">${ICON.play}再听一遍</button>
        <button class="tool sheet-close">关闭</button>
      </div>
    </div>`;
  document.body.append(sheet);
  sheet.addEventListener("click", (event) => {
    if (event.target === sheet || event.target.closest(".sheet-close")) sheet.hidden = true;
  });
  sheet.querySelector(".sheet-play").addEventListener("click", () => speak(sheet.dataset.word, 0.8));
  return sheet;
}

export async function showWord(word, sentence) {
  const box = wordSheet();
  const turn = ++lookupTurn;
  box.dataset.word = word;
  box.querySelector(".sheet-word").textContent = word;
  const zh = box.querySelector(".sheet-zh");
  box.hidden = false;
  speak(word, 0.8);
  const known = meaning(word);
  if (known) {
    zh.textContent = known;
    return;
  }
  zh.textContent = "查询中……";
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
  showWord(word.textContent, word.parentElement?.textContent || "");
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

// "看文字": the line in English and Chinese, for when listening alone isn't enough. Words are tappable.
export function showText(box, en, zh) {
  box.replaceChildren(english(en, "en"), line(zh || "", "zh"));
  box.hidden = false;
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
