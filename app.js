function speak(text, rate) {
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-US";
  utterance.rate = rate;
  speechSynthesis.cancel();
  speechSynthesis.speak(utterance);
}

document.getElementById("listen").addEventListener("click", function () {
  speak("Do you need a bag?", 1);
});

document.getElementById("listen-slow").addEventListener("click", function () {
  speak("Do you need a bag?", 0.6);
});
