"""Headless browser check of the whole app, with a fake microphone.

Needs: the app served at APP (default http://127.0.0.1:8080) and, for the AI part, the talk
server at TALK (default http://127.0.0.1:8090). Run: .venv/bin/python tests/e2e.py [screenshot dir]
"""
import json
import os
import re
import sys
import urllib.request

from playwright.sync_api import sync_playwright

APP = os.environ.get("APP", "http://127.0.0.1:8080")
TALK = os.environ.get("TALK", "http://127.0.0.1:8090")  # empty: the app is served by the talk server itself
OUT = sys.argv[1] if len(sys.argv) > 1 else "."

# Fake speech: recognition "hears" whatever the test queued in window.__answers;
# synthesis finishes instantly (headless browsers have no voices).
FAKE_SPEECH = """
window.__answers = [];
class FakeRecognition {
  start() {
    setTimeout(() => {
      this.onstart && this.onstart();
      setTimeout(() => {
        const text = window.__answers.shift() || "";
        if (text) {
          const result = [{ transcript: text }];
          result.isFinal = true;
          this.onresult({ resultIndex: 0, results: [result] });
        }
        this.onend();
      }, 150);
    }, 50);
  }
  stop() {}
}
window.SpeechRecognition = FakeRecognition;
window.webkitSpeechRecognition = FakeRecognition;
window.__voice = []; // every line spoken: [text, speed]
speechSynthesis.speak = (u) => { window.__voice.push([u.text, u.rate]); setTimeout(() => u.onend && u.onend(), 30); };
speechSynthesis.cancel = () => {};
"""
NO_MIC = """
delete window.SpeechRecognition;
delete window.webkitSpeechRecognition;
speechSynthesis.speak = (u) => setTimeout(() => u.onend && u.onend(), 30);
speechSynthesis.cancel = () => {};
"""

# No voice at all: no recognition and no recording.
NO_VOICE = "delete window.MediaRecorder;" + NO_MIC

failures = []

# Is the AI (model PC) up right now? It's off in its Gaming mode; then real-AI checks are skipped.
with urllib.request.urlopen((TALK or APP) + "/talk/status", timeout=10) as r:
    AI_UP = json.load(r)["ai"]
print("AI computer:", "up" if AI_UP else "resting (real-AI checks skipped)")


def check(ok, what):
    print(("PASS " if ok else "FAIL ") + what)
    if not ok:
        failures.append(what)


def say(page, text):
    page.evaluate("t => window.__answers.push(t)", text)
    page.click("#answer")


with sync_playwright() as p:
    browser = p.chromium.launch()

    # 1. Unit tests page
    page = browser.new_page()
    page.goto(APP + "/tests.html")
    page.wait_for_function("document.getElementById('summary').textContent.includes('passed') || document.getElementById('summary').textContent.includes('failed')")
    summary = page.text_content("#summary")
    check("failed" not in summary, "tests.html: " + summary)

    # 2. Lesson 1 with the mic, then the AI conversation (phone size)
    page = browser.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    page.add_init_script(FAKE_SPEECH)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(APP + ("/?talk=" + TALK if TALK else "/"))
    page.screenshot(path=f"{OUT}/1-home.png", full_page=True)
    check(page.text_content(".lesson[data-i='1'] .status") == "还没练过", "home shows lesson status")
    page.click(".lesson[data-i='1']")
    page.screenshot(path=f"{OUT}/1b-intro.png", full_page=True)
    page.click("#go")
    page.wait_for_function("document.getElementById('now').textContent.includes('轮到你')", timeout=10000)
    check(page.is_visible("#steps li.step-now[data-step='2']"), "drill: step guide says it's the learner's turn")
    page.click("#help")
    text = page.text_content("#text")
    check("Hi there" in text and "你好" in text, "看文字 shows English and Chinese: " + text)
    page.screenshot(path=f"{OUT}/2a-drill-text.png", full_page=True)
    page.click("#text .w >> text=there")
    check(page.is_visible(".sheet") and page.text_content(".sheet-word") == "there" and "那里" in page.text_content(".sheet-zh"),
          "tap a word: sheet shows it with its Chinese meaning: " + page.text_content(".sheet-zh"))
    page.screenshot(path=f"{OUT}/2b-word-sheet.png")
    # A word not in the dictionary is looked up by the AI (mocked here so it works when the AI rests)
    page.route("**/talk/define", lambda route: route.fulfill(status=200, content_type="application/json", body='{"zh": "斑马"}'))
    page.click(".sheet-close")
    page.evaluate("() => { const b = document.createElement('button'); b.className = 'w'; b.textContent = 'zebra'; document.getElementById('text').append(b); }")
    page.click("#text .w >> text=zebra")
    page.wait_for_function("document.querySelector('.sheet-zh').textContent === '斑马'", timeout=5000)
    check(True, "tap an unknown word: meaning looked up")
    page.click(".sheet-close")
    page.click("#hint")
    check(page.locator(".hint-row").count() >= 2, "不知道说什么？ shows answers to choose from: " + str(page.locator(".hint-row").count()))
    page.screenshot(path=f"{OUT}/2c-hint.png", full_page=True)
    # The learner's real words are judged, not just "an answer was heard".
    answers = ["good thanks", "yes", "no have card", "no", "okay", "card please", "okay", "yes please", "thank you you too"]
    expected = {2: ("可以说得更好", "no have card", "No, I don't."), 3: ("可以说得更好", "no", "No, thank you."), 5: ("说得很自然", "card please", "")}
    say(page, "card please")  # doesn't answer "How's it going?": says so and doesn't count
    page.wait_for_selector(".answer-review", timeout=9000)
    check("没有回答到对方" in page.text_content(".answer-review") and not page.query_selector("#feedback.good"), "answer that doesn't fit is not called good")
    for i, answer in enumerate(answers):
        say(page, answer)
        page.wait_for_selector("#feedback.good", timeout=9000)
        if i in expected:
            card = page.text_content(".answer-review")
            check(all(part in card for part in expected[i]), "feedback on the actual words: " + card)
        if i == 2:
            page.screenshot(path=f"{OUT}/14-better.png", full_page=True)
        if i == 5:
            page.screenshot(path=f"{OUT}/2-drill-good.png", full_page=True)
        page.click("#next")
    check(page.text_content(".score").startswith("9"), "lesson 1 all 9 answered: " + page.text_content(".score"))
    lesson_review = page.text_content(".review")
    check("7 句说得很自然" in lesson_review and "2 句对方听得懂" in lesson_review and page.locator(".review .answer-review").count() == 9,
          "done screen reviews all 9 answers")
    page.screenshot(path=f"{OUT}/3-done.png", full_page=True)
    check(page.is_visible("#talk"), "done screen offers the AI conversation")
    page.wait_for_function("document.getElementById('talk').dataset.ready", timeout=10000)
    status = page.text_content("#ai-status")
    check(status == "AI 准备好了！" if AI_UP else "休息" in status, "done screen: AI status matches reality: " + status)
    page.click("#home")
    check(page.text_content(".lesson[data-i='1'] .status").startswith("练过 1 次"), "home remembers the finished lesson")
    page.screenshot(path=f"{OUT}/1c-home-after.png", full_page=True)
    page.click(".lesson[data-i='1']")
    page.click("#go")
    for _ in range(9):
        page.click("#next")

    if AI_UP:
        page.click("#talk")
        page.wait_for_selector("#answer:not([disabled])", timeout=180000)
        first = page.evaluate("() => document.querySelector('#log') && 1")
        talk_answers = ["good thanks", "sorry?", "yes I did", "no I don't", "no thanks", "okay", "card please",
                        "okay", "yes please", "thank you you too", "bye", "thank you", "bye", "bye"]
        for n, answer in enumerate(talk_answers, 1):
            say(page, answer)
            page.wait_for_function("() => !document.querySelector('#answer').disabled || !document.querySelector('#finish').hidden", timeout=180000)
            if n == 3:
                page.click("#help")
                page.screenshot(path=f"{OUT}/4-talk.png", full_page=True)
            if page.is_visible("#finish"):
                break
        log = page.eval_on_selector_all("#log li", "items => items.reverse().map(li => (li.className === 'me' ? 'ME:  ' : 'AI:  ') + li.textContent)")
        print("\n".join(log))
        check(page.is_visible("#finish"), f"AI conversation reached goodbye in {n} turns")
        page.screenshot(path=f"{OUT}/5-talk-end.png", full_page=True)
        page.click("#finish")
        page.wait_for_selector(".tip-card", timeout=180000)
        print("FEEDBACK:", page.text_content(".tip-card"))
        page.screenshot(path=f"{OUT}/6-feedback.png", full_page=True)
    else:
        print("SKIP AI conversation (AI resting)")

    check(not errors, "no page errors: " + "; ".join(errors))

    # 2b. Lesson 0 in small steps, on three screen sizes. On every screen the phrase to say and the mic
    #     must be visible without scrolling, and saying what's on the screen must always be right.
    in_view = """(selector) => { const e = document.querySelector(selector); if (!e) return false;
        const box = e.getBoundingClientRect(); return box.top >= 0 && box.bottom <= innerHeight; }"""
    easy = re.findall(r'en: "([^"]+)"[^}]*level: 1', open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "js", "lesson0.js")).read())
    for name, w, h in [("iPhone", 390, 664), ("small iPhone", 375, 553), ("iPad", 820, 1106)]:
        page = browser.new_page(viewport={"width": w, "height": h}, reduced_motion="reduce")
        page.add_init_script(FAKE_SPEECH)
        step_errors = []
        page.on("pageerror", lambda e: step_errors.append(str(e)))
        page.goto(APP + "/")
        # Someone who practised a lot before the small steps existed: still starts at the beginning, and easy.
        page.evaluate("localStorage.setItem('progress', JSON.stringify({ days: [], lessons: { 0: { times: 20, best: 5, of: 5 } } }))")
        page.reload()
        check(page.is_visible(".lesson[data-i='0'] .badge"), f"{name}: home points to lesson 0 first")
        page.click(".lesson[data-i='0']")
        check(page.locator(".path-step").count() == 5 and "从这里开始" in page.text_content(".path-step[data-i='0']"), f"{name}: lesson 0 is a path of 5 steps")
        page.click(".path-step[data-i='0']")
        hidden, wrong = [], []
        for step in range(4):
            for n in range(5):
                page.wait_for_selector("#steps li.step-now[data-step='2']")
                learn = page.query_selector(".bubble.phrase") is not None
                where = f"step {step + 1} screen {n + 1}"
                hidden += [f"{where} {part}" for part in ([".bubble.phrase", "#now", "#answer"] if learn else ["#now", "#options", "#answer"]) if not page.evaluate(in_view, part)]
                sayings = page.locator(".bubble.phrase > [lang=en]" if learn else "#options .en").all_text_contents()
                if step == 0 and n == 1:  # said something else: the feedback stays with the phrase on the screen
                    say(page, "banana")
                    page.wait_for_selector(".answer-review")
                    check("Sorry?" in page.text_content(".better-row") and not page.query_selector("#feedback.good"), f"{name}: guided screen, wrong answer: " + page.text_content(".answer-review"))
                say(page, sayings[-1])
                page.wait_for_selector("#feedback.good", timeout=9000)
                label = page.text_content(".answer-review .label")
                if label not in ("说对了！", "会问，很好", "说得很自然"):
                    wrong.append(f"{where}: {sayings[-1]} -> {label}")
                hidden += [f"{where} feedback {part}" for part in (".label", ".you-said", "#next") if not page.evaluate(in_view, part)]
                if step == 1 and w == 390:
                    page.screenshot(path=f"{OUT}/2d-step2-{n + 1}.png")
                page.click("#next")
            check(f"第 {step + 1} 步完成" in page.text_content(".done h1") and page.locator("#learned .hint-row").count() == 2, f"{name}: step {step + 1} finished: " + page.text_content("#learned"))
            page.click("#next-step")
        check(not hidden, f"{name}: phrase, mic and feedback always on screen" + (", hidden: " + "; ".join(hidden) if hidden else ""))
        check(not wrong, f"{name}: saying what's on the screen is always right" + ("; ".join(wrong)))

        # The last step: no phrases on screen, only lines met before, slow. Harder only by choice.
        def free_round():
            lines = []
            for n in range(5):
                page.wait_for_selector("#steps li.step-now[data-step='2']")
                voice = page.evaluate("window.__voice.at(-1)")
                lines.append(voice)
                if n < 4:
                    say(page, "one moment please")
                    page.wait_for_selector("#feedback.good", timeout=9000)
                page.click("#next")
            return lines
        first = free_round()
        check(all(text in easy and speed == 0.75 for text, speed in first), f"{name}: last step: only easy lines, slow: " + str(first))
        check(page.is_visible("#harder") and not page.query_selector("#easier"), f"{name}: went well: harder is offered")
        page.screenshot(path=f"{OUT}/2e-last-step-{w}.png", full_page=True)
        page.click("#harder")
        second = free_round()
        check(all(text in easy and speed == 1 for text, speed in second), f"{name}: one harder: same lines, real speed")
        page.click("#easier")
        page.wait_for_selector("#steps li.step-now[data-step='2']")
        check(page.evaluate("window.__voice.at(-1)")[1] == 0.75, f"{name}: easier is one tap away")
        page.click("#home")
        check("5 / 5" in page.text_content(".lesson[data-i='0'] .status") and page.is_visible(".lesson[data-i='1'] .badge"), f"{name}: lesson 0 finished, lesson 1 is next")
        check(not step_errors, f"{name}: no page errors " + "; ".join(step_errors))

    # 2c. A sentence the rules don't know: the AI judges it; if the AI is away, a careful fallback
    for body, status, want in [('{"verdict": "great", "better": "", "zh": "", "why": "告诉对方你带了袋子。"}', 200, "说得很自然"),
                               ('{"error": "model unavailable"}', 503, "可以这样说")]:
        page = browser.new_page(viewport={"width": 390, "height": 844})
        page.add_init_script(FAKE_SPEECH)
        page.route("**/talk/review", lambda route, _r=None, b=body, c=status: route.fulfill(status=c, content_type="application/json", body=b))
        page.goto(APP + ("/?talk=" + TALK if TALK else "/"))
        page.wait_for_timeout(500)
        page.click(".lesson[data-i='1']")
        page.click("#go")
        for _ in range(3):
            page.click("#next")
        say(page, "I have my own bag")
        page.wait_for_selector(".answer-review", timeout=9000)
        card = page.text_content(".answer-review")
        check(want in card and "I have my own bag" in card, f"unknown sentence, AI {'up' if status == 200 else 'away'}: " + card)

    # 2d. Feedback must be ON SCREEN right after answering. On phones it once landed below the screen, unseen.
    for name, w, h, must_see in [("iPhone", 390, 664, [".label", ".you-said", ".better-en", "#answer", "#next"]),
                                 ("small iPhone", 375, 553, [".label", ".you-said", ".better-en"]),
                                 ("iPad", 820, 1106, [".label", ".you-said", ".better-en", "#answer", "#next"])]:
        page = browser.new_page(viewport={"width": w, "height": h})
        page.add_init_script(FAKE_SPEECH)
        page.goto(APP + ("/?talk=" + TALK if TALK else "/"))
        page.click(".lesson[data-i='1']")
        page.click("#go")
        page.click("#next")
        page.click("#next")
        check(page.evaluate(in_view, "#answer"), f"{name}: mic button on screen without scrolling")
        say(page, "no have card")
        page.wait_for_selector(".answer-review", timeout=9000)
        page.wait_for_timeout(900)  # smooth scroll
        hidden = [selector for selector in must_see if not page.evaluate(in_view, selector)]
        check(not hidden, f"{name}: feedback on screen right after answering" + (", hidden: " + ", ".join(hidden) if hidden else ""))
        page.screenshot(path=f"{OUT}/15-{w}x{h}.png")
    # The better sentence: Chinese for the whole sentence, and for a single tapped word
    check(page.text_content(".better-row .fix-zh") == "没有。", "better sentence shows its Chinese: " + page.text_content(".better-row .fix-zh"))
    page.click(".better-en .w >> text=don't")
    check(page.is_visible(".sheet") and "不" in page.text_content(".sheet-zh"), "tapping one word in it shows that word's Chinese: " + page.text_content(".sheet-zh"))
    page.screenshot(path=f"{OUT}/16-better-word.png")

    # 3. A browser that can neither recognise nor record: drills self-check, AI talk uses phrase buttons
    page = browser.new_page(viewport={"width": 390, "height": 844})
    page.add_init_script(NO_VOICE)
    page.goto(APP + ("/?talk=" + TALK if TALK else "/"))
    page.click(".lesson[data-i='1']")
    page.click("#go")
    page.click("#answer")
    check(page.is_visible("#feedback.good"), "no-mic drill: self-check shows an answer")
    for _ in range(9):
        page.click("#next")
    # ...and lesson 0: say it out loud, compare, go on; harder is offered there too
    page.click("#home")
    page.click(".lesson[data-i='0']")
    page.click(".path-step[data-i='0']")
    for n in range(5):
        page.click("#answer")
        check(page.is_visible("#feedback.good") and "跟这句比一比" in page.text_content("#feedback"), f"no-mic small step, screen {n + 1}: " + page.text_content("#feedback"))
        page.click("#next")
    page.click("#home")
    page.click(".lesson[data-i='0']")
    page.click(".path-step[data-i='4']")
    for _ in range(5):
        page.click("#answer")
        page.click("#next")
    check(page.is_visible("#harder"), "no-mic last step: harder is offered")
    page.click("#home")
    page.click(".lesson[data-i='1']")
    page.click("#go")
    for _ in range(9):
        page.click("#next")
    if AI_UP:
        page.click("#talk")
        page.wait_for_function("document.getElementById('now').textContent.includes('轮到你')", timeout=180000)
        page.click(".chip >> nth=0")
        page.wait_for_selector("#log li.me", timeout=180000)
        check(page.text_content("#log li.me") == "Good, thanks!", "no-mic AI talk: tapping a phrase sends it")
        page.screenshot(path=f"{OUT}/7-no-mic-talk.png", full_page=True)
    else:
        print("SKIP no-mic AI talk (AI resting)")

    # 3b. AI computer off (Gaming mode): explained, no conversation starts, "check again" works
    page = browser.new_page(viewport={"width": 390, "height": 844})
    page.add_init_script(FAKE_SPEECH)
    page.route("**/talk/status", lambda route: route.fulfill(status=200, content_type="application/json", body='{"ai": false}'))
    page.goto(APP + ("/?talk=" + TALK if TALK else "/"))
    page.wait_for_timeout(500)
    page.click(".lesson[data-i='1']")
    page.click("#go")
    for _ in range(9):
        page.click("#next")
    page.wait_for_function("document.getElementById('talk').dataset.ready === 'no'", timeout=10000)
    check("休息" in page.text_content("#ai-status"), "AI off: explained on the done screen")
    page.screenshot(path=f"{OUT}/13-ai-resting.png", full_page=True)
    page.unroute("**/talk/status")
    page.click("#talk")  # check again: now the real server answers
    page.wait_for_function("document.getElementById('talk').dataset.ready === '" + ("yes" if AI_UP else "no") + "'", timeout=10000)
    check(page.query_selector("#stranger") is None, "AI off: 'check again' didn't open a conversation by itself")

    # 4. Mic test screen opens and runs its first checks
    page = browser.new_page(viewport={"width": 390, "height": 844})
    page.add_init_script(FAKE_SPEECH)
    page.goto(APP + "/")
    page.click("#miccheck")
    check(page.locator(".checks li").count() == 3, "mic test shows its 3 first checks")
    page.screenshot(path=f"{OUT}/9-miccheck.png", full_page=True)

    # 5. Recording + server speech-to-text (Whisper), as on iPhone/iPad: no browser recognition,
    #    a fake microphone that plays an accented recording of "Good, thanks!".
    wav = os.path.join(os.path.dirname(os.path.abspath(__file__)), "good_zh.wav")
    mic_browser = p.chromium.launch(args=[
        "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream",
        f"--use-file-for-fake-audio-capture={wav}%noloop",
        "--autoplay-policy=no-user-gesture-required",
    ])
    page = mic_browser.new_page(viewport={"width": 390, "height": 844})
    page.add_init_script(NO_MIC)
    mic_errors = []
    page.on("pageerror", lambda e: mic_errors.append(str(e)))
    hear_replies = []
    page.on("response", lambda r: "/talk/hear" in r.url and hear_replies.append(r))
    page.goto(APP + ("/?talk=" + TALK if TALK else "/"))
    page.wait_for_timeout(500)  # let the app find the talk server
    page.click(".lesson[data-i='1']")
    page.click("#go")
    page.wait_for_function("document.getElementById('now').textContent.includes('轮到你')", timeout=10000)
    check(page.text_content("#answer-label") == "按一下，回答", "server mode: mic button offered without browser recognition")
    page.click("#answer")
    page.wait_for_selector("#feedback .you-said", timeout=30000)
    heard = page.text_content("#feedback .you-said")
    check("good" in heard.lower() and page.is_visible("#feedback.good"), "server mode: recorded answer understood: " + heard)
    page.screenshot(path=f"{OUT}/10-server-hearing.png", full_page=True)
    reply = hear_replies[-1].json() if hear_replies else {}
    check("plain" in reply, "server mode: answer also heard without hint (stranger check): " + str(reply))
    check(not mic_errors, "server mode: no page errors " + "; ".join(mic_errors))

    # Unclear to a stranger: with the hint it's "Card, please.", without it only "Car peas."
    page = mic_browser.new_page(viewport={"width": 390, "height": 844})
    page.add_init_script(NO_MIC)
    page.route("**/talk/hear*", lambda route: route.fulfill(
        status=200, content_type="application/json", body='{"text": "Card, please.", "plain": "Car peas."}'))
    page.goto(APP + ("/?talk=" + TALK if TALK else "/"))
    page.wait_for_timeout(500)
    page.click(".lesson[data-i='1']")
    page.click("#go")
    for _ in range(5):
        page.click("#next")  # to "Will that be card or cash?"
    page.click("#answer")
    page.wait_for_selector(".clarity", timeout=30000)
    clarity = page.text_content(".clarity")
    check("card" in clarity and "please" in clarity and page.is_visible("#feedback.good"),
          "stranger check: right answer still counts, unclear words shown: " + clarity)
    page.screenshot(path=f"{OUT}/12-unclear.png", full_page=True)

    if AI_UP:
        # ...and in the AI conversation: one trip (record -> text -> reply), timed.
        page = mic_browser.new_page(viewport={"width": 390, "height": 844})
        page.add_init_script(NO_MIC)
        page.goto(APP + ("/?talk=" + TALK if TALK else "/"))
        page.wait_for_timeout(500)
        page.click(".lesson[data-i='1']")
        page.click("#go")
        for _ in range(9):
            page.click("#next")
        page.click("#talk")
        page.wait_for_function("document.getElementById('now').textContent.includes('轮到你')", timeout=180000)
        started = page.evaluate("performance.now()")
        page.click("#answer")
        page.wait_for_selector("#log li.me", timeout=60000)
        page.wait_for_function("document.getElementById('now').textContent.includes('轮到你')", timeout=60000)
        seconds = (page.evaluate("performance.now()") - started) / 1000
        me = page.text_content("#log li.me")
        check("good" in me.lower(), f"server mode AI talk: recorded answer '{me}' got a reply, {seconds:.1f}s from tap (incl. ~1.5s of audio + 0.9s pause)")
        page.screenshot(path=f"{OUT}/11-server-talk.png", full_page=True)
    else:
        print("SKIP server-mode AI talk (AI resting)")

    mic_browser.close()

    # 6. Desktop size layout
    page = browser.new_page(viewport={"width": 1280, "height": 800})
    page.add_init_script(FAKE_SPEECH)
    page.goto(APP + "/")
    page.screenshot(path=f"{OUT}/8-desktop-home.png")
    browser.close()

print("\nALL PASSED" if not failures else f"\n{len(failures)} FAILED")
sys.exit(1 if failures else 0)
