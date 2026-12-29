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
import { pickRandom, pickByLevel, maxLevelFor } from "./pick.js";
import { loadProgress, saveLessonDone, saveUnclearWords, streak, today } from "./progress.js";
import { unclearWords } from "./clarity.js";
import { review, suggest, heardFor } from "./review.js";
import { micCheckScreen } from "./miccheck.js";
import {
  app, SCENE_COLOURS, ICON, person, learner, show, currentScreen, on, line, english,
  playButton, strangerSays, showText, stepsHTML, setStep, wordify, reveal,
} from "./ui.js";

const REAL_SPEED = 1;
const GENTLE_SPEED = 0.75; // the "slow round" of a scene lesson
const SLOW = 0.6;          // the 慢一点 button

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
  const times = Object.values(progress.lessons).reduce((sum, item) => sum + item.times, 0);
  const next = LESSONS.find((item) => !progress.lessons[item.number]) || LESSONS[0];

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
      <p class="sub">点一课开始。每课大约 5 分钟。</p>
      <ul class="lessons">
        ${LESSONS.map((item, i) => {
          const done = progress.lessons[item.number];
          return `
          <li>
            <button class="lesson" data-i="${i}" style="--scene:${item.colour}">
              ${item === next ? `<span class="badge">下一课</span>` : ""}
              <span class="num">第 ${item.number} 课</span>
              <span class="name">${item.title}</span>
              <span class="zh">${item.summary}</span>
              <span class="status">${done ? `练过 ${done.times} 次 · 最好 ${done.best} / ${done.of}` : "还没练过"}</span>
            </button>
          </li>`;
        }).join("")}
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
      <h2>${chosen.number === 0 ? "先学会这几句话" : "这一课要说的话"}</h2>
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

function startLesson(chosen, chosenSpeed) {
  lesson = chosen;
  phrases = [...KIT, ...lesson.phrases];
  phraseById = Object.fromEntries(phrases.map((phrase) => [phrase.id, phrase]));
  const practised = loadProgress().lessons[lesson.number]?.times || 0;
  drills = !lesson.pick ? lesson.drills
    : lesson.levels ? pickByLevel(lesson.drills, lesson.pick, maxLevelFor(practised))
    : pickRandom(lesson.drills, lesson.pick);
  speed = chosenSpeed;
  index = 0;
  answeredDrills.clear();
  reviews.clear();
  wakeAi(); // the page may have been open for hours: have the AI ready again
  drillScreen();
}

// ---------- one drill ----------

function drillScreen() {
  const item = drills[index];
  const scene = item.scene || lesson.scene;
  const colour = SCENE_COLOURS[scene] || "#1f9d8b";
  let answered = false;
  const myScreen = show(`
    <section class="stage" style="--scene:${colour}">
      <div class="top">
        <button id="home" class="tool small">首页</button>
        <p class="scene">${scene}</p>
        <p class="count">第 ${index + 1} 句 / 共 ${drills.length} 句</p>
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
      ${stepsHTML(["听", "说", "下一句"])}
      <div id="feedback" class="feedback" aria-live="polite"></div>
      <button id="answer" class="mic">${ICON.mic}<span id="answer-label">${micWorks() ? "按一下，回答" : "我说完了"}</span></button>
      <button id="hint" class="link">不知道说什么？点这里看看</button>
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
  // Phones are short: whatever appears after an answer must be on screen, down to the "next" button.
  const showFeedback = () => reveal(document.getElementById("steps"), nextButton);

  const yourTurn = micWorks()
    ? "轮到你了：按红色话筒，用英语回答。听不懂就按「看文字」，或者说 Sorry?"
    : "轮到你了：大声用英语回答，说完按「我说完了」。听不懂就按「看文字」。";

  // The stranger talks (step 1); when the voice stops, it's the learner's turn (step 2).
  function strangerTalks(rate) {
    setStep(1, "听：对方在跟你说话……");
    strangerSays(item.en, rate).then((latest) => {
      if (latest && stillHere() && !answered) setStep(2, yourTurn);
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
    setStep(2, "答对了！不过有的词可能听不清。听一听，再按话筒说一次；或者按「下一句」。");
  }

  // No speech recognition (or no mic): the learner said it out loud; show a good answer to compare with.
  function selfCheck() {
    feedback.replaceChildren();
    revealLine();
    const best = suggest(item, phraseById[item.best]);
    const card = document.createElement("div");
    card.className = "answer-review";
    card.append(line("开口说了，很好！跟这句比一比：", "you-said"), sentenceRow("可以这样说", best.en, best.zh),
      line("对方说的是：" + item.en + "（" + item.zh + "）", "fix-q"));
    feedback.append(card);
    micState("again", micWorks() ? "再说一次" : "我又说了一次");
    finished("做得好！按「下一句」继续。");
    showFeedback();
  }

  on("home", homeScreen);
  on("replay", () => strangerTalks(speed));
  on("slow", () => strangerTalks(SLOW));
  on("help", () => showText(textBox, item.en, item.zh));
  // Recall from zero is hard for a beginner: offer a few fitting answers to listen to, then say.
  on("hint", () => {
    const hintBox = document.getElementById("hintbox");
    const options = new Map([item.best, ...item.good, "sorry"].map((id) => {
      const phrase = suggest(item, phraseById[id]);
      return [phrase.en, phrase];
    }));
    hintBox.replaceChildren(line("可以这样回答（点 ▶ 听一听，然后按话筒说）：", "big"));
    for (const phrase of [...options.values()].slice(0, 3)) {
      const row = document.createElement("div");
      row.className = "hint-row";
      row.append(playButton("", phrase.en, GENTLE_SPEED), english(phrase.en), line(phrase.zh, "zh"));
      hintBox.append(row);
    }
    hintBox.hidden = false;
    document.getElementById("hint").hidden = true;
    reveal(hintBox);
  });
  on("next", nextDrill);
  on("prev", previousDrill);

  answerButton.addEventListener("click", async () => {
    if (!micWorks()) {
      selfCheck();
      return;
    }
    micState("waiting", "准备中…");
    setStep(2, "话筒准备中，请稍等……");
    feedback.className = "feedback";
    feedback.replaceChildren();
    let guesses;
    try {
      guesses = await hearAnswer({
        hint: hintFor(),
        clarity: true, // also hear it like a stranger would (server mode only)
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
      if (!stillHere()) return;
      micState("", "按一下，回答");
      setStep(2, "话筒出了问题。看下面的说明，或者不用话筒继续练。");
      micTrouble(error, feedback, selfCheck);
      showFeedback();
      return;
    }
    if (!stillHere()) return;
    micState("", "再说一次");

    const { result, said, slow } = grade(item, guesses, phrases);
    // Understood with the lesson's hint, but would a stranger with no hint understand too?
    const strangerMissed = guesses.plain !== undefined && (result === "good" || result === "ask_again")
      && grade(item, guesses.plain ? [guesses.plain] : [], phrases).result !== result
      ? unclearWords(guesses[0], guesses.plain) : null;
    if (result === "silent") {
      setStep(2, "没听到声音。按红色话筒，再说一次。离手机近一点。");
      return;
    }
    // Feedback on what was actually said (review.js), not just "an answer was heard".
    const heard = heardFor(guesses, (guess) => grade(item, [guess], phrases).result, result);
    const usedId = said.find((id) => item.good.includes(id)) || said[0];
    let judged = review(item, heard, result, usedId ? phraseById[usedId] : null, phraseById[item.best]);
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

    if (judged.verdict !== "ask") revealLine(); // now that the learner answered, show what the stranger said
    const card = answerReview(judged, heard);
    feedback.append(card);
    micState(judged.answered ? "again" : "again strong", "再说一次");
    if (judged.verdict === "ask") {
      card.append(line("对方会再说一遍。听完再回答，或者按「下一句」。"));
      finished("问得好！对方再说一遍。");
      strangerSays(item.en, slow ? SLOW : speed);
    } else if (judged.answered) {
      card.append(line("对方说的是：" + item.en + "（" + item.zh + "）", "fix-q"));
      finished(judged.verdict === "great" ? "说得很好！按「下一句」继续。" : "对方听得懂！照着更好的说法再说一次，或者按「下一句」。");
    } else {
      card.append(line("对方说的是：" + item.en + "（" + item.zh + "）", "fix-q"));
      setStep(2, "再试一次：听一听建议的说法，按红色话筒再说。也可以按「下一句」跳过。");
    }
    if (strangerMissed) showUnclear(strangerMissed, judged.better || heard);
    else if (wasUnclear && judged.answered) card.append(line("这次发音很清楚，外国人也能听懂！", "you-said"));
    wasUnclear = Boolean(strangerMissed);
    showFeedback();
  });

  strangerTalks(speed); // runs inside the tap that opened this screen, so phones and tablets allow the sound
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
  box.append(line(label, "label " + style), line("你说：" + heard, "you-said"), line(judged.why));
  const caption = { great: "想说完整一点", better: "更好的说法", ask: "更好的说法" }[judged.verdict] || "可以这样说";
  if (judged.better) box.append(sentenceRow(caption, judged.better, judged.zh));
  return box;
}

// End of the lesson: a count of how the answers were, then every answer with its feedback.
function lessonReview() {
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
  box.append(top);
  const card = (one) => {
    const el = document.createElement("div");
    el.className = "tip-card";
    el.append(line("对方说：" + one.question + "（" + one.questionZh + "）", "fix-q"), answerReview(one, one.heard));
    return el;
  };
  // What to work on is shown; the good answers are folded, so the next step isn't buried below them.
  const isGood = (one) => ["great", "ask"].includes(one.verdict);
  box.append(...all.filter((one) => one.verdict === "off").map(card), ...all.filter((one) => !isGood(one) && one.verdict !== "off").map(card));
  if (natural) {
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

function doneScreen() {
  saveLessonDone(lesson.number, answeredDrills.size, drills.length);
  const gentle = speed < REAL_SPEED;
  const canTalk = Boolean(lesson.talk && talkApi()); // AI conversation set up for this lesson and device
  const nextStep = canTalk
    ? "下一步：试试「真实对话」，和 AI " + lesson.talkRole + "聊一聊。"
    : gentle ? "下一步：用真实速度再练一次。" : "明天再来练一次，会越来越熟！";
  show(`
    <section class="done" style="background:${lesson.colour}">
      ${ICON.star}
      <h1>这一课练完了！</h1>
      <p class="score">${answeredDrills.size}<small> / ${drills.length}</small></p>
      <p>你回答了对方 ${answeredDrills.size} 句。</p>
      <div id="lesson-review"></div>
      <p class="next-step">${nextStep}</p>
      ${canTalk
        ? `<div class="talk-offer">
             <p class="big">最后一关：真实对话</p>
             <p>AI 扮演${lesson.talkRole}，每次说的都不一样，就像真的一样。你听他说，然后用英语回答。</p>
             <p id="ai-status" class="ai-status">正在看 AI 在不在……</p>
             <button id="talk" class="primary" disabled>开始对话</button>
           </div>`
        : ""}
      ${gentle
        ? `<button id="faster" class="${canTalk ? "secondary" : "primary"}">用真实速度再练一次</button>
           <button id="again" class="secondary">慢速再练一次</button>`
        : `<button id="again" class="${canTalk ? "secondary" : "primary"}">再练一次</button>`}
      <button id="home" class="secondary">回到首页</button>
    </section>
  `);
  document.getElementById("lesson-review").replaceWith(lessonReview());
  if (canTalk) {
    // One button: opens the conversation when the AI is up, otherwise checks again.
    on("talk", (event) => (event.currentTarget.dataset.ready === "yes" ? talkScreen() : checkAi()));
    checkAi();
  }
  on("again", () => startLesson(lesson, speed));
  if (gentle) on("faster", () => startLesson(lesson, REAL_SPEED));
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
