import { describe, expect, it, beforeEach } from "vitest";
import { createTestDb } from "./helpers.js";
import { telegramConnections } from "../src/lib/db/schema.js";
import { createLinkToken, handleTelegramUpdate, telegramRequest } from "../src/lib/notifications/telegram.js";
import { OWNER_ID } from "../src/lib/owner.js";

const NOW = new Date("2027-01-01T10:00:00Z");
const update = (text, chatId = 42, type = "private") => ({ message: { text, chat: { id: chatId, type }, from: { username: "modred" } } });
let db;

beforeEach(async () => {
  db = await createTestDb();
});

describe("Telegram linking", () => {
  it("links with a token exactly once", async () => {
    const token = await createLinkToken(db, OWNER_ID, NOW);
    expect((await handleTelegramUpdate(db, update(`/start ${token}`), NOW)).text).toContain("connected");
    expect((await handleTelegramUpdate(db, update(`/start ${token}`, 99), NOW)).text).toContain("invalid");
    const rows = await db.select().from(telegramConnections);
    expect(rows).toHaveLength(1);
    expect(rows[0].chatId).toBe("42");
  });

  it("rejects an expired token", async () => {
    const token = await createLinkToken(db, OWNER_ID, NOW);
    const later = new Date(NOW.getTime() + 11 * 60_000);
    expect((await handleTelegramUpdate(db, update(`/start ${token}`), later)).text).toContain("expired");
    expect(await db.select().from(telegramConnections)).toHaveLength(0);
  });

  it("ignores groups and unrelated messages", async () => {
    const token = await createLinkToken(db, OWNER_ID, NOW);
    expect(await handleTelegramUpdate(db, update(`/start ${token}`, -5, "group"), NOW)).toBeNull();
    expect(await handleTelegramUpdate(db, update("hello"), NOW)).toBeNull();
    expect(await handleTelegramUpdate(db, null, NOW)).toBeNull();
  });

  it("disconnects on /stop", async () => {
    const token = await createLinkToken(db, OWNER_ID, NOW);
    await handleTelegramUpdate(db, update(`/start ${token}`), NOW);
    await handleTelegramUpdate(db, update("/stop"), NOW);
    expect((await db.select().from(telegramConnections))[0].revokedAt).not.toBeNull();
  });

  it("never puts the bot token in an error", async () => {
    process.env.TELEGRAM_BOT_TOKEN = "123:SECRET";
    const result = await telegramRequest("sendMessage", {}, async (url) => {
      throw new TypeError(`fetch failed for ${url}`);
    });
    expect(result.ok).toBe(false);
    expect(JSON.stringify(result)).not.toContain("SECRET");
  });
});
