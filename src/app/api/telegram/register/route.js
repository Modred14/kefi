import { ApiError, json, protectedRoute } from "@/lib/api";
import { appUrl, requireEnv } from "@/lib/env";
import { telegramRequest } from "@/lib/notifications/telegram";

export const POST = protectedRoute(async () => {
  const response = await telegramRequest("setWebhook", {
    url: `${appUrl()}/api/telegram/webhook`,
    secret_token: requireEnv("TELEGRAM_WEBHOOK_SECRET"),
    allowed_updates: ["message"],
    drop_pending_updates: true,
  });
  if (!response.ok) throw new ApiError(502, `Telegram refused the webhook: ${response.error}`);
  return json({ ok: true });
});
