import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  bigint,
  pgTable,
  text,
  time,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const id = () => uuid("id").primaryKey().defaultRandom();
const at = (name) => timestamp(name, { withTimezone: true, mode: "date" });
const createdAt = () => at("created_at").notNull().defaultNow();
const updatedAt = () => at("updated_at").notNull().defaultNow();
const userId = () =>
  uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" });

export const users = pgTable("users", {
  id: id(),
  name: text("name"),
  email: text("email").unique(),
  emailVerified: at("email_verified"),
  image: text("image"),
  // Google's stable account ID. Set on first sign-in.
  googleSub: text("google_sub").unique(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const userSettings = pgTable("user_settings", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  timezone: text("timezone").notNull().default("Africa/Lagos"),
  primaryChannel: text("primary_channel").notNull().default("push"),
  theme: text("theme").notNull().default("dark"),
  // Used from later phases. Defaults match the planned routine.
  dayStart: time("day_start").notNull().default("03:00"),
  wakeTime: time("wake_time").notNull().default("05:30"),
  bedTime: time("bed_time").notNull().default("00:00"),
  quietStart: time("quiet_start").notNull().default("00:00"),
  quietEnd: time("quiet_end").notNull().default("05:30"),
  personality: text("personality").notNull().default("friendly"),
  privacyMode: boolean("privacy_mode").notNull().default(false),
  dailyReminderLimit: integer("daily_reminder_limit").notNull().default(5),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const pushSubscriptions = pgTable(
  "push_subscriptions",
  {
    id: id(),
    userId: userId(),
    endpoint: text("endpoint").notNull(),
    p256dhEncrypted: text("p256dh_encrypted").notNull(),
    authEncrypted: text("auth_encrypted").notNull(),
    deviceLabel: text("device_label").notNull(),
    revokedAt: at("revoked_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("push_subscriptions_endpoint_unique").on(t.endpoint)],
);

export const telegramConnections = pgTable(
  "telegram_connections",
  {
    id: id(),
    userId: userId(),
    chatId: text("chat_id").notNull(),
    username: text("username"),
    revokedAt: at("revoked_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("telegram_connections_user_unique").on(t.userId),
    uniqueIndex("telegram_connections_chat_unique").on(t.chatId),
  ],
);

export const telegramLinkTokens = pgTable(
  "telegram_link_tokens",
  {
    id: id(),
    userId: userId(),
    tokenHash: text("token_hash").notNull(),
    expiresAt: at("expires_at").notNull(),
    usedAt: at("used_at"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("telegram_link_tokens_hash_unique").on(t.tokenHash)],
);

export const notificationOccurrences = pgTable(
  "notification_occurrences",
  {
    id: id(),
    userId: userId(),
    type: text("type").notNull(),
    dedupeKey: text("dedupe_key").notNull(),
    channel: text("channel").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    // When the dispatcher should next act on this row. Moves forward on retry.
    dueAt: at("due_at").notNull(),
    // The time originally asked for. Never changes.
    scheduledFor: at("scheduled_for").notNull(),
    expiresAt: at("expires_at").notNull(),
    // pending | processing | accepted | failed | expired
    status: text("status").notNull().default("pending"),
    leaseUntil: at("lease_until"),
    attemptCount: integer("attempt_count").notNull().default(0),
    lastError: text("last_error"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("notification_occurrences_dedupe_unique").on(t.userId, t.dedupeKey),
    index("notification_occurrences_due_index").on(t.status, t.dueAt),
    index("notification_occurrences_recent_index").on(t.userId, t.createdAt),
  ],
);

export const notificationAttempts = pgTable(
  "notification_attempts",
  {
    id: id(),
    userId: userId(),
    occurrenceId: uuid("occurrence_id")
      .notNull()
      .references(() => notificationOccurrences.id, { onDelete: "cascade" }),
    channel: text("channel").notNull(),
    targetId: uuid("target_id").notNull(),
    targetLabel: text("target_label").notNull(),
    attemptNo: integer("attempt_no").notNull(),
    // accepted | transient | permanent | gone. "accepted" means the provider took it, not that a device showed it.
    result: text("result").notNull(),
    statusCode: integer("status_code"),
    error: text("error"),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("notification_attempts_unique").on(t.occurrenceId, t.targetId, t.attemptNo),
    index("notification_attempts_recent_index").on(t.userId, t.createdAt),
  ],
);

// Phase 2 tables. Each feature starts writing to them in its own phase.
// (habit_id, user_id) style foreign keys stop one user's row pointing at another's.

// Weekdays are a bit mask: Monday = 1, Tuesday = 2 ... Sunday = 64. 127 is every day.
const weekdays = () => integer("weekdays").notNull().default(127);

export const habits = pgTable(
  "habits",
  {
    id: id(),
    userId: userId(),
    title: text("title").notNull(),
    // boolean | duration | quantity | check_in
    type: text("type").notNull().default("boolean"),
    target: integer("target").notNull().default(1),
    unit: text("unit"),
    weekdays: weekdays(),
    position: integer("position").notNull().default(0),
    pausedAt: at("paused_at"),
    archivedAt: at("archived_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique("habits_id_user_unique").on(t.id, t.userId),
    index("habits_user_index").on(t.userId, t.position),
    check("habits_type_check", sql`${t.type} in ('boolean','duration','quantity','check_in')`),
    check("habits_target_check", sql`${t.target} > 0`),
    check("habits_weekdays_check", sql`${t.weekdays} between 1 and 127`),
  ],
);

export const habitRecords = pgTable(
  "habit_records",
  {
    id: id(),
    userId: userId(),
    habitId: uuid("habit_id").notNull(),
    routineDate: date("routine_date").notNull(),
    amount: integer("amount").notNull().default(1),
    // manual | routine | focus | reminder
    source: text("source").notNull().default("manual"),
    // Set when another record caused this one, so it is never counted twice.
    sourceId: uuid("source_id"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    foreignKey({ columns: [t.habitId, t.userId], foreignColumns: [habits.id, habits.userId] }).onDelete("cascade"),
    unique("habit_records_source_unique").on(t.userId, t.source, t.sourceId),
    index("habit_records_day_index").on(t.userId, t.routineDate),
    check("habit_records_amount_check", sql`${t.amount} > 0`),
  ],
);

export const routineActivities = pgTable(
  "routine_activities",
  {
    id: id(),
    userId: userId(),
    title: text("title").notNull(),
    startTime: time("start_time").notNull(),
    durationMinutes: integer("duration_minutes").notNull(),
    weekdays: weekdays(),
    position: integer("position").notNull().default(0),
    remindersEnabled: boolean("reminders_enabled").notNull().default(true),
    advanceMinutes: integer("advance_minutes").notNull().default(0),
    habitId: uuid("habit_id"),
    archivedAt: at("archived_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique("routine_activities_id_user_unique").on(t.id, t.userId),
    // No cascade: habits are archived, so a linked habit is never silently removed.
    foreignKey({ columns: [t.habitId, t.userId], foreignColumns: [habits.id, habits.userId] }),
    index("routine_activities_user_index").on(t.userId, t.position),
    check("routine_activities_duration_check", sql`${t.durationMinutes} between 1 and 1440`),
    check("routine_activities_weekdays_check", sql`${t.weekdays} between 1 and 127`),
    check("routine_activities_advance_check", sql`${t.advanceMinutes} between 0 and 180`),
  ],
);

export const routineEntries = pgTable(
  "routine_entries",
  {
    id: id(),
    userId: userId(),
    activityId: uuid("activity_id").notNull(),
    routineDate: date("routine_date").notNull(),
    // completed | skipped | rescheduled. Upcoming, current and missed are computed from the clock.
    status: text("status").notNull(),
    rescheduledTo: time("rescheduled_to"),
    titleSnapshot: text("title_snapshot").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    foreignKey({
      columns: [t.activityId, t.userId],
      foreignColumns: [routineActivities.id, routineActivities.userId],
    }).onDelete("cascade"),
    unique("routine_entries_day_unique").on(t.activityId, t.routineDate),
    index("routine_entries_day_index").on(t.userId, t.routineDate),
    check("routine_entries_status_check", sql`${t.status} in ('completed','skipped','rescheduled')`),
  ],
);

export const dailyPriorities = pgTable(
  "daily_priorities",
  {
    id: id(),
    userId: userId(),
    routineDate: date("routine_date").notNull(),
    position: integer("position").notNull(),
    title: text("title").notNull(),
    completedAt: at("completed_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique("daily_priorities_slot_unique").on(t.userId, t.routineDate, t.position),
    check("daily_priorities_position_check", sql`${t.position} between 1 and 3`),
  ],
);

export const notificationSchedules = pgTable(
  "notification_schedules",
  {
    id: id(),
    userId: userId(),
    type: text("type").notNull(),
    // What the schedule belongs to (an activity or habit). Empty for general reminders.
    sourceId: uuid("source_id"),
    localTime: time("local_time").notNull(),
    weekdays: weekdays(),
    intervalMinMinutes: integer("interval_min_minutes"),
    intervalMaxMinutes: integer("interval_max_minutes"),
    version: integer("version").notNull().default(1),
    enabled: boolean("enabled").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("notification_schedules_user_index").on(t.userId, t.enabled),
    check("notification_schedules_weekdays_check", sql`${t.weekdays} between 1 and 127`),
  ],
);

export const dailyReviews = pgTable(
  "daily_reviews",
  {
    id: id(),
    userId: userId(),
    routineDate: date("routine_date").notNull(),
    wentWell: text("went_well"),
    didNotGoWell: text("did_not_go_well"),
    learned: text("learned"),
    distractions: text("distractions"),
    gratitude: text("gratitude"),
    improveTomorrow: text("improve_tomorrow"),
    rating: integer("rating"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique("daily_reviews_day_unique").on(t.userId, t.routineDate),
    check("daily_reviews_rating_check", sql`${t.rating} is null or ${t.rating} between 1 and 5`),
  ],
);

// Money is whole kobo, never a decimal.
const kobo = () => bigint("amount_kobo", { mode: "number" }).notNull();

export const expenses = pgTable(
  "expenses",
  {
    id: id(),
    userId: userId(),
    amountKobo: kobo(),
    category: text("category").notNull(),
    spentOn: date("spent_on").notNull(),
    description: text("description"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("expenses_date_index").on(t.userId, t.spentOn),
    check("expenses_amount_check", sql`${t.amountKobo} > 0`),
  ],
);

export const income = pgTable(
  "income",
  {
    id: id(),
    userId: userId(),
    amountKobo: kobo(),
    source: text("source").notNull(),
    category: text("category"),
    receivedOn: date("received_on").notNull(),
    description: text("description"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("income_date_index").on(t.userId, t.receivedOn),
    check("income_amount_check", sql`${t.amountKobo} > 0`),
  ],
);

export const personalGoals = pgTable(
  "personal_goals",
  {
    id: id(),
    userId: userId(),
    title: text("title").notNull(),
    description: text("description"),
    category: text("category"),
    // daily | weekly | monthly | yearly
    period: text("period").notNull(),
    target: integer("target"),
    progress: integer("progress").notNull().default(0),
    deadline: date("deadline"),
    completedAt: at("completed_at"),
    archivedAt: at("archived_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("personal_goals_user_index").on(t.userId, t.period),
    check("personal_goals_period_check", sql`${t.period} in ('daily','weekly','monthly','yearly')`),
    check("personal_goals_progress_check", sql`${t.progress} >= 0`),
  ],
);
