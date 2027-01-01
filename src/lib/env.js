export class ConfigError extends Error {
  constructor(message) {
    super(message);
    this.name = "ConfigError";
  }
}

const GROUPS = {
  database: ["DATABASE_URL"],
  push: ["NEXT_PUBLIC_VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "VAPID_SUBJECT", "DATA_ENCRYPTION_KEY"],
  telegram: ["TELEGRAM_BOT_TOKEN", "TELEGRAM_BOT_USERNAME", "TELEGRAM_WEBHOOK_SECRET", "APP_URL"],
  scheduler: ["QSTASH_TOKEN", "QSTASH_CURRENT_SIGNING_KEY", "QSTASH_NEXT_SIGNING_KEY", "APP_URL"],
};

export function requireEnv(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new ConfigError(`${name} is not set`);
  return value;
}

/** Names (never values) of missing variables, by feature. */
export function missingConfig() {
  return Object.fromEntries(
    Object.entries(GROUPS).map(([group, names]) => [group, names.filter((n) => !process.env[n]?.trim())]),
  );
}

export function appUrl() {
  return requireEnv("APP_URL").replace(/\/+$/, "");
}
