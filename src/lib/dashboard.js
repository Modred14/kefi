import { and, asc, eq, gte, isNull, sql } from "drizzle-orm";
import { addDays, routineDate, weekdayBit } from "./day.js";
import { defaultId } from "./defaults.js";
import { dailyPriorities, habitRecords, habits, routineActivities, userSettings } from "./db/schema.js";
import { dayCounts, dayProgress } from "./progress.js";

const STREAK_WINDOW_DAYS = 400;

export async function currentDay(db, userId, now = new Date()) {
  const [settings] = await db.select().from(userSettings).where(eq(userSettings.userId, userId));
  return { date: routineDate(now, settings.timezone, settings.dayStart), timeZone: settings.timezone, dayStart: settings.dayStart };
}

const activeHabits = (db, userId) =>
  db
    .select()
    .from(habits)
    .where(and(eq(habits.userId, userId), isNull(habits.archivedAt), isNull(habits.pausedAt)))
    .orderBy(asc(habits.position));

/** Consecutive counting days ending today. An unfinished today does not break the run. */
export function streakFrom(today, list, totals, startedOn) {
  const countsOn = (date) => {
    const scheduled = list.filter((h) => h.weekdays & weekdayBit(date) && startedOn(h) <= date);
    // A day with nothing scheduled neither adds to the streak nor breaks it.
    if (!scheduled.length) return null;
    return dayCounts(dayProgress(scheduled.map((h) => ({ target: h.target, amount: totals.get(`${h.id}:${date}`) ?? 0 }))));
  };
  const first = list.map(startedOn).sort()[0];
  let streak = countsOn(today) ? 1 : 0;
  for (let date = addDays(today, -1); first && date >= first; date = addDays(date, -1)) {
    const counts = countsOn(date);
    if (counts === false) break;
    if (counts) streak += 1;
  }
  return streak;
}

export async function loadDashboard(db, userId, now = new Date()) {
  const day = await currentDay(db, userId, now);
  const [list, activities, priorities, records] = await Promise.all([
    activeHabits(db, userId),
    db
      .select()
      .from(routineActivities)
      .where(and(eq(routineActivities.userId, userId), isNull(routineActivities.archivedAt))),
    db
      .select()
      .from(dailyPriorities)
      .where(and(eq(dailyPriorities.userId, userId), eq(dailyPriorities.routineDate, day.date))),
    db
      .select({
        habitId: habitRecords.habitId,
        date: habitRecords.routineDate,
        amount: sql`sum(${habitRecords.amount})`.mapWith(Number),
      })
      .from(habitRecords)
      .where(and(eq(habitRecords.userId, userId), gte(habitRecords.routineDate, addDays(day.date, -STREAK_WINDOW_DAYS))))
      .groupBy(habitRecords.habitId, habitRecords.routineDate),
  ]);

  const totals = new Map(records.map((r) => [`${r.habitId}:${r.date}`, r.amount]));
  const bit = weekdayBit(day.date);
  // Habits that get a one-tap button at the top of the screen.
  const quick = new Set(["water", "code", "academic"].map((key) => defaultId(userId, `habit:${key}`)));
  const startedOn = (habit) => routineDate(habit.createdAt, day.timeZone, day.dayStart);

  return {
    ...day,
    habits: list
      .filter((h) => h.weekdays & bit)
      .map(({ id, title, type, target, unit }) => ({ id, title, type, target, unit, amount: totals.get(`${id}:${day.date}`) ?? 0, quick: quick.has(id) })),
    activities: activities
      .filter((a) => a.weekdays & bit)
      .map(({ id, title, startTime, durationMinutes }) => ({ id, title, startTime, durationMinutes })),
    priorities: priorities
      .map((p) => ({ position: p.position, title: p.title, done: Boolean(p.completedAt) }))
      .sort((a, b) => a.position - b.position),
    streak: streakFrom(day.date, list, totals, startedOn),
  };
}
