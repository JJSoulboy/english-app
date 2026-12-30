// Chinese meanings for the words in the lessons (and common words the AI cashier uses).
// Each entry is the meaning as the word is used in these conversations, with the phrase it comes in
// when the word alone would mislead: right -> 右边；对（right here：就在这里）.
// A test checks that every word in the app is here. Other words (in the AI conversation) are looked up
// by the AI in their sentence (talk server /talk/define), when it's available.
export const DICT = {
  "a": "一个", "about": "关于；大约", "address": "地址", "again": "再一次", "ahead": "向前（go ahead：请吧，可以开始了）",
  "all": "全部（all set：都好了）", "alright": "好的", "am": "是（I am：我是）", "amy": "（名字）艾米", "an": "一个",
  "and": "和；还有", "any": "任何，一些", "anything": "任何东西", "appointment": "预约", "are": "是（you are：你是）",
  "at": "在（at two：两点）", "awesome": "太好了",
  "back": "回来（come back：再来）", "bag": "袋子", "bags": "袋子（多个）", "bathroom": "洗手间", "be": "是",
  "beautiful": "美丽的；（天气）很好", "been": "一直（how long have you been：你……多久了）", "before": "以前", "birth": "出生（date of birth：出生日期）",
  "bring": "带来", "brought": "带来了", "bus": "公交车（bus stop：公交车站）", "but": "但是", "buy": "买", "bye": "再见",
  "call": "打电话", "calling": "打电话", "can": "可以，能", "can't": "不能，不会", "card": "卡（银行卡、会员卡）", "cash": "现金",
  "cents": "分（钱）", "change": "找零，零钱", "check": "检查", "china": "中国", "chinese": "中文；中国的", "choice": "选择（good choice：选得好）",
  "clinic": "诊所", "coffee": "咖啡", "come": "来（come with me：跟我来）", "coupon": "优惠券", "course": "（of course：当然）",
  "credit": "信用（credit card：信用卡）",
  "date": "日期", "day": "天，日子", "debit": "借记（debit card：借记卡）", "did": "用来问过去的事（did you：你……了吗）", "didn't": "没有（did not）",
  "do": "用来提问（do you：你……吗）；做", "does": "用来提问（does it：它……吗）", "doesn't": "不（does not）", "doing": "在做",
  "dollars": "美元", "don't": "不；没有（do not）", "down": "下（write down：写下来）", "drink": "喝；饮料",
  "elevator": "电梯", "else": "别的", "english": "英语", "enjoy": "好好享受", "every": "每（every morning：每天早上）", "everything": "所有东西",
  "excuse": "原谅（excuse me：不好意思，打扰一下）", "exit": "出口",
  "fang": "（名字）芳", "far": "远", "feel": "感觉（feel well：舒服）", "fifty": "五十", "fill": "填（fill out：填写）", "find": "找到",
  "fine": "好的，可以", "five": "五", "for": "给；为了（for here：在这里吃）", "form": "表格", "forty": "四十", "four": "四", "from": "从（I'm from：我来自）",
  "get": "拿到；到（get to：去到）", "go": "走，去（to go：带走）", "going": "去；进行（how's it going：最近怎么样）", "good": "好", "goodbye": "再见", "great": "太好了，很好",
  "has": "有", "have": "有（have a nice day：祝你愉快）", "haven't": "还没有（have not）", "head": "头", "hello": "你好；（电话里）喂", "help": "帮忙，帮助",
  "here": "这里（here you go：给你）", "here's": "这是（here is）", "hey": "嗨", "hi": "嗨，你好", "how": "怎么（how much：多少钱；how long：多久）", "how's": "怎么样（how is）", "hurt": "疼",
  "i": "我", "i'd": "我想要（I would）", "i'll": "我会（I will）", "i'm": "我是；我在（I am）", "i've": "我已经（I have）", "id": "证件（身份证、驾照）",
  "in": "在……里", "insert": "插（卡）", "interpreter": "（口头）翻译", "is": "是；在", "isn't": "不是（is not）", "it": "它，这个", "it's": "它是；它在（it is）",
  "item": "商品，东西", "items": "商品，东西", "just": "只是；刚刚",
  "keep": "继续（keep it up：继续加油）", "know": "知道",
  "later": "以后，晚一点", "learning": "正在学", "left": "左边", "library": "图书馆", "light": "灯；红绿灯", "like": "想要（would like）；喜欢", "little": "一点点",
  "long": "长；久（how long：多久）", "looking": "看；找（looking for：在找）", "lost": "迷路了；丢了", "lot": "场地（parking lot：停车场）；很多",
  "many": "很多（how many：几个，多少）", "me": "我", "meet": "见面，认识", "membership": "会员", "milk": "牛奶", "mine": "我的（东西）", "minutes": "分钟",
  "moment": "一会儿", "more": "更多，再来一些", "morning": "早上", "much": "很多（how much：多少钱）", "my": "我的",
  "name": "名字", "need": "需要", "next": "下一个（next to：在……旁边）", "nice": "好；高兴（nice to meet you：很高兴认识你）", "no": "不；没有",
  "nope": "不", "not": "不，不是", "now": "现在", "number": "号码",
  "of": "……的（of course：当然）", "office": "办公室（post office：邮局）", "oh": "哦", "ok": "好的", "okay": "好的，没问题",
  "on": "在（on the left：在左边；on Thursday：在星期四）", "one": "一；一个（this one：这一个）", "or": "还是，或者", "order": "点菜；订单", "our": "我们的",
  "out": "出（fill out：填写）", "over": "（over there：在那边）", "own": "自己的",
  "package": "包裹", "pardon": "请再说一遍", "parking": "停车（parking lot：停车场）", "past": "经过（go past：走过）", "pay": "付钱", "pen": "笔", "perfect": "太好了",
  "pharmacy": "药店", "phone": "电话，手机", "pill": "药片", "pills": "药片（多个）", "please": "请", "post": "邮政（post office：邮局）",
  "prescription": "处方，处方药", "pretty": "挺（pretty good：挺好的）", "price": "价格", "problem": "问题（no problem：没关系）", "question": "问题",
  "ready": "准备好", "receipt": "小票，收据", "rewards": "积分（rewards card：会员卡）", "right": "右边；对（right here：就在这里）",
  "sale": "打折", "say": "说", "seat": "座位（have a seat：请坐）", "second": "第二；一下", "see": "看，看见", "set": "好了（all set：都好了）", "shoe": "鞋（shoe store：鞋店）",
  "show": "给……看，指给……看", "sick": "生病", "sign": "签名", "size": "尺码，大小", "slowly": "慢慢地", "so": "这么，非常（so much：非常）；那", "some": "一些",
  "something": "一些东西", "sorry": "不好意思；（问）你说什么？", "speak": "说（语言）", "spell": "拼写", "stop": "车站；停", "store": "商店", "straight": "直的，一直往前", "sure": "当然，好的",
  "swipe": "刷（卡）", "take": "吃（药）；坐（车）；拿", "talk": "说话，聊天", "tap": "刷（卡），轻轻碰一下", "ten": "十", "thank": "谢谢", "thanks": "谢谢", "that": "那，那个",
  "that's": "那是（that is）", "the": "这个，那个（常常不用翻译）", "then": "然后", "there": "那里（over there：那边）", "this": "这，这个", "those": "那些", "three": "三",
  "thursday": "星期四", "time": "时间（take your time：不着急，慢慢来）", "to": "到，去", "today": "今天", "tom": "（名字）汤姆", "too": "也", "total": "总共", "turn": "转弯",
  "twelve": "十二", "twenty": "二十", "twice": "两次", "two": "二，两",
  "understand": "懂，明白", "up": "上（keep it up：继续加油）", "us": "我们", "use": "用", "very": "很",
  "wait": "等", "wang": "（姓）王", "want": "想要", "was": "是（过去）", "water": "水", "way": "方向，路（which way：往哪边）", "we": "我们", "weekend": "周末",
  "welcome": "欢迎（you're welcome：不客气）", "well": "好（feel well：舒服）", "what": "什么", "when": "什么时候", "whenever": "什么时候都可以", "where": "哪里", "which": "哪一个",
  "will": "会，将要", "with": "跟，和", "would": "（would you like：你想要……吗）", "write": "写（write down：写下来）",
  "yeah": "是的", "yes": "是的；要", "yet": "还（not yet：还没有）", "you": "你", "you're": "你是（you are）", "your": "你的",
};

// Look a word up: exact, then without a plural/possessive ending ("bags" -> "bag", "today's" -> "today").
export function meaning(word) {
  const w = word.toLowerCase().replace(/[’‘]/g, "'");
  return DICT[w] || DICT[w.replace(/'s$/, "")] || DICT[w.replace(/s$/, "")] || "";
}
