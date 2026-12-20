// The list of lessons shown on the home screen. Each lesson is plain data:
//   phrases: extra phrases the learner can say (the unfreeze kit always works too)
//   teach:   phrases listed on the lesson's intro screen
//   drills:  what the other person says; pick: how many random ones per session (0 = all, in order)
//   levels: pick by difficulty, unlocking harder lines with practice
//   slowFirst: offer a slow round before real speed
//   talk / talkRole: optional AI conversation at the end (scene name on the talk server, who the AI plays)
import { KIT } from "./kit.js";
import { LESSON0 } from "./lesson0.js";
import { LESSON1_PHRASES, LESSON1_TURNS } from "./lesson1.js";

export const LESSONS = [
  {
    number: 0,
    title: "不要怕，开口说",
    summary: "听不懂也能回答的几句话",
    intro: "外国人跟你说话，听不懂也没关系。学会下面这几句，什么时候都能用。",
    sample: "Sorry?",
    colour: "#ff5a3c",
    phrases: [],
    teach: KIT,
    drills: LESSON0,
    pick: 5,          // short sessions for a beginner
    levels: true,     // easy lines first; harder ones unlock with practice (pick.js)
    slowFirst: true,
  },
  {
    number: 1,
    title: "超市结账",
    summary: "从打招呼到拿小票，一整段对话",
    intro: "收银员说一句，你回答一句，从打招呼一直到说再见。听不懂就说 Sorry? 也可以。",
    sample: "Hi there!",
    colour: "#1f9d8b",
    scene: "超市收银",
    phrases: LESSON1_PHRASES,
    teach: LESSON1_PHRASES,
    drills: LESSON1_TURNS,
    pick: 0,
    slowFirst: true,
    talk: "checkout",      // scene name on the talk server: the AI conversation after the lesson
    talkRole: "收银员",
  },
];
