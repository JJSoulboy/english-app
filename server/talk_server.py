"""Small server between the public app and a private LLM: the "real conversation" at the end of a lesson.

Why a server at all: the model has no password and must never be reachable from a public page.
This program is the only thing the page talks to, and it only lets the model play one role:
  - it writes the model's instructions itself; the page only sends the learner's words,
  - each conversation lives here (the page can't rewrite what the model said),
  - inputs, replies, turns and conversations per day are all capped.
Nothing the learner says is logged or kept: conversations are in memory and expire after an hour.

It also turns recorded answers into text (/talk/hear) with Whisper, for browsers whose own speech
recognition doesn't work (e.g. Safari on iPhone/iPad). Audio stays in memory and is dropped right after.

Standard library only, except Whisper (faster-whisper, see requirements.txt), which is loaded only
when /talk/hear is used. Settings come from environment variables (see Config).
"""

import io
import json
import mimetypes
import os
import re
import secrets
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


class Config:
    llm_url = os.environ.get("LLM_URL", "http://127.0.0.1:11434/v1")  # OpenAI-compatible base URL
    llm_model = os.environ.get("LLM_MODEL", "qwen3.6:35b-a3b")
    host = os.environ.get("HOST", "127.0.0.1")
    port = int(os.environ.get("PORT", "8090"))
    allowed_origins = os.environ.get(
        "ALLOWED_ORIGINS", "https://jjsoulboy.github.io,http://127.0.0.1:8080,http://localhost:8080"
    ).split(",")
    max_said_chars = 160         # one spoken answer; longer input is refused, not sent to the model
    max_answers = 14             # then the other person wraps up. Asking for help doesn't count...
    max_turns = 24               # ...but there's a limit to that too
    max_reply_tokens = 120       # one short sentence + its translation
    max_conversations_per_day = 60
    whisper_model = os.environ.get("WHISPER_MODEL", "base.en")  # ~1 s per answer on 2 CPU cores
    # Optional faster speech-to-text on another machine (GPU), same API as /talk/hear: POST audio,
    # ?hint=..., answers {"text": ...}. If it's off or slow, the local model is used instead.
    whisper_url = os.environ.get("WHISPER_URL", "")
    whisper_url_timeout_s = 3
    max_audio_bytes = 2_000_000   # one short spoken answer is ~50-200 KB
    max_hint_chars = 400
    max_hears_per_day = 1500
    max_defines_per_day = 400
    max_reviews_per_day = 400
    conversation_ttl_s = 3600
    # Optional: also serve the app itself from this folder, so app and AI share one address
    # (behind a login, the login cookie then works in every browser). Empty = API only.
    static_dir = os.environ.get("STATIC_DIR", "")


# Only these app files are served; never the server code, tests or dotfiles.
STATIC_FILES = re.compile(r"^/(index\.html|tests\.html|(css|js)/[a-z0-9_.-]+\.(css|js))$")

# Code files are served under /v/<version>/..., and the page asks for that address. A new version
# gets a new address, so no browser or Cloudflare copy of old code can ever be used by mistake.
VERSIONED = re.compile(r"^/v/[0-9a-f]{1,16}(/(css|js)/.*)$")


def app_version():
    """Changes whenever any code file changes: newest modification time of css/ and js/."""
    root = Config.static_dir
    times = [os.path.getmtime(os.path.join(root, d, f)) for d in ("css", "js") for f in os.listdir(os.path.join(root, d))]
    return format(int(max(times) * 1000), "x")[-12:]


def page_html(full):
    """index.html with its code addresses pointing at the current version."""
    with open(full, encoding="utf-8") as f:
        html = f.read()
    version = app_version()
    return html.replace('href="css/', f'href="v/{version}/css/').replace('src="js/', f'src="v/{version}/js/')


def static_path(url_path):
    """URL path -> file path inside static_dir, or None if it isn't an app file."""
    path = url_path.split("?", 1)[0].split("#", 1)[0]
    if path == "/":
        path = "/index.html"
    versioned = VERSIONED.match(path)
    if versioned:
        path = versioned.group(1)
    if not Config.static_dir or not STATIC_FILES.match(path):
        return None
    root = os.path.realpath(Config.static_dir)
    full = os.path.realpath(os.path.join(root, path.lstrip("/")))
    if not full.startswith(root + os.sep) or not os.path.isfile(full):
        return None
    return full


# What the model plays in each scene. Only these exist; the page picks one by name.
SCENES = {
    "checkout": {
        "role": "a friendly cashier at a US supermarket checkout",
        # The conversation, step by step: what to do, a natural line for it, and good Chinese for that line.
        "flow": [
            ("greet the customer and ask how they are", "Hi there! How are you today?", "您好！今天怎么样？"),
            ("ask if they found everything", "Did you find everything okay?", "您要的东西都找到了吗？"),
            ("ask about a rewards card", "Do you have a rewards card with us?", "您有我们店的会员卡吗？"),
            ("ask if they need a bag", "Do you need a bag today?", "今天需要袋子吗？"),
            ("tell them the total (make up a realistic amount)", "Your total is $18.50.", "一共 18.50 美元。"),
            ("ask how they want to pay", "Will that be card or cash?", "您刷卡还是付现金？"),
            ("tell them how to pay (it must match what they chose)", "You can tap your card right here.", "请在这里刷卡。"),
            ("ask if they want the receipt", "Would you like your receipt?", "您要小票吗？"),
            ("say goodbye", "Thank you! Have a great day!", "谢谢！祝您今天愉快！"),
        ],
        "opening": "(The customer walks up to your register with a few groceries. Start the conversation.)",
        # Good beginner answers, with their Chinese: the review afterwards takes its suggestions from these.
        "answers": {
            "How are you?": [("Good, thanks!", "挺好的，谢谢！"), ("Good, thanks. And you?", "挺好的，谢谢。你呢？")],
            "Did you find everything?": [("Yes, I did.", "是的，都找到了。"), ("No, I didn't.", "没有，没找到。")],
            "Do you have a rewards card?": [("No, I don't.", "不，我没有。"), ("Yes, I do.", "是的，我有。")],
            "Do you need a bag?": [("Yes, please.", "要，谢谢。"), ("No, thank you.", "不用了，谢谢。")],
            "Your total is ...": [("Okay.", "好的。"), ("One moment, please.", "请等一下。")],
            "Card or cash?": [("Card, please.", "刷卡，谢谢。"), ("Cash, please.", "付现金，谢谢。")],
            "Tap your card / Here is your receipt": [("Okay.", "好的。"), ("Thank you.", "谢谢。")],
            "Would you like your receipt?": [("Yes, please.", "要，谢谢。"), ("No, thank you.", "不用了，谢谢。")],
            "Have a great day!": [("Thank you, you too!", "谢谢，你也是！"), ("Thank you. Bye!", "谢谢，再见！")],
        },
    },
}


def system_prompt(scene):
    s = SCENES[scene]
    steps = "\n".join(f'{n}. {what}. Example: {json.dumps({"en": en, "zh": zh}, ensure_ascii=False)}' for n, (what, en, zh) in enumerate(s["flow"], 1))
    return f"""You are {s["role"]}. You are talking out loud with a customer who is a beginner English learner (their first language is Chinese).
The customer's words come from speech recognition, so they may be misheard or incomplete.

Go through the conversation in this order, one step per turn:
{steps}

Rules:
- Say ONE short, natural sentence at a time (under 12 words), like the examples. Vary the wording a little, but ask only
  what the step says, nothing else.
- Every turn ends with that step's question or request, also after a reaction: "I'm great, thanks! Did you find everything okay?".
- If the customer didn't understand, stay on the same step and ask it again as a complete, simpler question:
  "Do you need a bag today?" -> "A bag? Do you want a bag?". Never just one word.
- If their answer doesn't fit your question, kindly ask the same question again in simpler words.
- If you can't tell what they meant, make a friendly guess and go on.
- If they ask you something, answer it in one short sentence, then go on with the step.
- Be warm. Never comment on their English or on a wrong answer.
- Never write Chinese in "en".
- "zh" is the complete translation of "en": every part of it and nothing more, in natural spoken Chinese, the way a
  polite cashier in China would say it (您, 小票 for receipt, 会员卡 for rewards card).

Answer only with JSON: {{"en": "what you say", "zh": "simplified Chinese translation of en", "end": false}}
Set "end" to true only in your final goodbye turn."""


# The learner asks for help instead of answering. That's what the lessons teach, so it must always work:
# the model is told what to do this turn, instead of hoping it remembers the rule above.
AGAIN = "Then ask your last question again as a complete, simpler sentence. Stay on this step, don't end."
ASKED_FOR_HELP = [
    (r"speak chinese", 'They asked if you speak Chinese. You don\'t. Say "Sorry, I don\'t." ' + AGAIN),
    (r"write (it|that) down", 'They asked you to write it down. Say "Sure, here you go." ' + AGAIN),
    (r"\b(moment|minute|second)\b", 'They need a moment. Say "Sure, take your time." ' + AGAIN),
    (r"help me", 'They need help. Say "Of course!" ' + AGAIN),
    (r"^(sorry|what|pardon|huh|again)\W*$|\bslow|(n't|not|no) understand|(that|it) again|repeat",
     "They didn't understand your last line. Say it again as a complete, simpler sentence. Stay on this step, don't end."),
]


def help_note(said):
    """What the model should do now if the learner asked for help, else ""."""
    return next((note for pattern, note in ASKED_FOR_HELP if re.search(pattern, said, re.I)), "")


FEEDBACK_PROMPT = """You are a kind, honest English teacher for a Chinese-speaking beginner (about A1 level).
Below is a practice conversation, turn by turn: what the other person said, then what the learner answered
(from speech recognition: ignore case and punctuation; you can't hear them, so never mention pronunciation).

Pick:
- "good": the 1-2 best answers. Only correct ones that fit what the other person said.
- "fixes": up to 3 answers that really need it, most important first:
  1. it doesn't fit what the other person said ("yes" to "How are you?", "okay" to "Card or cash?"),
  2. broken English ("I good", "no have card", "yes receipt", "I pay card").
  Short correct answers are FINE, never fix them: "good thanks", "yes", "no", "card", "card please", "okay", "bye".
  No answer that needs it? Then "fixes" is empty.
For each one:
- "turn": its number.
- "why": one short sentence, under 30 characters, in simple, warm simplified Chinese for someone who knows no grammar.
  For fixes: what the other person wanted to know (in Chinese), then what to say. No turn numbers, no words like
  语法, 问句, 短语, 主语, 省略, 中式英语.
- "better" and "zh" (fixes only): one of the good answers below that fits THAT turn, with its Chinese. Keep what the
  learner meant: if they said no, it also says no. Only if none fits: another correct sentence of at most 8 words,
  with its natural Chinese translation.

Good answers in this conversation:
{answers}

Example:
{"good": [{"turn": 4, "why": "又清楚又有礼貌。"}],
 "fixes": [{"turn": 1, "better": "Good, thanks!", "zh": "挺好的，谢谢！", "why": "对方问你好不好，先说自己很好，再说谢谢。"},
           {"turn": 3, "better": "No, I don't.", "zh": "不，我没有。", "why": "对方问你有没有会员卡，没有就这样说。"}]}

Answer only with JSON in that format."""


DEFINE_PROMPT = """You explain English words to a Chinese-speaking beginner.
Give the meaning of the word as it is used in the sentence, in simplified Chinese, at most 12 characters.
If it's part of a common phrase in that sentence, you may add the phrase meaning in brackets.
Answer only with JSON: {"zh": "..."}"""


REVIEW_PROMPT = """You are a kind, honest English teacher for a Chinese-speaking beginner (A1).
Someone said a line to the learner; the learner answered out loud (from speech recognition: ignore case and punctuation).
Judge ONLY this one answer:
- "great": correct English that a real person could say as a reply here. It does NOT need Yes/No: indirect, longer or
  unusual replies are great too. If the English is correct and it makes sense as a reply, it IS "great".
- "better": it makes sense as a reply, but the GRAMMAR is broken or it sounds rude.
- "off": it has nothing to do with what was said.
Fields:
- "better": "" for "great". Otherwise ONE correct natural sentence, at most 8 words. For "better", keep the learner's own
  meaning and words, only corrected. No invented details.
- "zh": ONLY the Chinese translation of "better" ("" for "great"). Never an explanation.
- "why": simple, warm simplified Chinese, under 35 characters. For "great": what the answer told the other person.
  Otherwise: the one thing to change. No grammar terms like 助动词 or 主语.

Examples:
{"line": "Do you need a bag?", "answer": "I brought my own"}
{"verdict": "great", "better": "", "zh": "", "why": "告诉对方你自己带了袋子，他就明白不用给了。"}
{"line": "Do you want a receipt?", "answer": "give me receipt"}
{"verdict": "better", "better": "Can I have the receipt, please?", "zh": "请给我小票，好吗？", "why": "give me 听起来像命令，用 Can I have 更礼貌。"}
{"line": "Is this your car?", "answer": "this not my car"}
{"verdict": "better", "better": "No, this is not my car.", "zh": "不，这不是我的车。", "why": "this 后面要加 is。"}
{"line": "Where are you from?", "answer": "I am from China"}
{"verdict": "great", "better": "", "zh": "", "why": "清楚地告诉了对方你从哪里来。"}
{"line": "Do you have a reservation?", "answer": "apple"}
{"verdict": "off", "better": "No, I don't.", "zh": "没有。", "why": "对方问有没有预订，apple 是苹果。"}

Answer only with the JSON for the given line and answer."""


def parse_review(text, said):
    """Model output -> {"verdict","better","zh","why"}, or None if it isn't usable (the app then uses its own rules)."""
    match = re.search(r"\{.*\}", text, re.S)
    try:
        data = json.loads(match.group(0)) if match else {}
    except json.JSONDecodeError:
        return None
    clean = lambda value, n: " ".join(str(value or "").split())[:n]
    verdict, better = data.get("verdict"), clean(data.get("better"), 100)
    why = no_turns(clean(data.get("why"), 120))
    if verdict not in ("great", "better", "off") or not re.search(r"[\u4e00-\u9fff]", why):
        return None
    if verdict == "great" or words_key(better) == words_key(said):
        # "Better" that repeats their own sentence means it was fine; "off" that does is a contradiction.
        return None if verdict == "off" else {"verdict": "great", "better": "", "zh": "", "why": why}
    if not better or re.search(r"[*\[\]()\u4e00-\u9fff]", better) or len(better.split()) > 10:
        return None
    zh = clean(data.get("zh"), 60)
    if not re.search(r"[\u4e00-\u9fff]", zh):  # a sentence without its Chinese is no help to a beginner
        return None
    return {"verdict": verdict, "better": better, "zh": zh, "why": why}


def parse_reply(text):
    """Model output -> {"en", "zh", "end"}. Tolerates code fences or stray text around the JSON."""
    match = re.search(r"\{.*\}", text, re.S)
    try:
        data = json.loads(match.group(0)) if match else {}
    except json.JSONDecodeError:
        data = {}
    en = str(data.get("en") or "").strip() or text.strip().strip("`").strip()
    return {
        "en": en[:200],
        "zh": str(data.get("zh") or "").strip()[:200],
        "end": bool(data.get("end", False)),
    }


def parse_feedback(text, turns):
    """Model output -> {"summary", "good": [..], "fixes": [{"question","questionZh","you","better","zh","why"}]}.
    turns: {number: {"en", "zh", "said"}}. The model only points at turns and explains; the sentences around that
    are put together here, so what the learner reads always makes sense."""
    match = re.search(r"\{.*\}", text, re.S)
    try:
        data = json.loads(match.group(0)) if match else {}
    except json.JSONDecodeError:
        data = {}
    clean = lambda value, n: no_turns(" ".join(str(value or "").split())[:n])
    picked = lambda key: [one for one in (data.get(key) or []) if isinstance(one, dict) and one.get("turn") in turns]
    chinese = re.compile(r"[\u4e00-\u9fff]")
    fixes = {}
    for fix in picked("fixes"):
        turn, better, zh, why = turns[fix["turn"]], clean(fix.get("better"), 100), clean(fix.get("zh"), 60), clean(fix.get("why"), 120)
        if not better or words_key(better) == words_key(turn["said"]):
            continue  # no actual change
        if re.search(r"[*\[\]()\u4e00-\u9fff]", better) or len(better.split()) > 10 or not chinese.search(zh) or not chinese.search(why):
            continue  # stage directions, too long for a beginner, or no Chinese to understand it by
        fixes.setdefault(fix["turn"], {"question": turn["en"], "questionZh": turn["zh"], "you": turn["said"], "better": better, "zh": zh, "why": why})
    fixes = dict(list(fixes.items())[:3])
    good = {}  # by answer: the same "okay" isn't praised twice
    for one in picked("good"):
        said, why = turns[one["turn"]]["said"], clean(one.get("why"), 80)
        if one["turn"] not in fixes and why:
            good.setdefault(words_key(said), f"「{said}」{why}")
    good = list(good.values())[:2]
    summary = f"有 {len(fixes)} 句可以说得更好。听一听，跟着说一遍。" if fixes else "每一句都说得很好！" if good else ""
    return {"summary": summary, "good": good, "fixes": list(fixes.values())}


def no_turns(text):
    """Drop turn numbers the model sometimes writes anyway ("Turn 7 ", "在第3轮，"): the learner never sees numbers."""
    text = re.sub(r"\b[Tt]urns? \d+(\s*(,|and|和|、)\s*\d+)*\s*[:：,，]?\s*", "", text)
    text = re.sub(r"在?第\s*\d+\s*(轮|回合|句)(\s*(和|、|,|，)\s*第?\s*\d+\s*(轮|回合|句)?)*\s*[:：,，]?\s*", "", text)
    return text.strip()


def words_key(text):
    """Compare sentences ignoring case and punctuation: "No, thank you." == "no thank you"."""
    return " ".join(re.findall(r"[a-z0-9']+", str(text).lower()))


def call_llm(messages, max_tokens, temperature=0.8):
    """One chat completion from the OpenAI-compatible endpoint. Thinking off for fast replies."""
    body = {
        "model": Config.llm_model,
        "messages": messages,
        "reasoning_effort": "none",
        "max_tokens": max_tokens,
        "temperature": temperature,
        "response_format": {"type": "json_object"},
    }
    request = urllib.request.Request(
        Config.llm_url.rstrip("/") + "/chat/completions",
        data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json"},
    )
    with urllib.request.urlopen(request, timeout=180) as response:  # cold model load can take a minute
        data = json.loads(response.read().decode("utf-8"))
    return data["choices"][0]["message"]["content"]


_whisper = None
_whisper_lock = threading.Lock()


def remote_transcribe(audio, hint):
    request = urllib.request.Request(
        Config.whisper_url.rstrip("/") + "/transcribe?hint=" + urllib.parse.quote(hint),
        data=audio,
        headers={"Content-Type": "application/octet-stream"},
    )
    with urllib.request.urlopen(request, timeout=Config.whisper_url_timeout_s) as response:
        return str(json.loads(response.read().decode("utf-8")).get("text", "")).strip()


def reachable(url):
    try:
        with urllib.request.urlopen(url, timeout=2) as response:
            return response.status == 200
    except Exception:
        return False


def in_background(work):
    threading.Thread(target=work, daemon=True).start()


class ServiceStatus:
    """Is a service on the GPU machine up? In its Gaming mode that PC doesn't refuse, it just doesn't
    answer, so finding out costs a whole timeout. A learner's answer must never wait for that:
    it uses the last known state, and a new check runs in the background."""

    def __init__(self, check, clock=time.time, ttl_s=15, background=in_background):
        self.check, self.clock, self.ttl_s, self.background = check, clock, ttl_s, background
        self.checked_at, self.up = None, False
        self.lock = threading.Lock()

    def _old(self):
        return self.checked_at is None or self.clock() - self.checked_at > self.ttl_s

    def available(self):
        """At most ttl_s old. May wait for the check, so only where no answer is waiting."""
        with self.lock:
            if self._old():
                self.up, self.checked_at = self.check(), self.clock()
            return self.up

    def last_known(self):
        """Right away. If it's old, find out in the background for the next time."""
        if self._old():
            self.background(self.available)
        return self.up

    def failed(self):
        """A real request just failed: leave it alone until a check says it's back."""
        self.up, self.checked_at = False, self.clock()


AI_STATUS = ServiceStatus(lambda: reachable(Config.llm_url.rstrip("/") + "/models"))
WHISPER_STATUS = ServiceStatus(lambda: reachable(Config.whisper_url.rstrip("/") + "/health"))


def transcribe(audio, hint=""):
    """Recorded answer -> text: on the GPU machine if it's configured and up, else here."""
    if Config.whisper_url and audio and WHISPER_STATUS.last_known():
        try:
            return remote_transcribe(audio, hint)
        except Exception as error:  # it just went away: fall back, don't fail the learner
            WHISPER_STATUS.failed()
            print("remote whisper failed, using the local one:", type(error).__name__, flush=True)
    return local_transcribe(audio, hint)


def local_transcribe(audio, hint=""):
    """Recorded answer (webm/mp4/...) -> text. One at a time: the server has only 2 CPU cores."""
    global _whisper
    with _whisper_lock:
        if _whisper is None:
            from faster_whisper import WhisperModel  # only needed here
            _whisper = WhisperModel(Config.whisper_model, device="cpu", compute_type="int8")
        segments, _ = _whisper.transcribe(
            io.BytesIO(audio),
            language="en",
            beam_size=5,
            vad_filter=True,                  # skip silence: Whisper tends to invent "Thank you." on silence
            initial_prompt=hint or None,      # the lesson's phrases: helps with a beginner's accent
            condition_on_previous_text=False,
            without_timestamps=True,
        )
        return " ".join(s.text.strip() for s in segments if s.no_speech_prob < 0.6).strip()


def model_loaded():
    """Is the model in its PC's memory? It's dropped after 30 idle minutes, and loading it takes 20-70 s.
    A server without Ollama's /api/ps (say, a cloud model) is always ready."""
    try:
        with urllib.request.urlopen(re.sub(r"/v1/?$", "", Config.llm_url) + "/api/ps", timeout=2) as response:
            running = json.loads(response.read().decode("utf-8")).get("models") or []
    except urllib.error.HTTPError:
        return True
    except Exception:
        return False
    return any(Config.llm_model in (one.get("name"), one.get("model")) for one in running)


def load_model():
    """The smallest request there is: makes the PC load the model and read the review instructions once."""
    call_llm([{"role": "system", "content": REVIEW_PROMPT}, {"role": "user", "content": "{}"}], 1)


class Waker:
    """Gets the model into memory before it's needed, so a learner never sits waiting for it."""

    def __init__(self, loaded=model_loaded, load=load_model):
        self.loaded, self.load = loaded, load
        self.loading = False
        self.lock = threading.Lock()

    def ready(self):
        """True if the model can answer right away. If not, starts loading it in the background."""
        with self.lock:
            if self.loading:
                return False
            if self.loaded():
                return True
            self.loading = True
        in_background(self._load)
        return False

    def _load(self):
        try:
            self.load()
        except Exception as error:  # its PC went away meanwhile: the next request tries again
            print("waking the model failed:", type(error).__name__, flush=True)
        finally:
            with self.lock:
                self.loading = False


WAKER = Waker()


def wake():
    """The app was opened or a lesson started: find out what's up and get the model ready, before it's needed."""
    if Config.whisper_url:
        WHISPER_STATUS.last_known()
    return AI_STATUS.available() and WAKER.ready()


class TalkError(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status


class Talks:
    """All conversations in memory. llm is a parameter so tests can use a fake model."""

    def __init__(self, llm=call_llm, clock=time.time, transcriber=transcribe):
        self.llm = llm
        self.clock = clock
        self.transcriber = transcriber
        self.conversations = {}
        self.day = None
        self.started_today = 0
        self.heard_today = 0
        self.defined_today = 0
        self.reviewed_today = 0
        self.definitions = {}  # (word, sentence) -> meaning; words repeat a lot
        self.lock = threading.Lock()

    def _new_day_check(self):
        today = time.strftime("%Y-%m-%d", time.localtime(self.clock()))
        if today != self.day:
            self.day, self.started_today, self.heard_today, self.defined_today = today, 0, 0, 0
            self.reviewed_today = 0

    def _forget_old(self):
        now = self.clock()
        for cid in [c for c, v in self.conversations.items() if now - v["created"] > Config.conversation_ttl_s]:
            del self.conversations[cid]

    def _get(self, cid):
        conversation = self.conversations.get(cid)
        if not conversation:
            raise TalkError(404, "conversation not found or expired")
        return conversation

    def start(self, scene):
        if scene not in SCENES:
            raise TalkError(400, "unknown scene")
        with self.lock:
            self._forget_old()
            self._new_day_check()
            if self.started_today >= Config.max_conversations_per_day:
                raise TalkError(429, "daily limit reached")
            self.started_today += 1
        messages = [
            {"role": "system", "content": system_prompt(scene)},
            {"role": "user", "content": SCENES[scene]["opening"]},
        ]
        reply = parse_reply(self.llm(messages, Config.max_reply_tokens))
        messages.append({"role": "assistant", "content": json.dumps(reply, ensure_ascii=False)})
        cid = secrets.token_urlsafe(16)
        with self.lock:
            self.conversations[cid] = {
                "scene": scene, "messages": messages, "turns": 0, "answers": 0, "created": self.clock(), "done": reply["end"],
            }
        return {"id": cid, **reply}

    def say(self, cid, said):
        said = " ".join(str(said or "").split())
        if not said:
            raise TalkError(400, "nothing said")
        if len(said) > Config.max_said_chars:
            raise TalkError(400, "too long")
        with self.lock:
            conversation = self._get(cid)
            if conversation["done"]:
                raise TalkError(409, "conversation is over")
            note = help_note(said)
            conversation["turns"] += 1
            conversation["answers"] += 0 if note else 1
            last_turn = conversation["answers"] >= Config.max_answers or conversation["turns"] >= Config.max_turns
            messages = conversation["messages"] + [{"role": "user", "content": said}]
        if last_turn:  # out of turns: ask for a goodbye now
            note = "Wrap up now: say a friendly goodbye and set end to true."
        if note:
            messages = messages + [{"role": "system", "content": note}]
        reply = parse_reply(self.llm(messages, Config.max_reply_tokens))
        if last_turn:
            reply["end"] = True
        with self.lock:
            conversation["messages"].append({"role": "user", "content": said})
            conversation["messages"].append({"role": "assistant", "content": json.dumps(reply, ensure_ascii=False)})
            conversation["done"] = reply["end"]
        return reply

    def hear(self, audio, hint="", clarity=False):
        """Audio -> {"text"} (with the lesson's phrases as a hint). With clarity, also {"plain"}: the same
        audio heard with no hint, like a stranger with no idea what's coming would hear it."""
        if not audio:
            raise TalkError(400, "no audio")
        if len(audio) > Config.max_audio_bytes:
            raise TalkError(413, "audio too long")
        with self.lock:
            self._new_day_check()
            if self.heard_today >= Config.max_hears_per_day:
                raise TalkError(429, "daily limit reached")
            self.heard_today += 1
        result = {"text": self.transcriber(audio, str(hint)[: Config.max_hint_chars])}
        if clarity and result["text"]:
            result["plain"] = self.transcriber(audio, "")
        return result

    def say_audio(self, cid, audio, hint=""):
        """Recorded answer -> text -> the other person's reply, in one request (saves a round trip)."""
        self._get(cid)  # unknown conversation: refuse before spending time on speech-to-text
        heard = self.hear(audio, hint)["text"][: Config.max_said_chars]
        if not heard:
            return {"heard": ""}
        return {"heard": heard, **self.say(cid, heard)}

    def define(self, word, sentence=""):
        """Chinese meaning of one English word in its sentence (for words not in the app's dictionary)."""
        word = str(word or "").strip()
        sentence = " ".join(str(sentence or "").split())[:200]
        if not re.fullmatch(r"[A-Za-z]+(['’][A-Za-z]+)?", word) or len(word) > 30:
            raise TalkError(400, "not a word")
        key = (word.lower(), sentence)
        with self.lock:
            if key in self.definitions:
                return {"zh": self.definitions[key]}
            self._new_day_check()
            if self.defined_today >= Config.max_defines_per_day:
                raise TalkError(429, "daily limit reached")
            self.defined_today += 1
        messages = [
            {"role": "system", "content": DEFINE_PROMPT},
            {"role": "user", "content": json.dumps({"word": word, "sentence": sentence}, ensure_ascii=False)},
        ]
        match = re.search(r"\{.*\}", self.llm(messages, 60), re.S)
        try:
            zh = str(json.loads(match.group(0)).get("zh", "")).strip()[:40] if match else ""
        except json.JSONDecodeError:
            zh = ""
        with self.lock:
            if len(self.definitions) > 2000:
                self.definitions.clear()
            self.definitions[key] = zh
        return {"zh": zh}

    def review(self, question, said):
        """Judge one lesson answer the app's own rules couldn't. {} if the model gave nothing usable."""
        question, said = (" ".join(str(value or "").split()) for value in (question, said))
        if not question or not said or len(question) > 120 or len(said) > Config.max_said_chars:
            raise TalkError(400, "bad request")
        with self.lock:
            self._new_day_check()
            if self.reviewed_today >= Config.max_reviews_per_day:
                raise TalkError(429, "daily limit reached")
            self.reviewed_today += 1
        messages = [
            {"role": "system", "content": REVIEW_PROMPT},
            {"role": "user", "content": json.dumps({"line": question, "answer": said}, ensure_ascii=False)},
        ]
        return parse_review(self.llm(messages, 200, temperature=0.1), said) or {}  # judging: be consistent

    def transcript(self, cid):
        """{1: {"en", "zh", "said"}, 2: ...}: what the other person said (and its Chinese), then what the learner answered."""
        turns, line = {}, {}
        for message in self._get(cid)["messages"][2:]:
            if message["role"] == "assistant":
                line = parse_reply(message["content"])
            elif message["role"] == "user":
                turns[len(turns) + 1] = {"en": line.get("en", ""), "zh": line.get("zh", ""), "said": message["content"]}
        return turns

    def feedback(self, cid):
        with self.lock:
            turns = self.transcript(cid)
        # Asking for help is never a mistake: those turns aren't up for review, they get praise.
        answers = {n: turn for n, turn in turns.items() if not help_note(turn["said"])}
        result = {"summary": "", "good": [], "fixes": []}
        if answers:
            text = "\n".join(f'Turn {n}. Other person: {turn["en"]}\n        Learner: {turn["said"]}' for n, turn in answers.items())
            known = SCENES[self._get(cid)["scene"]]["answers"].items()
            known = "\n".join(f"- {question} -> " + " / ".join(f"{en} = {zh}" for en, zh in options) for question, options in known)
            messages = [{"role": "system", "content": FEEDBACK_PROMPT.replace("{answers}", known)}, {"role": "user", "content": text}]
            result = parse_feedback(self.llm(messages, 700, 0.2), answers)
        if len(answers) < len(turns):
            result["good"].insert(0, "没听懂的时候，你会开口问对方，这样最好！")
        return {"turns": len(turns), **result}


TALKS = Talks()


class Handler(BaseHTTPRequestHandler):
    def _cors(self):
        origin = self.headers.get("Origin", "")
        if origin in Config.allowed_origins:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")

    def _send(self, status, data):
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self._cors()
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):  # CORS preflight
        self.send_response(204)
        self._cors()
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Max-Age", "600")
        self.end_headers()

    def do_GET(self):
        if self.path == "/talk/health":
            self._send(200, {"ok": True, "scenes": list(SCENES)})
            return
        if self.path == "/talk/status":  # can an AI conversation start right now?
            self._send(200, {"ai": AI_STATUS.available()})
            return
        full = static_path(self.path)
        if not full:
            self._send(404, {"error": "not found"})
            return
        if full.endswith("index.html"):
            body = page_html(full).encode("utf-8")
            cache = "no-store"  # the page is small: always fresh, so it always points at the newest code
        else:
            with open(full, "rb") as f:
                body = f.read()
            # Versioned code never changes at its address; unversioned (old links) must not be kept.
            cache = "public, max-age=31536000, immutable" if VERSIONED.match(self.path.split("?")[0]) else "no-store"
        kind = mimetypes.guess_type(full)[0] or "application/octet-stream"
        if kind.startswith("text/") or kind.endswith("javascript"):
            kind += "; charset=utf-8"
        self.send_response(200)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", cache)
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        try:
            length = int(self.headers.get("Content-Length") or 0)
            url = urllib.parse.urlsplit(self.path)
            if url.path in ("/talk/hear", "/talk/say-audio"):  # body is the recorded audio itself
                if length > Config.max_audio_bytes:
                    raise TalkError(413, "audio too long")
                query = urllib.parse.parse_qs(url.query)
                hint = query.get("hint", [""])[0]
                audio = self.rfile.read(length)
                if url.path == "/talk/hear":
                    self._send(200, TALKS.hear(audio, hint, query.get("clarity", ["0"])[0] == "1"))
                else:
                    self._send(200, TALKS.say_audio(query.get("id", [""])[0], audio, hint))
                return
            if length > 2048:
                raise TalkError(413, "request too large")
            data = json.loads(self.rfile.read(length) or b"{}")
            if self.path == "/talk/start":
                result = TALKS.start(data.get("scene"))
            elif self.path == "/talk/say":
                result = TALKS.say(data.get("id"), data.get("said"))
            elif self.path == "/talk/feedback":
                result = TALKS.feedback(data.get("id"))
            elif self.path == "/talk/define":
                result = TALKS.define(data.get("word"), data.get("sentence"))
            elif self.path == "/talk/wake":
                result = {"ready": wake()}
            elif self.path == "/talk/review":
                if not (AI_STATUS.last_known() and WAKER.ready()):  # say so at once: the app then uses its own rules instead of waiting
                    raise TalkError(503, "model unavailable")
                result = TALKS.review(data.get("question"), data.get("said"))
            else:
                raise TalkError(404, "not found")
            self._send(200, result)
        except TalkError as error:
            self._send(error.status, {"error": str(error)})
        except (BrokenPipeError, ConnectionResetError):
            self.log_message("the app stopped waiting for this answer")
        except (ValueError, json.JSONDecodeError):
            self._send(400, {"error": "bad request"})
        except Exception as error:  # model down, timeout, ...
            self.log_message("model error: %s", type(error).__name__)
            self._send(502, {"error": "model unavailable"})

    def log_message(self, fmt, *args):  # request line only: method, path, status. Never the learner's words.
        print("%s %s" % (self.log_date_time_string(), fmt % args), flush=True)


def warm_up_whisper():
    """Load Whisper in the background at start, so the first answer isn't slow. Skipped if not installed."""
    try:
        local_transcribe(b"")
    except Exception:
        pass


if __name__ == "__main__":
    print(f"talk server on http://{Config.host}:{Config.port} -> {Config.llm_url}", flush=True)
    in_background(warm_up_whisper)
    in_background(wake)
    ThreadingHTTPServer((Config.host, Config.port), Handler).serve_forever()
