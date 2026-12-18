// Client for the talk server (server/talk_server.py): the AI conversation at the end of a lesson.
// The server address is not in the code: it's set once per device by opening the app with
// ?talk=https://... in the address, and remembered on that device. No address = no AI button.

const KEY = "talkApi";

export function talkApi() {
  const fromUrl = new URLSearchParams(location.search).get("talk");
  if (fromUrl !== null) {
    if (fromUrl === "" || fromUrl === "off") localStorage.removeItem(KEY);
    else if (/^https:\/\/|^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(fromUrl)) localStorage.setItem(KEY, fromUrl.replace(/\/+$/, ""));
  }
  return localStorage.getItem(KEY) || "";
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

export const startTalk = (scene) => post("/talk/start", { scene });
export const sayToTalk = (id, said) => post("/talk/say", { id, said });
export const talkFeedback = (id) => post("/talk/feedback", { id });

export function talkErrorMessage(error) {
  if (error.message === "daily limit reached") return "今天的 AI 对话次数用完了，明天再来！";
  return "现在连不上 AI 对话，请稍后再试。";
}
