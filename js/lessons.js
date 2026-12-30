// The lessons, in the order to learn them. Each is a path of small steps (see lesson-help.js for the format).
import { LESSON_HELP } from "./lesson-help.js";
import { LESSON_WAY } from "./lesson-way.js";
import { LESSON_YOU } from "./lesson-you.js";
import { LESSON_SHOP } from "./lesson-shop.js";

export const LESSONS = [LESSON_HELP, LESSON_WAY, LESSON_YOU, LESSON_SHOP];

// All things said in a step, whether it has a fixed list or a pool to pick from.
export const itemsOf = (step) => step.items || step.pool;
