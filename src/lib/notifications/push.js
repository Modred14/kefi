import { and, eq, isNull } from "drizzle-orm";
import * as webpush from "web-push";
import { decrypt } from "../crypto.js";
import { pushSubscriptions } from "../db/schema.js";
import { requireEnv } from "../env.js";

export function classifyPushStatus(status) {
  if (status === 404 || status === 410) return "gone";
  if (!status || status === 408 || status === 429 || status >= 500) return "transient";
  return "permanent";
}

/** Declarative Web Push shape (iOS 18.4+), also read by public/sw.js elsewhere. */
export function pushPayload(message) {
  return JSON.stringify({
    web_push: 8030,
    notification: { title: message.title, body: message.body, navigate: message.url },
  });
}

export function createPushChannel({ send = webpush.sendNotification } = {}) {
  return {
    async targets(db, userId) {
      const rows = await db
        .select()
        .from(pushSubscriptions)
        .where(and(eq(pushSubscriptions.userId, userId), isNull(pushSubscriptions.revokedAt)));
      return rows.map((row) => ({ id: row.id, label: row.deviceLabel, row }));
    },

    async send({ row }, message) {
      try {
        const response = await send(
          { endpoint: row.endpoint, keys: { p256dh: decrypt(row.p256dhEncrypted), auth: decrypt(row.authEncrypted) } },
          pushPayload(message),
          {
            vapidDetails: {
              subject: requireEnv("VAPID_SUBJECT"),
              publicKey: requireEnv("NEXT_PUBLIC_VAPID_PUBLIC_KEY"),
              privateKey: requireEnv("VAPID_PRIVATE_KEY"),
            },
            TTL: message.ttlSeconds,
            urgency: "high",
            timeout: 10_000,
          },
        );
        return { result: "accepted", statusCode: response.statusCode };
      } catch (error) {
        const statusCode = error.statusCode ?? null;
        const detail = String(error.body || error.message || "Unknown error").slice(0, 200);
        return { result: classifyPushStatus(statusCode), statusCode, error: detail };
      }
    },

    async revoke(db, targetId) {
      await db
        .update(pushSubscriptions)
        .set({ revokedAt: new Date(), updatedAt: new Date() })
        .where(eq(pushSubscriptions.id, targetId));
    },
  };
}
