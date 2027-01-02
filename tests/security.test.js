import { createHash, createHmac } from "node:crypto";
import { NextRequest } from "next/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import "./helpers.js";
import { json, protectedRoute } from "../src/lib/api.js";
import { decrypt, encrypt } from "../src/lib/crypto.js";
import { isValidQstashSignature } from "../src/lib/notifications/queue.js";
import { currentUser } from "../src/lib/session.js";
import { subscriptionSchema } from "../src/lib/validation.js";

// Auth.js itself needs the Next.js runtime. The policy it relies on is tested in auth.test.js.
vi.mock("../src/lib/session.js", () => ({ currentUser: vi.fn() }));

beforeAll(() => {
  process.env.APP_URL = "https://kefi.example/";
  process.env.QSTASH_CURRENT_SIGNING_KEY = "current-key";
  process.env.QSTASH_NEXT_SIGNING_KEY = "next-key";
});

describe("encryption", () => {
  it("round-trips and detects tampering", () => {
    const sealed = encrypt("value");
    expect(sealed).not.toContain("value");
    expect(decrypt(sealed)).toBe("value");
    const parts = sealed.split(".");
    parts[2] = Buffer.from("other").toString("base64url");
    expect(() => decrypt(parts.join("."))).toThrow();
  });
});

describe("protected routes", () => {
  const route = protectedRoute(async (request, { userId }) => json({ userId }));
  const request = (method, headers = {}) =>
    new NextRequest("https://kefi.example/api/x", { method, headers: { host: "kefi.example", ...headers } });
  const signedIn = { db: {}, user: { id: "user-1" } };

  it("refuses visitors who are not signed in", async () => {
    vi.mocked(currentUser).mockResolvedValue(null);
    expect((await route(request("GET"))).status).toBe(401);
    expect((await route(request("POST", { origin: "https://kefi.example" }))).status).toBe(401);
  });

  it("hands the handler the signed-in user and refuses cross-origin changes", async () => {
    vi.mocked(currentUser).mockResolvedValue(signedIn);
    expect(await (await route(request("GET"))).json()).toEqual({ userId: "user-1" });
    expect((await route(request("POST", { origin: "https://evil.example" }))).status).toBe(403);
    expect((await route(request("POST"))).status).toBe(403);
    expect((await route(request("POST", { origin: "https://kefi.example" }))).status).toBe(200);
  });
});

describe("push endpoint validation", () => {
  const valid = { keys: { p256dh: "abc", auth: "def" }, deviceLabel: "iPhone" };
  const ok = (endpoint) => subscriptionSchema.safeParse({ ...valid, endpoint }).success;

  it("accepts push services only", () => {
    expect(ok("https://web.push.apple.com/abc")).toBe(true);
    expect(ok("https://fcm.googleapis.com/fcm/send/abc")).toBe(true);
    for (const bad of [
      "http://web.push.apple.com/abc",
      "https://localhost/abc",
      "https://169.254.169.254/latest",
      "https://web.push.apple.com.evil.example/abc",
      "https://web.push.apple.com:8443/abc",
    ]) {
      expect(ok(bad), bad).toBe(false);
    }
  });
});

describe("QStash signatures", () => {
  const sign = (key, sub, body) => {
    const part = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
    const now = Math.floor(Date.now() / 1000);
    const head = part({ alg: "HS256", typ: "JWT" });
    const claims = part({ iss: "Upstash", sub, exp: now + 300, nbf: now - 10, iat: now, jti: "1", body: createHash("sha256").update(body).digest("base64url") });
    return `${head}.${claims}.${createHmac("sha256", key).update(`${head}.${claims}`).digest("base64url")}`;
  };
  const url = "https://kefi.example/api/scheduler/run";

  it("accepts either signing key and rejects everything else", async () => {
    expect(await isValidQstashSignature(sign("current-key", url, "{}"), "{}")).toBe(true);
    expect(await isValidQstashSignature(sign("next-key", url, "{}"), "{}")).toBe(true);
    expect(await isValidQstashSignature(sign("wrong", url, "{}"), "{}")).toBe(false);
    expect(await isValidQstashSignature(sign("current-key", "https://other.example", "{}"), "{}")).toBe(false);
    expect(await isValidQstashSignature(sign("current-key", url, "{}"), "tampered")).toBe(false);
  });
});
