import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import {
  allowedLogin,
  appUrl,
  createSessionToken,
  SESSION_COOKIE,
  sessionCookieOptions,
  STATE_COOKIE,
} from "@/lib/session";


export const dynamic = "force-dynamic";

function sameString(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export async function GET(req: NextRequest) {
  const base = appUrl(req);
  const fail = (error: string) => {
    const res = NextResponse.redirect(`${base}/?error=${error}`);
    res.cookies.delete({ name: STATE_COOKIE, path: "/api/auth" });
    return res;
  };

  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const expectedState = req.cookies.get(STATE_COOKIE)?.value;
  if (!code || !state || !expectedState || !sameString(state, expectedState)) {
    return fail("bad_state");
  }

  const clientId = process.env.GITHUB_CLIENT_ID;
  const clientSecret = process.env.GITHUB_CLIENT_SECRET;
  const allowed = allowedLogin();
  if (!clientId || !clientSecret || !allowed) return fail("not_configured");

  const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      code,
      redirect_uri: `${base}/api/auth/callback`,
    }),
  });
  const token = (await tokenRes.json().catch(() => ({}))) as { access_token?: string };
  if (!token.access_token) return fail("github_failed");

  const userRes = await fetch("https://api.github.com/user", {
    headers: {
      Authorization: `Bearer ${token.access_token}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "signoff",
    },
  });
  const user = (await userRes.json().catch(() => ({}))) as { login?: string; name?: string | null };
  if (!user.login) return fail("github_failed");
  if (user.login.toLowerCase() !== allowed) return fail("not_allowed");

  const res = NextResponse.redirect(`${base}/inbox`);
  res.cookies.set(SESSION_COOKIE, createSessionToken(user.login, user.name ?? null), sessionCookieOptions);
  res.cookies.delete({ name: STATE_COOKIE, path: "/api/auth" });
  return res;
}
