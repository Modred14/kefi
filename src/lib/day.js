// Time rules shared by the server and the browser.
// A "routine day" starts at dayStart (03:00 by default), so 00:00 sleep belongs to the day before.

export const toMinutes = (time) => {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
};

export function localParts(now, timeZone) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((part) => [part.type, part.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}

export function addDays(date, days) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function routineDate(now, timeZone, dayStart) {
  const { date, minutes } = localParts(now, timeZone);
  return minutes < toMinutes(dayStart) ? addDays(date, -1) : date;
}

// Monday = 1, Tuesday = 2 ... Sunday = 64.
export const weekdayBit = (date) => 1 << ((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7);

/** The activity happening now and the one after it, within today's routine day. */
export function currentAndNext(activities, now, timeZone, dayStart) {
  const start = toMinutes(dayStart);
  const sinceStart = (minutes) => (minutes - start + 1440) % 1440;
  const clock = sinceStart(localParts(now, timeZone).minutes);
  const ordered = activities
    .map((activity) => ({ ...activity, from: sinceStart(toMinutes(activity.startTime)) }))
    .sort((a, b) => a.from - b.from);
  const current = ordered.findLast((a) => a.from <= clock && clock < a.from + a.durationMinutes) ?? null;
  const next = ordered.find((a) => a.from > clock) ?? null;
  return { current, next, minutesUntilNext: next ? next.from - clock : null };
}

export function greeting(minutes) {
  if (minutes >= 5 * 60 && minutes < 12 * 60) return "Good morning";
  if (minutes >= 12 * 60 && minutes < 17 * 60) return "Good afternoon";
  return "Good evening";
}

export function duration(minutes) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest} min`;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}
