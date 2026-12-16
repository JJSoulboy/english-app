import { speak, listen, listenErrorMessage } from "./speech.js";
import { matchKit } from "./match.js";
import { KIT, ASK_AGAIN } from "./kit.js";

const phrase = "Do you need a bag?";
const goodAnswers = ["yes", "no", ...ASK_AGAIN];
const status = document.getElementById("status");

document.getElementById("listen").addEventListener("click", () => speak(phrase, 1));
document.getElementById("listen-slow").addEventListener("click", () => speak(phrase, 0.6));

document.getElementById("answer").addEventListener("click", async () => {
  status.textContent = "正在听…请说英语";
  try {
    const heard = await listen();
    if (heard.length === 0) {
      status.textContent = "没听到声音，请再试一次。";
      return;
    }
    const matched = matchKit(heard, KIT).filter((id) => goodAnswers.includes(id));
    status.textContent = matched.length
      ? "很好！听到：" + heard[0]
      : "听到：" + heard[0] + "。可以说：Yes, please. 或 No, thank you.";
  } catch (error) {
    status.textContent = listenErrorMessage(error);
  }
});
