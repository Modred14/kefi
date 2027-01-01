import { Client, Receiver } from "@upstash/qstash";
import { appUrl, requireEnv } from "../env.js";

export const schedulerUrl = () => `${appUrl()}/api/scheduler/run`;

/** Asks QStash to wake the dispatcher at a given time. The message carries no content. */
export async function scheduleWake(at) {
  const client = new Client({
    token: requireEnv("QSTASH_TOKEN"),
    baseUrl: process.env.QSTASH_URL || undefined,
    devMode: false,
  });
  // One second late rather than early: an early wake-up would find nothing due.
  const notBefore = Math.ceil(at.getTime() / 1000) + 1;
  await client.publishJSON({
    url: schedulerUrl(),
    body: {},
    notBefore,
    retries: 3,
    deduplicationId: `kefi-wake-${notBefore}`,
  });
}

export async function isValidQstashSignature(signature, body) {
  const receiver = new Receiver({
    currentSigningKey: requireEnv("QSTASH_CURRENT_SIGNING_KEY"),
    nextSigningKey: requireEnv("QSTASH_NEXT_SIGNING_KEY"),
    devMode: false,
  });
  try {
    await receiver.verify({ signature, body, url: schedulerUrl(), clockTolerance: 5 });
    return true;
  } catch {
    return false;
  }
}
