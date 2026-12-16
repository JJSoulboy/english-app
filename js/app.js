// The Lesson 0 screens: start -> one drill at a time -> done.
// Each screen function replaces the contents of <main id="app"> and wires up its buttons.
import { speak, listen, listenErrorMessage, canListen } from "./speech.js";
import { KIT } from "./kit.js";
import { LESSONS } from "./lessons.js";
import { grade } from "./grade.js";
import { pickRandom } from "./pick.js";

const REAL_SPEED = 1;
const GENTLE_SPEED = 0.75; // the "slow round" of a scene lesson
const SLOW = 0.6;          // the 慢一点 button
const app = document.getElementById("app");

// Each place gets its own background colour, so drills feel like different scenes.
const SCENE_COLOURS = {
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

const ICON = {
  play: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>`,
  mic: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="2.5" width="6" height="12" rx="3" fill="currentColor"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`,
  star: `<svg class="star" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 6l13 27 30 4-22 21 5 30-26-14-26 14 5-30L7 37l30-4z" fill="#ffc93c"/><path d="M50 6v76l-26 14 5-30L7 37l30-4z" fill="#000" opacity=".08"/></svg>`,
};

// The cartoon stranger: head, hair, shirt in the scene's colour, and a mouth that moves while talking.
function person(shirt) {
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

// What's being practised right now.
let lesson = null;    // the lesson object from lessons.js
let phrases = KIT;    // phrases the learner can say in it: the kit + the lesson's own
let phraseById = {};
let drills = [];      // this session's lines, in the order they'll hear them
let speed = REAL_SPEED;
let index = 0;        // which drill we're on
const answeredDrills = new Set(); // drills where the learner spoke up (a Set, so going back never counts one twice)
let talkTurn = 0;     // so an old line finishing doesn't stop the animation of a newer one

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

// The stranger says a line: the mouth and sound bars move until the voice stops.
function strangerSays(text, rate) {
  const stranger = document.getElementById("stranger");
  const turn = ++talkTurn;
  stranger.classList.add("talking");
  speak(text, rate).then(() => {
    if (turn === talkTurn) stranger.classList.remove("talking");
  });
}

// A list of phrases, each a big button that plays it.
function phraseButtons(list) {
  return `
    <ul class="kit">
      ${list.map((phrase) => `
        <li>
          <button class="say" data-id="${phrase.id}">
            <span class="icon">${ICON.play}</span>
            <span class="en" lang="en">${phrase.en}</span>
            <span class="zh">${phrase.zh}</span>
          </button>
        </li>`).join("")}
    </ul>`;
}

function wirePhraseButtons(list) {
  const byId = Object.fromEntries(list.map((phrase) => [phrase.id, phrase]));
  app.querySelectorAll(".say").forEach((button) => {
    button.addEventListener("click", () => speak(byId[button.dataset.id].en, REAL_SPEED));
  });
}

// Speech recognition works in most browsers, but not all (e.g. Firefox). Without it the
// lesson still works: the learner answers out loud, then checks against the suggested answer.
const micWorks = canListen();
const browserWarning = micWorks
  ? ""
  : `<p class="note">这个浏览器听不到你说话，但一样可以练：大声说出来，然后自己对答案。</p>`;

function homeScreen() {
  show(`
    <section class="hero">
      <p class="kicker">英语练习</p>
      <h1>听得懂，<br>说得出</h1>
      <p>每次几分钟。听外国人说话，用英语回答。</p>
      <div class="hero-art">
        ${person("#1f9d8b")}
        <div class="bubble said" lang="en">Hi there!</div>
      </div>
    </section>
    <section class="kit-band">
      <h2>选一课</h2>
      <ul class="lessons">
        ${LESSONS.map((item, i) => `
          <li>
            <button class="lesson" data-i="${i}" style="--scene:${item.colour}">
              <span class="num">第 ${item.number} 课</span>
              <span class="name">${item.title}</span>
              <span class="zh">${item.summary}</span>
            </button>
          </li>`).join("")}
      </ul>
      ${browserWarning}
    </section>
  `);
  app.querySelectorAll(".lesson").forEach((button) => {
    button.addEventListener("click", () => introScreen(LESSONS[Number(button.dataset.i)]));
  });
}

function introScreen(chosen) {
  show(`
    <section class="hero" style="background:${chosen.colour}">
      <button id="home" class="tool small">首页</button>
      <p class="kicker">第 ${chosen.number} 课</p>
      <h1>${chosen.title}</h1>
      <p>${chosen.intro}</p>
      <button id="intro-audio" class="tool">${ICON.play}听中文说明</button>
      <div class="hero-art">
        ${person(chosen.colour === "#1f9d8b" ? "#ff5a3c" : "#1f9d8b")}
        <div class="bubble said" lang="en">${chosen.sample}</div>
      </div>
    </section>
    <section class="kit-band">
      <h2>${chosen.number === 0 ? "救命的几句话" : "这一课要说的话"}</h2>
      <p class="sub">点一下，听发音</p>
      ${phraseButtons(chosen.teach)}
      ${browserWarning}
      ${chosen.slowFirst
        ? `<button id="go-gentle" class="primary">开始（慢速）</button>
           <button id="go" class="secondary">真实速度</button>`
        : `<button id="go" class="primary">开始练习</button>`}
    </section>
  `);
  wirePhraseButtons(chosen.teach);
  on("home", homeScreen);
  on("intro-audio", () => speak(chosen.intro + "准备好了，就按开始。", 1, "zh-CN"));
  on("go", () => startLesson(chosen, REAL_SPEED));
  if (chosen.slowFirst) on("go-gentle", () => startLesson(chosen, GENTLE_SPEED));
}

function startLesson(chosen, chosenSpeed) {
  lesson = chosen;
  phrases = [...KIT, ...lesson.phrases];
  phraseById = Object.fromEntries(phrases.map((phrase) => [phrase.id, phrase]));
  drills = lesson.pick ? pickRandom(lesson.drills, lesson.pick) : lesson.drills;
  speed = chosenSpeed;
  index = 0;
  answeredDrills.clear();
  drillScreen();
}

function drillScreen() {
  const item = drills[index];
  const scene = item.scene || lesson.scene;
  const colour = SCENE_COLOURS[scene] || "#1f9d8b";
  show(`
    <section class="stage" style="--scene:${colour}">
      <div class="top">
        <button id="home" class="tool small">首页</button>
        <p class="scene">${scene}</p>
        <div class="dots" aria-label="第 ${index + 1} 句，共 ${drills.length} 句">
          ${drills.map((_, i) => `<i class="${i === index ? "now" : answeredDrills.has(i) ? "done" : ""}"></i>`).join("")}
        </div>
      </div>
      <div class="stranger" id="stranger">
        ${person(colour === "#1f9d8b" ? "#ff5a3c" : "#1f9d8b")}
        <div class="bubble" id="bubble"><span class="wave"><i></i><i></i><i></i></span></div>
      </div>
      <div class="tools">
        <button id="replay" class="tool">${ICON.play}再听</button>
        <button id="slow" class="tool">${ICON.play}慢一点</button>
        <button id="help" class="tool">中文意思</button>
      </div>
      <p id="meaning" class="meaning" hidden></p>
    </section>
    <section class="answer">
      <p class="hint">${micWorks ? "对方说了一句话。听一听，然后用英语回答。" : "听一听，大声用英语回答，说完按下面的按钮。"}</p>
      <button id="answer" class="mic">${ICON.mic}<span id="answer-label">${micWorks ? "按一下，回答" : "我说完了"}</span></button>
      <div id="feedback" class="feedback" aria-live="polite"></div>
      <div class="nav">
        <button id="prev" class="secondary">← 上一句</button>
        <button id="next" class="secondary">${index === drills.length - 1 ? "完成" : "下一句 →"}</button>
      </div>
    </section>
  `);

  const answerButton = document.getElementById("answer");
  const answerLabel = document.getElementById("answer-label");
  const feedback = document.getElementById("feedback");
  const nextButton = document.getElementById("next");
  const bubble = document.getElementById("bubble");

  function micState(state, label) {
    answerButton.className = "mic " + state;
    answerButton.disabled = state !== "";
    answerLabel.textContent = label;
  }

  on("home", homeScreen);
  on("replay", () => strangerSays(item.en, speed));
  on("slow", () => strangerSays(item.en, SLOW));
  on("help", () => {
    const meaning = document.getElementById("meaning");
    meaning.textContent = "意思是：" + item.zh;
    meaning.hidden = false;
    speak(item.zh, 1, "zh-CN");
  });
  on("next", nextDrill);
  on("prev", previousDrill);

  // No speech recognition (or no mic): the learner said it out loud; show a good answer to compare with.
  function selfCheck() {
    answeredDrills.add(index);
    nextButton.className = "primary";
    feedback.className = "feedback good";
    feedback.replaceChildren();
    bubble.textContent = item.en;
    bubble.lang = "en";
    bubble.classList.add("said");
    const best = phraseById[item.best];
    const hear = document.createElement("button");
    hear.className = "tool";
    hear.innerHTML = ICON.play + "听这句";
    hear.addEventListener("click", () => speak(best.en, GENTLE_SPEED));
    const phrase = line(best.en, "en");
    phrase.lang = "en";
    feedback.append(line("开口说了，很好！", "big"), line("可以这样说："), phrase, line(best.zh), hear,
      line("对方说的是：" + item.en + "（" + item.zh + "）"));
  }

  answerButton.addEventListener("click", async () => {
    if (!micWorks) {
      selfCheck();
      return;
    }
    micState("waiting", "准备中…");
    feedback.className = "feedback";
    feedback.replaceChildren();
    let guesses;
    try {
      guesses = await listen({ onStart: () => micState("listening", "请说！") });
    } catch (error) {
      micState("", "按一下，回答");
      const skip = document.createElement("button");
      skip.className = "tool";
      skip.textContent = "不用话筒，自己说";
      skip.addEventListener("click", selfCheck);
      feedback.append(line(listenErrorMessage(error), "warn"), skip);
      return;
    }
    micState("", "再说一次");

    const { result, said, slow } = grade(item, guesses, phrases);
    if (result === "silent") {
      feedback.append(line("没听到声音。请按话筒，再说一次。", "big"));
      return;
    }

    if (result === "good" || result === "ask_again") {
      answeredDrills.add(index);
      nextButton.className = "primary"; // done here: make "next" the obvious tap
      feedback.className = "feedback good";
    }
    if (result === "good") {
      const usedId = said.find((id) => item.good.includes(id));
      bubble.textContent = item.en; // now that the learner answered, show what the stranger said
      bubble.lang = "en";
      bubble.classList.add("said");
      feedback.append(
        line("很好！你说的是：" + phraseById[usedId].en, "big"),
        line("对方说的是：" + item.en + "（" + item.zh + "）"),
      );
    } else if (result === "ask_again") {
      feedback.append(line("很好！听不懂就这样说。", "big"), line("你听，对方再说一遍。"));
      strangerSays(item.en, slow ? SLOW : speed);
    } else {
      const best = phraseById[item.best];
      const hear = document.createElement("button");
      hear.className = "tool";
      hear.innerHTML = ICON.play + "听这句";
      hear.addEventListener("click", () => speak(best.en, GENTLE_SPEED));
      const phrase = line(best.en, "en");
      phrase.lang = "en";
      feedback.append(line("没关系。可以这样说："), phrase, line(best.zh), hear);
    }
    feedback.append(line("听到：" + guesses[0], "heard"));
  });

  strangerSays(item.en, speed); // runs inside the tap that opened this screen, so phones and tablets allow the sound
}

function previousDrill() {
  if (index === 0) introScreen(lesson);
  else {
    index--;
    drillScreen();
  }
}

function nextDrill() {
  index++;
  if (index < drills.length) drillScreen();
  else doneScreen();
}

function doneScreen() {
  const gentle = speed < REAL_SPEED;
  show(`
    <section class="done" style="background:${lesson.colour}">
      ${ICON.star}
      <h1>完成了！</h1>
      <p class="score">${answeredDrills.size}<small> / ${drills.length}</small></p>
      <p>今天开口回答了 ${answeredDrills.size} 句。${gentle ? "下一步：用真实速度再练一次。" : "明天再来！"}</p>
      ${gentle
        ? `<button id="faster" class="primary">真实速度再练一次</button>
           <button id="again" class="secondary">慢速再练一次</button>`
        : `<button id="again" class="primary">再练一次</button>`}
      <button id="home" class="secondary">回到首页</button>
    </section>
  `);
  on("again", () => startLesson(lesson, speed));
  if (gentle) on("faster", () => startLesson(lesson, REAL_SPEED));
  on("home", homeScreen);
}

homeScreen();
