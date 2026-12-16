// Lesson 1: one connected conversation at the supermarket checkout, start to end, in order.
// phrases: what the learner learns to say in this lesson (on top of the unfreeze kit, which always works).
export const LESSON1_PHRASES = [
  { id: "good_thanks", en: "Good, thanks!", zh: "挺好的，谢谢！", needs: [["good", "fine", "great", "hi", "hello"]] },
  { id: "no_dont", en: "No, I don't.", zh: "没有。", needs: [["no", "nope"]] },
  { id: "okay", en: "Okay.", zh: "好的。", needs: [["okay", "ok", "alright", "sure"]] },
  { id: "card", en: "Card, please.", zh: "刷卡。", needs: [["card", "credit", "debit"]] },
  { id: "cash", en: "Cash.", zh: "现金。", needs: [["cash"]] },
  { id: "you_too", en: "Thank you, you too!", zh: "谢谢，你也是！", needs: [["too"]] },
];

export const LESSON1_TURNS = [
  { en: "Hi there! How's it going today?", zh: "你好！今天怎么样？", good: ["good_thanks", "thank_you"], best: "good_thanks" },
  { en: "Did you find everything okay?", zh: "东西都找到了吗？", good: ["yes", "okay", "thank_you"], best: "yes" },
  { en: "Do you have a rewards card with us?", zh: "你有我们店的会员卡吗？", good: ["no_dont", "no", "yes"], best: "no_dont" },
  { en: "Do you need a bag today?", zh: "要袋子吗？", good: ["yes", "no"], best: "no" },
  { en: "Alright, your total is twenty-three forty-five.", zh: "好的，一共二十三块四毛五。", good: ["okay", "yes", "one_moment", "thank_you"], best: "okay" },
  { en: "Will that be card or cash?", zh: "刷卡还是现金？", good: ["card", "cash"], best: "card" },
  { en: "Go ahead and tap your card whenever you're ready.", zh: "准备好了就刷卡吧。", good: ["okay", "one_moment", "yes"], best: "okay" },
  { en: "Would you like your receipt?", zh: "要小票吗？", good: ["yes", "no"], best: "yes" },
  { en: "Here you go. Have a great day!", zh: "给你。祝你今天愉快！", good: ["you_too", "thank_you"], best: "you_too" },
];
