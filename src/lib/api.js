import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { ConfigError } from "./env.js";
import { currentUser } from "./session.js";

export const json = (data, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function assertSameOrigin(request) {
  if (request.method === "GET" || request.method === "HEAD") return;
  const origin = request.headers.get("origin");
  if (!origin || new URL(origin).host !== request.headers.get("host")) {
    throw new ApiError(403, "Cross-origin request refused");
  }
}

export function errorResponse(error) {
  // Next.js signals "render this at request time" by throwing. Let that through.
  unstable_rethrow(error);
  if (error instanceof ApiError) return json({ error: error.message }, error.status);
  if (error instanceof ConfigError) return json({ error: error.message }, 503);
  // Log the name and message only: driver errors can carry query parameters.
  console.error("API error:", error?.name, error?.message?.split("\n")[0]);
  return json({ error: "Something went wrong. Check the server logs." }, 500);
}

/**
 * Wraps a browser-facing route handler: sign-in check, origin check, safe errors.
 * The handler gets the database and the signed-in user's id. Queries must filter by it.
 */
export function protectedRoute(handler) {
  return async (request) => {
    try {
      const current = await currentUser();
      if (!current) throw new ApiError(401, "Sign in to continue");
      assertSameOrigin(request);
      return await handler(request, { db: current.db, userId: current.user.id });
    } catch (error) {
      return errorResponse(error);
    }
  };
}

export async function readBody(request, schema) {
  let body;
  try {
    body = await request.json();
  } catch {
    throw new ApiError(400, "Invalid JSON");
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new ApiError(400, parsed.error.issues[0]?.message ?? "Invalid input");
  return parsed.data;
}
