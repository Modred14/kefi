import { and, eq } from "drizzle-orm";
import { ApiError, json, protectedRoute, readBody } from "@/lib/api";
import { encrypt } from "@/lib/crypto";
import { pushSubscriptions } from "@/lib/db/schema";
import { subscriptionSchema, unsubscribeSchema } from "@/lib/validation";

export const POST = protectedRoute(async (request, { db, userId }) => {
  const { endpoint, keys, deviceLabel } = await readBody(request, subscriptionSchema);
  const values = {
    userId,
    deviceLabel,
    p256dhEncrypted: encrypt(keys.p256dh),
    authEncrypted: encrypt(keys.auth),
    revokedAt: null,
    updatedAt: new Date(),
  };
  const [saved] = await db
    .insert(pushSubscriptions)
    .values({ endpoint, ...values })
    .onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: values, setWhere: eq(pushSubscriptions.userId, userId) })
    .returning({ id: pushSubscriptions.id });
  if (!saved) throw new ApiError(409, "This browser is subscribed under another account. Remove it there first.");
  return json({ ok: true });
});

export const DELETE = protectedRoute(async (request, { db, userId }) => {
  const { id, endpoint } = await readBody(request, unsubscribeSchema);
  const match = id ? eq(pushSubscriptions.id, id) : eq(pushSubscriptions.endpoint, endpoint);
  await db
    .update(pushSubscriptions)
    .set({ revokedAt: new Date(), updatedAt: new Date() })
    .where(and(match, eq(pushSubscriptions.userId, userId)));
  return json({ ok: true });
});
