import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "./helpers.js";
import { loadDashboard } from "../src/lib/dashboard.js";
import { currentAndNext, greeting, routineDate, weekdayBit } from "../src/lib/day.js";
import { habitRecords, habits, users, userSettings } from "../src/lib/db/schema.js";
import { DEFAULT_HABITS, DEFAULT_ROUTINE, defaultId, ensureDefaults } from "../src/lib/defaults.js";
import { OWNER_ID } from "../src/lib/owner.js";
import { dayProgress, kefiMessage } from "../src/lib/progress.js";
import { addProgress, removePriority, savePriority, undoProgress } from "../src/lib/records.js";

// Lagos is UTC+1.
const at = (utc) => new Date(`${utc}:00Z`);
const NOON = at("2027-03-10T11:00");
const TODAY = "2027-03-10";
const habit = (key) => defaultId(OWNER_ID, `habit:${key}`);

describe("routine day", () => {
  const day = (utc) => routineDate(at(utc), "Africa/Lagos", "03:00");

  it("rolls over at 03:00 local, not midnight", () => {
    expect(day("2027-03-10T22:59")).toBe("2027-03-10"); // 23:59
    expect(day("2027-03-10T23:00")).toBe("2027-03-10"); // 00:00
    expect(day("2027-03-11T01:59")).toBe("2027-03-10"); // 02:59
    expect(day("2027-03-11T02:00")).toBe("2027-03-11"); // 03:00
    expect(day("2026-12-31T23:30")).toBe("2026-12-31");
  });

  it("finds the current and next activity, including sleep after midnight", () => {
    const list = DEFAULT_ROUTINE.map(([startTime, durationMinutes, title]) => ({ startTime, durationMinutes, title }));
    const now = (utc) => currentAndNext(list, at(utc), "Africa/Lagos", "03:00");
    expect(now("2027-03-10T11:45")).toMatchObject({ current: { title: "Coding" }, next: { startTime: "14:00" }, minutesUntilNext: 75 });
    expect(now("2027-03-11T00:00")).toMatchObject({ current: { title: "Sleep" }, next: null });
    expect(now("2027-03-10T03:00")).toMatchObject({ current: null, next: { startTime: "05:30" }, minutesUntilNext: 90 });
  });

  it("knows weekdays and greetings", () => {
    expect(weekdayBit("2027-03-08")).toBe(1); // Monday
    expect(weekdayBit("2027-03-14")).toBe(64);
    expect([greeting(6 * 60), greeting(13 * 60), greeting(20 * 60), greeting(60)]).toEqual(["Good morning", "Good afternoon", "Good evening", "Good evening"]);
  });
});

describe("progress", () => {
  it("caps each habit and never rounds up to 100", () => {
    expect(dayProgress([])).toEqual({ percent: 0, done: 0, total: 0 });
    expect(dayProgress([{ amount: 500, target: 10 }, { amount: 0, target: 1 }]).percent).toBe(50);
    expect(dayProgress([{ amount: 199, target: 200 }]).percent).toBe(99);
  });

  it("words the message from the facts given", () => {
    const base = { minutes: 13 * 60, done: 3, total: 16, priorities: 2, openPriorities: 1 };
    expect(kefiMessage(base)).toBe("1 priority is still open.");
    expect(kefiMessage({ ...base, openPriorities: 0 })).toBe("3 of 16 done. 13 to go.");
    expect(kefiMessage({ ...base, minutes: 60 })).toContain("Sleep");
  });
});

describe("dashboard data", () => {
  let db;
  beforeEach(async () => {
    db = await createTestDb();
    await ensureDefaults(db, OWNER_ID);
    // Pretend the habits have existed for a while.
    await db.update(habits).set({ createdAt: at("2027-03-01T10:00") });
  });

  it("seeds once and leaves edits alone", async () => {
    await db.update(habits).set({ title: "Edited" });
    await Promise.all([ensureDefaults(db, OWNER_ID), ensureDefaults(db, OWNER_ID)]);
    const data = await loadDashboard(db, OWNER_ID, NOON);
    expect(data.habits).toHaveLength(DEFAULT_HABITS.length);
    expect(data.activities).toHaveLength(DEFAULT_ROUTINE.length);
    expect(data.habits[0].title).toBe("Edited");
  });

  it("counts a yes/no habit once and a retried request once", async () => {
    const pray = { habitId: habit("pray"), date: TODAY, amount: 1, requestId: randomUUID() };
    await addProgress(db, OWNER_ID, pray);
    expect(await addProgress(db, OWNER_ID, { ...pray, requestId: randomUUID() })).toBe(1);
    const code = { habitId: habit("code"), date: TODAY, amount: 30, requestId: randomUUID() };
    await addProgress(db, OWNER_ID, code);
    expect(await addProgress(db, OWNER_ID, code)).toBe(30);
    expect(await addProgress(db, OWNER_ID, { ...code, requestId: randomUUID() })).toBe(60);
    expect(await undoProgress(db, OWNER_ID, code)).toBe(30);
  });

  it("refuses another user's habit", async () => {
    const [other] = await db.insert(users).values({ email: "two@example.com" }).returning();
    await db.insert(userSettings).values({ userId: other.id });
    const input = { habitId: habit("pray"), date: TODAY, amount: 1, requestId: randomUUID() };
    expect(await addProgress(db, other.id, input)).toBe(null);
    expect(await undoProgress(db, other.id, input)).toBe(null);
  });

  it("builds the streak from finished days without breaking on an unfinished today", async () => {
    const half = (date) =>
      db.insert(habitRecords).values(
        ["pray", "bed", "hygiene", "learn", "income", "clients", "expenses", "social"].map((key) => ({
          userId: OWNER_ID,
          habitId: habit(key),
          routineDate: date,
        })),
      );
    await half("2027-03-07"); // 8 March has nothing, so the run stops there
    await half("2027-03-09");
    expect((await loadDashboard(db, OWNER_ID, NOON)).streak).toBe(1);
    await half(TODAY);
    expect((await loadDashboard(db, OWNER_ID, NOON)).streak).toBe(2);
    await half("2027-03-08");
    expect((await loadDashboard(db, OWNER_ID, NOON)).streak).toBe(4);
  });

  it("saves, changes and removes priorities for one day only", async () => {
    await savePriority(db, OWNER_ID, { date: TODAY, position: 2, title: "Ship", done: false });
    await savePriority(db, OWNER_ID, { date: TODAY, position: 2, title: "Ship it", done: true });
    expect((await loadDashboard(db, OWNER_ID, NOON)).priorities).toEqual([{ position: 2, title: "Ship it", done: true }]);
    expect((await loadDashboard(db, OWNER_ID, at("2027-03-11T11:00"))).priorities).toEqual([]);
    await removePriority(db, OWNER_ID, { date: TODAY, position: 2 });
    expect((await loadDashboard(db, OWNER_ID, NOON)).priorities).toEqual([]);
  });
});
