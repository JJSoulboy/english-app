// 急用句子: for real life, right now. Chinese first; tap a sentence and the phone says it in English,
// with the words in big letters to show to the other person.
import { BOOK, PHRASES } from "./phrases.js";
import { helpButton, wireHelp } from "./help.js";
import { app, ICON, on, show } from "./ui.js";
import { speak } from "./speech.js";

const CLEAR = 0.9; // a little slower than normal, so the other person catches it

export function bookScreen(go) {
  show(`
    <section class="hero" style="background:#4a5fb0">
      <div class="bar"><button id="home" class="tool small">首页</button>${helpButton}</div>
      <h1>急用句子</h1>
      <p>点一句中文，手机帮你说英语。</p>
    </section>
    <section class="kit-band">
      ${BOOK.map(({ title, ids }) => `
        <h2>${title}</h2>
        <ul class="book">
          ${ids.map((id) => `
            <li><button data-id="${id}">${ICON.play}<span class="zh">${PHRASES[id].zh}</span><span class="en" lang="en">${PHRASES[id].en}</span></button></li>`).join("")}
        </ul>`).join("")}
    </section>
  `);
  on("home", go.home);
  wireHelp("book", go);
  app.querySelectorAll(".book button").forEach((button) => button.addEventListener("click", () => cardScreen(PHRASES[button.dataset.id], go)));
}

// One sentence, as big as it gets, for the other person to read.
function cardScreen({ en, zh }, go) {
  show(`
    <section class="show-card">
      <p class="big-en" lang="en">${en}</p>
      <p class="big-zh">${zh}</p>
      <button id="say" class="primary">${ICON.play}再说一遍</button>
      <button id="back" class="secondary">返回</button>
    </section>
  `);
  on("say", () => speak(en, CLEAR));
  on("back", () => bookScreen(go));
  speak(en, CLEAR);
}
