import { users, userSettings } from "./db/schema.js";

// Phase 1 has a single owner row. Phase 2 attaches your Google account to it.
export const OWNER_ID = "00000000-0000-4000-8000-000000000001";

export async function ensureOwner(db) {
  await db.insert(users).values({ id: OWNER_ID, name: "Modred" }).onConflictDoNothing();
  await db.insert(userSettings).values({ userId: OWNER_ID }).onConflictDoNothing();
  return OWNER_ID;
}
