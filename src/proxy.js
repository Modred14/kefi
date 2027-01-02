import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { identityFromSession } from "@/lib/auth-policy";

// First line of defence only: pages and API routes check again themselves.
export const proxy = auth((request) => {
  if (!identityFromSession(request.auth)) return NextResponse.redirect(new URL("/signin", request.nextUrl));
  return NextResponse.next();
});

export const config = {
  matcher: ["/", "/routine", "/habits", "/insights", "/settings/:path*"],
};
