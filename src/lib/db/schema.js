import { index, integer, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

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
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const userSettings = pgTable("user_settings", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  timezone: text("timezone").notNull().default("Africa/Lagos"),
  primaryChannel: text("primary_channel").notNull().default("push"),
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
