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
    // Some phones never report the end of speech; don't let the app wait forever.
    setTimeout(resolve, 2500 + (text.length * 120) / rate);
    speechSynthesis.cancel(); // stop anything still playing, so taps don't pile up
    speechSynthesis.speak(utterance);
  });
}

// Phones only allow speech that starts from a tap. Call this inside a tap when the voice will
// play later (e.g. after waiting for the server): a silent utterance "unlocks" speech for the page.
export function unlockSpeech() {
  const silent = new SpeechSynthesisUtterance(" ");
  silent.volume = 0;
  speechSynthesis.speak(silent);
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

// Roughly which kind of device this is, so setup help can name the right buttons.
// iPads can report themselves as a Mac, so a touch screen on "MacIntel" counts as an iPad.
export function deviceKind() {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) return "apple";
  if (/Android/.test(ua)) return "android";
  return "computer";
}

// Opened inside an app (WeChat, Facebook, ...) instead of a real browser: these often block the mic.
export function inAppBrowser() {
  return /MicroMessenger|WeChat|FBAN|FBAV|Instagram|Line\/|QQ\//i.test(navigator.userAgent);
}

const MIC_HELP = {
  apple:
    "iPhone / iPad：① 地址栏左边的「大小」按钮 → 网站设置 → 麦克风 → 允许；" +
    "② 设置 → 通用 → 键盘 → 打开「启用听写」；③ 设置 → Siri → 打开。改完后把 Safari 完全关掉再打开。",
  android: "安卓手机：点地址栏左边的小图标 → 权限 → 麦克风 → 允许。",
  computer: "电脑：点地址栏左边的小图标 → 麦克风 → 允许。",
};

// Turn an error from listen() into a Chinese message the learner can act on.
export function listenErrorMessage(error) {
  switch (error.message) {
    case "unsupported":
      return "这个浏览器不能听你说话。可以换 Chrome、Safari 或 Edge；也可以不用话筒，自己大声说。";
    case "not-allowed":
      return "麦克风没有被允许。" + MIC_HELP[deviceKind()];
    case "service-not-allowed":
      // On iPhone/iPad this usually means dictation (听写) or Siri is turned off, not the mic itself.
      return "语音识别被关掉了。" + MIC_HELP[deviceKind()];
    case "network":
      return "需要网络才能听。请检查 Wi-Fi 或流量。";
    case "server-hearing":
      return "现在听不懂你的录音（连不上服务器）。请再试一次，或者稍后再练。";
    case "audio-capture":
      return "找不到麦克风。请检查耳机或麦克风有没有接好。";
    default:
      return "出了点问题（" + error.message + "）。请再试一次。";
  }
}
