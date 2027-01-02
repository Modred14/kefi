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

// By id from the device list, or by endpoint when this device signs out.
export const unsubscribeSchema = z.union([z.object({ id: z.uuid() }), z.object({ endpoint })]);
export const channelSchema = z.object({ channel: z.enum(["push", "telegram"]) });
export const testSchema = z.object({
  channel: z.enum(["push", "telegram"]),
  mode: z.enum(["now", "delayed"]),
  requestId: z.uuid(),
});

const timezone = z
  .string()
  .max(64)
  .refine((value) => {
    try {
      new Intl.DateTimeFormat("en-GB", { timeZone: value });
      return /^[A-Za-z]/.test(value);
    } catch {
      return false;
    }
  }, "Unknown timezone");

export const profileSchema = z
  .object({
    name: z.string().trim().min(1, "Enter your name").max(60),
    timezone,
    theme: z.enum(["dark", "light"]),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, "Nothing to save");

const day = z.iso.date();
const position = z.number().int().min(1).max(3);

export const progressSchema = z.object({
  habitId: z.uuid(),
  date: day,
  amount: z.number().int().min(1).max(600),
  requestId: z.uuid(),
});
export const undoSchema = progressSchema.pick({ habitId: true, date: true });
export const prioritySchema = z.object({
  date: day,
  position,
  title: z.string().trim().min(1, "Type the priority first").max(120),
  done: z.boolean(),
});
export const prioritySlotSchema = prioritySchema.pick({ date: true, position: true });
