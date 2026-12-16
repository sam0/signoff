import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { authenticateAgent } from "@/lib/api-auth";
import { apiError, readJson } from "@/lib/http";
import { accountStatsSchema } from "@/lib/proposals";
import { deliverSoon } from "@/lib/webhooks";

export const dynamic = "force-dynamic";

// POST /api/account-stats: the account's follower count, e.g. once a day.
// Powers the follower chart and the progress-to-goal on the Stats page.
export async function POST(req: Request) {
  const auth = await authenticateAgent(req);
  if (!auth.ok) return auth.response;
  deliverSoon();

  const json = await readJson(req);
  if (!json.ok) return json.response;
  const parsed = accountStatsSchema.safeParse(json.data);
  if (!parsed.success) {
    return apiError(422, "invalid_account_stats", "Account stats failed validation.", parsed.error.issues);
  }

  const [row] = await getDb()
    .insert(schema.accountStats)
    .values({
      agentId: auth.agent.id,
      followers: parsed.data.followers,
      ...(parsed.data.recorded_at ? { recordedAt: new Date(parsed.data.recorded_at) } : {}),
    })
    .returning();

  return NextResponse.json(
    { agent: auth.agent.name, followers: row.followers, recorded_at: row.recordedAt.toISOString() },
    { status: 201 },
  );
}
