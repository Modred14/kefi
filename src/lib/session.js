import { cache } from "react";
import { redirect } from "next/navigation";
import { auth } from "./auth.js";
import { identityFromSession } from "./auth-policy.js";
import { getDb } from "./db/client.js";
import { findOrCreateUser } from "./users.js";

/** The signed-in, allowed user, or null. */
export const currentUser = cache(async () => {
  const identity = identityFromSession(await auth());
  if (!identity) return null;
  const db = getDb();
  return { db, user: await findOrCreateUser(db, identity) };
});

/** For pages. Every page that shows private data calls this itself. */
export async function requirePageUser() {
  const current = await currentUser();
  if (!current) redirect("/signin");
  return current;
}
