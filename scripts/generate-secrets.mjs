// Prints fresh random values for .env.local and Vercel. Writes nothing to disk.
import { randomBytes } from "node:crypto";
import { generateVAPIDKeys } from "web-push";

const secret = () => randomBytes(32).toString("base64url");
const vapid = generateVAPIDKeys();

console.log(`NEXT_PUBLIC_VAPID_PUBLIC_KEY=${vapid.publicKey}
VAPID_PRIVATE_KEY=${vapid.privateKey}
DATA_ENCRYPTION_KEY=${randomBytes(32).toString("base64")}
SETUP_SECRET=${secret()}
TELEGRAM_WEBHOOK_SECRET=${secret()}
CRON_SECRET=${secret()}`);
