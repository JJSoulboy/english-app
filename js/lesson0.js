// Lesson 0 drills (a pool: each session uses a random handful, see pick.js): a stranger says something at real speed; the learner answers with a kit phrase.
// scene: where this happens (Chinese). en: the stranger's line. zh: what it means.
// good: kit answers that fit (asking again is ALWAYS fine too, see ASK_AGAIN in kit.js).
// best: the answer we suggest if the learner doesn't know what to say.
// level: 1 short and predictable, 2 longer, 3 long or unexpected. Harder levels unlock with practice.
export const LESSON0 = [
  { scene: "超市收银", en: "Do you need a bag?", zh: "你要袋子吗？", level: 1, good: ["yes", "no"], best: "no" },
  { scene: "商店", en: "Do you speak English?", zh: "你会说英语吗？", level: 1, good: ["little_english", "yes"], best: "little_english" },
  { scene: "餐厅", en: "Are you ready to order?", zh: "可以点菜了吗？", level: 1, good: ["one_moment", "yes"], best: "one_moment" },
  { scene: "超市收银", en: "Would you like your receipt?", zh: "你要小票吗？", level: 1, good: ["yes", "no", "thank_you"], best: "yes" },
  { scene: "街上", en: "Excuse me, do you know where the post office is?", zh: "请问，你知道邮局在哪儿吗？", level: 3, good: ["little_english", "dont_understand"], best: "little_english" },
  { scene: "药店", en: "Can I get your date of birth, please?", zh: "请告诉我你的出生日期。", level: 2, good: ["one_moment"], best: "again" },
  { scene: "超市收银", en: "That'll be twelve fifty. Card or cash?", zh: "一共十二块五。刷卡还是现金？", level: 2, good: ["one_moment"], best: "one_moment" },
  { scene: "电话", en: "Hi, this is the pharmacy calling about your prescription.", zh: "你好，这里是药店，打电话说你的处方药的事。", level: 3, good: ["little_english"], best: "slowly" },
  { scene: "快递", en: "Can you sign here for me?", zh: "请在这里签个名。", level: 2, good: ["one_moment", "yes"], best: "one_moment" },
  { scene: "超市", en: "Did you find everything okay?", zh: "东西都找到了吗？", level: 1, good: ["yes", "thank_you"], best: "yes" },
  { scene: "餐厅", en: "Can I get you anything else?", zh: "还要别的吗？", level: 2, good: ["no", "thank_you"], best: "no" },
  { scene: "超市收银", en: "Do you have a rewards card?", zh: "你有会员卡吗？", level: 1, good: ["yes", "no"], best: "no" },
  { scene: "超市收银", en: "Is this everything for you today?", zh: "今天就这些吗？", level: 2, good: ["yes"], best: "yes" },
  { scene: "医生诊所", en: "Do you have an appointment?", zh: "你有预约吗？", level: 1, good: ["yes", "no"], best: "yes" },
  { scene: "医生诊所", en: "Can you fill out this form for me?", zh: "请填一下这张表。", level: 2, good: ["one_moment", "yes", "little_english"], best: "one_moment" },
  { scene: "医生诊所", en: "Have a seat, the doctor will be right with you.", zh: "请坐，医生马上就来。", level: 3, good: ["thank_you"], best: "thank_you" },
  { scene: "药店", en: "Your prescription will be ready in about twenty minutes.", zh: "你的药大约二十分钟后好。", level: 3, good: ["thank_you"], best: "thank_you" },
  { scene: "药店", en: "Have you taken this medication before?", zh: "你以前吃过这种药吗？", level: 2, good: ["yes", "no"], best: "slowly" },
  { scene: "餐厅", en: "Would you like something to drink?", zh: "要喝点什么吗？", level: 1, good: ["yes", "no"], best: "no" },
  { scene: "餐厅", en: "How is everything tasting?", zh: "东西好吃吗？", level: 2, good: ["thank_you", "yes"], best: "thank_you" },
  { scene: "餐厅", en: "For here or to go?", zh: "在这里吃还是带走？", level: 2, good: ["one_moment"], best: "again" },
  { scene: "咖啡店", en: "Hi there, what can I get started for you?", zh: "你好，你要点什么？", level: 3, good: ["one_moment", "little_english"], best: "one_moment" },
  { scene: "街上", en: "Hi! Do you have a second for a quick question?", zh: "你好！可以问你一个问题吗？", level: 3, good: ["little_english", "yes", "no"], best: "little_english" },
  { scene: "公交", en: "This bus doesn't go downtown, you need the forty-two.", zh: "这辆车不去市中心，你要坐42路。", level: 3, good: ["thank_you"], best: "slowly" },
  { scene: "邻居", en: "Beautiful day today, isn't it?", zh: "今天天气真好，是吧？", level: 2, good: ["yes", "thank_you"], best: "yes" },
  { scene: "邻居", en: "Do you need a hand with those bags?", zh: "要我帮你拿袋子吗？", level: 2, good: ["yes", "no", "thank_you"], best: "thank_you" },
  { scene: "银行", en: "Good morning, how can I help you today?", zh: "早上好，今天要办什么？", level: 2, good: ["little_english", "one_moment"], best: "little_english" },
  { scene: "门口", en: "Hi, I'm here to check the gas meter.", zh: "你好，我来查煤气表。", level: 3, good: ["one_moment", "dont_understand"], best: "one_moment" },
  { scene: "电话", en: "Hello, is this a good time to talk?", zh: "你好，现在方便说话吗？", level: 2, good: ["little_english", "no", "yes"], best: "little_english" },
  { scene: "快递", en: "Is this your package?", zh: "这是你的包裹吗？", level: 1, good: ["yes", "no"], best: "yes" },
];
