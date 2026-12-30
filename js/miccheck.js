// Mic test: checks, one at a time, everything speech answers need on this device, and shows
// exact results (with error codes) so a screenshot is enough to know what's wrong.
import { deviceKind, inAppBrowser, listenErrorMessage } from "./speech.js";
import { voiceMode, hearAnswer } from "./hear.js";
import { show, on, ICON } from "./ui.js";

function text(content, className) {
  const p = document.createElement("p");
  p.className = className;
  p.textContent = content;
  return p;
}

function row(ok, title, detail) {
  const item = document.createElement("li");
  item.className = ok === null ? "" : ok ? "ok" : "bad";
  item.append(text((ok === null ? "… " : ok ? "✓ " : "✗ ") + title, "big"));
  if (detail) item.append(text(detail, ""));
  return item;
}

export function micCheckScreen(goBack) {
  show(`
    <section class="hero" style="background:#56708a">
      <div class="bar"><button id="back" class="tool small">返回</button></div>
      <h1>话筒测试</h1>
      <p>按下面的两个按钮，一个一个试。如果有 ✗，把这个页面截图，发给帮你设置的人。</p>
    </section>
    <section class="kit-band">
      <ul class="checks" id="checks"></ul>
      <button id="test-mic" class="primary">${ICON.mic} 1. 测试话筒</button>
      <div class="meter" id="meter" hidden><i id="level"></i></div>
      <button id="test-listen" class="primary">${ICON.mic} 2. 测试听写</button>
      <p class="sub" id="device"></p>
    </section>
  `);
  on("back", goBack);
  const checks = document.getElementById("checks");

  const kind = { apple: "iPhone / iPad", android: "安卓", computer: "电脑" }[deviceKind()];
  checks.append(
    row(window.isSecureContext, "安全连接（https）", window.isSecureContext ? "" : "网址必须是 https 开头。"),
    row(!inAppBrowser(), "在浏览器里打开", inAppBrowser() ? "现在是在微信等 App 里面打开的。请点右上角「…」→ 在 Safari / 浏览器中打开。" : ""),
    row(voiceMode() !== "none", "可以听你说话",
      { browser: "用浏览器自带的听写。", server: "用家里的服务器听写（录音听懂后马上删除）。", none: "这个浏览器不能听写，也连不上服务器。请用 Safari（苹果）或 Chrome。" }[voiceMode()]),
  );
  document.getElementById("device").textContent = "设备：" + kind + " · " + navigator.userAgent;

  // 1. Can we get the microphone at all? Shows a moving bar while sound comes in.
  on("test-mic", async () => {
    const result = row(null, "话筒：请随便说几句话…");
    checks.append(result);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const context = new (window.AudioContext || window.webkitAudioContext)();
      const analyser = context.createAnalyser();
      context.createMediaStreamSource(stream).connect(analyser);
      const data = new Uint8Array(analyser.fftSize);
      const meter = document.getElementById("meter");
      const level = document.getElementById("level");
      meter.hidden = false;
      let loudest = 0;
      const started = performance.now();
      await new Promise((done) => {
        (function tick() {
          analyser.getByteTimeDomainData(data);
          const peak = Math.max(...data.map((v) => Math.abs(v - 128))) / 128;
          loudest = Math.max(loudest, peak);
          level.style.width = Math.round(peak * 100) + "%";
          if (performance.now() - started < 4000) requestAnimationFrame(tick);
          else done();
        })();
      });
      stream.getTracks().forEach((track) => track.stop()); // free the mic for the next test
      context.close();
      meter.hidden = true;
      result.replaceWith(
        loudest > 0.05
          ? row(true, "话筒：可以用，听到声音了")
          : row(false, "话筒：打开了，但是没听到声音", "说话大声一点再试，或者检查有没有接耳机。"),
      );
    } catch (error) {
      result.replaceWith(row(false, "话筒：不能用（" + error.name + "）", "请在设置里允许这个网页使用麦克风，然后重新打开页面。"));
    }
  });

  // 2. Does speech recognition (what the lessons use) work?
  on("test-listen", async () => {
    const modeBefore = voiceMode();
    const result = row(null, "听写：请说「Hello, how are you?」");
    checks.append(result);
    try {
      const heard = await hearAnswer({ hint: "Hello, how are you?" });
      result.replaceWith(
        heard.length
          ? row(true, "听写：可以用", "听到：" + heard[0])
          : row(false, "听写：打开了，但是没听出说的话", "说清楚一点，离手机近一点，再试一次。"),
      );
    } catch (error) {
      result.replaceWith(row(false, "听写：不能用（" + error.message + "）", listenErrorMessage(error)));
    }
    // A failure above may have switched this device to the server: show which way is used now.
    if (modeBefore !== "server" && voiceMode() === "server") {
      checks.append(row(true, "以后用家里的服务器听写", "浏览器自带的听写不能用，已经自动换成服务器。"));
    }
  });
}
