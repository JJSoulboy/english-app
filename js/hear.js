// "Hear the learner's answer": one function for the screens, two ways to do it.
//   browser: the browser's own speech recognition (instant; works in Chrome, Edge, Android).
//   server:  record the answer and let the talk server turn it into text with Whisper (~1 s).
//            Used on iPhone/iPad, where Safari's recognition is often refused, in browsers without
//            recognition, and after the browser's recognition has failed once on this device.
import { listen, canListen, deviceKind } from "./speech.js";
import { recordAnswer, canRecord } from "./record.js";
import { talkApi, transcribe } from "./talk.js";

const KEY = "voice"; // remembered on this device once browser recognition has failed

export function voiceMode() {
  const server = Boolean(talkApi()) && canRecord();
  if (server && (deviceKind() === "apple" || !canListen() || localStorage.getItem(KEY) === "server")) return "server";
  if (canListen()) return "browser";
  return server ? "server" : "none";
}

// Resolves with guesses of what was said (best first), or [] if nothing was heard.
// onStart: the mic is on, tell them to speak. onThinking: recording done, turning it into text.
// clarity: (server only) guesses.plain = what a stranger with no hint would have heard.
export async function hearAnswer({ onStart, onThinking, hint = "", clarity = false } = {}) {
  if (voiceMode() === "server") return viaServer({ onStart, onThinking, hint, clarity });
  try {
    return await listen({ onStart });
  } catch (error) {
    // The browser refused its speech service (common on Apple devices): switch to the server for good.
    if (["service-not-allowed", "network"].includes(error.message) && talkApi() && canRecord()) {
      localStorage.setItem(KEY, "server");
      return viaServer({ onStart, onThinking, hint, clarity });
    }
    throw error;
  }
}

async function viaServer({ onStart, onThinking, hint, clarity }) {
  const audio = await recordAnswer({ onStart });
  if (!audio) return [];
  if (onThinking) onThinking();
  try {
    const result = await transcribe(audio, hint, clarity);
    const guesses = result.text ? [result.text] : [];
    if (clarity) guesses.plain = result.plain || "";
    return guesses;
  } catch {
    throw new Error("server-hearing");
  }
}
