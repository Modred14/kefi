import { json, protectedRoute, readBody } from "@/lib/api";
import { updateProfile } from "@/lib/profile";
import { profileSchema } from "@/lib/validation";

export const PUT = protectedRoute(async (request, { db, userId }) => {
  await updateProfile(db, userId, await readBody(request, profileSchema));
  return json({ ok: true });
});
