import { z } from "zod";

// Only real push services: the server makes requests to this URL.
const PUSH_HOSTS = [
  /^web\.push\.apple\.com$/,
  /^fcm\.googleapis\.com$/,
  /(^|\.)push\.services\.mozilla\.com$/,
  /\.notify\.windows\.com$/,
];

const endpoint = z
  .url()
  .max(2000)
  .refine((value) => {
    const url = new URL(value);
    return url.protocol === "https:" && !url.port && PUSH_HOSTS.some((host) => host.test(url.hostname));
  }, "Unsupported push service");

const key = z.string().regex(/^[A-Za-z0-9_-]+={0,2}$/).max(200);

export const subscriptionSchema = z.object({
  endpoint,
  keys: z.object({ p256dh: key, auth: key }),
  deviceLabel: z.string().trim().min(1).max(60),
});

export const unsubscribeSchema = z.object({ id: z.uuid() });
export const channelSchema = z.object({ channel: z.enum(["push", "telegram"]) });
export const testSchema = z.object({
  channel: z.enum(["push", "telegram"]),
  mode: z.enum(["now", "delayed"]),
  requestId: z.uuid(),
});
export const secretSchema = z.object({ secret: z.string().min(1).max(500) });
