// Everything that talks to the browser's speech features lives here,
// so the rest of the app never touches speechSynthesis or SpeechRecognition directly.

// Say English text out loud. rate 1 = normal, 0.6 = slow.
export function speak(text, rate = 1, lang = "en-US") {
  return new Promise((resolve) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = rate;
    utterance.onend = resolve;
    utterance.onerror = resolve;
    speechSynthesis.cancel(); // stop anything still playing, so taps don't pile up
    speechSynthesis.speak(utterance);
  });
}

export function canListen() {
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

// Listen for one English answer. Resolves with the browser's guesses for what was said
// (best guess first), or [] if it heard nothing. Rejects with an error code such as
// "not-allowed" (no mic permission) or "unsupported" (browser can't do it).
// onStart is called when the mic is really on: only then should we tell them to speak.
export function listen({ maxMs = 6000, onStart } = {}) {
  return new Promise((resolve, reject) => {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      reject(new Error("unsupported"));
      return;
    }
    speechSynthesis.cancel(); // don't let the mic hear the phone's own voice

    const rec = new Recognition();
    rec.lang = "en-US";
    rec.interimResults = true; // keep partial guesses: short words like "What?" often never get a final one
    rec.maxAlternatives = 3; // several guesses help with a beginner's accent

    let heard = [];
    let partial = "";
    let failed = false;
    const timer = setTimeout(() => rec.stop(), maxMs);

    rec.onstart = () => {
      if (onStart) onStart();
    };
    rec.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) heard = Array.from(result, (alt) => alt.transcript);
        else partial = result[0].transcript;
      }
    };
    rec.onerror = (event) => {
      if (event.error === "no-speech" || event.error === "aborted") return; // treat as "heard nothing"
      failed = true;
      clearTimeout(timer);
      reject(new Error(event.error));
    };
    rec.onend = () => {
      clearTimeout(timer);
      if (failed) return;
      if (heard.length === 0 && partial.trim()) heard = [partial]; // fall back to the partial guess
      resolve(heard);
    };
    rec.start();
  });
}

// Turn an error from listen() into a Chinese message the learner can act on.
export function listenErrorMessage(error) {
  switch (error.message) {
    case "unsupported":
      return "这个浏览器不能听你说话。请用 iPhone 的 Safari，或电脑上的 Chrome。";
    case "not-allowed":
    case "service-not-allowed":
      return "请允许使用麦克风。iPhone：设置 → Safari → 麦克风 → 允许。如果还不行，请打开 设置 → Siri（听写）。";
    case "network":
      return "需要网络才能听。请检查 Wi-Fi 或流量。";
    case "audio-capture":
      return "找不到麦克风。";
    default:
      return "出了点问题（" + error.message + "）。请再试一次。";
  }
}
