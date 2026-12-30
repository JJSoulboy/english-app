// The AI conversation after a lesson: the server's model plays the other person, the learner answers
// out loud. Without speech recognition they tap one of the phrases instead.
import { CHAT_PHRASES } from "./review.js";
import { talkReview } from "./feedback.js";
import { helpButton, wireHelp } from "./help.js";
import { voiceMode, hearAnswer } from "./hear.js";
import { recordAnswer } from "./record.js";
import { listenErrorMessage, unlockSpeech } from "./speech.js";
import { startTalk, sayToTalk, sayAudioToTalk, talkFeedback, talkErrorMessage } from "./talk.js";
import {
  ICON, currentScreen, line, on, person, placeColour, setStep, show, showLine, stepsHTML, strangerSays, wordify,
} from "./ui.js";

const REAL = 1, SLOW = 0.6;
const micWorks = () => voiceMode() !== "none";
const hint = ["What?", "Pardon?", ...CHAT_PHRASES.map((phrase) => phrase.en)].join(" ");

// go: { home, mic, book } where the buttons lead
export function talkScreen(lesson, go) {
  const role = lesson.talkRole;
  const colour = placeColour("超市收银");
  let talkId = null;
  let last = null; // what the AI said last: { en, zh, end }

  unlockSpeech(); // we're inside a tap now; the AI's voice will play later, after the server answers
  const myScreen = show(`
    <section class="stage" style="--scene:${colour}">
      <div class="top">
        <button id="home" class="tool small">首页</button>
        ${helpButton}
        <p class="scene">和${role}说话</p>
      </div>
      <div class="stranger" id="stranger">
        ${person(colour === "#1f9d8b" ? "#ff5a3c" : "#1f9d8b")}
        <div class="bubble" id="bubble"><span class="wave"><i></i><i></i><i></i></span></div>
      </div>
      <div class="tools">
        <button id="replay" class="tool">${ICON.play}再听</button>
        <button id="slow" class="tool">${ICON.play}慢一点</button>
        <button id="meaning" class="tool">看中文意思</button>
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

  wireHelp("chat", go);

  const answerButton = document.getElementById("answer");
  const answerLabel = document.getElementById("answer-label");
  const status = document.getElementById("status");
  const log = document.getElementById("log");
  const finish = document.getElementById("finish");
  const textBox = document.getElementById("text");
  const stillHere = () => currentScreen() === myScreen;
  const yourTurn = micWorks()
    ? "轮到你了：按红色话筒回答。听不懂，按「看中文意思」。"
    : "轮到你了：点一句英语来回答。听不懂就按「看中文意思」。";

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
    aiTalks(REAL);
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
      const result = await waitForReply(() => sayAudioToTalk(talkId, audio, hint));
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

  on("home", go.home);
  on("replay", () => last && aiTalks(REAL));
  on("slow", () => last && aiTalks(SLOW));
  on("meaning", () => last && showLine(textBox, last));
  on("finish", () => reviewScreen(lesson, talkId, go));
  // Answer by tapping a phrase: for browsers that can't listen, or when the mic fails.
  function phraseChips(container) {
    container.replaceChildren(...CHAT_PHRASES.map((phrase) => {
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
    setStep(2, "话筒出了问题。看下面的说明，或者点一句英语来回答。");
    const box = document.createElement("div");
    box.className = "chips";
    phraseChips(box);
    status.replaceChildren(line(listenErrorMessage(error), "warn"), box);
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
        hint,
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

async function reviewScreen(lesson, talkId, go) {
  const myScreen = show(`
    <section class="done" style="background:${lesson.colour}">
      ${ICON.star}
      <h1>聊完了！</h1>
      <div id="result"><p>正在看你说得怎么样……（几秒钟）</p></div>
      <button id="again" class="primary">再聊一次</button>
      <button id="home" class="secondary">回到首页</button>
    </section>
  `);
  on("again", () => talkScreen(lesson, go));
  on("home", go.home);
  const result = document.getElementById("result");
  try {
    const feedback = await talkFeedback(talkId);
    if (currentScreen() !== myScreen) return;
    result.replaceChildren(talkReview(feedback));
  } catch (error) {
    if (currentScreen() === myScreen) result.replaceChildren(line(talkErrorMessage(error)));
  }
}
