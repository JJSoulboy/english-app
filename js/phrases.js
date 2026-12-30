// Everything the learner learns to say, in one place, so a phrase has the same Chinese everywhere.
//   en, zh   the phrase and its translation (what it means, not an explanation)
//   parts    the phrase in pieces, each with its own Chinese: easier to hear, and shows how it's built
//   when     when to say it (while learning it)
//   win      what it does for you (after saying it)
//   reply    what the other person says back [en, zh], unless the lesson has a better one
//   needs    key words that show it was said even if not perfect: each inner list is "one of these"
//   own      true: the last part is the learner's own (a name), so any words are fine there
export const PHRASES = {
  // ---------- when you don't understand ----------
  sorry: { en: "Sorry?", zh: "不好意思，你说什么？",
    when: "没听清的时候说", win: "对方会再说一遍。", needs: [["sorry", "pardon", "what"]] },
  again: { en: "Can you say that again?", zh: "可以再说一遍吗？", parts: [["Can you", "你可以"], ["say that", "说"], ["again?", "再一次吗"]],
    when: "想请对方再说一遍", win: "对方会再说一遍。", needs: [["again", "repeat"]] },
  slowly: { en: "Please speak slowly.", zh: "请说慢一点。", parts: [["Please", "请"], ["speak", "说"], ["slowly.", "慢一点"]],
    when: "对方说得太快的时候说", win: "对方会说慢一点。", needs: [["slowly", "slow", "slower"]] },
  dont_understand: { en: "I don't understand.", zh: "我听不懂。", parts: [["I don't", "我不"], ["understand.", "懂"]],
    when: "听清了，但是不懂意思", win: "对方会换一种简单的说法。", needs: [["understand"], ["not", "no"]] },
  write: { en: "Can you write it down?", zh: "可以写下来吗？", parts: [["Can you", "你可以"], ["write it down?", "写下来吗"]],
    when: "写下来，就能用手机翻译，也不会忘", win: "拿到纸条，就可以用手机翻译了。", reply: ["Sure. Here you go.", "好的，给您。"], needs: [["write", "right"]] },
  one_moment: { en: "One moment, please.", zh: "请等一下。", parts: [["One moment,", "一会儿"], ["please.", "请"]],
    when: "要想一想、找东西、拿手机翻译的时候说", win: "对方会等你，不用着急。", reply: ["Sure, take your time.", "好的，不着急。"], needs: [["moment", "minute", "second"]] },
  chinese: { en: "Do you speak Chinese?", zh: "你会说中文吗？", parts: [["Do you", "你……吗"], ["speak", "说"], ["Chinese?", "中文"]],
    when: "想找会说中文的人", win: "会中文的人马上就知道可以帮你。", reply: ["No, sorry.", "不会，不好意思。"], needs: [["speak"], ["chinese"]] },
  help: { en: "Excuse me, can you help me?", zh: "不好意思，可以帮帮我吗？", parts: [["Excuse me,", "不好意思"], ["can you", "你可以"], ["help me?", "帮我吗"]],
    when: "你先开口，请旁边的人帮忙", win: "对方知道你需要帮忙。", reply: ["Of course!", "当然可以！"], needs: [["help"]] },
  thanks_much: { en: "Thank you so much!", zh: "太谢谢你了！", parts: [["Thank you", "谢谢你"], ["so much!", "非常"]],
    when: "别人帮了你以后说", win: "对方听了会很高兴。", reply: ["You're welcome!", "不客气！"], needs: [["thank", "thanks"]] },
  little: { en: "I speak a little English.", zh: "我会说一点点英语。", parts: [["I speak", "我说"], ["a little", "一点点"], ["English.", "英语"]],
    when: "让对方知道你的英语不多", win: "对方知道以后，会说得简单一点。", reply: ["That's okay!", "没关系！"], needs: [["little"]] },

  // ---------- finding the way ----------
  where_bathroom: { en: "Where is the bathroom?", zh: "洗手间在哪里？", parts: [["Where is", "在哪里"], ["the bathroom?", "洗手间"]],
    when: "找洗手间的时候问", win: "这句到哪里都用得上。", needs: [["bathroom", "restroom", "toilet", "washroom"]] },
  where_exit: { en: "Where is the exit?", zh: "出口在哪里？", parts: [["Where is", "在哪里"], ["the exit?", "出口"]],
    when: "后面换一个词，就能问别的地方", win: "会用 Where is，什么地方都能问。", needs: [["exit"]] },
  where_bus: { en: "Where is the bus stop?", zh: "公交车站在哪里？", parts: [["Where is", "在哪里"], ["the bus stop?", "公交车站"]],
    when: "找公交车站的时候问", win: "会用 Where is，什么地方都能问。", needs: [["bus"]] },
  where_milk: { en: "Where is the milk?", zh: "牛奶在哪里？", parts: [["Where is", "在哪里"], ["the milk?", "牛奶"]],
    when: "在超市找东西的时候问", win: "换一个词，就能找别的东西。", needs: [["milk"]] },
  straight: { en: "Go straight.", zh: "直走。", parts: [["Go", "走"], ["straight.", "一直往前"]], sign: "straight",
    when: "一直往前走", win: "对方知道一直往前走。", needs: [["straight"]] },
  left: { en: "Turn left.", zh: "往左转。", parts: [["Turn", "转"], ["left.", "左边"]], sign: "left",
    when: "向左边转弯", win: "对方知道往左走。", needs: [["left"]] },
  right: { en: "Turn right.", zh: "往右转。", parts: [["Turn", "转"], ["right.", "右边"]], sign: "right",
    when: "向右边转弯", win: "对方知道往右走。", needs: [["right"]] },
  over_there: { en: "It's over there.", zh: "在那边。", parts: [["It's", "它在"], ["over there.", "那边"]], sign: "there",
    when: "用手指着那边说，最简单", win: "一边说一边用手指，对方一看就懂。", needs: [["there"]] },
  dont_know: { en: "Sorry, I don't know.", zh: "不好意思，我不知道。", parts: [["Sorry,", "不好意思"], ["I don't", "我不"], ["know.", "知道"]],
    when: "不知道的时候，这样说很有礼貌", win: "不知道也没关系，对方会去问别人。", needs: [["know"], ["not", "no"]] },
  show: { en: "Can you show me?", zh: "可以指给我看吗？", parts: [["Can you", "你可以"], ["show me?", "指给我看吗"]],
    when: "听不懂怎么走，就请对方指给你看", win: "对方会指给你看，或者带你过去。", reply: ["Sure, come with me.", "好的，跟我来。"], needs: [["show"]] },
  far: { en: "Is it far?", zh: "远吗？", parts: [["Is it", "它……吗"], ["far?", "远"]],
    when: "想知道要不要坐车", win: "知道远不远，就知道怎么去了。", needs: [["far"]] },

  // ---------- about yourself ----------
  good_you: { en: "Good, thanks. And you?", zh: "挺好的，谢谢。你呢？", parts: [["Good,", "挺好的"], ["thanks.", "谢谢"], ["And you?", "你呢"]],
    when: "别人问 How are you? 就这样回答", win: "说自己很好，再问问对方，很自然！", needs: [["good", "fine", "great"]] },
  you_too: { en: "Thank you, you too!", zh: "谢谢，你也是！", parts: [["Thank you,", "谢谢你"], ["you too!", "你也是"]],
    when: "别人祝你愉快的时候说", win: "对方祝福你，你也祝福对方。", needs: [["too", "to", "two"]] },
  my_name: { en: "My name is Wang Fang.", zh: "我叫王芳。", parts: [["My name is", "我的名字是"], ["Wang Fang.", "换成你的名字"]], own: true,
    when: "后面说你自己的名字，用中文名就可以", win: "对方知道怎么叫你了。", needs: [["name"]] },
  from_china: { en: "I'm from China.", zh: "我是从中国来的。", parts: [["I'm from", "我来自"], ["China.", "中国"]],
    when: "别人问你从哪里来", win: "很多人会接着跟你聊中国。", needs: [["china"]] },
  write_mine: { en: "I can write it down.", zh: "我可以写下来。", parts: [["I can", "我可以"], ["write it down.", "写下来"]],
    when: "电话、地址、名字，写给对方看最清楚", win: "写下来，就不用一个一个数字地说。", needs: [["write", "right"]] },
  here_you_go: { en: "Here you go.", zh: "给你。", parts: [["Here", "这里"], ["you go.", "给你"]],
    when: "把证件、卡、钱递给对方的时候说", win: "递东西给别人，都可以说这句。", needs: [["here"]] },
  learning: { en: "I'm learning English.", zh: "我在学英语。", parts: [["I'm learning", "我在学"], ["English.", "英语"]],
    when: "聊天的时候告诉别人", win: "对方会鼓励你，也会说慢一点。", needs: [["learning", "learn"]] },

  // ---------- shopping ----------
  just_looking: { en: "I'm just looking, thanks.", zh: "我只是看看，谢谢。", parts: [["I'm just looking,", "我只是看看"], ["thanks.", "谢谢"]],
    when: "店员过来，你想自己看看", win: "店员就知道你想自己看。", needs: [["looking", "look"]] },
  how_much: { en: "How much is this?", zh: "这个多少钱？", parts: [["How much", "多少钱"], ["is this?", "这个"]],
    when: "指着东西问价钱", win: "指着东西说，店员就会告诉你价钱。", needs: [["much"]] },
  this_one: { en: "This one, please.", zh: "请给我这个。", parts: [["This one,", "这一个"], ["please.", "请"]],
    when: "不知道英文名字？用手指着说就行", win: "不用会说它的名字，用手一指就行。", needs: [["this"]] },
  yes_please: { en: "Yes, please.", zh: "要，谢谢。", parts: [["Yes,", "要"], ["please.", "请"]],
    when: "别人要给你东西，你想要", win: "又清楚又有礼貌。", needs: [["yes", "yeah", "yep", "sure", "okay"]] },
  no_thanks: { en: "No, thank you.", zh: "不用了，谢谢。", parts: [["No,", "不用"], ["thank you.", "谢谢你"]],
    when: "别人要给你东西，你不想要", win: "拒绝得很有礼貌。", needs: [["no", "nope"]] },
  card: { en: "Card, please.", zh: "刷卡，谢谢。", parts: [["Card,", "卡"], ["please.", "请"]],
    when: "用银行卡付钱", win: "收银员一听就懂。", needs: [["card", "credit", "debit"]] },
  cash: { en: "Cash, please.", zh: "付现金，谢谢。", parts: [["Cash,", "现金"], ["please.", "请"]],
    when: "用现金付钱", win: "收银员一听就懂。", needs: [["cash"]] },
  no_dont: { en: "No, I don't.", zh: "不，我没有。", parts: [["No,", "不"], ["I don't.", "我没有"]],
    when: "别人问你有没有，你没有", win: "没有就这样说，很清楚。", needs: [["no", "nope"]] },
  yes_did: { en: "Yes, I did.", zh: "是的，都找到了。", parts: [["Yes,", "是的"], ["I did.", "都找到了"]],
    when: "收银员问东西找到了没有", win: "收银员就开始给你结账了。", needs: [["yes", "yeah", "yep"]] },
  okay: { en: "Okay.", zh: "好的。",
    when: "听懂了，或者同意", win: "对方知道你听懂了。", needs: [["okay", "ok", "alright", "sure"]] },
  good_thanks: { en: "Good, thanks!", zh: "挺好的，谢谢！", needs: [["good", "fine", "great", "hi", "hello"]] },
  thank_you: { en: "Thank you.", zh: "谢谢。", win: "很有礼貌！", needs: [["thank", "thanks"]] },

  yes: { en: "Yes.", zh: "是的。", needs: [["yes", "yeah", "yep", "sure", "okay", "ok"]] },
  no: { en: "No, thank you.", zh: "不用了，谢谢。", needs: [["no", "nope"]] },

  // ---------- only in the phrase book: the phone says these for you ----------
  interpreter: { en: "I need a Chinese interpreter, please.", zh: "我需要一位中文翻译，谢谢。" },
  call_number: { en: "Please call this number.", zh: "请打这个号码。" },
  lost: { en: "I'm lost.", zh: "我迷路了。" },
  not_well: { en: "I don't feel well.", zh: "我不舒服。" },
  call_911: { en: "Please call 911!", zh: "请打 911（报警、叫救护车）！" },
};
for (const [id, phrase] of Object.entries(PHRASES)) phrase.id = id;

// Fine in answer to anything anyone says: they get you more time, or an easier way to understand.
export const RESCUE = ["sorry", "again", "slowly", "dont_understand", "write", "one_moment", "chinese", "help", "little", "show"];
// After one of these the other person says it again.
export const ASK_AGAIN = ["sorry", "again", "slowly", "dont_understand", "write", "chinese", "help", "show"];

// The phrase book: for right now, not for learning. Tap one and the phone says it.
export const BOOK = [
  { title: "听不懂", ids: ["dont_understand", "slowly", "again", "write", "one_moment"] },
  { title: "找人帮忙", ids: ["help", "chinese", "interpreter", "call_number", "lost", "not_well", "call_911", "thanks_much"] },
  { title: "问路", ids: ["where_bathroom", "where_exit", "where_bus", "show", "far"] },
  { title: "买东西", ids: ["how_much", "this_one", "just_looking", "card", "cash", "no_thanks"] },
  { title: "说自己", ids: ["little", "learning", "from_china"] },
];
