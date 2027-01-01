import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { addDevice, addTelegram, createTestDb, makeDeps, pushError } from "./helpers.js";
import { notificationAttempts, notificationOccurrences, pushSubscriptions } from "../src/lib/db/schema.js";
import { dispatchDue, MAX_ATTEMPTS } from "../src/lib/notifications/dispatcher.js";
import { createTestOccurrence, getStatus, GRACE_MINUTES, TEST_DELAY_SECONDS } from "../src/lib/notifications/service.js";
import { OWNER_ID } from "../src/lib/owner.js";

const NOW = new Date("2027-01-01T10:00:00Z");
const after = (seconds) => new Date(NOW.getTime() + seconds * 1000);
let db;

beforeEach(async () => {
  db = await createTestDb();
});

const create = (mode = "now", channel = "push", requestId = randomUUID()) =>
  createTestOccurrence(db, OWNER_ID, { channel, mode, requestId }, NOW);
const row = async (id) => (await db.select().from(notificationOccurrences).where(eq(notificationOccurrences.id, id)))[0];
const attempts = () => db.select().from(notificationAttempts);

describe("creating test notifications", () => {
  it("returns the same row for a repeated request id", async () => {
    const id = randomUUID();
    const first = await create("now", "push", id);
    const second = await create("now", "push", id);
    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(second.occurrence.id).toBe(first.occurrence.id);
  });

  it("schedules a delayed test two minutes ahead in Lagos time", async () => {
    const { occurrence } = await create("delayed");
    expect(occurrence.dueAt).toEqual(after(TEST_DELAY_SECONDS));
    expect(occurrence.body).toBe("Due at 11:02:00 (Africa/Lagos).");
  });
});

describe("dispatching", () => {
  it("does not send before the due time", async () => {
    await addDevice(db);
    await create("delayed");
    const send = vi.fn();
    const summary = await dispatchDue(db, { ...makeDeps({ send }), now: after(60) });
    expect(summary.claimed).toBe(0);
    expect(send).not.toHaveBeenCalled();
  });

  it("sends a due notification once, even when run repeatedly and concurrently", async () => {
    await addDevice(db);
    const { occurrence } = await create("delayed");
    const send = vi.fn(async () => ({ statusCode: 201 }));
    const deps = { ...makeDeps({ send }), now: after(TEST_DELAY_SECONDS) };
    await Promise.all([dispatchDue(db, deps), dispatchDue(db, deps)]);
    await dispatchDue(db, deps);
    expect(send).toHaveBeenCalledTimes(1);
    expect((await row(occurrence.id)).status).toBe("accepted");
    expect(await attempts()).toHaveLength(1);
  });

  it("sends a declarative payload with a limited lifetime", async () => {
    await addDevice(db);
    await create();
    const send = vi.fn(async () => ({ statusCode: 201 }));
    await dispatchDue(db, { ...makeDeps({ send }), now: NOW });
    const [subscription, payload, options] = send.mock.calls[0];
    expect(subscription.keys).toEqual({ p256dh: "p256dh", auth: "auth" });
    expect(JSON.parse(payload)).toMatchObject({ web_push: 8030, notification: { navigate: "https://kefi.example" } });
    expect(options.TTL).toBe(GRACE_MINUTES * 60);
  });

  it("expires overdue rows after downtime instead of sending a backlog", async () => {
    await addDevice(db);
    const a = await create();
    const b = await create("delayed");
    const send = vi.fn();
    const summary = await dispatchDue(db, { ...makeDeps({ send }), now: after(6 * 3600) });
    expect(summary.expired).toBe(2);
    expect(send).not.toHaveBeenCalled();
    expect((await row(a.occurrence.id)).status).toBe("expired");
    expect((await row(b.occurrence.id)).status).toBe("expired");
  });

  it("retries a temporary failure with backoff and then gives up", async () => {
    await addDevice(db);
    const { occurrence } = await create();
    const send = vi.fn(async () => {
      throw pushError(503);
    });
    const deps = makeDeps({ send });
    for (const at of [0, 60, 360, 1260]) await dispatchDue(db, { ...deps, now: after(at) });
    expect(send).toHaveBeenCalledTimes(MAX_ATTEMPTS);
    expect(deps.wakes).toEqual([after(60), after(360), after(1260)]);
    expect(await row(occurrence.id)).toMatchObject({ status: "failed", attemptCount: MAX_ATTEMPTS, lastError: "status 503" });
  });

  it("revokes an expired subscription", async () => {
    const device = await addDevice(db);
    const { occurrence } = await create();
    await dispatchDue(db, {
      ...makeDeps({
        send: async () => {
          throw pushError(410);
        },
      }),
      now: NOW,
    });
    const [saved] = await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.id, device.id));
    expect(saved.revokedAt).not.toBeNull();
    expect((await row(occurrence.id)).status).toBe("failed");
  });

  it("retries only the device that failed", async () => {
    const good = await addDevice(db, "good");
    await addDevice(db, "flaky");
    const { occurrence } = await create();
    let flakyCalls = 0;
    const send = vi.fn(async ({ endpoint }) => {
      if (endpoint !== good.endpoint && flakyCalls++ === 0) throw pushError(500);
      return { statusCode: 201 };
    });
    const deps = makeDeps({ send });
    await dispatchDue(db, { ...deps, now: NOW });
    expect((await row(occurrence.id)).status).toBe("pending");
    await dispatchDue(db, { ...deps, now: after(60) });
    expect(send.mock.calls.filter(([s]) => s.endpoint === good.endpoint)).toHaveLength(1);
    expect(send).toHaveBeenCalledTimes(3);
    expect((await row(occurrence.id)).status).toBe("accepted");
  });

  it("recovers a row whose run crashed, once the lease lapses", async () => {
    await addDevice(db);
    const { occurrence } = await create();
    await db
      .update(notificationOccurrences)
      .set({ status: "processing", attemptCount: 1, leaseUntil: after(90) })
      .where(eq(notificationOccurrences.id, occurrence.id));
    const deps = makeDeps();
    expect((await dispatchDue(db, { ...deps, now: after(30) })).claimed).toBe(0);
    expect((await dispatchDue(db, { ...deps, now: after(120) })).accepted).toBe(1);
  });

  it("fails clearly when the channel has no target", async () => {
    const { occurrence } = await create("now", "telegram");
    await dispatchDue(db, { ...makeDeps(), now: NOW });
    expect(await row(occurrence.id)).toMatchObject({ status: "failed", lastError: "No connected telegram target" });
  });

  it("sends through Telegram", async () => {
    await addTelegram(db);
    await create("now", "telegram");
    const request = vi.fn(async () => ({ ok: true, statusCode: 200 }));
    await dispatchDue(db, { ...makeDeps({ request }), now: NOW });
    expect(request).toHaveBeenCalledWith("sendMessage", expect.objectContaining({ chat_id: "42" }));
  });

  it("reports status without leaking endpoints or keys", async () => {
    const device = await addDevice(db);
    await create();
    await dispatchDue(db, { ...makeDeps(), now: NOW });
    const status = await getStatus(db, OWNER_ID);
    expect(status.lastAccepted.result).toBe("accepted");
    expect(status.history).toHaveLength(1);
    expect(JSON.stringify(status)).not.toContain(device.endpoint);
    expect(JSON.stringify(status)).not.toContain(device.p256dhEncrypted);
  });
});
