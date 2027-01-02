import { json, protectedRoute, readBody } from "@/lib/api";
import { removePriority, savePriority } from "@/lib/records";
import { assertToday } from "@/lib/today";
import { prioritySchema, prioritySlotSchema } from "@/lib/validation";

const handle = (schema, change) =>
  protectedRoute(async (request, { db, userId }) => {
    const input = await readBody(request, schema);
    await assertToday(db, userId, input.date);
    await change(db, userId, input);
    return json({ ok: true });
  });

export const PUT = handle(prioritySchema, savePriority);
export const DELETE = handle(prioritySlotSchema, removePriority);
