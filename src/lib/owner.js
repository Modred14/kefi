import { users, userSettings } from "./db/schema.js";

// The single row Phase 1 wrote to. The first Google sign-in takes it over (see users.js).
export const OWNER_ID = "00000000-0000-4000-8000-000000000001";

// Used by tests to recreate a Phase 1 database.
export async function ensureOwner(db) {
  await db.insert(users).values({ id: OWNER_ID, name: "Modred" }).onConflictDoNothing();
  await db.insert(userSettings).values({ userId: OWNER_ID }).onConflictDoNothing();
  return OWNER_ID;
}
