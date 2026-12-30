// One screen of a step. The item (see lesson-help.js) decides what kind:
//   learn   a phrase to say after the voice
//   talk    someone says something, the learner answers
//   start   nobody talks: the learner speaks first, then gets an answer
//   listen  someone gives directions, the learner taps the right arrow
// In a step the phrases to say and the Chinese are on the screen. "On your own" (session.free) hides
// both until asked for.
//
// session: { lesson, step, free, items, index, speed, answered: Set, reviews: Map }
// go: { home, next, prev, mic, book } where the buttons lead
import { PHRASES, RESCUE } from "./phrases.js";
import { itemsOf } from "./lessons.js";
import { judge, reaction } from "./judge.js";
import { reviewChat, suggest, CHAT_PHRASES } from "./review.js";
import { answerReview, sentenceRow } from "./feedback.js";
import { helpButton, wireHelp } from "./help.js";
import { voiceMode, hearAnswer } from "./hear.js";
import { listenErrorMessage, speak } from "./speech.js";
import { reviewAnswer } from "./talk.js";
import { saveUnclearWords } from "./progress.js";
import {
  app, ICON, SIGN_NAMES, arrows, currentScreen, line, on, person, phraseRow, placeColour, playButton, reveal,
  setStep, show, showLine, stepsHTML, strangerSays,
} from "./ui.js";

export const REAL = 1;
export const GENTLE = 0.75;
const SLOW = 0.6; // the 慢一点 button
const TRIES = 3;  // after this many, moving on is fine

// Can the app hear answers here (browser recognition, or recording + server)? Asked at each screen,
// because the talk server is found in the background after the app starts.
// Without either, it still works: say it out loud, then compare with a good answer.
export const micWorks = () => voiceMode() !== "none";

const STEP_NAMES = { learn: ["听", "跟着说", "下一句"], talk: ["听", "回答", "下一句"], start: ["看", "先开口", "下一句"], listen: ["听", "点箭头", "下一句"] };
const WAVE = `<span class="wave"><i></i><i></i><i></i></span>`;

const at = (id) => document.getElementById(id);

const topBar = (session, label) => `
  <div class="top">
    <button id="home" class="tool small">首页</button>
    ${helpButton}
    <p class="scene">${label}</p>
    <p class="count">${session.index + 1} / ${session.items.length}</p>
  </div>`;

const navBar = (session) => `
  <div class="nav">
    <button id="prev" class="secondary">← 上一句</button>
    <button id="next" class="secondary">${session.index === session.items.length - 1 ? "完成 →" : "下一句 →"}</button>
  </div>`;

const shirt = (colour) => (colour === "#1f9d8b" ? "#ff5a3c" : "#1f9d8b");

export function drillScreen(session, go) {
  if (session.items[session.index].pick) listenScreen(session, go);
  else speakScreen(session, go);
  on("home", go.home);
  on("prev", go.prev);
  on("next", go.next);
}

// ---------- learn, talk, start: the learner says something ----------

function speakScreen(session, go) {
  const item = session.items[session.index];
  const { free } = session;
  const target = item.learn ? PHRASES[item.learn] : null;
  const kind = target ? "learn" : item.en ? "talk" : "start";
  const chat = Boolean(item.best); // a line of the full conversation, with its own rules (review.js)
  const colour = target ? "#2f7fd6" : placeColour(item.place);
  const micLabel = micWorks() ? { learn: "按一下，跟着说", talk: "按一下，回答", start: "按一下，开口说" }[kind] : "我说完了";

  // What the learner could say here, best first.
  const choices = target ? [target]
    : chat ? item.say.map((id) => suggest(item, PHRASES[id])) // "yes" to a bag is "Yes, please."
    : item.say.map((id) => PHRASES[id]);

  const myScreen = show(`
    <section class="stage ${kind}" style="--scene:${colour}">
      ${topBar(session, target ? "学一句" : item.place)}
      ${target ? flashCard(target) : `
        <div class="stranger" id="stranger">
          ${person(shirt(colour))}
          <div class="side">
            ${item.scene ? `<p class="scene-note">${item.scene}</p>` : ""}
            <div class="bubble" id="bubble" ${item.en ? "" : "hidden"}>${WAVE}</div>
            ${item.sign ? `<p class="goal">${arrows(item.sign)}${item.goal}</p>` : ""}
          </div>
        </div>`}
      <div class="tools" id="tools" ${kind === "start" ? "hidden" : ""}>
        <button id="replay" class="tool">${ICON.play}再听</button>
        <button id="slow" class="tool">${ICON.play}慢一点</button>
        ${free && item.en ? `<button id="meaning" class="tool">看中文意思</button>` : ""}
      </div>
    </section>
    <section class="answer">
      ${stepsHTML(STEP_NAMES[kind])}
      <div id="feedback" class="feedback" aria-live="polite"></div>
      ${target ? "" : `<div id="options" class="hintbox" ${free ? "hidden" : ""}>${free ? `<p class="big">可以这样说：</p>` : ""}</div>`}
      <button id="answer" class="mic">${ICON.mic}<span id="answer-label">${micLabel}</span></button>
      ${free ? `<button id="hint" class="link">不知道说什么？点这里看看</button>` : ""}
      ${navBar(session)}
    </section>
  `);
  wireHelp(free ? "free" : kind, go);

  const stillHere = () => currentScreen() === myScreen;
  const stepGuide = at("steps"), feedback = at("feedback"), bubble = at("bubble"), options = at("options");
  const answerButton = at("answer"), nextButton = at("next");
  options?.append(...choices.map(phraseRow));
  app.querySelectorAll(".part").forEach((button) => button.addEventListener("click", () => speak(button.dataset.part, GENTLE)));

  let answered = false;
  let tries = 0;
  let wasUnclear = false;
  let optionsOpen = !free;

  // ----- the voice -----

  const normal = target ? GENTLE : item.rate || session.speed;
  let current = target || item; // what 再听 plays: the phrase, or the last thing the other person said

  function says(sentence, rate) {
    current = sentence;
    at("tools").hidden = false;
    return strangerSays(sentence.en, rate);
  }
  function showText(sentence) {
    if (!bubble) return;
    showLine(bubble, sentence);
    bubble.classList.add("said");
  }
  const yourTurn = item.tell || (target
    ? micWorks() ? "轮到你了：按红色话筒，跟着说。" : "轮到你了：大声跟着说，说完按「我说完了」。"
    : micWorks() ? "轮到你了：按红色话筒，用英语回答。听不懂，按「看中文意思」。"
      : "轮到你了：大声用英语回答，说完按「我说完了」。");
  function myTurn() {
    setStep(2, yourTurn);
    reveal(stepGuide, answerButton); // what to say and the mic, both on screen
  }
  // The voice talks (step 1); when it stops, it's the learner's turn (step 2).
  function begin(rate) {
    if (answerButton.disabled) return; // the mic is on: stay quiet
    if (!answered) setStep(1, target ? "先听一听。" : free ? "听：对方在跟你说话……" : item.tell);
    says(current, rate).then((latest) => {
      if (latest && stillHere() && !answered) myTurn();
    });
  }
  on("replay", () => begin(normal));
  on("slow", () => begin(SLOW));
  if (free && item.en) on("meaning", () => showText(item));
  if (free) on("hint", () => {
    optionsOpen = true;
    options.hidden = false;
    at("hint").hidden = true;
    reveal(options, answerButton);
  });

  // ----- the answer -----

  // "": big and ready. waiting / listening: busy. again: small, below the feedback (strong: please try again).
  function micState(state, label) {
    answerButton.className = "mic " + state;
    answerButton.disabled = state === "waiting" || state === "listening";
    at("answer-label").textContent = label;
  }
  function finished(message) {
    answered = true;
    session.answered.add(session.index);
    nextButton.className = "primary"; // done here: make "next" the obvious tap
    feedback.className = "feedback good";
    setStep(3, message);
  }
  // Phones are short: whatever appears after an answer must be on screen, down to the "next" button.
  function showFeedback() {
    if (options) options.hidden = true; // now the feedback says what to do
    reveal(stepGuide, nextButton);
  }

  // The other person reacts to what was said: answers, or says it again slowly.
  function react(said, card) {
    const reply = said ? reaction(item, said) : null;
    const again = !reply && item.en && RESCUE.includes(said);
    if (free && item.en && !again) card.append(line("对方说的是：" + item.en + "（" + item.zh + "）", "fix-q"));
    if (!reply && !again) return;
    const next = reply || item;
    card.append(line((reply ? "对方回答：" : "对方慢慢地再说一遍：") + next.en + "（" + next.zh + "）", "reply"));
    at("stranger").querySelector(".scene-note")?.remove();
    showText(next);
    says(next, reply ? GENTLE : SLOW);
  }

  // The right phrase, but some words may be hard for a stranger to catch: listen slowly and say it again.
  // Still counts as answered: speaking up comes first.
  function showUnclear(missed, sentence) {
    saveUnclearWords(missed);
    const box = document.createElement("div");
    box.className = "clarity";
    box.append(line("外国人可能听不清：", "big"));
    const row = document.createElement("div");
    row.className = "row";
    for (const word of missed) row.append(playButton(word, word, SLOW));
    if (missed.join(" ") !== sentence.replace(/[.,?!]/g, "")) row.append(playButton("慢慢听整句", sentence, SLOW));
    box.append(row, line("听一听，再说一次；或者按「下一句」。"));
    feedback.append(box);
  }

  // No mic: the learner said it out loud; show a good answer to compare with.
  function selfCheck() {
    feedback.replaceChildren();
    const card = document.createElement("div");
    card.className = "answer-review";
    card.append(line("开口说了，很好！跟这句比一比：", "you-said"), sentenceRow(target ? "跟着说" : "可以这样说", choices[0].en, choices[0].zh));
    feedback.append(card);
    micState("again", micWorks() ? "再说一次" : "我又说了一次");
    finished("做得好！按「下一句」继续。");
    if (!target) {
      if (item.en) showText(item);
      react(item.say?.[0], card);
    }
    showFeedback();
  }

  // When the mic fails: the reason, plus a way forward (test the mic, or answer without it).
  function micTrouble(error) {
    const button = (label, run) => {
      const el = document.createElement("button");
      el.className = "tool";
      el.textContent = label;
      el.addEventListener("click", run);
      return el;
    };
    const row = document.createElement("div");
    row.className = "row";
    row.append(button("不用话筒，自己说", selfCheck), button("测试话筒", go.mic));
    feedback.append(line(listenErrorMessage(error), "warn"), row);
    setStep(2, "话筒出了问题。看下面的说明，或者不用话筒继续练。");
  }

  function showJudged(judged) {
    tries++;
    const asked = target ? "跟着说：" + target.en : item.en ? "对方说：" + item.en + "（" + item.zh + "）" : item.scene;
    session.reviews.set(session.index, { ...judged, asked });
    const card = answerReview(judged);
    feedback.replaceChildren(card);
    micState(judged.answered ? "again" : "again strong", "再说一次");
    if (judged.answered) {
      finished(["great", "ask"].includes(judged.verdict) ? "说得很好！按「下一句」继续。" : "先点 ▶ 听，再说一遍；或者按「下一句」。");
    } else if (tries >= TRIES) {
      finished("没关系，先往下走。这句以后还会练到。");
    } else {
      setStep(2, "再试一次：先点 ▶ 听，再按话筒说。也可以按「下一句」。");
    }
    if (!target) {
      if (item.en) showText(item);
      react(judged.understood ? judged.said : null, card);
    }
    if (judged.unclear.length) showUnclear(judged.unclear, judged.better || (judged.said ? PHRASES[judged.said].en : judged.heard));
    else if (wasUnclear && judged.answered) card.append(line("这次发音很清楚，外国人也能听懂！", "you-said"));
    wasUnclear = judged.unclear.length > 0;
    showFeedback();
  }

  answerButton.addEventListener("click", async () => {
    if (!micWorks()) {
      selfCheck();
      return;
    }
    micState("waiting", "准备中…");
    setStep(2, "话筒准备中……手机如果问能不能用话筒，点「允许」。");
    feedback.className = "feedback";
    feedback.replaceChildren();
    if (options) options.hidden = !optionsOpen; // to read from while speaking
    let guesses;
    try {
      guesses = await hearAnswer({
        hint: hintFor(session, choices),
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
      micTrouble(error);
      showFeedback();
      return;
    }
    if (!stillHere()) return;
    if (guesses.length === 0) {
      micState("", "再说一次");
      setStep(2, "没听到声音。离手机近一点，按红色话筒再说一次。");
      return;
    }
    let judged = chat ? reviewChat(item, guesses, guesses.plain) : judge(target ? { say: [target.id] } : item, guesses, guesses.plain);
    // On your own, there are more good answers than the lesson knows: ask the AI about unknown ones.
    const unknown = judged.verdict === "unsure" || (judged.verdict === "off" && !chat);
    if (free && item.en && !item.sign && unknown) {
      micState("waiting", "看一下…");
      setStep(2, "正在看你说得怎么样……");
      feedback.append(line("你说：" + judged.heard, "big"));
      judged = withSecondOpinion(judged, await reviewAnswer(item.en, judged.heard));
      if (!stillHere()) return;
    }
    showJudged(judged);
  });

  if (!free && item.en) showText(item);
  if (kind === "start") myTurn();
  else begin(normal); // runs inside the tap that opened this screen, so phones and tablets allow the sound
}

const flashCard = (phrase) => `
  <div class="flash">
    <p class="when">${phrase.when}：</p>
    <div class="flash-main">
      ${phrase.sign ? `<span class="sign">${arrows(phrase.sign)}</span>` : ""}
      <div>
        <p class="phrase" lang="en" data-words>${phrase.en}</p>
        <p class="phrase-zh">${phrase.zh}</p>
      </div>
    </div>
    ${phrase.parts ? `<div class="parts">${phrase.parts.map(([en, zh]) => `<button class="part" data-part="${en}"><b lang="en">${en}</b><span>${zh}</span></button>`).join("")}</div>` : ""}
  </div>`;

// AI second opinion (null if it's off or slow: then the lesson's own answer stays).
function withSecondOpinion(judged, second) {
  if (!second) return { ...judged, label: judged.verdict === "off" ? judged.label : "可以这样说", why: judged.verdict === "off" ? judged.why : "我不确定对方能不能听懂。", caption: "可以这样说" };
  if (second.verdict === "off") return { ...judged, verdict: "off", answered: false, label: "没有回答到对方", why: second.why, caption: "可以这样说" };
  return { ...judged, ...second, answered: true, said: null, label: undefined, caption: undefined };
}

// Phrases the learner may say here, most likely first: helps the server's speech-to-text with an accent.
// "What?" and "Pardon?" are common real answers that aren't in the lessons.
function hintFor({ lesson }, choices) {
  const learned = lesson.steps.flatMap(itemsOf).filter((item) => item.learn).map((item) => PHRASES[item.learn].en);
  const all = [...choices.map((one) => one.en), "What?", "Pardon?", ...learned, ...RESCUE.map((id) => PHRASES[id].en), ...CHAT_PHRASES.map((one) => one.en)];
  let hint = "";
  for (const phrase of new Set(all)) if (hint.length + phrase.length < 398) hint += phrase + " ";
  return hint.trim();
}

// ---------- listen: tap the right arrow ----------

function listenScreen(session, go) {
  const item = session.items[session.index];
  const colour = placeColour(item.place);
  const myScreen = show(`
    <section class="stage listen" style="--scene:${colour}">
      ${topBar(session, item.place)}
      <div class="stranger" id="stranger">
        ${person(shirt(colour))}
        <div class="side"><div class="bubble" id="bubble">${WAVE}</div></div>
      </div>
      <div class="tools">
        <button id="replay" class="tool">${ICON.play}再听</button>
        <button id="slow" class="tool">${ICON.play}慢一点</button>
      </div>
    </section>
    <section class="answer">
      ${stepsHTML(STEP_NAMES.listen)}
      <div class="tiles" id="tiles">
        ${item.pick.map((sign) => `<button class="tile" data-sign="${sign}"><span>${arrows(sign)}</span>${SIGN_NAMES[sign]}</button>`).join("")}
      </div>
      ${navBar(session)}
    </section>
  `);
  wireHelp("listen", go);
  let answered = false;

  function begin(rate) {
    if (!answered) setStep(1, "听：对方说往哪边走？");
    strangerSays(item.en, rate).then((latest) => {
      if (!latest || currentScreen() !== myScreen || answered) return;
      setStep(2, "往哪边走？点一下箭头。");
      reveal(at("steps"), at("tiles"));
    });
  }
  on("replay", () => begin(session.speed));
  on("slow", () => begin(SLOW));

  app.querySelectorAll(".tile").forEach((tile) => tile.addEventListener("click", () => {
    if (answered) return;
    if (tile.dataset.sign !== item.sign) {
      tile.classList.add("wrong");
      begin(SLOW);
      setStep(1, "不是这个。再听一遍：");
      return;
    }
    answered = true;
    session.answered.add(session.index);
    tile.classList.add("right");
    showLine(at("bubble"), item);
    at("bubble").classList.add("said");
    at("next").className = "primary";
    setStep(3, "对了！" + item.zh.replace(/。$/, "") + "。按「下一句」继续。");
    strangerSays(item.en, session.speed);
    reveal(at("bubble"), at("next"));
  }));

  begin(session.speed);
}
