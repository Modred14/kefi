import { eq } from "drizzle-orm";
import { json, protectedRoute } from "@/lib/api";
import { getDb } from "@/lib/db/client";
import { telegramConnections } from "@/lib/db/schema";
import { requireEnv } from "@/lib/env";
import { createLinkToken, LINK_TOKEN_MINUTES } from "@/lib/notifications/telegram";
import { ensureOwner } from "@/lib/owner";

export const POST = protectedRoute(async () => {
  const username = requireEnv("TELEGRAM_BOT_USERNAME").replace(/^@/, "");
  const db = getDb();
  const token = await createLinkToken(db, await ensureOwner(db));
  return json({ url: `https://t.me/${username}?start=${token}`, expiresInMinutes: LINK_TOKEN_MINUTES });
});

export const DELETE = protectedRoute(async () => {
  const db = getDb();
  const userId = await ensureOwner(db);
  await db
    .update(telegramConnections)
    .set({ revokedAt: new Date(), updatedAt: new Date() })
    .where(eq(telegramConnections.userId, userId));
  return json({ ok: true });
});
