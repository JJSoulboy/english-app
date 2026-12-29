// The app's screens: home -> lesson intro -> one drill at a time -> done -> (optional) AI conversation.
// Every screen says what is happening and what to do now (the step guide from ui.js).
import { speak, listenErrorMessage, unlockSpeech } from "./speech.js";
import { voiceMode, hearAnswer } from "./hear.js";
import {
  talkApi, findTalkServer, startTalk, sayToTalk, sayAudioToTalk, talkFeedback, talkErrorMessage, aiAvailable, AI_RESTING,
  reviewAnswer, wakeAi,
} from "./talk.js";
import { recordAnswer } from "./record.js";
import { KIT } from "./kit.js";
import { LESSONS } from "./lessons.js";
import { grade } from "./grade.js";
import { pickRandom, pickByLevel, RUNGS } from "./pick.js";
import { loadProgress, saveLessonDone, saveStepDone, saveRung, saveUnclearWords, streak, today } from "./progress.js";
import { unclearWords } from "./clarity.js";
import { review, reviewRepeat, reviewClosest, suggest, heardFor } from "./review.js";
import { micCheckScreen } from "./miccheck.js";
import {
  app, SCENE_COLOURS, ICON, person, learner, show, currentScreen, on, line, english,
  playButton, strangerSays, showText, stepsHTML, setStep, wordify, reveal,
} from "./ui.js";

const REAL_SPEED = 1;
const GENTLE_SPEED = 0.75; // the "slow round" of a scene lesson
const SLOW = 0.6;          // the 慢一点 button
const LEARN_COLOUR = "#2f7fd6";
const SMALL_STEPS = LESSONS.find((item) => item.steps); // Lesson 0

// What's being practised right now.
let lesson = null;    // the lesson object from lessons.js
let phrases = KIT;    // phrases the learner can say in it: the kit + the lesson's own
let phraseById = {};
let drills = [];      // this session's lines, in the order they'll hear them
let speed = REAL_SPEED;
let index = 0;        // which drill we're on
const answeredDrills = new Set(); // drills where the learner spoke up (a Set, so going back never counts one twice)
const reviews = new Map(); // drill index -> feedback on the latest answer, for the review at the end

// Can the app hear answers here (browser recognition, or recording + server)? Asked at each
// screen, because the talk server is found in the background after the app starts.
// Without either, the lesson still works: answer out loud, then compare with a suggested answer.
const micWorks = () => voiceMode() !== "none";
const browserWarning = () => micWorks()
  ? ""
  : `<p class="note">这个浏览器听不到你说话，但一样可以练：大声说出来，然后自己对答案。</p>`;

// A list of phrases: ▶ plays the whole phrase; each word can be tapped on its own.
function phraseButtons(list) {
  return `
    <ul class="kit">
      ${list.map((phrase) => `
        <li class="say-row">
          <button class="say-play" data-id="${phrase.id}" aria-label="听">${ICON.play}</button>
          <span class="en" lang="en" data-words>${phrase.en}</span>
          <span class="zh">${phrase.zh}</span>
        </li>`).join("")}
    </ul>`;
}

function wirePhraseButtons(list) {
  const byId = Object.fromEntries(list.map((phrase) => [phrase.id, phrase]));
  app.querySelectorAll(".say-play").forEach((button) => {
    button.addEventListener("click", () => speak(byId[button.dataset.id].en, REAL_SPEED));
  });
}

// ▶ + one phrase + its Chinese: something to listen to, then say.
function phraseRow({ en, zh }) {
  const row = document.createElement("div");
  row.className = "hint-row";
  row.append(playButton("", en, GENTLE_SPEED), english(en), line(zh, "zh"));
  return row;
}

// The phrases the learner might say in this lesson: helps the server's speech-to-text with an accent.
// "What?" and "Pardon?" are common real answers that aren't written in the lessons.
const hintFor = () => ["What?", "Pardon?", ...phrases.map((phrase) => phrase.en)].join(" ");

// When the mic fails: the reason, plus a way forward (test the mic, or answer without it).
function micTrouble(error, box, answerWithoutMic) {
  const test = document.createElement("button");
  test.className = "tool";
  test.textContent = "测试话筒";
  test.addEventListener("click", () => micCheckScreen(homeScreen));
  const skip = document.createElement("button");
  skip.className = "tool";
  skip.textContent = "不用话筒，自己说";
  skip.addEventListener("click", answerWithoutMic);
  const buttons = document.createElement("div");
  buttons.className = "row";
  buttons.append(skip, test);
  box.append(line(listenErrorMessage(error), "warn"), buttons);
}

// ---------- home ----------

function homeScreen() {
  const progress = loadProgress();
  const days = streak(progress.days, today());
  const practisedToday = progress.days.includes(today());
  const smallSteps = Object.entries(progress.steps).reduce((sum, [id, n]) => sum + (id === "try" ? 0 : n), 0); // "try" counts as a lesson
  const times = Object.values(progress.lessons).reduce((sum, item) => sum + item.times, 0) + smallSteps;
  const stepsDone = (item) => item.steps.filter((one) => progress.steps[one.id]).length;
  const finished = (item) => (item.steps ? stepsDone(item) === item.steps.length : progress.lessons[item.number]);
  const next = LESSONS.find((item) => !finished(item)) || LESSONS[0];
  const status = (item) => {
    if (item.steps) return stepsDone(item) ? `完成 ${stepsDone(item)} / ${item.steps.length} 小步` : `${item.steps.length} 小步，每步 2 分钟`;
    const done = progress.lessons[item.number];
    return done ? `练过 ${done.times} 次 · 最好 ${done.best} / ${done.of}` : "还没练过";
  };

  show(`
    <section class="hero home">
      <div class="sky" aria-hidden="true"><i class="sun"></i><i class="cloud c1"></i><i class="cloud c2"></i></div>
      <p class="kicker">英语练习</p>
      <h1>听得懂，<br>说得出</h1>
      <p>${practisedToday ? "今天已经练过了，真棒！" : "每天几分钟：听外国人说话，用英语回答。"}</p>
      <div class="duo" aria-hidden="true">
        <div class="actor"><div class="pop ask" lang="en">Do you need a bag?</div>${person("#1f9d8b")}</div>
        <div class="actor"><div class="pop reply" lang="en">No, thank you!</div>${learner("#ffc93c")}<div class="pop cheer">很好！</div></div>
      </div>
    </section>
    <section class="kit-band">
      <div class="stats">
        <div><b>${days}</b><span>连续练习（天）</span></div>
        <div><b>${times}</b><span>一共练了（次）</span></div>
      </div>
      <h2>选一课</h2>
      <p class="sub">点一课开始。每次几分钟就够。</p>
      <ul class="lessons">
        ${LESSONS.map((item, i) => `
          <li>
            <button class="lesson" data-i="${i}" style="--scene:${item.colour}">
              ${item === next ? `<span class="badge">下一课</span>` : ""}
              <span class="num">第 ${item.number} 课</span>
              <span class="name">${item.title}</span>
              <span class="zh">${item.summary}</span>
              <span class="status">${status(item)}</span>
            </button>
          </li>`).join("")}
      </ul>
      ${browserWarning()}
      <button id="miccheck" class="secondary">话筒不能用？点这里测试</button>
    </section>
  `);
  app.querySelectorAll(".lesson").forEach((button) => {
    button.addEventListener("click", () => introScreen(LESSONS[Number(button.dataset.i)]));
  });
  on("miccheck", () => micCheckScreen(homeScreen));
}

// ---------- lesson intro ----------

function introScreen(chosen) {
  if (chosen.steps) {
    stepsScreen();
    return;
  }
  const count = chosen.pick || chosen.drills.length;
  show(`
    <section class="hero" style="background:${chosen.colour}">
      <button id="home" class="tool small">首页</button>
      <p class="kicker">第 ${chosen.number} 课</p>
      <h1>${chosen.title}</h1>
      <p>${chosen.intro}</p>
      <button id="intro-audio" class="tool">${ICON.play}听中文说明</button>
    </section>
    <section class="kit-band">
      <div class="how">
        <h2>怎么练</h2>
        <ol>
          <li><b>听</b>对方说一句英语。一共 ${count} 句。</li>
          <li><b>说</b>按红色的话筒，用英语回答。</li>
          <li><b>听不懂？</b>按「看文字」看英文和中文，或者直接说 <span lang="en" data-words>Sorry?</span></li>
          <li><b>不会说？</b>按「不知道说什么？」看看可以怎么回答。</li>
          <li><b>下一句</b>答完了，按「下一句」。</li>
          <li><b>单词</b>英文单词都可以点，会读给你听，还有中文意思。</li>
        </ol>
      </div>
      <h2>这一课要说的话</h2>
      <p class="sub">点 ▶ 听整句；点下面有虚线的单词，听单词、看中文意思。</p>
      ${phraseButtons(chosen.teach)}
      ${browserWarning()}
      ${chosen.slowFirst
        ? `<button id="go-gentle" class="primary">开始（慢速，第一次推荐）</button>
           <button id="go" class="secondary">开始（真实速度）</button>`
        : `<button id="go" class="primary">开始练习</button>`}
    </section>
  `);
  wirePhraseButtons(chosen.teach);
  on("home", homeScreen);
  on("intro-audio", () => speak(chosen.intro + "先听，再按话筒用英语回答。听不懂，就按看文字。准备好了，就按开始。", 1, "zh-CN"));
  on("go", () => startLesson(chosen, REAL_SPEED));
  if (chosen.slowFirst) on("go-gentle", () => startLesson(chosen, GENTLE_SPEED));
}

// Lesson 0 as a path of small steps: two phrases at a time, always clear what's next.
function stepsScreen() {
  const chosen = SMALL_STEPS;
  const progress = loadProgress();
  const next = chosen.steps.findIndex((one) => !progress.steps[one.id]);
  const teaches = (one) => one.free
    ? `自己回答 ${chosen.pick} 句，不会可以看提示 · 难度 ${progress.rung} / ${RUNGS.length}`
    : one.drills.filter((item) => item.learn).map((item) => ({ ...KIT.find((phrase) => phrase.id === item.learn), ...item.as }).en).join(" · ");
  show(`
    <section class="hero" style="background:${chosen.colour}">
      <button id="home" class="tool small">首页</button>
      <p class="kicker">第 ${chosen.number} 课</p>
      <h1>${chosen.title}</h1>
      <p>${chosen.intro}</p>
      <button id="intro-audio" class="tool">${ICON.play}听中文说明</button>
    </section>
    <section class="kit-band">
      <ol class="path">
        ${chosen.steps.map((one, i) => `
          <li>
            <button class="path-step${i === next ? " next-up" : ""}${progress.steps[one.id] ? " practised" : ""}" data-i="${i}">
              <b>${progress.steps[one.id] ? "✓" : i + 1}</b>
              <span class="name">${one.title}</span>
              <span class="teaches">${teaches(one)}</span>
              ${i === next ? `<span class="badge">${i ? "下一步" : "从这里开始"}</span>` : ""}
            </button>
          </li>`).join("")}
      </ol>
      ${browserWarning()}
      <details class="all-phrases">
        <summary>看看这一课的所有句子</summary>
        ${phraseButtons(chosen.teach)}
      </details>
    </section>
  `);
  wirePhraseButtons(chosen.teach);
  on("home", homeScreen);
  on("intro-audio", () => speak(chosen.intro + (next < 0 ? "" : "点第" + (next + 1) + "步，" + chosen.steps[next].title), 1, "zh-CN"));
  app.querySelectorAll(".path-step").forEach((button) => button.addEventListener("click", () => startStep(Number(button.dataset.i))));
}

function startStep(i) {
  const step = SMALL_STEPS.steps[i];
  if (step.free) {
    const rung = RUNGS[loadProgress().rung - 1];
    startLesson({ ...SMALL_STEPS, step: i }, rung.speed, rung.level);
  } else {
    startLesson({ ...SMALL_STEPS, step: i, drills: step.drills, pick: 0, levels: false }, GENTLE_SPEED);
  }
}

// level: how hard the random lines may be (lessons with levels)
function startLesson(chosen, chosenSpeed, level = 1) {
  lesson = chosen;
  phrases = [...KIT, ...lesson.phrases];
  phraseById = Object.fromEntries(phrases.map((phrase) => [phrase.id, phrase]));
  speed = chosenSpeed;
  drills = !lesson.pick ? lesson.drills
    : lesson.levels ? pickByLevel(lesson.drills, lesson.pick, level)
    : pickRandom(lesson.drills, lesson.pick);
  index = 0;
  answeredDrills.clear();
  reviews.clear();
  wakeAi(); // the page may have been open for hours: have the AI ready again
  drillScreen();
}

// ---------- one drill ----------

// Three kinds, from most to least help:
//   item.learn  say one phrase after the voice (small steps)
//   item.say    someone talks; the situation is explained and the phrases to use are on screen (small steps)
//   otherwise   someone talks; help only when asked for
function drillScreen() {
  const item = drills[index];
  const target = item.learn ? { ...phraseById[item.learn], ...item.as } : null;
  const helped = Boolean(target || item.say);
  const scene = target ? "学一句" : item.scene || lesson.scene;
  const colour = target ? LEARN_COLOUR : SCENE_COLOURS[scene] || "#1f9d8b";
  const micLabel = !micWorks() ? "我说完了" : target ? "按一下，跟着说" : helped ? "按一下，说出来" : "按一下，回答";
  let answered = false;
  const myScreen = show(`
    <section class="stage${helped ? " compact" : ""}" style="--scene:${colour}">
      <div class="top">
        <button id="home" class="tool small">首页</button>
        <p class="scene">${scene}</p>
        <p class="count">第 ${index + 1} 句 / 共 ${drills.length} 句</p>
      </div>
      <div class="stranger" id="stranger">
        ${target ? learner("#ffc93c") : person(colour === "#1f9d8b" ? "#ff5a3c" : "#1f9d8b")}
        ${target
          ? `<div class="bubble said phrase" id="bubble"><span lang="en" data-words>${target.en}</span><small>${target.zh}</small></div>`
          : `<div class="bubble" id="bubble"><span class="wave"><i></i><i></i><i></i></span></div>`}
      </div>
      <div class="tools">
        <button id="replay" class="tool">${ICON.play}再听</button>
        <button id="slow" class="tool">${ICON.play}慢一点</button>
        ${target ? "" : `<button id="help" class="tool">看文字</button>`}
      </div>
      ${target ? `<p class="when">${item.when}</p>` : ""}
      <div id="text" class="textbox" hidden></div>
    </section>
    <section class="answer${helped ? " compact" : ""}">
      ${stepsHTML(["听", target ? "跟着说" : "说", "下一句"])}
      <div id="feedback" class="feedback" aria-live="polite"></div>
      ${item.say ? `<div id="options" class="hintbox"></div>` : ""}
      <button id="answer" class="mic">${ICON.mic}<span id="answer-label">${micLabel}</span></button>
      ${helped ? "" : `<button id="hint" class="link">不知道说什么？点这里看看</button>`}
      <div id="hintbox" class="hintbox" hidden></div>
      <div class="nav">
        <button id="prev" class="secondary">← 上一句</button>
        <button id="next" class="secondary">${index === drills.length - 1 ? "完成 →" : "下一句 →"}</button>
      </div>
    </section>
  `);

  const answerButton = document.getElementById("answer");
  const answerLabel = document.getElementById("answer-label");
  const feedback = document.getElementById("feedback");
  const nextButton = document.getElementById("next");
  const bubble = document.getElementById("bubble");
  const textBox = document.getElementById("text");
  const stillHere = () => currentScreen() === myScreen;
  const stepGuide = document.getElementById("steps");
  const options = document.getElementById("options"); // small steps: the phrases to choose from
  const choices = item.say?.map((id) => suggest(item, phraseById[id]));
  options?.append(...choices.map(phraseRow));
  // Phones are short: whatever appears after an answer must be on screen, down to the "next" button.
  function showFeedback() {
    if (options) options.hidden = true; // now the feedback says what to do
    reveal(stepGuide, nextButton);
  }

  const listenFirst = target ? "先听一听。" : item.tell || "听：对方在跟你说话……";
  const yourTurn = item.tell || (target
    ? micWorks() ? "轮到你了：按红色话筒，跟着说。" : "轮到你了：大声跟着说，说完按「我说完了」。"
    : micWorks()
      ? "轮到你了：按红色话筒，用英语回答。听不懂就按「看文字」，或者说 Sorry?"
      : "轮到你了：大声用英语回答，说完按「我说完了」。听不懂就按「看文字」。");

  // The voice talks (step 1); when it stops, it's the learner's turn (step 2).
  const normalSpeed = target ? GENTLE_SPEED : item.rate || speed;
  function strangerTalks(rate) {
    setStep(1, listenFirst);
    strangerSays(target ? target.en : item.en, rate).then((latest) => {
      if (!latest || !stillHere() || answered) return;
      setStep(2, yourTurn);
      if (helped) reveal(stepGuide, answerButton); // what to say and the mic, both on screen
    });
  }

  // "": big and ready. waiting / listening: busy. again: small, below the feedback (strong: please try again).
  function micState(state, label) {
    answerButton.className = "mic " + state;
    answerButton.disabled = state === "waiting" || state === "listening";
    answerLabel.textContent = label;
  }

  function finished(message) {
    answered = true;
    answeredDrills.add(index);
    nextButton.className = "primary"; // done here: make "next" the obvious tap
    feedback.className = "feedback good";
    setStep(3, message);
  }

  function revealLine() {
    bubble.replaceChildren(wordify(item.en));
    bubble.lang = "en";
    bubble.classList.add("said");
  }

  // Right answer, but some words may be hard for a stranger to catch: show them, let them listen
  // slowly and say it again. Still counts as answered: speaking up comes first.
  let wasUnclear = false;
  function showUnclear(missed, sentence) {
    saveUnclearWords(missed);
    const box = document.createElement("div");
    box.className = "clarity";
    box.append(line(missed.length ? "注意：外国人可能听不清这几个词：" : "注意：外国人可能听不太清楚。", "big"));
    const row = document.createElement("div");
    row.className = "row";
    for (const word of missed) row.append(playButton(word, word, SLOW));
    row.append(playButton("慢慢听整句", sentence, SLOW));
    box.append(row, line("听一听，然后按红色话筒再说一次。"));
    feedback.append(box);
    setStep(2, "说对了！不过有的词可能听不清。听一听，再按话筒说一次；或者按「下一句」。");
  }

  // No speech recognition (or no mic): the learner said it out loud; show a good answer to compare with.
  function selfCheck() {
    feedback.replaceChildren();
    const best = target || suggest(item, phraseById[item.best]);
    const card = document.createElement("div");
    card.className = "answer-review";
    card.append(line("开口说了，很好！跟这句比一比：", "you-said"), sentenceRow(target ? "跟着说" : "可以这样说", best.en, best.zh));
    if (!target) {
      revealLine();
      card.append(line("对方说的是：" + item.en + "（" + item.zh + "）", "fix-q"));
    }
    feedback.append(card);
    micState("again", micWorks() ? "再说一次" : "我又说了一次");
    finished("做得好！按「下一句」继续。");
    showFeedback();
  }

  on("home", homeScreen);
  on("replay", () => strangerTalks(normalSpeed));
  on("slow", () => strangerTalks(SLOW));
  if (!target) on("help", () => showText(textBox, item.en, item.zh));
  // Recall from zero is hard for a beginner: offer a few fitting answers to listen to, then say.
  if (!helped) on("hint", () => {
    const hintBox = document.getElementById("hintbox");
    const fitting = new Map([item.best, ...item.good, "sorry"].map((id) => {
      const phrase = suggest(item, phraseById[id]);
      return [phrase.en, phrase];
    }));
    hintBox.replaceChildren(line("可以这样回答（点 ▶ 听一听，然后按话筒说）：", "big"), ...[...fitting.values()].slice(0, 3).map(phraseRow));
    hintBox.hidden = false;
    document.getElementById("hint").hidden = true;
    reveal(hintBox);
  });
  on("next", nextDrill);
  on("prev", previousDrill);

  // "Say after me": how close was it, and would a stranger catch it? After three tries, move on anyway.
  let tries = 0;
  function repeated(guesses) {
    tries++;
    const judged = reviewRepeat(target, guesses, guesses.plain);
    reviews.set(index, { practice: true, question: target.en, ...judged });
    feedback.append(answerReview(judged, judged.heard));
    micState(judged.answered ? "again" : "again strong", "再说一次");
    if (judged.answered) finished(judged.verdict === "great" ? "说对了！按「下一句」继续。" : "先点 ▶ 听，再说一遍；或者按「下一句」。");
    else if (tries >= 3) finished("没关系，先往下走。这句以后还会练到。");
    else setStep(2, "再试一次：先点 ▶ 听，再按话筒跟着说。也可以按「下一句」。");
    if (judged.unclear.length) showUnclear(judged.unclear, target.en);
    showFeedback();
  }

  answerButton.addEventListener("click", async () => {
    if (!micWorks()) {
      selfCheck();
      return;
    }
    micState("waiting", "准备中…");
    setStep(2, "话筒准备中，请稍等……");
    feedback.className = "feedback";
    feedback.replaceChildren();
    if (options) options.hidden = false; // to read from while speaking
    let guesses;
    try {
      guesses = await hearAnswer({
        hint: hintFor(),
        clarity: true, // also hear it like a stranger would (server mode only)
        onStart: () => {
          micState("listening", "请说！");
          setStep(2, target ? "现在跟着说：" + target.en : "现在请说英语！说完停一下就好。");
        },
        onThinking: () => {
          micState("waiting", "听懂中…");
          setStep(2, "收到了，正在听懂你说的话……");
        },
      });
    } catch (error) {
      if (!stillHere()) return;
      micState("", micLabel);
      setStep(2, "话筒出了问题。看下面的说明，或者不用话筒继续练。");
      micTrouble(error, feedback, selfCheck);
      showFeedback();
      return;
    }
    if (!stillHere()) return;
    micState("", "再说一次");
    if (guesses.length === 0) {
      setStep(2, "没听到声音。按红色话筒，再说一次。离手机近一点。");
      return;
    }
    if (target) {
      repeated(guesses);
      return;
    }

    const { result, said, slow } = grade(item, guesses, phrases);
    // Understood with the lesson's hint, but would a stranger with no hint understand too?
    let strangerMissed = guesses.plain !== undefined && (result === "good" || result === "ask_again")
      && grade(item, guesses.plain ? [guesses.plain] : [], phrases).result !== result
      ? unclearWords(guesses[0], guesses.plain) : null;
    // Feedback on what was actually said (review.js), not just "an answer was heard".
    const heard = heardFor(guesses, (guess) => grade(item, [guess], phrases).result, result);
    const usedId = said.find((id) => item.good.includes(id)) || said[0];
    let judged = review(item, heard, result, usedId ? phraseById[usedId] : null, phraseById[item.best]);
    if (choices && !["great", "ask"].includes(judged.verdict)) {
      judged = reviewClosest(choices, guesses, guesses.plain); // told what to say: stay with the phrases on screen
      strangerMissed = null; // one thing to fix at a time
    }
    if (judged.verdict === "unsure") {
      // Not a sentence the rules know: ask the AI. If it's off or slow, keep the careful rule answer.
      micState("waiting", "看一下…");
      setStep(2, "正在看你说得怎么样……");
      feedback.append(line("你说：" + heard, "big"));
      const second = await reviewAnswer(item.en, heard);
      if (!stillHere()) return;
      feedback.replaceChildren();
      if (second) {
        const example = suggest(item, phraseById[item.best]);
        judged = { ...second, answered: second.verdict !== "off", ...(second.verdict === "off" ? { better: example.en, zh: example.zh } : {}) };
      }
    }
    reviews.set(index, { question: item.en, questionZh: item.zh, heard, ...judged });

    if (helped || judged.verdict !== "ask") revealLine(); // now that the learner answered, show what the stranger said
    const card = answerReview(judged, judged.heard || heard);
    feedback.append(card);
    micState(judged.answered ? "again" : "again strong", "再说一次");
    if (judged.verdict === "ask") {
      card.append(helped ? line("对方说的是：" + item.en + "（" + item.zh + "）", "fix-q") : line("对方会再说一遍。听完再回答，或者按「下一句」。"));
      finished(helped ? "说得好！听，对方慢慢地再说一遍。" : "问得好！对方再说一遍。");
      strangerSays(item.en, slow || helped ? SLOW : speed);
    } else if (judged.answered) {
      card.append(line("对方说的是：" + item.en + "（" + item.zh + "）", "fix-q"));
      finished(judged.verdict === "great" ? "说得很好！按「下一句」继续。"
        : choices ? "先点 ▶ 听，再说一遍；或者按「下一句」。" : "对方听得懂！照着更好的说法再说一次，或者按「下一句」。");
    } else {
      card.append(line("对方说的是：" + item.en + "（" + item.zh + "）", "fix-q"));
      setStep(2, "再试一次：听一听建议的说法，按红色话筒再说。也可以按「下一句」跳过。");
    }
    if (strangerMissed) showUnclear(strangerMissed, judged.better || heard);
    else if (wasUnclear && judged.answered) card.append(line("这次发音很清楚，外国人也能听懂！", "you-said"));
    wasUnclear = Boolean(strangerMissed);
    showFeedback();
  });

  strangerTalks(normalSpeed); // runs inside the tap that opened this screen, so phones and tablets allow the sound
}

const VERDICTS = {
  great: ["说得很自然", "good-label"],
  ask: ["会问，很好", "good-label"],
  better: ["可以说得更好", "fix-label"],
  unsure: ["可以这样说", "fix-label"],
  off: ["没有回答到对方", "fix-label"],
};

// ▶ + an English sentence + its Chinese: something to listen to and copy.
function sentenceRow(caption, en, zh) {
  const row = document.createElement("div");
  row.className = "better-row";
  const listen = playButton("", en, GENTLE_SPEED);
  listen.setAttribute("aria-label", "听这句");
  row.append(line(caption, "caption"), listen, english(en, "better-en"), line(zh, "fix-zh"));
  return row;
}

// Feedback on one answer: how it was, what was said, why, and a better sentence to listen to and copy.
function answerReview(judged, heard) {
  const box = document.createElement("div");
  box.className = "answer-review";
  const [label, style] = VERDICTS[judged.verdict];
  box.append(line(judged.label || label, "label " + style), line("你说：" + heard, "you-said"), line(judged.why));
  const caption = judged.caption || { great: "想说完整一点", better: "更好的说法", ask: "更好的说法" }[judged.verdict] || "可以这样说";
  if (judged.better) box.append(sentenceRow(caption, judged.better, judged.zh));
  return box;
}

// End of the lesson: a count of how the answers were, then every answer with its feedback.
// brief: only what to improve (small steps).
function lessonReview({ brief = false } = {}) {
  const box = document.createElement("div");
  box.className = "review";
  if (!reviews.size) return box;
  const all = [...reviews.entries()].sort(([a], [b]) => a - b).map(([, one]) => one);
  const count = (...kinds) => all.filter((one) => kinds.includes(one.verdict)).length;
  const top = document.createElement("div");
  top.className = "tip-card";
  top.append(line("你的回答怎么样", "big"));
  const natural = count("great", "ask"), improve = count("better", "unsure"), off = count("off");
  if (natural) top.append(line("✓ " + natural + " 句说得很自然"));
  if (improve) top.append(line("→ " + improve + " 句对方听得懂，还可以说得更好"));
  if (off) top.append(line("✗ " + off + " 句没有回答到对方"));
  if (improve + off) top.append(line("下面先看可以改进的，点 ▶ 跟着说一遍。"));
  if (!brief) box.append(top);
  const card = (one) => {
    const el = document.createElement("div");
    el.className = "tip-card";
    el.append(line(one.practice ? "跟着说：" + one.question : "对方说：" + one.question + "（" + one.questionZh + "）", "fix-q"), answerReview(one, one.heard));
    return el;
  };
  // What to work on is shown; the good answers are folded, so the next step isn't buried below them.
  const isGood = (one) => ["great", "ask"].includes(one.verdict);
  box.append(...all.filter((one) => one.verdict === "off").map(card), ...all.filter((one) => !isGood(one) && one.verdict !== "off").map(card));
  if (natural && !brief) {
    const more = document.createElement("details");
    const title = document.createElement("summary");
    title.textContent = "看看说得好的 " + natural + " 句";
    more.append(title, ...all.filter(isGood).map(card));
    box.append(more);
  }
  return box;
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

// ---------- lesson done ----------

// After a small step: the two phrases learned, anything to improve, and one obvious next thing. Stopping is fine too.
function stepDoneScreen() {
  const { steps, step } = lesson;
  saveStepDone(steps[step].id);
  show(`
    <section class="done short" style="background:${lesson.colour}">
      ${ICON.star}
      <h1>第 ${step + 1} 步完成！</h1>
      <div id="learned" class="tip-card"></div>
      <div id="lesson-review"></div>
      <button id="next-step" class="primary">下一步：${steps[step + 1].title}</button>
      <button id="again" class="secondary">这一步再练一次</button>
      <button id="home" class="secondary">今天先到这里</button>
    </section>
  `);
  document.getElementById("learned").append(line("这一步学了两句：", "big"),
    ...drills.filter((item) => item.learn).map((item) => phraseRow({ ...phraseById[item.learn], ...item.as })));
  document.getElementById("lesson-review").replaceWith(lessonReview({ brief: true }));
  on("next-step", () => startStep(step + 1));
  on("again", () => startStep(step));
  on("home", homeScreen);
}

// After "自己试试": harder only if the learner wants it, and easier is always one tap away.
function levelChoices() {
  const { rung } = loadProgress();
  // Nearly every answer was fine as it was. (Without a mic nothing is judged: answering counts.)
  const well = [...answeredDrills].filter((i) => ["great", "ask", undefined].includes(reviews.get(i)?.verdict)).length >= drills.length - 1;
  const change = (to) => () => {
    saveRung(to);
    startStep(lesson.step);
  };
  return {
    text: !well ? "觉得难很正常。再来一次，或者回到前面的小步练一练。"
      : rung < RUNGS.length ? "说得很好！想要的话，可以试试难一点的。" : "最难的你也会了，太棒了！",
    buttons: [
      well && rung < RUNGS.length && ["harder", "试试难一点的", change(rung + 1)],
      ["again", "再练一次", () => startStep(lesson.step)],
      rung > 1 && ["easier", "换简单一点的", change(rung - 1)],
      ["steps", "回到小步", stepsScreen],
    ].filter(Boolean),
  };
}

function doneScreen() {
  if (lesson.steps && !lesson.levels) {
    stepDoneScreen();
    return;
  }
  saveLessonDone(lesson.number, answeredDrills.size, drills.length);
  if (lesson.steps) saveStepDone(lesson.steps[lesson.step].id);
  const gentle = speed < REAL_SPEED;
  const canTalk = Boolean(lesson.talk && talkApi()); // AI conversation set up for this lesson and device
  const again = (label, chosenSpeed) => [chosenSpeed === speed ? "again" : "faster", label, () => startLesson(lesson, chosenSpeed)];
  const { text, buttons } = lesson.levels ? levelChoices() : {
    text: canTalk ? "下一步：试试「真实对话」，和 AI " + lesson.talkRole + "聊一聊。"
      : gentle ? "下一步：用真实速度再练一次。" : "明天再来练一次，会越来越熟！",
    buttons: gentle ? [again("用真实速度再练一次", REAL_SPEED), again("慢速再练一次", speed)] : [again("再练一次", speed)],
  };
  show(`
    <section class="done" style="background:${lesson.colour}">
      ${ICON.star}
      <h1>这一课练完了！</h1>
      <p class="score">${answeredDrills.size}<small> / ${drills.length}</small></p>
      <p>你回答了对方 ${answeredDrills.size} 句。</p>
      <div id="lesson-review"></div>
      <p class="next-step">${text}</p>
      ${canTalk
        ? `<div class="talk-offer">
             <p class="big">最后一关：真实对话</p>
             <p>AI 扮演${lesson.talkRole}，每次说的都不一样，就像真的一样。你听他说，然后用英语回答。</p>
             <p id="ai-status" class="ai-status">正在看 AI 在不在……</p>
             <button id="talk" class="primary" disabled>开始对话</button>
           </div>`
        : ""}
      ${buttons.map(([id, label], i) => `<button id="${id}" class="${i || canTalk ? "secondary" : "primary"}">${label}</button>`).join("")}
      <button id="home" class="secondary">回到首页</button>
    </section>
  `);
  document.getElementById("lesson-review").replaceWith(lessonReview());
  if (canTalk) {
    // One button: opens the conversation when the AI is up, otherwise checks again.
    on("talk", (event) => (event.currentTarget.dataset.ready === "yes" ? talkScreen() : checkAi()));
    checkAi();
  }
  for (const [id, , run] of buttons) on(id, run);
  on("home", homeScreen);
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
  const nextStep = app.querySelector(".next-step");
  if (nextStep) {
    nextStep.textContent = up
      ? "下一步：试试「真实对话」，和 AI " + lesson.talkRole + "聊一聊。"
      : "下一步：AI 在休息，可以再练一次这一课，等一会儿再来试真实对话。";
  }
  status.textContent = up ? "AI 准备好了！" : AI_RESTING;
  button.textContent = up ? "开始对话" : "再看一下 AI 在不在";
  button.disabled = false;
}

// ---------- AI conversation ----------

// The server's model plays the other person; the learner answers out loud.
// Without speech recognition they tap one of the lesson's phrases instead.
function talkScreen() {
  const scene = lesson.scene;
  const colour = SCENE_COLOURS[scene] || "#1f9d8b";
  const sayable = [...lesson.phrases, ...KIT];
  const role = lesson.talkRole;
  let talkId = null;
  let last = null; // what the AI said last: { en, zh, end }

  unlockSpeech(); // we're inside a tap now; the AI's voice will play later, after the server answers
  const myScreen = show(`
    <section class="stage" style="--scene:${colour}">
      <div class="top">
        <button id="home" class="tool small">首页</button>
        <p class="scene">真实对话 · ${scene}</p>
      </div>
      <div class="stranger" id="stranger">
        ${person(colour === "#1f9d8b" ? "#ff5a3c" : "#1f9d8b")}
        <div class="bubble" id="bubble"><span class="wave"><i></i><i></i><i></i></span></div>
      </div>
      <div class="tools">
        <button id="replay" class="tool">${ICON.play}再听</button>
        <button id="slow" class="tool">${ICON.play}慢一点</button>
        <button id="help" class="tool">看文字</button>
      </div>
      <div id="text" class="textbox" hidden></div>
    </section>
    <section class="answer">
      ${stepsHTML(["听", "说", "等回复"])}
      ${micWorks()
        ? `<button id="answer" class="mic waiting" disabled>${ICON.mic}<span id="answer-label">等一下…</span></button>`
        : `<div class="chips" id="chips"></div>`}
      <div id="status" class="feedback" aria-live="polite"></div>
      <button id="finish" class="primary" hidden>看看我说得怎么样</button>
      <ol id="log" class="log" aria-label="对话记录"></ol>
    </section>
  `);

  const answerButton = document.getElementById("answer");
  const answerLabel = document.getElementById("answer-label");
  const status = document.getElementById("status");
  const log = document.getElementById("log");
  const finish = document.getElementById("finish");
  const textBox = document.getElementById("text");
  const stillHere = () => currentScreen() === myScreen;
  const yourTurn = micWorks()
    ? "轮到你了：按红色话筒，用英语回答。听不懂就按「看文字」，或者说 Sorry?"
    : "轮到你了：点一句英语来回答。听不懂就按「看文字」。";

  function micState(state, label) {
    if (!answerButton) return;
    answerButton.className = "mic " + state;
    answerButton.disabled = state !== "";
    answerLabel.textContent = label;
  }
  function addLog(who, text) {
    const item = document.createElement("li");
    item.className = who;
    item.lang = "en";
    item.append(wordify(text));
    log.prepend(item); // newest first, right under the buttons
  }
  function aiTalks(rate) {
    setStep(1, "听：" + role + "在跟你说话……");
    strangerSays(last.en, rate).then((ended) => {
      if (!ended || !stillHere()) return;
      setStep(last.end ? 4 : 2, last.end ? "对话结束！按「看看我说得怎么样」。" : yourTurn);
    });
  }
  function hear(reply) {
    if (!stillHere()) return;
    last = reply;
    textBox.hidden = true;
    status.replaceChildren();
    if (reply.end) {
      addLog("them", reply.en);
      micState("waiting", "对话结束");
      finish.hidden = false;
    } else {
      micState("", "按一下，回答");
    }
    aiTalks(REAL_SPEED);
  }
  // While the AI works on its reply: "thinking" dots in the bubble, so the screen never looks frozen.
  async function waitForReply(getReply) {
    micState("waiting", "等一下…");
    setStep(3, "等一下：" + role + "在想怎么回答你……");
    document.getElementById("stranger").classList.add("thinking");
    try {
      return await getReply();
    } finally {
      document.getElementById("stranger")?.classList.remove("thinking");
    }
  }
  function replyFailed(error) {
    if (!stillHere()) return;
    status.replaceChildren(line(talkErrorMessage(error), "warn"));
    micState("", "按一下，回答");
    setStep(2, "没连上。再按话筒说一次试试。");
  }
  // A typed or browser-recognised answer: send the text.
  async function send(said) {
    if (!last || last.end) return;
    addLog("them", last.en);
    addLog("me", said);
    try {
      hear(await waitForReply(() => sayToTalk(talkId, said)));
    } catch (error) {
      replyFailed(error);
    }
  }
  // A recorded answer: the server turns it into text and gets the reply in one trip (faster).
  async function sendRecording(audio) {
    if (!last || last.end) return;
    try {
      const result = await waitForReply(() => sayAudioToTalk(talkId, audio, hintFor()));
      if (!stillHere()) return;
      if (!result.heard) {
        setStep(2, "没听到你说的话。按红色话筒，再说一次。离手机近一点。");
        micState("", "按一下，回答");
        return;
      }
      addLog("them", last.en);
      addLog("me", result.heard);
      hear(result);
    } catch (error) {
      replyFailed(error);
    }
  }

  on("home", homeScreen);
  on("replay", () => last && aiTalks(REAL_SPEED));
  on("slow", () => last && aiTalks(SLOW));
  on("help", () => last && showText(textBox, last.en, last.zh));
  on("finish", () => talkFeedbackScreen(talkId));
  // Answer by tapping a phrase: for browsers that can't listen, or when the mic fails.
  function phraseChips(container) {
    container.replaceChildren(...sayable.map((phrase) => {
      const chip = document.createElement("button");
      chip.className = "chip";
      chip.lang = "en";
      chip.textContent = phrase.en;
      chip.addEventListener("click", () => send(phrase.en));
      return chip;
    }));
  }
  const chips = document.getElementById("chips");
  if (chips) phraseChips(chips);

  function micFailed(error) {
    micState("", "按一下，回答");
    setStep(2, "话筒出了问题。看下面的说明。");
    micTrouble(error, status, () => {
      const box = document.createElement("div");
      box.className = "chips";
      phraseChips(box);
      status.replaceChildren(line("点一句英语来回答：", "big"), box);
    });
  }
  const speakNow = () => {
    micState("listening", "请说！");
    setStep(2, "现在请说英语！说完停一下就好。");
  };

  answerButton?.addEventListener("click", async () => {
    micState("waiting", "准备中…");
    setStep(2, "话筒准备中，请稍等……");
    status.replaceChildren();
    if (voiceMode() === "server") {
      let audio;
      try {
        audio = await recordAnswer({ onStart: speakNow });
      } catch (error) {
        if (stillHere()) micFailed(error);
        return;
      }
      if (!stillHere()) return;
      if (!audio) {
        setStep(2, "没听到声音。按红色话筒，再说一次。离手机近一点。");
        micState("", "按一下，回答");
        return;
      }
      sendRecording(audio);
      return;
    }
    let guesses;
    try {
      guesses = await hearAnswer({
        hint: hintFor(),
        onStart: () => {
          micState("listening", "请说！");
          setStep(2, "现在请说英语！说完停一下就好。");
        },
        onThinking: () => {
          micState("waiting", "听懂中…");
          setStep(2, "收到了，正在听懂你说的话……");
        },
      });
    } catch (error) {
      if (stillHere()) micFailed(error);
      return;
    }
    if (!stillHere()) return;
    if (guesses.length === 0) {
      setStep(2, "没听到声音。按红色话筒，再说一次。离手机近一点。");
      micState("", "按一下，回答");
      return;
    }
    send(guesses[0]);
  });

  setStep(1, "正在叫" + role + "……第一次可能要等一分钟。");
  startTalk(lesson.talk)
    .then((reply) => {
      talkId = reply.id;
      hear(reply);
    })
    .catch((error) => {
      if (!stillHere()) return;
      status.replaceChildren(line(talkErrorMessage(error), "warn"));
      setStep(1, "现在连不上。可以先回到首页，过一会儿再试。");
    });
}

async function talkFeedbackScreen(talkId) {
  const myScreen = show(`
    <section class="done" style="background:${lesson.colour}">
      ${ICON.star}
      <h1>聊完了！</h1>
      <div id="result"><p>正在看你说得怎么样……（几秒钟）</p></div>
      <button id="again" class="primary">再聊一次</button>
      <button id="home" class="secondary">回到首页</button>
    </section>
  `);
  on("again", talkScreen);
  on("home", homeScreen);
  const result = document.getElementById("result");
  try {
    const feedback = await talkFeedback(talkId);
    if (currentScreen() !== myScreen) return;
    result.replaceChildren(feedbackCards(feedback));
  } catch (error) {
    if (currentScreen() === myScreen) result.replaceChildren(line(talkErrorMessage(error)));
  }
}

// The teacher's review: what went well, then up to 3 answers to say better, each with the question,
// what was said, a better sentence (with ▶), its Chinese, and why.
function feedbackCards(feedback) {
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
        line("对方说：" + fix.question, "fix-q"),
        line("你说：" + fix.you, "fix-you"),
        english(fix.better, "fix-better"),
        line(fix.zh, "fix-zh"),
        playButton("听这句", fix.better, GENTLE_SPEED),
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

talkApi(); // read ?talk=... from the address once, so it's remembered on this device
findTalkServer().then(wakeAi); // in the background: find the AI and have it ready before it's needed
homeScreen();
