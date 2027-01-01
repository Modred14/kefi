import { ApiError, json, publicMutation, readBody } from "@/lib/api";
import { safeEqual } from "@/lib/crypto";
import { createSession, SESSION_COOKIE, SESSION_SECONDS, setupSecret } from "@/lib/setup-session";
import { secretSchema } from "@/lib/validation";

const cookie = { httpOnly: true, sameSite: "strict", path: "/", secure: process.env.NODE_ENV === "production" };

export const POST = publicMutation(async (request) => {
  const { secret } = await readBody(request, secretSchema);
  if (!safeEqual(secret, setupSecret())) {
    await new Promise((resolve) => setTimeout(resolve, 1000)); // slow down guessing
    throw new ApiError(401, "That secret is not correct");
  }
  const response = json({ ok: true });
  response.cookies.set(SESSION_COOKIE, createSession(), { ...cookie, maxAge: SESSION_SECONDS });
  return response;
});

export const DELETE = publicMutation(async () => {
  const response = json({ ok: true });
  response.cookies.set(SESSION_COOKIE, "", { ...cookie, maxAge: 0 });
  return response;
});
