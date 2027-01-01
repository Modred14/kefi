import { errorResponse, json } from "@/lib/api";
import { safeEqual } from "@/lib/crypto";
import { getDb } from "@/lib/db/client";
import { appUrl, requireEnv } from "@/lib/env";
import { channels } from "@/lib/notifications/channels";
import { dispatchDue } from "@/lib/notifications/dispatcher";
import { isValidQstashSignature, scheduleWake } from "@/lib/notifications/queue";

// Called by QStash (signed) for exact wake-ups and by cron-job.org (bearer secret) as a safety sweep.
export async function POST(request) {
  try {
    const signature = request.headers.get("upstash-signature");
    const authorised = signature
      ? await isValidQstashSignature(signature, await request.text())
      : safeEqual(request.headers.get("authorization") ?? "", `Bearer ${requireEnv("CRON_SECRET")}`);
    if (!authorised) return json({ error: "Unauthorised" }, 401);
    const summary = await dispatchDue(getDb(), { channels, scheduleWake, url: appUrl() });
    return json(summary);
  } catch (error) {
    return errorResponse(error);
  }
}
