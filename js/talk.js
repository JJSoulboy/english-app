// Client for the talk server (server/talk_server.py): the AI conversation at the end of a lesson.
// Where is the talk server? Not written in the code. Either:
//   - the app was opened from the talk server itself (same address): found by findTalkServer(), or
//   - it was set once on this device by opening the app with ?talk=https://... (remembered).
// No server found = no AI button.

const KEY = "talkApi";
let sameOrigin = "";

// Ask our own address whether it is a talk server. On GitHub Pages this is just a 404.
export async function findTalkServer() {
  try {
    const response = await fetch("talk/health", { cache: "no-store" });
    const data = await response.json();
    if (response.ok && data.ok) sameOrigin = new URL(".", location.href).href.replace(/\/+$/, "");
  } catch {
    // not a talk server
  }
}

export function talkApi() {
  const fromUrl = new URLSearchParams(location.search).get("talk");
  if (fromUrl !== null) {
    if (fromUrl === "" || fromUrl === "off") localStorage.removeItem(KEY);
    else if (/^https:\/\/|^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(fromUrl)) localStorage.setItem(KEY, fromUrl.replace(/\/+$/, ""));
  }
  return localStorage.getItem(KEY) || sameOrigin;
}

async function post(path, data, timeoutMs = 120000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs); // first reply can take a minute while the model loads
  try {
    const response = await fetch(talkApi() + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
      signal: controller.signal,
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "HTTP " + response.status);
    return result;
  } finally {
    clearTimeout(timer);
  }
}

async function postAudio(path, audio) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60000);
  try {
    const response = await fetch(talkApi() + path, {
      method: "POST",
      headers: { "Content-Type": audio.type || "application/octet-stream" },
      body: audio,
      signal: controller.signal,
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "HTTP " + response.status);
    return result;
  } finally {
    clearTimeout(timer);
  }
}

// Recorded answer -> text, on the talk server (Whisper). hint: phrases the learner may say.
// clarity: also get { plain }, the same audio heard with no hint (what a stranger would catch).
export function transcribe(audio, hint, clarity = false) {
  return postAudio("/talk/hear?hint=" + encodeURIComponent(hint.slice(0, 400)) + (clarity ? "&clarity=1" : ""), audio);
}

// In a conversation: recorded answer -> text -> the AI's reply, in one trip. { heard, en, zh, end }
export function sayAudioToTalk(id, audio, hint) {
  return postAudio("/talk/say-audio?id=" + encodeURIComponent(id) + "&hint=" + encodeURIComponent(hint.slice(0, 400)), audio);
}

export const startTalk = (scene) => post("/talk/start", { scene });
export const sayToTalk = (id, said) => post("/talk/say", { id, said });
export const talkFeedback = (id) => post("/talk/feedback", { id });

// Can an AI conversation start right now? The AI's computer is sometimes busy (games) or off.
export async function aiAvailable() {
  try {
    const response = await fetch(talkApi() + "/talk/status", { cache: "no-store" });
    return Boolean((await response.json()).ai);
  } catch {
    return false;
  }
}

// The AI's PC drops the model from memory after 30 idle minutes, and loading it takes up to a minute.
// Ask for it early (app opened, lesson started), so it's ready by the time it's needed.
export function wakeAi() {
  if (talkApi()) fetch(talkApi() + "/talk/wake", { method: "POST" }).catch(() => {});
}

// A lesson answer the app's own rules (review.js) can't judge: ask the AI. null if it can't help quickly.
export async function reviewAnswer(question, said) {
  if (!talkApi()) return null;
  try {
    const result = await post("/talk/review", { question, said }, 4000);
    return result.verdict ? result : null;
  } catch {
    return null;
  }
}

// A word that isn't in the app's dictionary: ask the AI what it means in this sentence.
const definitions = new Map();
export async function defineWord(word, sentence) {
  if (!talkApi()) return "";
  const key = word.toLowerCase() + "|" + sentence;
  if (!definitions.has(key)) {
    definitions.set(key, post("/talk/define", { word, sentence }, 30000).then((r) => r.zh || "").catch(() => ""));
  }
  return definitions.get(key);
}

export const AI_RESTING = "AI 现在在休息（它的电脑在忙或者关着）。课可以照常练，AI 对话稍后再试。";

export function talkErrorMessage(error) {
  if (error.message === "daily limit reached") return "今天的 AI 对话次数用完了，明天再来！";
  if (error.message === "model unavailable") return AI_RESTING;
  return "现在连不上 AI 对话。请刷新页面，或稍后再试。";
}
