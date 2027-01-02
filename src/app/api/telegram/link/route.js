import { eq } from "drizzle-orm";
import { json, protectedRoute } from "@/lib/api";
import { telegramConnections } from "@/lib/db/schema";
import { requireEnv } from "@/lib/env";
import { createLinkToken, LINK_TOKEN_MINUTES } from "@/lib/notifications/telegram";

export const POST = protectedRoute(async (request, { db, userId }) => {
  const username = requireEnv("TELEGRAM_BOT_USERNAME").replace(/^@/, "");
  const token = await createLinkToken(db, userId);
  return json({ url: `https://t.me/${username}?start=${token}`, expiresInMinutes: LINK_TOKEN_MINUTES });
});

export const DELETE = protectedRoute(async (request, { db, userId }) => {
  await db
    .update(telegramConnections)
    .set({ revokedAt: new Date(), updatedAt: new Date() })
    .where(eq(telegramConnections.userId, userId));
  return json({ ok: true });
});
