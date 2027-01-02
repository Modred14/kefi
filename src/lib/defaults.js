import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { habits, routineActivities } from "./db/schema.js";

// [key, title, type, target, unit]
export const DEFAULT_HABITS = [
  ["pray", "Pray", "boolean", 1, null],
  ["bed", "Lay my bed", "boolean", 1, null],
  ["exercise", "Exercise", "duration", 40, "min"],
  ["hygiene", "Personal hygiene", "boolean", 1, null],
  ["skincare", "Skincare", "check_in", 2, "times"],
  ["water", "Drink water", "check_in", 8, "glasses"],
  ["code", "Code", "duration", 180, "min"],
  ["academic", "Read academic work", "duration", 120, "min"],
  ["pages", "Read 10 pages", "quantity", 10, "pages"],
  ["learn", "Learn something new", "boolean", 1, null],
  ["income", "Income-generating activity", "boolean", 1, null],
  ["clients", "Reach out to clients", "boolean", 1, null],
  ["expenses", "Track expenses", "boolean", 1, null],
  ["social", "Socialize or relax", "boolean", 1, null],
  ["review", "Review my day", "boolean", 1, null],
  ["plan", "Plan tomorrow", "boolean", 1, null],
];

// [start, minutes, title]
export const DEFAULT_ROUTINE = [
  ["05:30", 10, "Wake up and pray"],
  ["05:40", 10, "Water, brush teeth, lay bed"],
  ["05:50", 40, "Exercise"],
  ["06:30", 10, "Cool down"],
  ["06:40", 20, "Bath and skincare"],
  ["07:00", 15, "Plan the day"],
  ["07:15", 45, "Academic reading"],
  ["08:00", 30, "Breakfast"],
  ["08:30", 210, "Lectures or work"],
  ["12:00", 30, "Lunch"],
  ["12:30", 90, "Coding"],
  ["14:00", 120, "Lectures, meetings or errands"],
  ["16:00", 30, "Power nap"],
  ["16:30", 90, "Business and clients"],
  ["18:00", 60, "Socialize"],
  ["19:00", 30, "Dinner"],
  ["19:30", 90, "Reading and assignments"],
  ["21:00", 120, "Coding and money"],
  ["23:00", 20, "Personal development"],
  ["23:20", 20, "Bath and skincare"],
  ["23:40", 10, "Expenses and review"],
  ["23:50", 10, "Plan tomorrow and pray"],
  ["00:00", 330, "Sleep"],
];

/** The same user and key always give the same id, so seeding twice inserts nothing. */
export function defaultId(userId, key) {
  const hex = createHash("sha256").update(`kefi:${userId}:${key}`).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

/** Adds the starting routine and habits once. Existing rows, edited or archived, are left alone. */
export async function ensureDefaults(db, userId) {
  const [habit] = await db.select({ id: habits.id }).from(habits).where(eq(habits.userId, userId)).limit(1);
  if (!habit) {
    await db
      .insert(habits)
      .values(
        DEFAULT_HABITS.map(([key, title, type, target, unit], position) => ({
          id: defaultId(userId, `habit:${key}`),
          userId,
          title,
          type,
          target,
          unit,
          position,
        })),
      )
      .onConflictDoNothing();
  }
  const [activity] = await db
    .select({ id: routineActivities.id })
    .from(routineActivities)
    .where(eq(routineActivities.userId, userId))
    .limit(1);
  if (!activity) {
    await db
      .insert(routineActivities)
      .values(
        DEFAULT_ROUTINE.map(([startTime, durationMinutes, title], position) => ({
          id: defaultId(userId, `routine:${startTime}`),
          userId,
          title,
          startTime,
          durationMinutes,
          position,
        })),
      )
      .onConflictDoNothing();
  }
}
