import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { defaultId } from "./defaults.js";
import { dailyPriorities, habitRecords, habits } from "./db/schema.js";

async function findHabit(db, userId, habitId) {
  const [habit] = await db
    .select()
    .from(habits)
    .where(and(eq(habits.id, habitId), eq(habits.userId, userId), isNull(habits.archivedAt)));
  return habit;
}

const onDay = (userId, habitId, date) =>
  and(eq(habitRecords.userId, userId), eq(habitRecords.habitId, habitId), eq(habitRecords.routineDate, date));

async function total(db, userId, habitId, date) {
  const [row] = await db
    .select({ amount: sql`coalesce(sum(${habitRecords.amount}), 0)`.mapWith(Number) })
    .from(habitRecords)
    .where(onDay(userId, habitId, date));
  return row.amount;
}

/** Adds progress. Repeating a request id changes nothing. Returns null if the habit is not yours. */
export async function addProgress(db, userId, { habitId, date, amount, requestId }) {
  const habit = await findHabit(db, userId, habitId);
  if (!habit) return null;
  const yesNo = habit.type === "boolean";
  await db
    .insert(habitRecords)
    .values({
      userId,
      habitId,
      routineDate: date,
      amount: yesNo ? 1 : amount,
      // A yes/no habit can only be done once a day, however many requests arrive.
      sourceId: yesNo ? defaultId(userId, `done:${habitId}:${date}`) : requestId,
    })
    .onConflictDoNothing();
  return total(db, userId, habitId, date);
}

/** Removes the latest entry typed in by hand for that day. Returns the new total. */
export async function undoProgress(db, userId, { habitId, date }) {
  if (!(await findHabit(db, userId, habitId))) return null;
  const [latest] = await db
    .select({ id: habitRecords.id })
    .from(habitRecords)
    .where(and(onDay(userId, habitId, date), eq(habitRecords.source, "manual")))
    .orderBy(desc(habitRecords.createdAt))
    .limit(1);
  if (latest) await db.delete(habitRecords).where(and(eq(habitRecords.id, latest.id), eq(habitRecords.userId, userId)));
  return total(db, userId, habitId, date);
}

export async function savePriority(db, userId, { date, position, title, done }) {
  const completedAt = done ? new Date() : null;
  await db
    .insert(dailyPriorities)
    .values({ userId, routineDate: date, position, title, completedAt })
    .onConflictDoUpdate({
      target: [dailyPriorities.userId, dailyPriorities.routineDate, dailyPriorities.position],
      set: { title, completedAt, updatedAt: new Date() },
    });
}

export async function removePriority(db, userId, { date, position }) {
  await db
    .delete(dailyPriorities)
    .where(
      and(eq(dailyPriorities.userId, userId), eq(dailyPriorities.routineDate, date), eq(dailyPriorities.position, position)),
    );
}
