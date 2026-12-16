// Lesson 0 drills: a stranger says something at real speed; she answers with a kit phrase.
// scene: where this happens (Chinese). en: the stranger's line. zh: what it means.
// good: kit answers that fit (asking again is ALWAYS fine too, see ASK_AGAIN in kit.js).
// best: the answer we suggest if she doesn't know what to say.
export const LESSON0 = [
  { scene: "超市收银", en: "Do you need a bag?", zh: "你要袋子吗？", good: ["yes", "no"], best: "no" },
  { scene: "商店", en: "Do you speak English?", zh: "你会说英语吗？", good: ["little_english", "yes"], best: "little_english" },
  { scene: "餐厅", en: "Are you ready to order?", zh: "可以点菜了吗？", good: ["one_moment", "yes"], best: "one_moment" },
  { scene: "超市收银", en: "Would you like your receipt?", zh: "你要小票吗？", good: ["yes", "no", "thank_you"], best: "yes" },
  { scene: "街上", en: "Excuse me, do you know where the post office is?", zh: "请问，你知道邮局在哪儿吗？", good: ["little_english", "dont_understand"], best: "little_english" },
  { scene: "药店", en: "Can I get your date of birth, please?", zh: "请告诉我你的出生日期。", good: ["one_moment"], best: "again" },
  { scene: "超市收银", en: "That'll be twelve fifty. Card or cash?", zh: "一共十二块五。刷卡还是现金？", good: ["one_moment"], best: "one_moment" },
  { scene: "电话", en: "Hi, this is the pharmacy calling about your prescription.", zh: "你好，这里是药店，打电话说你的处方药的事。", good: ["little_english"], best: "slowly" },
  { scene: "快递", en: "Can you sign here for me?", zh: "请在这里签个名。", good: ["one_moment", "yes"], best: "one_moment" },
  { scene: "超市", en: "Did you find everything okay?", zh: "东西都找到了吗？", good: ["yes", "thank_you"], best: "yes" },
  { scene: "餐厅", en: "Can I get you anything else?", zh: "还要别的吗？", good: ["no", "thank_you"], best: "no" },
];
