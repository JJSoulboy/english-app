// Record one spoken answer with the microphone. Stops by itself when the speaker goes quiet.
// Used when the browser's own speech recognition doesn't work (e.g. Safari on iPhone/iPad):
// the recording is then turned into text by the talk server (Whisper).

export function canRecord() {
  return Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
}

// Resolves with the recording (a Blob), or null if nobody spoke.
// Rejects with Error("not-allowed") / Error("audio-capture") like listen() in speech.js.
export async function recordAnswer({ onStart, maxMs = 8000, quietMs = 900, waitMs = 5000 } = {}) {
  // Create the audio meter now, while we're still inside the tap: phones only allow audio from a tap.
  const context = new (window.AudioContext || window.webkitAudioContext)();
  context.resume();
  speechSynthesis.cancel(); // don't record the phone's own voice

  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  } catch (error) {
    context.close();
    throw new Error(error.name === "NotFoundError" ? "audio-capture" : "not-allowed");
  }

  const type = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"].find((t) => MediaRecorder.isTypeSupported?.(t));
  const recorder = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
  const chunks = [];
  recorder.ondataavailable = (event) => event.data.size && chunks.push(event.data);

  const analyser = context.createAnalyser();
  context.createMediaStreamSource(stream).connect(analyser);
  const samples = new Uint8Array(analyser.fftSize);

  recorder.start(250);
  // Phones need a moment before the mic really delivers sound. Only say "speak now" once it does,
  // or the start of a short answer ("What?") is lost and misheard.
  await new Promise((ready) => {
    const since = performance.now();
    const check = setInterval(() => {
      analyser.getByteTimeDomainData(samples);
      const live = samples.some((value) => value !== 128);
      if (live || performance.now() - since > 800) {
        clearInterval(check);
        setTimeout(ready, 150); // a little extra, so the first sound is safely recorded
      }
    }, 30);
  });
  if (onStart) onStart();

  // Watch the volume: stop after a pause that follows speech, or if nobody speaks, or at the time limit.
  let spoke = false;
  const started = performance.now(); // counted from "speak now"
  let lastLoud = started;
  await new Promise((done) => {
    const timer = setInterval(() => {
      analyser.getByteTimeDomainData(samples);
      let peak = 0;
      for (const value of samples) peak = Math.max(peak, Math.abs(value - 128));
      const now = performance.now();
      if (peak / 128 > 0.06) {
        spoke = true;
        lastLoud = now;
      }
      const pauseAfterSpeech = spoke && now - lastLoud > quietMs;
      const nobodySpoke = !spoke && now - started > waitMs;
      if (pauseAfterSpeech || nobodySpoke || now - started > maxMs) {
        clearInterval(timer);
        done();
      }
    }, 100);
  });

  const stopped = new Promise((done) => (recorder.onstop = done));
  recorder.stop();
  await stopped;
  stream.getTracks().forEach((track) => track.stop()); // turn the mic off (the phone's mic light goes out)
  context.close();
  return spoke ? new Blob(chunks, { type: recorder.mimeType || type || "audio/webm" }) : null;
}
