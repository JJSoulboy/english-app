// Lesson 0, the "unfreeze kit": phrases that work in ANY situation.
// en: what the learner says. zh: Chinese help.
// needs: how we recognize it. Each inner list is "one of these words";
// every inner list must be satisfied. Loose on purpose: the goal is to get them
// talking, not perfect grammar.
export const KIT = [
  { id: "sorry", en: "Sorry?", zh: "对不起？（没听清的时候说）", needs: [["sorry", "pardon", "what"]] },
  { id: "again", en: "Can you say that again?", zh: "可以再说一遍吗？", needs: [["again", "repeat"]] },
  { id: "slowly", en: "Slowly, please.", zh: "请说慢一点。", needs: [["slowly", "slow", "slower"]] },
  { id: "dont_understand", en: "I don't understand.", zh: "我听不懂。", needs: [["understand"]] },
  { id: "little_english", en: "I speak a little English.", zh: "我只会说一点英语。", needs: [["little"], ["english"]] },
  { id: "one_moment", en: "One moment, please.", zh: "请等一下。", needs: [["moment", "minute", "second"]] },
  { id: "yes", en: "Yes.", zh: "是 / 好的 / 要。", needs: [["yes", "yeah", "yep", "sure", "okay", "ok"]] },
  { id: "no", en: "No, thank you.", zh: "不用了，谢谢。", needs: [["no", "nope"]] },
  { id: "thank_you", en: "Thank you.", zh: "谢谢。", needs: [["thank", "thanks"]] },
];

// When the learner didn't catch what was said, any of these is a good answer.
export const ASK_AGAIN = ["sorry", "again", "slowly", "dont_understand"];
