import { randomBytes, randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { createPushChannel } from "../src/lib/notifications/push.js";
import { createTelegramChannel } from "../src/lib/notifications/telegram.js";
import { encrypt } from "../src/lib/crypto.js";
import { pushSubscriptions, telegramConnections } from "../src/lib/db/schema.js";
import { ensureOwner, OWNER_ID } from "../src/lib/owner.js";

// Test-only values. Nothing here is a real credential.
process.env.DATA_ENCRYPTION_KEY = randomBytes(32).toString("base64");
process.env.VAPID_SUBJECT = "mailto:test@example.com";
process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = "test-public";
process.env.VAPID_PRIVATE_KEY = "test-private";

export async function createTestDb() {
  const client = new PGlite();
  const db = drizzle(client);
  await migrate(db, { migrationsFolder: "./drizzle" });
  await ensureOwner(db);
  return db;
}

export async function addDevice(db, label = "iPhone (Safari)") {
  const [row] = await db
    .insert(pushSubscriptions)
    .values({
      userId: OWNER_ID,
      endpoint: `https://web.push.apple.com/${randomUUID()}`,
      p256dhEncrypted: encrypt("p256dh"),
      authEncrypted: encrypt("auth"),
      deviceLabel: label,
    })
    .returning();
  return row;
}

export async function addTelegram(db) {
  const [row] = await db.insert(telegramConnections).values({ userId: OWNER_ID, chatId: "42", username: "modred" }).returning();
  return row;
}

export function pushError(statusCode) {
  return Object.assign(new Error("push failed"), { statusCode, body: `status ${statusCode}` });
}

export function makeDeps({ send = async () => ({ statusCode: 201 }), request = async () => ({ ok: true, statusCode: 200 }) } = {}) {
  const wakes = [];
  return {
    wakes,
    channels: { push: createPushChannel({ send }), telegram: createTelegramChannel({ request }) },
    scheduleWake: async (at) => wakes.push(at),
    url: "https://kefi.example",
  };
}
