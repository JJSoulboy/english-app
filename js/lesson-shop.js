// Lesson 3: shopping, from looking around to paying. The last step is one whole conversation at the
// checkout, in order; after it, an AI plays the cashier.
//   best / good: used by the rules for that conversation (review.js), which know yes/no questions well;
//   say: what to suggest when asked.
export const CHECKOUT = [
  { place: "超市收银", en: "Hi there! How's it going today?", zh: "您好！今天怎么样？", good: ["good_thanks", "thank_you"], best: "good_thanks", say: ["good_thanks", "sorry"] },
  { place: "超市收银", en: "Did you find everything okay?", zh: "您要的东西都找到了吗？", good: ["yes", "okay", "thank_you"], best: "yes", say: ["yes", "sorry"] },
  { place: "超市收银", en: "Do you have a rewards card with us?", zh: "您有我们店的会员卡吗？", good: ["no_dont", "no", "yes"], best: "no_dont", say: ["no_dont", "yes", "sorry"] },
  { place: "超市收银", en: "Do you need a bag today?", zh: "今天需要袋子吗？", good: ["yes", "no"], best: "no", say: ["no", "yes", "sorry"] },
  { place: "超市收银", en: "Alright, your total is twenty-three forty-five.", zh: "好的，一共 23.45 美元。", good: ["okay", "yes", "one_moment", "thank_you"], best: "okay", say: ["okay", "one_moment", "sorry"] },
  { place: "超市收银", en: "Will that be card or cash?", zh: "您刷卡还是付现金？", good: ["card", "cash"], best: "card", say: ["card", "cash", "sorry"] },
  { place: "超市收银", en: "Go ahead and tap your card whenever you're ready.", zh: "准备好了，就可以刷卡了。", good: ["okay", "one_moment", "yes"], best: "okay", say: ["okay", "one_moment", "sorry"] },
  { place: "超市收银", en: "Would you like your receipt?", zh: "您要小票吗？", good: ["yes", "no"], best: "yes", say: ["yes", "no", "sorry"] },
  { place: "超市收银", en: "Here you go. Have a great day!", zh: "给您。祝您今天愉快！", good: ["you_too", "thank_you"], best: "you_too", say: ["you_too"] },
];

export const LESSON_SHOP = {
  id: "shop",
  number: 3,
  title: "买东西和结账",
  summary: "问价钱、要这个、付钱、拿小票",
  intro: "从逛商店到付钱，每一步该说什么。最后把结账从头到尾走一遍。",
  colour: "#1f9d8b",
  talk: "checkout",      // scene name on the talk server: the AI conversation after the last step
  talkRole: "收银员",
  steps: [
    {
      id: "look",
      title: "逛商店，问价钱",
      items: [
        { learn: "just_looking" },
        { place: "商店", en: "What are you looking for today?", zh: "您今天想找什么？", tell: "你想自己慢慢看。告诉店员：", say: ["just_looking"], then: ["Okay, take your time!", "好的，您慢慢看！"] },
        { learn: "how_much" },
        { place: "商店", scene: "你喜欢一个杯子，上面没有写价钱。", tell: "拿着杯子问店员：", say: ["how_much"], then: ["It's ten dollars.", "十美元。"] },
        { place: "商店", en: "How can I help you?", zh: "有什么可以帮您？", tell: "想自己看，或者想问价钱，选一句说：", say: ["just_looking", "how_much"], then: { just_looking: ["Sure, take your time!", "好的，您慢慢看！"], how_much: ["It's twenty dollars.", "二十美元。"] } },
      ],
    },
    {
      id: "want",
      title: "要这个，找牛奶",
      items: [
        { learn: "this_one" },
        { place: "面包店", en: "What would you like?", zh: "您想要什么？", tell: "不用会说名字。指着你想要的，说：", say: ["this_one"], then: ["Here you go!", "给您！"] },
        { learn: "where_milk" },
        { place: "超市", scene: "你要买牛奶，可是找不到。", tell: "问店员：", say: ["where_milk"], then: ["It's over there, on the left.", "在那边，左边。"] },
        { place: "商店", en: "Which one do you want?", zh: "您要哪一个？", tell: "指着你想要的，说：", say: ["this_one"], then: ["Good choice!", "选得好！"] },
      ],
    },
    {
      id: "cashier",
      title: "收银员先问你",
      items: [
        { learn: "yes_did" },
        { place: "超市收银", en: "Did you find everything okay?", zh: "您要的东西都找到了吗？", tell: "都找到了。告诉收银员：", say: ["yes_did"], then: ["Great!", "太好了！"] },
        { learn: "no_dont" },
        { place: "超市收银", en: "Do you have a rewards card?", zh: "您有会员卡吗？", tell: "你没有。告诉收银员：", say: ["no_dont"], also: ["no_thanks"], then: ["No problem.", "没关系。"] },
        { place: "超市收银", en: "Do you have a coupon?", zh: "您有优惠券吗？", tell: "优惠券你也没有。告诉收银员：", say: ["no_dont"], also: ["no_thanks"], then: ["That's okay.", "没关系。"] },
      ],
    },
    {
      id: "bag",
      title: "要，还是不要",
      items: [
        { learn: "yes_please" },
        { place: "超市收银", en: "Do you need a bag?", zh: "您需要袋子吗？", tell: "你需要一个。告诉收银员：", say: ["yes_please"], also: ["no_thanks"], then: { yes_please: ["Here you go.", "给您。"], no_thanks: ["Okay!", "好的！"] } },
        { learn: "no_thanks" },
        { place: "超市收银", en: "Would you like your receipt?", zh: "您要小票吗？", tell: "你不要小票。告诉收银员：", say: ["no_thanks"], also: ["yes_please"], then: { no_thanks: ["Okay!", "好的！"], yes_please: ["Here you go.", "给您。"] } },
        { place: "餐厅", en: "Would you like more water?", zh: "您还要水吗？", tell: "要不要，你来决定：", say: ["yes_please", "no_thanks"], then: { yes_please: ["Here you go.", "给您。"], no_thanks: ["Okay!", "好的！"] } },
      ],
    },
    {
      id: "pay",
      title: "付钱",
      items: [
        { learn: "okay" },
        { place: "超市收银", en: "Your total is twenty dollars.", zh: "一共二十美元。", tell: "听懂了。告诉收银员：", say: ["okay"], also: ["card", "cash", "here_you_go"], then: ["Thank you!", "谢谢！"] },
        { learn: "card" },
        { place: "超市收银", en: "How would you like to pay?", zh: "您想怎么付款？", tell: "你想刷卡。告诉收银员：", say: ["card"], also: ["cash"], then: { card: ["Okay, tap here.", "好的，请在这里刷。"], cash: ["Okay, thank you.", "好的，谢谢。"] } },
        { learn: "cash" },
        { place: "超市收银", en: "Card or cash?", zh: "刷卡还是付现金？", tell: "你来选，告诉收银员：", say: ["card", "cash"], then: ["Okay, thank you.", "好的，谢谢。"] },
      ],
    },
    { id: "whole", title: "从头到尾结一次账", free: true, items: CHECKOUT },
  ],
};
