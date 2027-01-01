import { json, protectedRoute } from "@/lib/api";
import { getDb } from "@/lib/db/client";
import { missingConfig } from "@/lib/env";
import { getStatus } from "@/lib/notifications/service";
import { ensureOwner } from "@/lib/owner";

export const GET = protectedRoute(async () => {
  const missing = missingConfig();
  const base = { missing, vapidPublicKey: process.env["NEXT_PUBLIC_VAPID_PUBLIC_KEY"] ?? null };
  if (missing.database.length) return json({ ...base, databaseError: "DATABASE_URL is not set" });
  try {
    const db = getDb();
    const userId = await ensureOwner(db);
    return json({ ...base, ...(await getStatus(db, userId)) });
  } catch (error) {
    console.error("Status query failed:", error.name);
    return json({ ...base, databaseError: "The database query failed. Check DATABASE_URL and run the migration." });
  }
});
