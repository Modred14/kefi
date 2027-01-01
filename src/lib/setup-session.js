// Temporary Phase 1 lock. Replaced by Google sign-in in Phase 2.
import { hmac, safeEqual } from "./crypto.js";
import { ConfigError, requireEnv } from "./env.js";

export const SESSION_COOKIE = "kefi_setup";
export const SESSION_SECONDS = 60 * 60 * 24 * 30;

export function setupSecret() {
  const secret = requireEnv("SETUP_SECRET");
  if (secret.length < 24) throw new ConfigError("SETUP_SECRET must be at least 24 characters");
  return secret;
}

export function createSession(now = Date.now()) {
  const expires = String(Math.floor(now / 1000) + SESSION_SECONDS);
  return `${expires}.${hmac(setupSecret(), expires)}`;
}

export function isValidSession(value, now = Date.now()) {
  const [expires, signature] = String(value ?? "").split(".");
  if (!expires || !signature || !(Number(expires) > now / 1000)) return false;
  return safeEqual(signature, hmac(setupSecret(), expires));
}
