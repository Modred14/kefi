import { and, eq } from "drizzle-orm";
import { json, protectedRoute, readBody } from "@/lib/api";
import { encrypt } from "@/lib/crypto";
import { getDb } from "@/lib/db/client";
import { pushSubscriptions } from "@/lib/db/schema";
import { ensureOwner } from "@/lib/owner";
import { subscriptionSchema, unsubscribeSchema } from "@/lib/validation";

export const POST = protectedRoute(async (request) => {
  const { endpoint, keys, deviceLabel } = await readBody(request, subscriptionSchema);
  const db = getDb();
  const userId = await ensureOwner(db);
  const values = {
    userId,
    deviceLabel,
    p256dhEncrypted: encrypt(keys.p256dh),
    authEncrypted: encrypt(keys.auth),
    revokedAt: null,
    updatedAt: new Date(),
  };
  await db
    .insert(pushSubscriptions)
    .values({ endpoint, ...values })
    .onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: values });
  return json({ ok: true });
});

export const DELETE = protectedRoute(async (request) => {
  const { id } = await readBody(request, unsubscribeSchema);
  const db = getDb();
  const userId = await ensureOwner(db);
  await db
    .update(pushSubscriptions)
    .set({ revokedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(pushSubscriptions.id, id), eq(pushSubscriptions.userId, userId)));
  return json({ ok: true });
});
