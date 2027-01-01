import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { sha256 } from "../crypto.js";
import {
  notificationAttempts,
  notificationOccurrences,
  pushSubscriptions,
  telegramConnections,
  userSettings,
} from "../db/schema.js";

export const TEST_DELAY_SECONDS = 120;
// Longer than the 30-minute safety sweep, so a lost wake-up can still be recovered.
export const GRACE_MINUTES = 35;

function clockTime(date, timeZone) {
  return new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(date);
}

export async function getSettings(db, userId) {
  const [settings] = await db.select().from(userSettings).where(eq(userSettings.userId, userId));
  return settings;
}

/** Creates a test notification. The same requestId always returns the same row. */
export async function createTestOccurrence(db, userId, { channel, mode, requestId }, now = new Date()) {
  const { timezone } = await getSettings(db, userId);
  const dueAt = mode === "delayed" ? new Date(now.getTime() + TEST_DELAY_SECONDS * 1000) : now;
  const dedupeKey = `test:${requestId}`;
  const [created] = await db
    .insert(notificationOccurrences)
    .values({
      userId,
      type: "test",
      dedupeKey,
      channel,
      title: mode === "delayed" ? "Kefi scheduled test" : "Kefi test",
      body: `${mode === "delayed" ? "Due" : "Sent"} at ${clockTime(dueAt, timezone)} (${timezone}).`,
      dueAt,
      scheduledFor: dueAt,
      expiresAt: new Date(dueAt.getTime() + GRACE_MINUTES * 60_000),
    })
    .onConflictDoNothing()
    .returning();
  if (created) return { occurrence: created, created: true };
  const [existing] = await db
    .select()
    .from(notificationOccurrences)
    .where(and(eq(notificationOccurrences.userId, userId), eq(notificationOccurrences.dedupeKey, dedupeKey)));
  return { occurrence: existing, created: false };
}

export async function getStatus(db, userId) {
  const settings = await getSettings(db, userId);
  const devices = await db
    .select()
    .from(pushSubscriptions)
    .where(and(eq(pushSubscriptions.userId, userId), isNull(pushSubscriptions.revokedAt)))
    .orderBy(desc(pushSubscriptions.createdAt));
  const [telegram] = await db
    .select()
    .from(telegramConnections)
    .where(and(eq(telegramConnections.userId, userId), isNull(telegramConnections.revokedAt)));
  const occurrences = await db
    .select()
    .from(notificationOccurrences)
    .where(eq(notificationOccurrences.userId, userId))
    .orderBy(desc(notificationOccurrences.createdAt))
    .limit(10);
  const attempts = occurrences.length
    ? await db
        .select()
        .from(notificationAttempts)
        .where(inArray(notificationAttempts.occurrenceId, occurrences.map((o) => o.id)))
        .orderBy(desc(notificationAttempts.createdAt))
    : [];
  const [lastAttempt] = await db
    .select()
    .from(notificationAttempts)
    .where(eq(notificationAttempts.userId, userId))
    .orderBy(desc(notificationAttempts.createdAt))
    .limit(1);
  const [lastAccepted] = await db
    .select()
    .from(notificationAttempts)
    .where(and(eq(notificationAttempts.userId, userId), eq(notificationAttempts.result, "accepted")))
    .orderBy(desc(notificationAttempts.createdAt))
    .limit(1);

  const attempt = (a) =>
    a && {
      id: a.id,
      channel: a.channel,
      target: a.targetLabel,
      result: a.result,
      statusCode: a.statusCode,
      error: a.error,
      at: a.createdAt,
    };

  // Never send endpoints or keys back to the browser; a hash is enough to recognise this device.
  return {
    channel: settings.primaryChannel,
    timezone: settings.timezone,
    devices: devices.map((d) => ({ id: d.id, label: d.deviceLabel, endpointHash: sha256(d.endpoint), createdAt: d.createdAt })),
    telegram: telegram ? { username: telegram.username, connectedAt: telegram.updatedAt } : null,
    lastAttempt: attempt(lastAttempt) ?? null,
    lastAccepted: attempt(lastAccepted) ?? null,
    history: occurrences.map((o) => ({
      id: o.id,
      title: o.title,
      body: o.body,
      channel: o.channel,
      status: o.status,
      scheduledFor: o.scheduledFor,
      lastError: o.lastError,
      attempts: attempts.filter((a) => a.occurrenceId === o.id).map(attempt),
    })),
  };
}
