import { ApiError, json, protectedRoute, readBody } from "@/lib/api";
import { addProgress, undoProgress } from "@/lib/records";
import { assertToday } from "@/lib/today";
import { progressSchema, undoSchema } from "@/lib/validation";

const handle = (schema, change) =>
  protectedRoute(async (request, { db, userId }) => {
    const input = await readBody(request, schema);
    await assertToday(db, userId, input.date);
    const amount = await change(db, userId, input);
    if (amount === null) throw new ApiError(404, "Habit not found");
    return json({ amount });
  });

export const POST = handle(progressSchema, addProgress);
export const DELETE = handle(undoSchema, undoProgress);
