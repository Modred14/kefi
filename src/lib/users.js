import { and, eq, isNull } from "drizzle-orm";
import { users, userSettings } from "./db/schema.js";
import { OWNER_ID } from "./owner.js";

const bySub = async (db, googleSub) => (await db.select().from(users).where(eq(users.googleSub, googleSub)))[0];

/**
 * Returns the account for a signed-in Google identity.
 * The first account to sign in takes over the Phase 1 row, keeping its push and Telegram records.
 * Only call this with an identity that has already passed the allow list.
 */
export async function findOrCreateUser(db, { googleSub, email, name, image }) {
  let user = await bySub(db, googleSub);
  if (!user) {
    const profile = { googleSub, email, name, image, emailVerified: new Date(), updatedAt: new Date() };
    [user] = await db
      .update(users)
      .set(profile)
      .where(and(eq(users.id, OWNER_ID), isNull(users.googleSub), isNull(users.email)))
      .returning();
    if (!user) [user] = await db.insert(users).values(profile).onConflictDoNothing().returning();
    // Another request created it a moment earlier.
    user ??= await bySub(db, googleSub);
    if (!user) throw new Error("This email already belongs to a different Google account");
  }
  await db.insert(userSettings).values({ userId: user.id }).onConflictDoNothing();
  return user;
}
