// Who may use Kefi. Kept free of framework imports so it can be tested directly.
const normalise = (email) => String(email ?? "").trim().toLowerCase();

export function isAllowedEmail(email) {
  const allowed = normalise(process.env.ALLOWED_EMAIL);
  return Boolean(allowed) && normalise(email) === allowed;
}

/** Checked once, when Google sends someone back. */
export function isAllowedGoogleProfile(profile) {
  return profile?.email_verified === true && Boolean(profile.sub) && isAllowedEmail(profile.email);
}

/** Checked on every request, so changing ALLOWED_EMAIL locks out old sessions at once. */
export function identityFromSession(session) {
  const user = session?.user;
  if (!user?.googleSub || !isAllowedEmail(user.email)) return null;
  return { googleSub: user.googleSub, email: normalise(user.email), name: user.name ?? null, image: user.image ?? null };
}

export const AUTH_VARIABLES = ["AUTH_SECRET", "AUTH_GOOGLE_ID", "AUTH_GOOGLE_SECRET", "ALLOWED_EMAIL", "DATABASE_URL"];
export const missingAuthConfig = () => AUTH_VARIABLES.filter((name) => !process.env[name]?.trim());
