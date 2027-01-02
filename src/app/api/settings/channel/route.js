import { eq } from "drizzle-orm";
import { json, protectedRoute, readBody } from "@/lib/api";
import { userSettings } from "@/lib/db/schema";
import { channelSchema } from "@/lib/validation";

export const PUT = protectedRoute(async (request, { db, userId }) => {
  const { channel } = await readBody(request, channelSchema);
  await db
    .update(userSettings)
    .set({ primaryChannel: channel, updatedAt: new Date() })
    .where(eq(userSettings.userId, userId));
  return json({ ok: true });
});
