// Lesson 2: the questions people ask everyone: how are you, your name, where from, phone number.
// Yes or no never answers them. Hard ones (numbers, spelling) are solved by writing or handing over the ID.
export const LESSON_YOU = {
  id: "you",
  number: 2,
  title: "别人常问你的话",
  summary: "你好吗、叫什么、从哪里来、电话多少",
  intro: "这些问题不能只回答 Yes 或 No。学会这几句，就能跟人聊起来。",
  colour: "#e0772a",
  steps: [
    {
      id: "hello",
      title: "打招呼",
      items: [
        { learn: "good_you" },
        { place: "邻居", en: "Hi! How are you?", zh: "嗨！你好吗？", tell: "邻居跟你打招呼。回答：", say: ["good_you"], then: ["I'm good, thanks!", "我很好，谢谢！"] },
        { learn: "you_too" },
        { place: "超市", en: "Have a nice day!", zh: "祝您今天愉快！", tell: "回一句客气话：", say: ["you_too"], also: ["thanks_much", "thank_you"], then: ["Bye!", "再见！"] },
        { place: "公交车", en: "Hey, how's it going?", zh: "嗨，最近怎么样？", tell: "问法不一样，回答是一样的：", say: ["good_you"], then: ["Pretty good!", "挺好的！"] },
      ],
    },
    {
      id: "who",
      title: "你是谁，从哪里来",
      items: [
        { learn: "my_name" },
        { place: "诊所", en: "What's your name?", zh: "您叫什么名字？", tell: "说你自己的名字：", say: ["my_name"], then: ["Thank you. Have a seat.", "谢谢，请坐。"] },
        { learn: "from_china" },
        { place: "邻居", en: "Where are you from?", zh: "你是从哪里来的？", tell: "告诉邻居：", say: ["from_china"], then: ["Oh, nice!", "哦，真好！"] },
        { place: "邻居", en: "I'm Tom. What's your name?", zh: "我叫 Tom。你叫什么名字？", tell: "认识一下新邻居：", say: ["my_name"], then: ["Nice to meet you!", "很高兴认识你！"] },
      ],
    },
    {
      id: "numbers",
      title: "电话、生日、名字怎么拼",
      items: [
        { learn: "write_mine" },
        { place: "药店", en: "What's your phone number?", zh: "您的电话号码是多少？", tell: "不用一个一个数字地说。告诉对方：", say: ["write_mine"], then: ["Sure, here's a pen.", "好的，给您一支笔。"] },
        { learn: "here_you_go" },
        { place: "诊所", en: "What's your date of birth?", zh: "您的出生日期是多少？", tell: "证件上有生日。把证件递给对方，说：", say: ["here_you_go"], then: ["Perfect, thank you.", "好的，谢谢。"] },
        { place: "银行", en: "How do you spell your name?", zh: "您的名字怎么拼？", tell: "写给对方看，或者把证件递过去：", say: ["write_mine", "here_you_go"], then: ["Great, thanks.", "太好了，谢谢。"] },
      ],
    },
    {
      id: "english",
      title: "聊聊你的英语",
      items: [
        { learn: "little" },
        { place: "街上", en: "Do you speak English?", zh: "你会说英语吗？", tell: "告诉对方，你会一点点：", say: ["little"] },
        { learn: "learning" },
        { place: "邻居", en: "What are you doing?", zh: "你在做什么？", tell: "你正在用手机学英语。告诉邻居：", say: ["learning"], then: ["That's great!", "太棒了！"] },
        { place: "公交车", en: "Your English is good!", zh: "你的英语不错！", tell: "别人夸你了。选一句说：", say: ["learning", "little"], also: ["thanks_much", "thank_you"], then: ["Keep it up!", "继续加油！"] },
      ],
    },
    {
      id: "try",
      title: "自己试试",
      free: true,
      pick: 6,
      pool: [
        { place: "邻居", en: "Hi there! How are you today?", zh: "你好！你今天怎么样？", say: ["good_you"], then: ["I'm good, thanks!", "我很好，谢谢！"] },
        { place: "街上", en: "Hey! How are you doing?", zh: "嗨！你怎么样？", say: ["good_you"], then: ["Pretty good!", "挺好的！"] },
        { place: "前台", en: "What's your name, please?", zh: "请问您叫什么名字？", say: ["my_name"], then: ["Thank you.", "谢谢。"] },
        { place: "邻居", en: "So, where are you from?", zh: "那你是从哪里来的？", say: ["from_china"], then: ["Oh, nice!", "哦，真好！"] },
        { place: "药店", en: "What's your address?", zh: "您的地址是什么？", say: ["write_mine", "here_you_go"], then: ["Sure, thank you.", "好的，谢谢。"] },
        { place: "银行", en: "What's your phone number?", zh: "您的电话号码是多少？", say: ["write_mine", "here_you_go"], then: ["Sure, here's a pen.", "好的，给您一支笔。"] },
        { place: "前台", en: "I need to see your ID.", zh: "我需要看一下您的证件。", say: ["here_you_go", "one_moment"], then: { here_you_go: ["Thank you.", "谢谢。"] } },
        { place: "公交车", en: "What are you doing on your phone?", zh: "你在用手机做什么？", say: ["learning"], then: ["That's great!", "太棒了！"] },
        { place: "超市", en: "Have a great weekend!", zh: "周末愉快！", say: ["you_too"], also: ["thanks_much", "thank_you"], then: ["Bye!", "再见！"] },
      ],
    },
  ],
};
