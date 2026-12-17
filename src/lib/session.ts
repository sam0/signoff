import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

// Single-user auth: a signed, httpOnly cookie that names the GitHub login.
// Nothing is stored server side, and the GitHub token is never kept.

export const SESSION_COOKIE = "signoff_session";
export const STATE_COOKIE = "signoff_oauth_state";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

// name is the GitHub display name, for greetings; older cookies lack it.
export type Session = { login: string; name: string | null };

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (s && s.length >= 32) return s;
  if (process.env.NODE_ENV === "development") return "dev-only-session-secret-not-for-production";
  throw new Error("SESSION_SECRET must be set (32+ characters).");
}

export function allowedLogin(): string | null {
  const v = process.env.ALLOWED_GITHUB_LOGIN?.trim().toLowerCase();
  return v ? v : null;
}

function sign(data: string): string {
  return createHmac("sha256", secret()).update(data).digest("base64url");
}

export function createSessionToken(login: string, name: string | null = null): string {
  const payload = Buffer.from(
    JSON.stringify({ login, name, exp: Math.floor(Date.now() / 1000) + MAX_AGE_SECONDS }),
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function readSessionToken(token: string | undefined): Session | null {
  if (!token) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const { login, name, exp } = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (typeof login !== "string" || typeof exp !== "number") return null;
    if (exp < Date.now() / 1000) return null;
    // If the allowed login changes, old sessions stop working.
    if (login.toLowerCase() !== allowedLogin()) return null;
    return { login, name: typeof name === "string" && name.trim() ? name.trim().slice(0, 80) : null };
  } catch {
    return null;
  }
}

export const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: MAX_AGE_SECONDS,
};

export async function getSession(): Promise<Session | null> {
  const store = await cookies();
  return readSessionToken(store.get(SESSION_COOKIE)?.value);
}

export async function requireSession(): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/");
  return session;
}

// Public base URL. Render sets RENDER_EXTERNAL_URL; behind its proxy the
// request's own origin is an internal address.
export function appUrl(req: Request): string {
  return (
    process.env.APP_URL ??
    process.env.RENDER_EXTERNAL_URL ??
    new URL(req.url).origin
  ).replace(/\/$/, "");
}
