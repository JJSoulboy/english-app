// The pages and how they connect:
//   home -> a lesson's path -> one step (drill.js, screen by screen) -> done -> the next step
// Always one tap away: help (help.js), the phrase book (book.js), the mic test (miccheck.js).
// After the last lesson: a conversation with the AI (aitalk.js).
import { LESSONS } from "./lessons.js";
import { PHRASES } from "./phrases.js";
import { drillScreen, micWorks, GENTLE, REAL } from "./drill.js";
import { talkScreen } from "./aitalk.js";
import { stepReview, isGood } from "./feedback.js";
import { bookScreen } from "./book.js";
import { micCheckScreen } from "./miccheck.js";
import { helpButton, wireHelp } from "./help.js";
import { pickRandom } from "./pick.js";
import { loadProgress, saveStepDone, stepKey, nextStep, practised, streak, today } from "./progress.js";
import { speak, unlockSpeech } from "./speech.js";
import { talkApi, findTalkServer, aiAvailable, wakeAi, AI_RESTING } from "./talk.js";
import { app, ICON, currentScreen, learner, line, on, person, phraseRow, show } from "./ui.js";

let session = null; // the step being practised right now (see drill.js)

// Where the buttons on every page lead.
const go = {
  home: homeScreen,
  mic: () => micCheckScreen(homeScreen),
  book: () => bookScreen(go),
  prev() {
    if (session.index === 0) pathScreen(session.lesson);
    else {
      session.index--;
      drillScreen(session, go);
    }
  },
  next() {
    session.index++;
    if (session.index < session.items.length) drillScreen(session, go);
    else if (session.free) lessonDoneScreen();
    else stepDoneScreen();
  },
};

const noMicNote = () => (micWorks() ? "" : `<p class="note">这个浏览器听不到你说话，但一样可以练：大声说出来，然后自己对答案。</p>`);

// ---------- home ----------

function homeScreen() {
  const progress = loadProgress();
  const upNext = nextStep(progress, LESSONS);
  const stepsDone = (lesson) => lesson.steps.filter((step) => progress.steps[stepKey(lesson, step)]).length;
  show(`
    <section class="hero home">
      <div class="sky" aria-hidden="true"><i class="sun"></i><i class="cloud c1"></i><i class="cloud c2"></i></div>
      <div class="bar"><p class="kicker">英语练习</p>${helpButton}</div>
      <h1>听得懂，<br>说得出</h1>
      <button id="continue" class="primary start">
        <b>${practised(progress) ? "继续学" : "从这里开始"}：${upNext.lesson.steps[upNext.step].title}</b>
        <span>第 ${upNext.lesson.number} 课 · 第 ${upNext.step + 1} 步 · 两三分钟</span>
      </button>
      <div class="duo" aria-hidden="true">
        <div class="actor"><div class="pop ask"><b lang="en">Where is the exit?</b><small>出口在哪里？</small></div>${person("#1f9d8b")}</div>
        <div class="actor"><div class="pop reply"><b lang="en">It's over there!</b><small>在那边！</small></div>${learner("#ffc93c")}</div>
      </div>
    </section>
    <section class="kit-band">
      <button id="book" class="urgent"><b>现在就要跟人说英语？</b><span>打开「急用句子」，点一句，手机帮你说</span></button>
      <h2>所有的课</h2>
      <ul class="lessons">
        ${LESSONS.map((lesson, i) => `
          <li>
            <button class="lesson" data-i="${i}" style="--scene:${lesson.colour}">
              <span class="num">第 ${lesson.number} 课</span>
              <span class="name">${lesson.title}</span>
              <span class="zh">${lesson.summary}</span>
              <span class="status">${stepsDone(lesson) === lesson.steps.length ? "✓ 学完了，可以复习" : `学了 ${stepsDone(lesson)} / ${lesson.steps.length} 步`}</span>
            </button>
          </li>`).join("")}
      </ul>
      ${noMicNote()}
      <div class="stats">
        <div><b>${streak(progress.days, today())}</b><span>连续练习（天）</span></div>
        <div><b>${practised(progress)}</b><span>一共练了（次）</span></div>
      </div>
      <button id="miccheck" class="secondary">话筒不能用？点这里测试</button>
    </section>
  `);
  wireHelp("home", go);
  on("continue", () => openStep(upNext.lesson, upNext.step));
  on("book", go.book);
  on("miccheck", go.mic);
  app.querySelectorAll(".lesson").forEach((button) => button.addEventListener("click", () => pathScreen(LESSONS[Number(button.dataset.i)])));
}

// ---------- a lesson: its path of small steps ----------

function pathScreen(lesson) {
  const progress = loadProgress();
  const done = (step) => Boolean(progress.steps[stepKey(lesson, step)]);
  const next = lesson.steps.findIndex((step) => !done(step));
  const teaches = (step) => {
    if (step.pool) return `自己听、自己说 ${step.pick} 句，不会可以看提示`;
    if (step.free) return `整段对话，一共 ${step.items.length} 句，不会可以看提示`;
    return step.items.filter((item) => item.learn).map((item) => PHRASES[item.learn].zh.replace(/[。！]$/, "")).join(" · ");
  };
  const withAi = Boolean(lesson.talk && talkApi());
  show(`
    <section class="hero" style="background:${lesson.colour}">
      <div class="bar"><button id="home" class="tool small">首页</button>${helpButton}</div>
      <p class="kicker">第 ${lesson.number} 课</p>
      <h1>${lesson.title}</h1>
      <p>${lesson.intro}</p>
      <button id="intro-audio" class="tool">${ICON.play}听中文说明</button>
    </section>
    <section class="kit-band">
      <ol class="path">
        ${lesson.steps.map((step, i) => `
          <li>
            <button class="path-step${i === next ? " next-up" : ""}${done(step) ? " practised" : ""}" data-i="${i}">
              <b>${done(step) ? "✓" : i + 1}</b>
              <span class="name">${step.title}</span>
              <span class="teaches">${teaches(step)}</span>
              ${i === next ? `<span class="badge">${i ? "下一步" : "从这里开始"}</span>` : ""}
            </button>
          </li>`).join("")}
        ${withAi ? `
          <li>
            <button id="ai" class="path-step">
              <b>AI</b>
              <span class="name">和${lesson.talkRole}真的聊一次</span>
              <span class="teaches" id="ai-line">AI 扮演${lesson.talkRole}，每次说的都不一样</span>
            </button>
          </li>` : ""}
      </ol>
      ${noMicNote()}
    </section>
  `);
  wireHelp("path", go);
  on("home", go.home);
  on("intro-audio", () => speak(lesson.intro + (next < 0 ? "" : "现在学第" + (next + 1) + "步：" + lesson.steps[next].title), 1, "zh-CN"));
  app.querySelectorAll(".path-step[data-i]").forEach((button) => button.addEventListener("click", () => openStep(lesson, Number(button.dataset.i))));
  if (withAi) on("ai", async () => {
    const myScreen = currentScreen();
    const status = document.getElementById("ai-line");
    unlockSpeech(); // still inside the tap; the AI's voice comes later
    status.textContent = "正在看 AI 在不在……";
    const up = await aiAvailable();
    if (currentScreen() !== myScreen) return;
    if (up) talkScreen(lesson, go);
    else status.textContent = AI_RESTING;
  });
}

function openStep(lesson, i, speed = GENTLE) {
  const step = lesson.steps[i];
  session = {
    lesson, step: i, free: Boolean(step.free), speed,
    items: step.pool ? pickRandom(step.pool, step.pick) : step.items,
    index: 0,
    answered: new Set(), // screens answered (a Set, so going back never counts one twice)
    reviews: new Map(),  // screen -> feedback on the latest answer, for the review at the end
  };
  wakeAi(); // the page may have been open for hours: have the AI ready again
  drillScreen(session, go);
}

// ---------- done ----------

// After a small step: the phrases learned, anything to improve, and one obvious next thing. Stopping is fine too.
function stepDoneScreen() {
  const { lesson, step, items, reviews } = session;
  saveStepDone(stepKey(lesson, lesson.steps[step]));
  show(`
    <section class="done short" style="background:${lesson.colour}">
      ${ICON.star}
      <h1>第 ${step + 1} 步完成！</h1>
      <div id="learned" class="tip-card"></div>
      <div id="review"></div>
      <button id="next-step" class="primary">下一步：${lesson.steps[step + 1].title}</button>
      <button id="again" class="secondary">这一步再练一次</button>
      <button id="home" class="secondary">今天先到这里</button>
    </section>
  `);
  document.getElementById("learned").append(line("这一步学了：", "big"), ...items.filter((item) => item.learn).map((item) => phraseRow(PHRASES[item.learn])));
  document.getElementById("review").replaceWith(stepReview(reviews, { brief: true }));
  on("next-step", () => openStep(lesson, step + 1));
  on("again", () => openStep(lesson, step));
  on("home", go.home);
}

// After "on your own", the last step of a lesson.
function lessonDoneScreen() {
  const { lesson, step, items, answered, reviews, speed } = session;
  saveStepDone(stepKey(lesson, lesson.steps[step]));
  // Nearly all answered, and most of them fine as they were. (Without a mic, or for arrows, nothing is judged: answering counts.)
  const fine = [...answered].filter((i) => !reviews.has(i) || isGood(reviews.get(i))).length;
  const well = answered.size >= items.length - 1 && fine >= items.length * 0.6;
  const nextLesson = LESSONS[LESSONS.indexOf(lesson) + 1];
  const withAi = Boolean(lesson.talk && talkApi());
  const buttons = [
    nextLesson && ["next-lesson", "下一课：" + nextLesson.title, () => pathScreen(nextLesson)],
    speed < REAL && ["faster", "用真实速度再练一次", () => openStep(lesson, step, REAL)],
    ["again", speed < REAL ? "慢速再练一次" : "再练一次", () => openStep(lesson, step, speed)],
    !well && ["steps", "回到前面的小步", () => pathScreen(lesson)],
  ].filter(Boolean);
  if (!well) buttons.unshift(buttons.splice(buttons.findIndex(([id]) => id === "again"), 1)[0]); // not yet: repeating comes first
  show(`
    <section class="done short" style="background:${lesson.colour}">
      ${ICON.star}
      <h1>${well ? "这一课学完了！" : "练完了！"}</h1>
      <p class="score">${answered.size}<small> / ${items.length}</small></p>
      <div id="review"></div>
      <p class="next-step">${well ? "说得很好！" : "觉得难很正常。再来一次，会越来越熟。"}</p>
      ${withAi ? `
        <div class="talk-offer">
          <p class="big">最后一关：真实对话</p>
          <p>AI 扮演${lesson.talkRole}，每次说的都不一样。你听完，用英语回答。</p>
          <p id="ai-status" class="ai-status">正在看 AI 在不在……</p>
          <button id="talk" class="primary" disabled>开始对话</button>
        </div>` : ""}
      ${buttons.map(([id, label], i) => `<button id="${id}" class="${i || withAi ? "secondary" : "primary"}">${label}</button>`).join("")}
      <button id="home" class="secondary">回到首页</button>
    </section>
  `);
  document.getElementById("review").replaceWith(stepReview(reviews));
  for (const [id, , run] of buttons) on(id, run);
  on("home", go.home);
  if (withAi) {
    // One button: opens the conversation when the AI is up, otherwise checks again.
    on("talk", (event) => (event.currentTarget.dataset.ready === "yes" ? talkScreen(lesson, go) : checkAi()));
    checkAi();
  }
}

// Before offering the AI conversation, check the AI is actually up (its PC may be gaming or off).
async function checkAi() {
  const myScreen = currentScreen();
  const button = document.getElementById("talk");
  const status = document.getElementById("ai-status");
  button.disabled = true;
  status.textContent = "正在看 AI 在不在……";
  const up = await aiAvailable();
  if (currentScreen() !== myScreen) return;
  button.dataset.ready = up ? "yes" : "no";
  status.textContent = up ? "AI 准备好了！" : AI_RESTING;
  button.textContent = up ? "开始对话" : "再看一下 AI 在不在";
  button.disabled = false;
}

talkApi(); // read ?talk=... from the address once, so it's remembered on this device
findTalkServer().then(wakeAi); // in the background: find the AI and have it ready before it's needed
homeScreen();
