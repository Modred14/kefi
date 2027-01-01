import { errorResponse, json } from "@/lib/api";
import { safeEqual } from "@/lib/crypto";
import { getDb } from "@/lib/db/client";
import { requireEnv } from "@/lib/env";
import { handleTelegramUpdate, telegramRequest } from "@/lib/notifications/telegram";

export async function POST(request) {
  try {
    const secret = request.headers.get("x-telegram-bot-api-secret-token") ?? "";
    if (!safeEqual(secret, requireEnv("TELEGRAM_WEBHOOK_SECRET"))) return json({ error: "Forbidden" }, 403);
    const update = await request.json().catch(() => null);
    const reply = await handleTelegramUpdate(getDb(), update);
    if (reply) await telegramRequest("sendMessage", { chat_id: reply.chatId, text: reply.text });
    return json({ ok: true });
  } catch (error) {
    return errorResponse(error); // a 5xx makes Telegram retry
  }
}
