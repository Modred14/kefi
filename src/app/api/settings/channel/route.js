import { eq } from "drizzle-orm";
import { json, protectedRoute, readBody } from "@/lib/api";
import { getDb } from "@/lib/db/client";
import { userSettings } from "@/lib/db/schema";
import { ensureOwner } from "@/lib/owner";
import { channelSchema } from "@/lib/validation";

export const PUT = protectedRoute(async (request) => {
  const { channel } = await readBody(request, channelSchema);
  const db = getDb();
  const userId = await ensureOwner(db);
  await db
    .update(userSettings)
    .set({ primaryChannel: channel, updatedAt: new Date() })
    .where(eq(userSettings.userId, userId));
  return json({ ok: true });
});
