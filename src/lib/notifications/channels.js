import { createPushChannel } from "./push.js";
import { createTelegramChannel } from "./telegram.js";

export const channels = { push: createPushChannel(), telegram: createTelegramChannel() };
