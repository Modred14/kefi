import { and, eq, gt, isNull, ne } from "drizzle-orm";
import { randomToken, sha256 } from "../crypto.js";
import { telegramConnections, telegramLinkTokens } from "../db/schema.js";
import { requireEnv } from "../env.js";

export const LINK_TOKEN_MINUTES = 10;

/** Calls the Bot API. Errors never include the request URL, which contains the token. */
export async function telegramRequest(method, body, fetchImpl = fetch) {
  const token = requireEnv("TELEGRAM_BOT_TOKEN");
  let response;
  try {
    response = await fetchImpl(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    return { ok: false, statusCode: null, error: `Could not reach Telegram (${error.name})` };
  }
  const data = await response.json().catch(() => null);
  if (response.ok && data?.ok) return { ok: true, statusCode: response.status };
  return { ok: false, statusCode: response.status, error: String(data?.description ?? "Telegram error").slice(0, 200) };
}

export function classifyTelegramStatus(status) {
  if (status === 403) return "gone";
  if (!status || status === 429 || status >= 500) return "transient";
  return "permanent";
}

export function createTelegramChannel({ request = telegramRequest } = {}) {
  return {
    async targets(db, userId) {
      const rows = await db
        .select()
        .from(telegramConnections)
        .where(and(eq(telegramConnections.userId, userId), isNull(telegramConnections.revokedAt)));
      return rows.map((row) => ({ id: row.id, label: row.username ? `@${row.username}` : "Telegram chat", row }));
    },

    async send({ row }, message) {
      const response = await request("sendMessage", { chat_id: row.chatId, text: `${message.title}\n${message.body}` });
      if (response.ok) return { result: "accepted", statusCode: response.statusCode };
      return {
        result: classifyTelegramStatus(response.statusCode),
        statusCode: response.statusCode,
        error: response.error,
      };
    },

    async revoke(db, targetId) {
      await db
        .update(telegramConnections)
        .set({ revokedAt: new Date(), updatedAt: new Date() })
        .where(eq(telegramConnections.id, targetId));
    },
  };
}

export async function createLinkToken(db, userId, now = new Date()) {
  const token = randomToken();
  await db.insert(telegramLinkTokens).values({
    userId,
    tokenHash: sha256(token),
    expiresAt: new Date(now.getTime() + LINK_TOKEN_MINUTES * 60_000),
  });
  return token;
}

/** Handles a verified webhook update. Returns the reply to send, or null. */
export async function handleTelegramUpdate(db, update, now = new Date()) {
  const message = update?.message;
  if (message?.chat?.type !== "private" || typeof message.text !== "string") return null;
  const chatId = String(message.chat.id);
  const [command, argument] = message.text.trim().split(/\s+/);

  if (command === "/stop") {
    const revoked = await db
      .update(telegramConnections)
      .set({ revokedAt: now, updatedAt: now })
      .where(and(eq(telegramConnections.chatId, chatId), isNull(telegramConnections.revokedAt)))
      .returning({ id: telegramConnections.id });
    return revoked.length ? { chatId, text: "Kefi is disconnected from this chat." } : null;
  }

  if (command !== "/start" || !argument) return null;

  // One statement, so a token can be used only once even if Telegram delivers the update twice.
  const [claimed] = await db
    .update(telegramLinkTokens)
    .set({ usedAt: now })
    .where(
      and(
        eq(telegramLinkTokens.tokenHash, sha256(argument)),
        isNull(telegramLinkTokens.usedAt),
        gt(telegramLinkTokens.expiresAt, now),
      ),
    )
    .returning({ userId: telegramLinkTokens.userId });
  if (!claimed) return { chatId, text: "This link is invalid or has expired. Create a new one in Kefi." };

  // A chat belongs to one user; a user has one chat.
  await db
    .delete(telegramConnections)
    .where(and(eq(telegramConnections.chatId, chatId), ne(telegramConnections.userId, claimed.userId)));
  const values = { chatId, username: message.from?.username ?? null, revokedAt: null, updatedAt: now };
  await db
    .insert(telegramConnections)
    .values({ userId: claimed.userId, ...values })
    .onConflictDoUpdate({ target: telegramConnections.userId, set: values });
  return { chatId, text: "Kefi is connected. Send /stop to disconnect." };
}
