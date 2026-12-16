// The Lesson 0 screens: start -> one drill at a time -> done.
// Each screen function replaces the contents of <main id="app"> and wires up its buttons.
import { speak, listen, listenErrorMessage, canListen } from "./speech.js";
import { KIT } from "./kit.js";
import { LESSON0 } from "./lesson0.js";
import { grade } from "./grade.js";

const REAL_SPEED = 1;
const SLOW = 0.6;
const app = document.getElementById("app");
const kitById = Object.fromEntries(KIT.map((phrase) => [phrase.id, phrase]));

let index = 0;     // which drill we're on
let answered = 0;  // drills where she spoke up with a kit phrase

function show(html) {
  app.innerHTML = html;
  window.scrollTo(0, 0);
}

function on(id, handler) {
  document.getElementById(id).addEventListener("click", handler);
}

// A <p> whose text is set safely (heard speech is never put into innerHTML).
function line(text, className = "") {
  const p = document.createElement("p");
  p.textContent = text;
  p.className = className;
  return p;
}

function startScreen() {
  const intro = "外国人跟你说话，听不懂也没关系。学会下面这几句，什么时候都能用。";
  show(`
    <h1>第 0 课：不要怕</h1>
    <p>${intro}</p>
    <button id="intro-audio" class="mid">🔈 听中文说明</button>
    <ul class="kit">
      ${KIT.map((phrase) => `
        <li>
          <button class="say" data-id="${phrase.id}" aria-label="听">▶</button>
          <span><span lang="en" class="en">${phrase.en}</span><br>${phrase.zh}</span>
        </li>`).join("")}
    </ul>
    <p>练习：对方说一句英语，你用上面的一句话回答。</p>
    ${canListen() ? "" : `<p class="warn">这个浏览器不能听你说话。请用 iPhone 的 Safari，或电脑上的 Chrome。</p>`}
    <button id="start" class="big">开始</button>
  `);
  on("intro-audio", () => speak(intro + "准备好了，就按开始。", 1, "zh-CN"));
  app.querySelectorAll(".say").forEach((button) => {
    button.addEventListener("click", () => speak(kitById[button.dataset.id].en, REAL_SPEED));
  });
  on("start", () => {
    index = 0;
    answered = 0;
    drillScreen();
  });
}

function drillScreen() {
  const item = LESSON0[index];
  let counted = false; // count each drill at most once
  show(`
    <p class="progress">${index + 1} / ${LESSON0.length} · ${item.scene}</p>
    <p>对方说了一句话。听一听，然后用英语回答。</p>
    <div class="row">
      <button id="replay" class="mid">▶ 再听</button>
      <button id="slow" class="mid">🐢 慢</button>
      <button id="help" class="mid">💡 中文</button>
    </div>
    <p id="meaning" class="meaning" hidden></p>
    <button id="answer" class="big">🎤 回答</button>
    <div id="feedback" aria-live="polite"></div>
    <button id="next" class="next" hidden>下一个 →</button>
  `);

  const answerButton = document.getElementById("answer");
  const feedback = document.getElementById("feedback");
  const nextButton = document.getElementById("next");

  on("replay", () => speak(item.en, REAL_SPEED));
  on("slow", () => speak(item.en, SLOW));
  on("help", () => {
    const meaning = document.getElementById("meaning");
    meaning.textContent = "意思是：" + item.zh;
    meaning.hidden = false;
    speak(item.zh, 1, "zh-CN");
  });
  on("next", nextDrill);

  answerButton.addEventListener("click", async () => {
    answerButton.disabled = true;
    answerButton.textContent = "🎤 准备中…";
    feedback.replaceChildren();
    let guesses;
    try {
      guesses = await listen({ onStart: () => (answerButton.textContent = "🎤 请说！") });
    } catch (error) {
      feedback.append(line(listenErrorMessage(error), "warn"));
      answerButton.disabled = false;
      answerButton.textContent = "🎤 回答";
      return;
    }
    answerButton.disabled = false;
    answerButton.textContent = "🎤 再说一次";

    const { result, said, slow } = grade(item, guesses, KIT);
    if (result === "silent") {
      feedback.append(line("没听到声音。请按 🎤，再说一次。"));
      return;
    }
    feedback.append(line("听到：" + guesses[0], "heard"));

    if (result === "good" || result === "ask_again") {
      if (!counted) answered++;
      counted = true;
      nextButton.hidden = false;
    }
    if (result === "good") {
      const usedId = said.find((id) => item.good.includes(id));
      feedback.append(
        line("✅ 很好！你说的是：" + kitById[usedId].en),
        line("对方说的是：" + item.en + "（" + item.zh + "）"),
      );
    } else if (result === "ask_again") {
      feedback.append(line("✅ 很好！听不懂就这样说。对方再说一遍："));
      speak(item.en, slow ? SLOW : REAL_SPEED);
    } else {
      const best = kitById[item.best];
      const hear = document.createElement("button");
      hear.className = "mid";
      hear.textContent = "▶ 听这句";
      hear.addEventListener("click", () => speak(best.en, REAL_SPEED));
      feedback.append(line("没关系。可以这样说："), line(best.en, "en"), line(best.zh), hear);
      nextButton.hidden = false; // never trap her on one drill
    }
  });

  speak(item.en, REAL_SPEED); // runs inside the tap that opened this screen, so iPhone allows it
}

function nextDrill() {
  index++;
  if (index < LESSON0.length) drillScreen();
  else doneScreen();
}

function doneScreen() {
  show(`
    <h1>完成了！🎉</h1>
    <p>今天练了 ${LESSON0.length} 句，开口回答了 ${answered} 句。</p>
    <button id="again" class="big">再练一次</button>
    <button id="home" class="mid">回到开始</button>
  `);
  on("again", () => {
    index = 0;
    answered = 0;
    drillScreen();
  });
  on("home", startScreen);
}

startScreen();
