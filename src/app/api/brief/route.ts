import { NextResponse } from "next/server";
import { authenticateAgent } from "@/lib/api-auth";
import { brief } from "@/lib/brief";
import { deliverSoon } from "@/lib/webhooks";

export const dynamic = "force-dynamic";

// GET /api/brief: read this before every batch of ideas. The goal, what's
// working, what the human said no to, and any questions waiting for an answer.
export async function GET(req: Request) {
  const auth = await authenticateAgent(req);
  if (!auth.ok) return auth.response;
  deliverSoon();
  return NextResponse.json(await brief(auth.agent.id));
}
