import { json, protectedRoute } from "@/lib/api";
import { missingConfig } from "@/lib/env";
import { getStatus } from "@/lib/notifications/service";

export const GET = protectedRoute(async (request, { db, userId }) => {
  const missing = missingConfig();
  const base = { missing, vapidPublicKey: process.env["NEXT_PUBLIC_VAPID_PUBLIC_KEY"] ?? null };
  try {
    return json({ ...base, ...(await getStatus(db, userId)) });
  } catch (error) {
    console.error("Status query failed:", error.name);
    return json({ ...base, databaseError: "The database query failed. Check DATABASE_URL and run the migration." });
  }
});
