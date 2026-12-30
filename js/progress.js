// Progress, saved only on this device (localStorage). Nothing is sent anywhere.
// Shape: { days: ["2026-12-19", ...],     <- days practised, for the streak
//          steps: { "help/unheard": 2 },  <- steps finished (lesson/step), and how often
//          unclear: { "thank": 2 },       <- words a stranger may not catch yet, for practice later
//          lessons: { "1": { times: 3 } } } <- from before there were steps; still counts in the total

const KEY = "progress";

export function today(date = new Date()) {
  // Local date, not UTC: practising at 9 pm must count for today.
  const pad = (n) => String(n).padStart(2, "0");
  return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
}

export function loadProgress(storage = localStorage) {
  try {
    const data = JSON.parse(storage.getItem(KEY) || "{}");
    return {
      days: Array.isArray(data.days) ? data.days : [],
      lessons: data.lessons || {},
      steps: data.steps || {},
      unclear: data.unclear || {},
    };
  } catch {
    return { days: [], lessons: {}, steps: {}, unclear: {} };
  }
}

// Pure: the new progress after finishing a step.
export function withStepDone(progress, key, day) {
  const days = progress.days.includes(day) ? progress.days : [...progress.days, day].slice(-60);
  return { ...progress, days, steps: { ...progress.steps, [key]: (progress.steps[key] || 0) + 1 } };
}

export function saveStepDone(key, storage = localStorage) {
  storage.setItem(KEY, JSON.stringify(withStepDone(loadProgress(storage), key, today())));
}

export const stepKey = (lesson, step) => lesson.id + "/" + step.id;

// How many times anything was practised.
export function practised(progress) {
  const sum = (counts) => counts.reduce((total, n) => total + n, 0);
  return sum(Object.values(progress.steps)) + sum(Object.values(progress.lessons).map((one) => one.times || 0));
}

// What to do next: the first step not done yet; when all are done, the one practised least.
export function nextStep(progress, lessons) {
  const all = lessons.flatMap((lesson) => lesson.steps.map((one, step) => ({ lesson, step, times: progress.steps[stepKey(lesson, one)] || 0 })));
  return all.find(({ times }) => !times) || all.reduce((least, one) => (one.times < least.times ? one : least));
}

// How many days in a row up to today (or up to yesterday, if not practised yet today).
export function streak(days, day) {
  const set = new Set(days);
  const date = new Date(day + "T12:00:00");
  if (!set.has(day)) date.setDate(date.getDate() - 1);
  let count = 0;
  while (set.has(today(date))) {
    count++;
    date.setDate(date.getDate() - 1);
  }
  return count;
}

// Pure: count words that were unclear this time.
export function withUnclearWords(progress, list) {
  const unclear = { ...(progress.unclear || {}) };
  for (const word of list) unclear[word] = (unclear[word] || 0) + 1;
  return { ...progress, unclear };
}

export function saveUnclearWords(list, storage = localStorage) {
  if (!list.length) return;
  storage.setItem(KEY, JSON.stringify(withUnclearWords(loadProgress(storage), list)));
}
