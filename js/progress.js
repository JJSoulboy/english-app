// Progress, saved only on this device (localStorage). Nothing is sent anywhere.
// Shape: { days: ["2026-12-19", ...], lessons: { "1": { times: 3, best: 8, of: 9 } },
//          unclear: { "thank": 2 } }   <- words a stranger may not catch yet, for practice later

const KEY = "progress";

export function today(date = new Date()) {
  // Local date, not UTC: practising at 9 pm must count for today.
  const pad = (n) => String(n).padStart(2, "0");
  return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
}

export function loadProgress(storage = localStorage) {
  try {
    const data = JSON.parse(storage.getItem(KEY) || "{}");
    return { days: Array.isArray(data.days) ? data.days : [], lessons: data.lessons || {}, unclear: data.unclear || {} };
  } catch {
    return { days: [], lessons: {}, unclear: {} };
  }
}

// Pure: returns the new progress after finishing a lesson.
export function withLessonDone(progress, lessonNumber, answered, total, day) {
  const old = progress.lessons[lessonNumber] || { times: 0, best: 0, of: total };
  return {
    ...progress,
    days: progress.days.includes(day) ? progress.days : [...progress.days, day].slice(-60),
    lessons: {
      ...progress.lessons,
      [lessonNumber]: { times: old.times + 1, best: Math.max(old.best, answered), of: total },
    },
  };
}

export function saveLessonDone(lessonNumber, answered, total, storage = localStorage) {
  const next = withLessonDone(loadProgress(storage), lessonNumber, answered, total, today());
  storage.setItem(KEY, JSON.stringify(next));
  return next;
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
