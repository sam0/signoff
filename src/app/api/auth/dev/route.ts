import { NextResponse } from "next/server";
import {
  allowedLogin,
  appUrl,
  createSessionToken,
  SESSION_COOKIE,
  sessionCookieOptions,
} from "@/lib/session";

export const dynamic = "force-dynamic";

// Local sign-in without GitHub. Only exists under `next dev`; a production
// build (`next start`) always runs with NODE_ENV=production and gets a 404.
export function GET(req: Request) {
  const login = allowedLogin();
  if (process.env.NODE_ENV !== "development" || !login) {
    return new NextResponse("Not found", { status: 404 });
  }
  const res = NextResponse.redirect(`${appUrl(req)}/inbox`);
  res.cookies.set(SESSION_COOKIE, createSessionToken(login, process.env.DEV_DISPLAY_NAME ?? null), sessionCookieOptions);
  return res;
}
