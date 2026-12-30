"""Headless browser check of the whole app, with a fake microphone.

Needs: the app served at APP (default http://127.0.0.1:8080) and, for the AI part, the talk
server at TALK (default http://127.0.0.1:8090). Run: .venv/bin/python tests/e2e.py [screenshot dir]
"""
import json
import os
import sys
import urllib.request

from playwright.sync_api import sync_playwright

APP = os.environ.get("APP", "http://127.0.0.1:8080")
TALK = os.environ.get("TALK", "http://127.0.0.1:8090")  # empty: the app is served by the talk server itself
OUT = sys.argv[1] if len(sys.argv) > 1 else "."
START = APP + ("/?talk=" + TALK if TALK else "/")
HERE = os.path.dirname(os.path.abspath(__file__))

# Fake speech: recognition "hears" whatever the test queued in window.__answers (an "error:..." entry
# fails instead); synthesis finishes instantly (headless browsers have no voices) and is written down.
FAKE_VOICE = """
window.__voice = []; // every line spoken: [text, speed, language]
speechSynthesis.speak = (u) => { window.__voice.push([u.text, Math.round(u.rate * 100) / 100, u.lang]); setTimeout(() => u.onend && u.onend(), 20); };
speechSynthesis.cancel = () => {};
"""
FAKE_SPEECH = FAKE_VOICE + """
window.__answers = [];
class FakeRecognition {
  start() {
    setTimeout(() => {
      const text = window.__answers.shift() || "";
      if (text.startsWith("error:")) return this.onerror({ error: text.slice(6) });
      this.onstart && this.onstart();
      setTimeout(() => {
        if (text) {
          const result = [{ transcript: text }];
          result.isFinal = true;
          this.onresult({ resultIndex: 0, results: [result] });
        }
        this.onend();
      }, 80);
    }, 20);
  }
  stop() {}
}
window.SpeechRecognition = FakeRecognition;
window.webkitSpeechRecognition = FakeRecognition;
"""
NO_RECOGNITION = "delete window.SpeechRecognition; delete window.webkitSpeechRecognition;" + FAKE_VOICE
NO_VOICE = "delete window.MediaRecorder;" + NO_RECOGNITION  # can neither recognise nor record

IN_VIEW = """(selector) => { const e = document.querySelector(selector); if (!e) return false;
    const box = e.getBoundingClientRect(); return box.top >= 0 && box.bottom <= innerHeight; }"""

failures = []

# Is the AI (model PC) up right now? It's off in its Gaming mode; then real-AI checks are skipped.
with urllib.request.urlopen((TALK or APP) + "/talk/status", timeout=10) as r:
    AI_UP = json.load(r)["ai"]
print("AI computer:", "up" if AI_UP else "resting (real-AI checks skipped)")


def check(ok, what):
    print(("PASS " if ok else "FAIL ") + what)
    if not ok:
        failures.append(what)


def new_page(browser, w=390, h=664, script=FAKE_SPEECH, path=START):
    page = browser.new_page(viewport={"width": w, "height": h}, reduced_motion="reduce")
    page.page_errors = []
    page.on("pageerror", lambda e: page.page_errors.append(str(e)))
    page.add_init_script(script)
    page.goto(path)
    page.wait_for_timeout(300)  # let the app find the talk server
    return page


def open_step(page, lesson, step):
    if not page.query_selector(".lesson"):
        page.click("#home")
    page.click(f".lesson[data-i='{lesson}']")
    page.click(f".path-step[data-i='{step}']")


def my_turn(page, timeout=10000):
    page.wait_for_selector("#steps li.step-now[data-step='2']", timeout=timeout)


def say(page, text):
    page.evaluate("t => window.__answers.push(t)", text)
    page.click("#answer")


def answer(page, text):
    say(page, text)
    page.wait_for_selector(".answer-review", timeout=9000)
    return page.text_content(".answer-review")


with sync_playwright() as p:
    browser = p.chromium.launch()

    # 1. Unit tests page
    page = browser.new_page()
    page.goto(APP + "/tests.html")
    page.wait_for_function("/passed|failed/.test(document.getElementById('summary').textContent)")
    summary = page.text_content("#summary")
    check("failed" not in summary, "tests.html: " + summary)

    # 2. Someone who knows no English opens the app: one tap to start, and help on every page
    page = new_page(browser)
    check(page.evaluate(IN_VIEW, "#continue") and "从这里开始" in page.text_content("#continue"), "home: the start button is on the first screen: " + page.text_content("#continue b"))
    page.screenshot(path=f"{OUT}/01-home.png")
    page.click("#help")
    check(page.is_visible(".sheet") and "从该学的地方开始" in page.text_content(".sheet"), "home: help explains the page")
    page.click(".sheet button >> text=念给我听")
    check(page.evaluate("window.__voice.at(-1)[2]") == "zh-CN", "help can be read aloud in Chinese")
    page.screenshot(path=f"{OUT}/02-help.png")
    page.click(".sheet button >> text=急用句子")
    page.click(".book button >> text=洗手间在哪里")
    check(page.text_content(".big-en") == "Where is the bathroom?" and page.evaluate("window.__voice.at(-1)[0]") == "Where is the bathroom?", "phrase book: tap the Chinese, the phone says it in English, in big letters")
    page.screenshot(path=f"{OUT}/03-show-card.png")
    page.click("#back")
    page.click("#home")
    page.click("#continue")
    check(page.is_visible(".phrase") and page.text_content(".count") == "1 / 5", "one tap from home into the first step")
    page.click("#help")
    check("跟着说" in page.text_content(".sheet"), "drill: help explains this screen")
    page.click(".sheet-close")
    page.click("#next")
    page.click("#bubble .w >> text=go")
    check("带走" in page.text_content(".sheet-zh") and "在这里吃，还是带走？" in page.text_content(".sheet"), "tap a word: its meaning, and the whole sentence in Chinese")
    page.screenshot(path=f"{OUT}/04-word.png")
    page.click(".sheet-close")
    check(not page.page_errors, "no page errors " + "; ".join(page.page_errors))

    # 3. Every step of every lesson, on two phone sizes and a tablet. Each screen: what to do, what to say and the
    #    mic are visible without scrolling; the line has its Chinese; saying what's on the screen is right.
    def walk(page, name, lesson):
        """Goes through all steps of a lesson. Returns what was wrong."""
        problems, screens = [], 0
        steps = page.locator(".path-step[data-i]").count()
        page.click(".path-step[data-i='0']")
        for step in range(steps):
            total = int(page.text_content(".count").split("/")[1])
            free = page.query_selector("#hint") is not None or (step == steps - 1)
            for n in range(total):
                my_turn(page)
                screens += 1
                where = f"{lesson}/{step + 1} screen {n + 1}"
                see = lambda *parts: problems.extend(f"{where}: {part} not on screen" for part in parts if not page.evaluate(IN_VIEW, part))
                if page.query_selector("#tiles"):  # listen: tap the right arrow
                    line = page.evaluate("window.__voice.at(-1)[0]").lower()
                    right = "straight-left" if "then turn left" in line else "left" if "left" in line else "right" if "right" in line else "straight"
                    see("#now", "#tiles")
                    page.click(f".tile[data-sign='{right}']")
                    see("#now", "#bubble", "#next")
                    if "对了" not in page.text_content("#now"):
                        problems.append(f"{where}: right arrow not accepted for {line}")
                    page.click("#next")
                    continue
                learn = page.query_selector(".phrase") is not None
                if free:
                    see("#now", "#answer", "#hint")
                    page.click("#hint")
                see("#now", "#answer", *([".phrase"] if learn else ["#options"]))
                if not learn and not free and page.query_selector("#bubble .line-en") and not page.text_content("#bubble .line-zh"):
                    problems.append(f"{where}: no Chinese for the line")
                sayings = [page.text_content(".phrase")] if learn else page.locator("#options .en").all_text_contents()
                card = answer(page, sayings[-1])
                label = page.text_content(".answer-review .label")
                if label not in ("说对了！", "说得很自然", "会问，很好") or not page.query_selector("#feedback.good"):
                    problems.append(f"{where}: {sayings[-1]} -> {card}")
                see(".label", ".you-said", "#next")
                page.click("#next")
            if step < steps - 1:
                if not page.query_selector("#learned .hint-row"):
                    problems.append(f"{lesson}/{step + 1}: no summary")
                page.click("#next-step")
        return screens, problems

    for name, w, h, lessons in [("iPhone", 390, 664, range(4)), ("small iPhone", 375, 553, range(4)), ("iPad", 820, 1106, [1])]:
        for lesson in lessons:
            page = new_page(browser, w, h)
            page.click(f".lesson[data-i='{lesson}']")
            title = page.text_content("h1")
            screens, problems = walk(page, name, lesson)
            check(not problems and not page.page_errors, f"{name}: lesson {lesson} ({title}), {screens} screens" + "".join("\n      " + one for one in [*problems, *page.page_errors]))
            check("学完了" in page.text_content(".done h1"), f"{name}: lesson {lesson} finished")
            page.screenshot(path=f"{OUT}/05-done-{lesson}-{w}.png", full_page=True)
            page.click("#home")
            check("✓" in page.text_content(f".lesson[data-i='{lesson}'] .status"), f"{name}: home remembers it")

    # 4. When it doesn't go well
    page = new_page(browser)
    open_step(page, 0, 0)
    my_turn(page)
    card = answer(page, "story")
    check("再试一次" in card and "Sorry?" in card and not page.query_selector("#feedback.good"), "wrong word: try again, with the phrase to copy: " + card)
    page.screenshot(path=f"{OUT}/06-try-again.png")
    answer(page, "story")
    answer(page, "story")
    check("先往下走" in page.text_content("#now") and "primary" in page.get_attribute("#next", "class"), "after three tries, moving on is fine")
    page.click("#answer")
    page.wait_for_function("document.getElementById('now').textContent.includes('没听到声音')", timeout=9000)
    check(True, "nothing heard: says so")
    page.click("#next")
    my_turn(page)
    card = answer(page, "sorry")
    page.wait_for_timeout(100)
    check("对方慢慢地再说一遍" in card and page.evaluate("window.__voice.at(-1)")[1] == 0.6, "after 'Sorry?' the other person says it again, slowly")
    page.click("#next")
    my_turn(page)
    card = answer(page, "speak slowly")
    check("对方听得懂" in card and "Please" in card, "understood but not complete: " + card)
    page.click("#next")
    my_turn(page)
    say(page, "error:not-allowed")
    page.wait_for_selector("#feedback .warn")
    check("麦克风没有被允许" in page.text_content("#feedback") and page.evaluate(IN_VIEW, "#feedback .warn"), "mic refused: says how to allow it")
    page.click("#feedback >> text=不用话筒，自己说")
    check("跟这句比一比" in page.text_content("#feedback"), "...and practising goes on without it")
    open_step(page, 1, 2)
    page.click("#next")
    page.click("#next")
    my_turn(page)
    card = answer(page, "turn right")
    check("意思不对" in card and "往右转" in card and "Turn left." in card, "said the wrong direction: told what it means: " + card)
    page.screenshot(path=f"{OUT}/07-wrong-way.png")
    open_step(page, 1, 1)
    for _ in range(3):
        page.click("#next")
    my_turn(page)
    page.click(".tile[data-sign='right']")
    check("不是这个" in page.text_content("#now") and page.is_visible(".tile.wrong"), "wrong arrow: listen again, try again")
    check(not page.page_errors, "no page errors " + "; ".join(page.page_errors))

    # 4b. On your own: Chinese only when asked for; answers the lesson doesn't know go to the AI, with a fallback
    for body, status, want in [('{"verdict": "great", "better": "", "zh": "", "why": "告诉对方你想喝茶。"}', 200, "告诉对方你想喝茶"),
                               ('{"error": "model unavailable"}', 503, "我不确定对方能不能听懂")]:
        page = new_page(browser)
        page.route("**/talk/review", lambda route, _r=None, b=body, c=status: route.fulfill(status=c, content_type="application/json", body=b))
        open_step(page, 0, 4)
        my_turn(page)
        check(not page.query_selector("#bubble .line-zh"), "on your own: no Chinese at first")
        page.click("#meaning")
        check(page.query_selector("#bubble .line-zh") is not None, "看中文意思 shows it: " + page.text_content("#bubble"))
        card = answer(page, "I like green tea")
        check(want in card and "I like green tea" in card, f"unknown answer, AI {'up' if status == 200 else 'away'}: " + card)

    # 5. The whole checkout conversation: the actual words are judged, then a review and the AI
    page = new_page(browser)
    open_step(page, 3, 5)
    answers = ["good thanks", "yes", "no have card", "no", "okay", "card please", "okay", "yes please", "thank you you too"]
    expected = {2: ("可以说得更好", "no have card", "No, I don't."), 3: ("可以说得更好", "No, thank you."), 5: ("说得很自然", "card please")}
    my_turn(page)
    card = answer(page, "card please")
    check("没有回答到对方" in card and not page.query_selector("#feedback.good"), "answer that doesn't fit is not called good")
    for i, text in enumerate(answers):
        card = answer(page, text)
        page.wait_for_selector("#feedback.good", timeout=9000)
        if i in expected:
            check(all(part in card for part in expected[i]), "feedback on the actual words: " + card)
        page.click("#next")
    review = page.text_content(".review")
    check("7 句说得很好" in review and "2 句对方听得懂" in review and page.locator(".review .answer-review").count() == 9, "done screen reviews all 9 answers")
    page.wait_for_function("document.getElementById('talk')?.dataset.ready", timeout=10000)
    status = page.text_content("#ai-status")
    check(status == "AI 准备好了！" if AI_UP else "休息" in status, "done screen: AI status matches reality: " + status)
    page.screenshot(path=f"{OUT}/08-checkout-done.png", full_page=True)

    def talk_to_ai(page, answers):
        page.wait_for_selector("#answer:not([disabled])", timeout=180000)
        for n, text in enumerate(answers, 1):
            say(page, text)
            page.wait_for_function("() => !document.querySelector('#answer').disabled || !document.querySelector('#finish').hidden", timeout=180000)
            if n == 2:
                page.click("#meaning")
                page.screenshot(path=f"{OUT}/09-talk.png")
            if page.is_visible("#finish"):
                return n
        return 0

    if AI_UP:
        page.click("#talk")
        turns = talk_to_ai(page, ["good thanks and you", "sorry?", "yes I did", "no I don't", "no thank you", "okay", "card please",
                                  "okay", "yes please", "thank you you too", "bye", "thank you", "bye", "bye"])
        print("\n".join(page.eval_on_selector_all("#log li", "items => items.reverse().map(li => (li.className === 'me' ? 'ME:  ' : 'AI:  ') + li.textContent)")))
        check(turns > 0, f"AI conversation reached goodbye in {turns} turns")
        page.click("#finish")
        page.wait_for_selector(".tip-card", timeout=180000)
        print("FEEDBACK:", page.text_content(".tip-card"))
        page.screenshot(path=f"{OUT}/10-talk-review.png", full_page=True)
        page.click("#home")
        page.click(".lesson[data-i='3']")
        page.click("#ai")
        page.wait_for_selector("#answer:not([disabled])", timeout=180000)
        check(True, "the AI conversation can also be opened from the lesson's page")
    else:
        print("SKIP AI conversation (AI resting)")
    check(not page.page_errors, "no page errors " + "; ".join(page.page_errors))

    # 5b. AI computer off (Gaming mode): explained, no conversation starts, "check again" works
    page = new_page(browser)
    page.route("**/talk/status", lambda route: route.fulfill(status=200, content_type="application/json", body='{"ai": false}'))
    page.click(".lesson[data-i='3']")
    page.click("#ai")
    page.wait_for_function("document.getElementById('ai-line').textContent.includes('休息')", timeout=10000)
    check(True, "AI off: the lesson's page says so")
    page.click(".path-step[data-i='5']")
    for _ in range(9):
        page.click("#next")
    page.wait_for_function("document.getElementById('talk').dataset.ready === 'no'", timeout=10000)
    check("休息" in page.text_content("#ai-status"), "AI off: explained on the done screen")
    page.unroute("**/talk/status")
    page.click("#talk")  # check again: now the real server answers
    page.wait_for_function("document.getElementById('talk').dataset.ready === '" + ("yes" if AI_UP else "no") + "'", timeout=10000)
    check(page.query_selector("#stranger") is None, "AI off: 'check again' didn't open a conversation by itself")

    # 6. A browser that can neither recognise nor record: say it, compare, go on; the AI talk uses phrase buttons
    page = new_page(browser, script=NO_VOICE)
    for lesson, step in [(0, 0), (1, 2), (3, 5)]:
        open_step(page, lesson, step)
        while page.query_selector("#answer"):
            page.click("#answer")
            if "跟这句比一比" not in page.text_content("#feedback") or not page.query_selector("#feedback.good"):
                check(False, f"no mic, lesson {lesson} step {step}: {page.text_content('#feedback')}")
            page.click("#next")
        check("完" in page.text_content(".done h1"), f"no mic: lesson {lesson} step {step + 1} can be finished")
        page.click("#home")
    if AI_UP:
        page.click(".lesson[data-i='3']")
        page.click("#ai")
        my_turn(page, 180000)
        page.click(".chip >> text=Good, thanks!")
        page.wait_for_selector("#log li.me", timeout=180000)
        check(page.text_content("#log li.me") == "Good, thanks!", "no mic: AI talk by tapping a phrase")
    check(not page.page_errors, "no page errors " + "; ".join(page.page_errors))

    # 7. Mic test page
    page = new_page(browser)
    page.click("#miccheck")
    check(page.locator(".checks li").count() == 3, "mic test shows its 3 first checks")

    # 8. Recording + server speech-to-text (Whisper), as on iPhone/iPad: no browser recognition,
    #    a fake microphone that plays an accented recording of "Good, thanks!".
    mic_browser = p.chromium.launch(args=[
        "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream",
        f"--use-file-for-fake-audio-capture={os.path.join(HERE, 'good_zh.wav')}%noloop",
        "--autoplay-policy=no-user-gesture-required",
    ])
    page = new_page(mic_browser, script=NO_RECOGNITION)
    hear_replies = []
    page.on("response", lambda r: "/talk/hear" in r.url and hear_replies.append(r))
    open_step(page, 3, 5)
    my_turn(page)
    page.click("#answer")
    page.wait_for_selector("#feedback .you-said", timeout=30000)
    heard = page.text_content("#feedback .you-said")
    check("good" in heard.lower() and page.is_visible("#feedback.good"), "server mode: recorded answer understood: " + heard)
    reply = hear_replies[-1].json() if hear_replies else {}
    check("plain" in reply, "server mode: answer also heard without hint (stranger check): " + str(reply))
    check(not page.page_errors, "server mode: no page errors " + "; ".join(page.page_errors))

    # Unclear to a stranger: with the hint it's "Please speak slowly.", without it "Please speak sloppy."
    page = new_page(mic_browser, script=NO_RECOGNITION)
    page.route("**/talk/hear*", lambda route: route.fulfill(
        status=200, content_type="application/json", body='{"text": "Please speak slowly.", "plain": "Please speak sloppy."}'))
    open_step(page, 0, 0)
    page.click("#next")
    page.click("#next")
    my_turn(page)
    page.click("#answer")
    page.wait_for_selector(".clarity", timeout=30000)
    clarity = page.text_content(".clarity")
    check("slowly" in clarity and "speak" not in clarity.replace("slowly", "", 1).split("慢慢听")[0] and page.is_visible("#feedback.good"), "stranger check: right answer still counts, the unclear piece is shown: " + clarity)
    page.screenshot(path=f"{OUT}/11-unclear.png")

    if AI_UP:  # ...and in the AI conversation: one trip (record -> text -> reply), timed
        page = new_page(mic_browser, script=NO_RECOGNITION)
        page.click(".lesson[data-i='3']")
        page.click("#ai")
        my_turn(page, 180000)
        started = page.evaluate("performance.now()")
        page.click("#answer")
        page.wait_for_selector("#log li.me", timeout=60000)
        page.wait_for_function("document.getElementById('now').textContent.includes('轮到你')", timeout=60000)
        seconds = (page.evaluate("performance.now()") - started) / 1000
        me = page.text_content("#log li.me")
        check("good" in me.lower(), f"server mode AI talk: recorded answer '{me}' got a reply, {seconds:.1f}s from tap (incl. ~1.5s of audio + 0.9s pause)")
    else:
        print("SKIP server-mode AI talk (AI resting)")
    mic_browser.close()

    # 9. Desktop size layout
    page = new_page(browser, 1280, 800)
    page.screenshot(path=f"{OUT}/12-desktop-home.png")
    browser.close()

print("\nALL PASSED" if not failures else f"\n{len(failures)} FAILED")
sys.exit(1 if failures else 0)
