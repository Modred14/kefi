// How today's numbers are calculated. Used by the server and the browser.

export const isMet = (habit) => habit.amount >= habit.target;

/** Average of each habit's share of its target, capped at 100% per habit. */
export function dayProgress(habits) {
  if (!habits.length) return { percent: 0, done: 0, total: 0 };
  const share = habits.reduce((sum, h) => sum + Math.min(h.amount / h.target, 1), 0) / habits.length;
  // Never show 100% while something is still unfinished.
  const done = habits.filter(isMet).length;
  const percent = done === habits.length ? 100 : Math.min(Math.round(share * 100), 99);
  return { percent, done, total: habits.length };
}

// A day counts towards the streak when at least half of its habits were met.
export const dayCounts = ({ done, total }) => total > 0 && done * 2 >= total;

export function kefiMessage({ minutes, done, total, openPriorities, priorities }) {
  if (minutes < 5 * 60) return "It is late. Sleep is part of the plan too.";
  if (total && done === total) return "Every habit for today is done. Rest well.";
  if (!priorities) return "Pick up to three things that matter today.";
  if (openPriorities && minutes >= 12 * 60) return `${openPriorities} ${openPriorities === 1 ? "priority is" : "priorities are"} still open.`;
  if (!total) return "No habits are scheduled today.";
  if (!done) return "Nothing ticked yet. Start with the easiest one.";
  return `${done} of ${total} done. ${total - done} to go.`;
}
