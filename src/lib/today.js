import { ApiError } from "./api.js";
import { currentDay } from "./dashboard.js";

/** Stops a screen left open overnight from writing to the wrong day. */
export async function assertToday(db, userId, date) {
  if ((await currentDay(db, userId)).date !== date) throw new ApiError(409, "A new day has started. Refreshing.");
}
