import { eq } from "drizzle-orm";
import { ApiError, json, protectedRoute, readBody } from "@/lib/api";
import { getDb } from "@/lib/db/client";
import { notificationOccurrences } from "@/lib/db/schema";
import { appUrl } from "@/lib/env";
import { channels } from "@/lib/notifications/channels";
import { dispatchDue } from "@/lib/notifications/dispatcher";
import { scheduleWake } from "@/lib/notifications/queue";
import { createTestOccurrence } from "@/lib/notifications/service";
import { ensureOwner } from "@/lib/owner";
import { testSchema } from "@/lib/validation";

export const POST = protectedRoute(async (request) => {
  const input = await readBody(request, testSchema);
  const db = getDb();
  const userId = await ensureOwner(db);
  const url = appUrl();

  const targets = await channels[input.channel].targets(db, userId);
  if (!targets.length) {
    throw new ApiError(409, input.channel === "push" ? "Subscribe a device first" : "Connect Telegram first");
  }

  const { occurrence, created } = await createTestOccurrence(db, userId, input);
  if (!created) return json({ id: occurrence.id, duplicate: true });

  if (input.mode === "delayed") {
    try {
      await scheduleWake(occurrence.dueAt);
    } catch (error) {
      console.error("Wake-up scheduling failed:", error.name);
      await db
        .update(notificationOccurrences)
        .set({ status: "failed", lastError: "Could not schedule the wake-up with QStash", updatedAt: new Date() })
        .where(eq(notificationOccurrences.id, occurrence.id));
      throw new ApiError(502, "QStash did not accept the schedule. Check the QSTASH_ variables and APP_URL.");
    }
    return json({ id: occurrence.id, scheduledFor: occurrence.scheduledFor });
  }

  const summary = await dispatchDue(db, { channels, scheduleWake, url, onlyId: occurrence.id });
  return json({ id: occurrence.id, summary });
});
