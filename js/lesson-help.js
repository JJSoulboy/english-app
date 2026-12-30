// Lesson 0: what to do when you don't understand. None of these lines can be answered with yes or no.
//
// How a lesson is written (all lessons work the same way):
//   { learn: id }                              say one phrase (from phrases.js) after the voice
//   { place, en, zh, tell, say }               someone talks to you; zh is the translation of en
//   { place, scene, tell, say }                nobody talks: YOU start. scene: where you are and what you need
//   { place, en, zh, sign, pick }              listen, then tap the right arrow
//   tell: what to do now.  say: phrases that fit, the best one first (also: fit too, but aren't suggested)
//   then: what the other person answers [en, zh], or one per phrase { id: [en, zh] }
//   sign: an arrow to look at, goal: what it points to.  rate: speed of the voice
// A step with `items` shows the phrases and the Chinese. A step with `free: true` is "on your own":
// Chinese and suggestions only when asked for. pool + pick = that many random ones.
export const LESSON_HELP = {
  id: "help",
  number: 0,
  title: "听不懂，怎么办？",
  summary: "没听清、听不懂、要人帮忙，先学这几句",
  intro: "先学会求助，就不用怕了。一次只学两句，每步两三分钟，累了随时可以停。",
  colour: "#ff5a3c",
  steps: [
    {
      id: "unheard",
      title: "没听清",
      items: [
        { learn: "sorry" },
        { place: "咖啡店", en: "For here or to go?", zh: "在这里吃，还是带走？", tell: "店员说得很快，你没听清。对店员说：", say: ["sorry"], rate: 1 },
        { learn: "slowly" },
        { place: "药店", en: "What's your date of birth?", zh: "您的出生日期是多少？", tell: "还是太快了。请对方说慢一点：", say: ["slowly"], rate: 1 },
        { place: "鞋店", en: "What size do you need?", zh: "您需要多大号的？", tell: "又没听清。刚学的两句，选一句说：", say: ["sorry", "slowly"], rate: 1 },
      ],
    },
    {
      id: "lost",
      title: "听不懂",
      items: [
        { learn: "dont_understand" },
        { place: "诊所", en: "Where does it hurt?", zh: "您哪里疼？", tell: "不懂对方在问什么，就直接告诉对方：", say: ["dont_understand"], then: ["Does your head hurt?", "您头疼吗？"] },
        { learn: "write" },
        { place: "药店", en: "Take one pill, twice a day.", zh: "每次吃一片，一天两次。", tell: "药怎么吃很重要。请对方写下来：", say: ["write"] },
        { place: "诊所", en: "Please come back on Thursday at two.", zh: "请您星期四两点再来。", tell: "怕听错时间？选一句说：", say: ["write", "dont_understand"] },
      ],
    },
    {
      id: "wait",
      title: "请对方等一下",
      items: [
        { learn: "one_moment" },
        { place: "前台", en: "I need to see your ID.", zh: "我需要看一下您的证件。", tell: "证件在包里。请对方等一下：", say: ["one_moment"] },
        { learn: "chinese" },
        { place: "银行", en: "How can I help you today?", zh: "今天有什么可以帮您？", tell: "先问问对方会不会说中文：", say: ["chinese"], then: ["No, but Amy does.", "我不会，但是 Amy 会。"] },
        { place: "电话", en: "Hello, this is the clinic.", zh: "您好，这里是诊所。", tell: "电话里更难听懂。选一句说：", say: ["chinese", "one_moment"], then: { chinese: ["Yes, one moment.", "会，请等一下。"] } },
      ],
    },
    {
      id: "ask",
      title: "请人帮忙",
      items: [
        { learn: "help" },
        { place: "超市", scene: "你在超市，找不到要买的东西。旁边有一位店员。", tell: "请店员帮忙：", say: ["help"], then: ["Sure! What do you need?", "当然可以！您需要什么？"] },
        { learn: "thanks_much" },
        { place: "超市", en: "Here it is.", zh: "在这里。", tell: "店员帮你找到了。谢谢店员：", say: ["thanks_much"] },
        { place: "办事处", scene: "你拿到一张英文表格，看不懂。", tell: "请旁边的人帮忙：", say: ["help"] },
      ],
    },
    {
      id: "try",
      title: "自己试试",
      free: true,
      pick: 5,
      pool: [
        { place: "咖啡店", en: "What would you like to drink?", zh: "您想喝什么？", say: ["sorry", "slowly", "one_moment"] },
        { place: "公交车", en: "Where are you going?", zh: "您要去哪里？", say: ["slowly", "sorry", "chinese"] },
        { place: "药店", en: "What's your phone number?", zh: "您的电话号码是多少？", say: ["one_moment", "slowly", "sorry"] },
        { place: "诊所", en: "How long have you been sick?", zh: "您病了多久了？", say: ["chinese", "slowly", "dont_understand"] },
        { place: "门口", en: "Where do you want this?", zh: "这个您要放在哪里？", say: ["one_moment", "sorry", "slowly"] },
        { place: "商店", en: "How many do you need?", zh: "您需要几个？", say: ["sorry", "slowly", "dont_understand"] },
        { place: "办事处", en: "Please fill out this form.", zh: "请填一下这张表。", say: ["help", "chinese", "one_moment"] },
        { place: "邻居", en: "What are you doing this weekend?", zh: "你这个周末做什么？", say: ["slowly", "dont_understand", "sorry"] },
        { place: "电话", en: "When is your appointment?", zh: "您的预约是什么时候？", say: ["one_moment", "chinese", "slowly"] },
        { place: "药店", en: "Take two pills every morning.", zh: "每天早上吃两片。", say: ["write", "slowly", "dont_understand"] },
      ],
    },
  ],
};
