import { speak, listen, listenErrorMessage } from "./speech.js";

const phrase = "Do you need a bag?";
const status = document.getElementById("status");

document.getElementById("listen").addEventListener("click", () => speak(phrase, 1));
document.getElementById("listen-slow").addEventListener("click", () => speak(phrase, 0.6));

document.getElementById("answer").addEventListener("click", async () => {
  status.textContent = "正在听…请说英语";
  try {
    const heard = await listen();
    status.textContent = heard.length ? "听到：" + heard.join(" / ") : "没听到声音，请再试一次。";
  } catch (error) {
    status.textContent = listenErrorMessage(error);
  }
});
