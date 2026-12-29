// Chinese meanings for the words in the lessons (and common words the AI cashier uses).
// Meanings are for how the word is used in these conversations; tap a word to see it.
// Words not here are looked up by the AI in their sentence (talk server /talk/define), when it's available.
export const DICT = {
  "a": "一个", "about": "关于；大约", "again": "再，又一次", "ahead": "向前（go ahead：请吧，继续）",
  "all": "全部", "alright": "好的", "an": "一个", "and": "和", "anything": "任何东西", "appointment": "预约",
  "are": "是（you are：你是）", "awesome": "太好了", "bag": "袋子", "bags": "袋子（多个）", "be": "是",
  "beautiful": "美丽的；（天气）很好", "before": "以前", "birth": "出生（date of birth：出生日期）",
  "bus": "公交车", "bye": "再见", "calling": "打电话", "can": "可以，能", "card": "卡（银行卡、会员卡）",
  "cash": "现金", "cents": "分（钱）", "change": "零钱；改变", "check": "检查", "coffee": "咖啡",
  "coupon": "优惠券", "credit": "信用（credit card：信用卡）", "date": "日期", "day": "天，日子",
  "debit": "借记（debit card：借记卡）", "did": "做了（过去式，用来提问）", "do": "做（也用来提问）",
  "doctor": "医生", "doesn't": "不（does not）", "dollars": "美元", "don't": "不（do not）",
  "downtown": "市中心", "drink": "喝；饮料", "else": "别的", "english": "英语", "enjoy": "享受，玩得开心",
  "everything": "所有东西", "excuse": "原谅（excuse me：请问，不好意思）", "fifty": "五十",
  "fill": "填（fill out：填写）", "find": "找到", "fine": "好的，可以", "five": "五", "for": "为了，给",
  "form": "表格", "forty": "四十", "four": "四", "gas": "煤气", "get": "得到，拿", "go": "去（to go：带走）",
  "going": "进行（how's it going：最近怎么样）", "good": "好", "goodbye": "再见", "great": "很好",
  "hand": "手（give a hand：帮忙）", "have": "有", "hello": "你好", "help": "帮助", "here": "这里",
  "here's": "这是（here is）", "hi": "你好", "how": "怎么，怎样", "how's": "怎么样（how is）", "i": "我",
  "i'm": "我是（I am）", "in": "在……里；（时间）……后", "insert": "插入", "is": "是", "isn't": "不是（is not）",
  "it": "它，这", "item": "商品，东西", "items": "商品，东西", "know": "知道", "like": "喜欢；想要（would like）",
  "little": "一点点", "me": "我", "medication": "药", "membership": "会员", "meter": "表（煤气表、电表）",
  "minutes": "分钟", "moment": "一会儿", "morning": "早上", "much": "很多", "my": "我的", "name": "名字",
  "need": "需要", "nice": "好的，不错", "no": "不，没有", "nope": "不", "number": "号码", "of": "的",
  "office": "办公室（post office：邮局）", "ok": "好的", "okay": "好的，没问题", "one": "一", "or": "或者，还是",
  "order": "点菜；订单", "our": "我们的", "out": "出（fill out：填写）", "package": "包裹", "pardon": "请再说一遍",
  "pay": "付钱", "perfect": "太好了", "pharmacy": "药店", "phone": "电话", "please": "请", "post": "邮政（post office：邮局）",
  "prescription": "处方，处方药", "price": "价格", "problem": "问题（no problem：没问题）", "question": "问题",
  "quick": "快的，简单的", "ready": "准备好", "receipt": "小票，收据", "rewards": "奖励（rewards card：会员卡）",
  "right": "马上；对的", "sale": "打折", "say": "说", "seat": "座位（have a seat：请坐）", "second": "一秒；一下",
  "see": "看", "set": "好了，准备好", "sign": "签名", "slowly": "慢慢地", "so": "所以；那么", "something": "一些东西",
  "sorry": "对不起；（问）你说什么？", "speak": "说（语言）", "started": "开始（get started：开始）", "store": "商店",
  "sure": "当然", "taken": "吃过（药）；拿", "talk": "说话，聊天", "tap": "刷（卡），轻点", "tasting": "尝起来",
  "thank": "谢谢", "thanks": "谢谢", "that": "那，那个", "that'll": "那会是（that will）", "that's": "那是（that is）",
  "the": "这个，那个", "there": "那里（hi there：你好）", "this": "这，这个", "those": "那些", "three": "三",
  "time": "时间", "to": "到，去", "today": "今天", "too": "也", "total": "总共", "twelve": "十二", "twenty": "二十",
  "two": "二", "understand": "明白，听懂", "us": "我们", "very": "很", "want": "想要", "water": "水", "we": "我们",
  "welcome": "欢迎（you're welcome：不客气）", "what": "什么", "whenever": "任何时候", "where": "哪里",
  "will": "将要，会", "with": "和……一起", "would": "会（would you like：你想要……吗）", "yeah": "是的",
  "yes": "是，对", "you": "你", "you're": "你是（you are）", "your": "你的",
  // Not in the lesson lines, but in the suggested answers:
  "am": "是（I am：我是）", "any": "任何，一些", "bring": "带来", "brought": "带来了",
  "buy": "买", "can't": "不能，不会", "didn't": "没有（did not）", "doing": "在做（how are you doing：你好吗）",
  "has": "有", "haven't": "还没有（have not）", "i'd": "我想要（I would）", "i'll": "我会（I will）",
  "i've": "我已经（I have）", "it's": "它是，这是（it is）", "just": "只；刚刚", "later": "以后，晚一点",
  "mine": "我的（东西）", "more": "更多，更", "not": "不，不是", "now": "现在",
  "own": "自己的", "some": "一些", "use": "用", "wait": "等",
  "was": "是（过去）", "well": "好；那么", "yet": "还（not yet：还没有）",
};

// Look a word up: exact, then without a plural/possessive ending ("bags" -> "bag", "today's" -> "today").
export function meaning(word) {
  const w = word.toLowerCase().replace(/[’‘]/g, "'");
  return DICT[w] || DICT[w.replace(/'s$/, "")] || DICT[w.replace(/s$/, "")] || "";
}
