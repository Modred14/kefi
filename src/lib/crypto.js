import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { ConfigError, requireEnv } from "./env.js";

export const randomToken = (bytes = 24) => randomBytes(bytes).toString("base64url");
export const sha256 = (value) => createHash("sha256").update(value).digest("hex");
export const hmac = (secret, value) => createHmac("sha256", secret).update(value).digest("base64url");

/** Constant-time string comparison that does not leak length. */
export function safeEqual(a, b) {
  return timingSafeEqual(Buffer.from(sha256(String(a))), Buffer.from(sha256(String(b))));
}

function dataKey() {
  const key = Buffer.from(requireEnv("DATA_ENCRYPTION_KEY"), "base64");
  if (key.length !== 32) throw new ConfigError("DATA_ENCRYPTION_KEY must be 32 bytes, base64 encoded");
  return key;
}

export function encrypt(plain) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", dataKey(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((part) => part.toString("base64url")).join(".");
}

export function decrypt(payload) {
  const [iv, tag, data] = payload.split(".").map((part) => Buffer.from(part, "base64url"));
  const decipher = createDecipheriv("aes-256-gcm", dataKey(), iv, { authTagLength: 16 });
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}
