import { NextResponse } from "next/server";
import { appUrl, SESSION_COOKIE } from "@/lib/session";

export const dynamic = "force-dynamic";

export function POST(req: Request) {
  const res = NextResponse.redirect(`${appUrl(req)}/`, 303);
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
