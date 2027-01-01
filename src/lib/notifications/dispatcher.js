import { and, eq, sql } from "drizzle-orm";
import { notificationAttempts, notificationOccurrences } from "../db/schema.js";

export const LEASE_SECONDS = 90;
export const EARLY_TOLERANCE_SECONDS = 5;
export const MAX_ATTEMPTS = 4;
export const RETRY_MINUTES = [1, 5, 15];
const BATCH = 10;

/** Marks overdue rows expired so that downtime never produces a backlog. */
async function expireStale(db, now) {
  const iso = now.toISOString();
  const result = await db.execute(sql`
    UPDATE notification_occurrences
    SET status = 'expired', lease_until = NULL, updated_at = ${iso}::timestamptz
    WHERE expires_at <= ${iso}::timestamptz
      AND (status = 'pending' OR (status = 'processing' AND lease_until < ${iso}::timestamptz))
    RETURNING id
  `);
  return result.rows.length;
}

/**
 * Atomically takes ownership of due rows. A single statement, because the Neon
 * HTTP driver has no interactive transactions. Concurrent runs skip locked rows.
 */
async function claimDue(db, now, onlyId) {
  const iso = now.toISOString();
  const dueBy = new Date(now.getTime() + EARLY_TOLERANCE_SECONDS * 1000).toISOString();
  const lease = new Date(now.getTime() + LEASE_SECONDS * 1000).toISOString();
  const result = await db.execute(sql`
    UPDATE notification_occurrences
    SET status = 'processing', lease_until = ${lease}::timestamptz,
        attempt_count = attempt_count + 1, updated_at = ${iso}::timestamptz
    WHERE id IN (
      SELECT id FROM notification_occurrences
      WHERE ((status = 'pending' AND due_at <= ${dueBy}::timestamptz)
          OR (status = 'processing' AND lease_until < ${iso}::timestamptz))
        AND expires_at > ${iso}::timestamptz
        ${onlyId ? sql`AND id = ${onlyId}::uuid` : sql``}
      ORDER BY due_at
      LIMIT ${BATCH}
      FOR UPDATE SKIP LOCKED
    )
    RETURNING id
  `);
  if (!result.rows.length) return [];
  const claimed = [];
  for (const { id } of result.rows) {
    const [row] = await db.select().from(notificationOccurrences).where(eq(notificationOccurrences.id, id));
    claimed.push(row);
  }
  return claimed;
}

async function deliver(db, occurrence, { channels, now, url, scheduleWake }) {
  const channel = channels[occurrence.channel];
  const targets = await channel.targets(db, occurrence.userId);
  const previous = await db
    .select()
    .from(notificationAttempts)
    .where(eq(notificationAttempts.occurrenceId, occurrence.id));
  const done = new Set(previous.filter((a) => a.result === "accepted").map((a) => a.targetId));

  const message = {
    title: occurrence.title,
    body: occurrence.body,
    url,
    ttlSeconds: Math.max(60, Math.round((occurrence.expiresAt - now) / 1000)),
  };

  let transient = false;
  let accepted = done.size > 0;
  let lastError = targets.length ? null : `No connected ${occurrence.channel} target`;

  for (const target of targets.filter((t) => !done.has(t.id))) {
    let outcome;
    try {
      outcome = await channel.send(target, message);
    } catch (error) {
      outcome = { result: "permanent", error: String(error.message).slice(0, 200) };
    }
    await db
      .insert(notificationAttempts)
      .values({
        userId: occurrence.userId,
        occurrenceId: occurrence.id,
        channel: occurrence.channel,
        targetId: target.id,
        targetLabel: target.label,
        attemptNo: occurrence.attemptCount,
        result: outcome.result,
        statusCode: outcome.statusCode ?? null,
        error: outcome.error ?? null,
      })
      .onConflictDoNothing();
    if (outcome.result === "accepted") accepted = true;
    else {
      lastError = outcome.error ?? outcome.result;
      if (outcome.result === "transient") transient = true;
      if (outcome.result === "gone") await channel.revoke(db, target.id);
    }
  }

  let status = accepted ? "accepted" : "failed";
  let dueAt = occurrence.dueAt;
  if (transient && occurrence.attemptCount < MAX_ATTEMPTS) {
    const retryAt = new Date(now.getTime() + RETRY_MINUTES[occurrence.attemptCount - 1] * 60_000);
    if (retryAt < occurrence.expiresAt) {
      status = "pending";
      dueAt = retryAt;
    }
  }

  // Guarded by attempt_count: a run that lost its lease cannot overwrite the newer run.
  await db
    .update(notificationOccurrences)
    .set({ status, dueAt, leaseUntil: null, lastError, updatedAt: now })
    .where(
      and(
        eq(notificationOccurrences.id, occurrence.id),
        eq(notificationOccurrences.attemptCount, occurrence.attemptCount),
        eq(notificationOccurrences.status, "processing"),
      ),
    );

  if (status === "pending") {
    // The safety sweep covers a failed wake-up.
    await scheduleWake(dueAt).catch((error) => console.error("Retry wake-up failed:", error.name));
  }
  return status;
}

export async function dispatchDue(db, { channels, scheduleWake, url, now = new Date(), onlyId }) {
  const expired = await expireStale(db, now);
  const claimed = await claimDue(db, now, onlyId);
  const summary = { expired, claimed: claimed.length, accepted: 0, failed: 0, retrying: 0, errored: 0 };
  for (const occurrence of claimed) {
    try {
      const status = await deliver(db, occurrence, { channels, scheduleWake, url, now });
      summary[status === "pending" ? "retrying" : status] += 1;
    } catch (error) {
      // The lease lapses and a later run picks the row up again.
      summary.errored += 1;
      console.error("Dispatch failed:", error.name);
    }
  }
  return summary;
}
