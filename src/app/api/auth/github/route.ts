import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { appUrl, STATE_COOKIE } from "@/lib/session";

export const dynamic = "force-dynamic";



// Start GitHub sign-in. No scopes: the public profile is enough to read the login.
export function GET(req: Request) {
  const clientId = process.env.GITHUB_CLIENT_ID;
  const base = appUrl(req);
  if (!clientId) return NextResponse.redirect(`${base}/?error=not_configured`);

  const state = randomBytes(24).toString("base64url");
  const url = new URL("https://github.com/login/oauth/authorize");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", `${base}/api/auth/callback`);
  url.searchParams.set("state", state);
  url.searchParams.set("allow_signup", "false");

  const res = NextResponse.redirect(url);
  res.cookies.set(STATE_COOKIE, state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/auth",
    maxAge: 600,
  });
  return res;
}
