import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { addDevice, addTelegram, createTestDb } from "./helpers.js";
import { identityFromSession, isAllowedGoogleProfile } from "../src/lib/auth-policy.js";
import { habitRecords, habits, pushSubscriptions, telegramConnections, users, userSettings } from "../src/lib/db/schema.js";
import { OWNER_ID } from "../src/lib/owner.js";
import { updateProfile } from "../src/lib/profile.js";
import { findOrCreateUser } from "../src/lib/users.js";
import { profileSchema } from "../src/lib/validation.js";

const me = { googleSub: "google-1", email: "me@example.com", name: "Favour", image: null };

beforeEach(() => {
  process.env.ALLOWED_EMAIL = "Me@Example.com ";
});

describe("who may sign in", () => {
  const profile = { sub: "google-1", email: "me@example.com", email_verified: true };

  it("allows only the verified, configured address", () => {
    expect(isAllowedGoogleProfile(profile)).toBe(true);
    expect(isAllowedGoogleProfile({ ...profile, email: "other@example.com" })).toBe(false);
    expect(isAllowedGoogleProfile({ ...profile, email_verified: false })).toBe(false);
    expect(isAllowedGoogleProfile({ ...profile, sub: undefined })).toBe(false);
  });

  it("allows nobody when ALLOWED_EMAIL is not set", () => {
    delete process.env.ALLOWED_EMAIL;
    expect(isAllowedGoogleProfile(profile)).toBe(false);
    expect(isAllowedGoogleProfile({ ...profile, email: "" })).toBe(false);
  });

  it("rechecks old sessions", () => {
    const session = { user: { googleSub: "google-1", email: "me@example.com" } };
    expect(identityFromSession(session)?.googleSub).toBe("google-1");
    process.env.ALLOWED_EMAIL = "someone-else@example.com";
    expect(identityFromSession(session)).toBe(null);
    expect(identityFromSession({ message: "There was a problem with the server configuration." })).toBe(null);
    expect(identityFromSession(null)).toBe(null);
  });
});

describe("accounts", () => {
  it("gives the first sign-in the Phase 1 row and its connections", async () => {
    const db = await createTestDb();
    await addDevice(db);
    await addTelegram(db);
    const user = await findOrCreateUser(db, me);
    expect(user.id).toBe(OWNER_ID);
    expect((await db.select().from(pushSubscriptions))[0].userId).toBe(user.id);
    expect((await db.select().from(telegramConnections))[0].userId).toBe(user.id);
    expect((await findOrCreateUser(db, me)).id).toBe(OWNER_ID);
    expect(await db.select().from(users)).toHaveLength(1);
  });

  it("never hands one person's data to a second account", async () => {
    const db = await createTestDb();
    await findOrCreateUser(db, me);
    const other = await findOrCreateUser(db, { ...me, googleSub: "google-2", email: "two@example.com" });
    expect(other.id).not.toBe(OWNER_ID);
    expect(await db.select().from(userSettings).where(eq(userSettings.userId, other.id))).toHaveLength(1);
    await expect(findOrCreateUser(db, { ...me, googleSub: "google-3" })).rejects.toThrow("different Google account");
  });

  it("handles two first requests at once", async () => {
    const db = await createTestDb();
    const [a, b] = await Promise.all([findOrCreateUser(db, me), findOrCreateUser(db, me)]);
    expect(a.id).toBe(b.id);
    expect(await db.select().from(users)).toHaveLength(1);
  });
});

describe("profile", () => {
  it("validates input", () => {
    expect(profileSchema.safeParse({ timezone: "Africa/Lagos" }).success).toBe(true);
    for (const bad of [{}, { name: "  " }, { timezone: "Mars/Base" }, { timezone: "+01:00" }, { theme: "blue" }]) {
      expect(profileSchema.safeParse(bad).success, JSON.stringify(bad)).toBe(false);
    }
  });

  it("changes only what was sent", async () => {
    const db = await createTestDb();
    await updateProfile(db, OWNER_ID, { theme: "light" });
    await updateProfile(db, OWNER_ID, { name: "Favour" });
    const [settings] = await db.select().from(userSettings);
    expect(settings).toMatchObject({ theme: "light", timezone: "Africa/Lagos", primaryChannel: "push" });
    expect((await db.select().from(users))[0].name).toBe("Favour");
  });
});

describe("database integrity", () => {
  it("stops a record pointing at another user's habit", async () => {
    const db = await createTestDb();
    const [other] = await db.insert(users).values({ email: "two@example.com" }).returning();
    const [habit] = await db.insert(habits).values({ userId: OWNER_ID, title: "Pray" }).returning();
    const record = { habitId: habit.id, routineDate: "2027-01-01" };
    await expect(db.insert(habitRecords).values({ ...record, userId: other.id })).rejects.toThrow();
    await db.insert(habitRecords).values({ ...record, userId: OWNER_ID });
  });
});
