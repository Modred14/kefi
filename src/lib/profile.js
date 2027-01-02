import { eq } from "drizzle-orm";
import { users, userSettings } from "./db/schema.js";

export async function updateProfile(db, userId, { name, timezone, theme }) {
  const updatedAt = new Date();
  if (name) await db.update(users).set({ name, updatedAt }).where(eq(users.id, userId));
  if (timezone || theme) {
    await db.update(userSettings).set({ timezone, theme, updatedAt }).where(eq(userSettings.userId, userId));
  }
}
