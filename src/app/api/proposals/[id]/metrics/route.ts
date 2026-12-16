import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { loadOwnProposal } from "@/lib/agent-proposal";
import { apiError, readJson } from "@/lib/http";
import { metricsSchema } from "@/lib/proposals";
import { deliverSoon } from "@/lib/webhooks";

export const dynamic = "force-dynamic";

// POST /api/proposals/:id/metrics: a snapshot of running totals for the thing
// the agent posted. Send one whenever you check (e.g. 1h, 24h, 72h, 7d).
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const loaded = await loadOwnProposal(req, id);
  if (!loaded.ok) return loaded.response;
  deliverSoon();

  const db = getDb();
  const [done] = await db
    .select({ id: schema.outcomes.id })
    .from(schema.outcomes)
    .where(and(eq(schema.outcomes.proposalId, id), eq(schema.outcomes.status, "done")))
    .limit(1);
  if (!done) {
    return apiError(
      409,
      "not_done",
      'Report a "done" outcome first. Metrics are for things that actually went out.',
    );
  }

  const json = await readJson(req);
  if (!json.ok) return json.response;
  const parsed = metricsSchema.safeParse(json.data);
  if (!parsed.success) {
    return apiError(422, "invalid_metrics", "Metrics failed validation.", parsed.error.issues);
  }
  const m = parsed.data;

  const [row] = await db
    .insert(schema.metrics)
    .values({
      proposalId: id,
      views: m.views ?? null,
      reach: m.reach ?? null,
      likes: m.likes ?? null,
      comments: m.comments ?? null,
      shares: m.shares ?? null,
      saves: m.saves ?? null,
      follows: m.follows ?? null,
      avgWatchSeconds: m.avg_watch_seconds ?? null,
      ...(m.recorded_at ? { recordedAt: new Date(m.recorded_at) } : {}),
    })
    .returning();

  return NextResponse.json(
    {
      proposal_id: id,
      views: row.views,
      reach: row.reach,
      likes: row.likes,
      comments: row.comments,
      shares: row.shares,
      saves: row.saves,
      follows: row.follows,
      avg_watch_seconds: row.avgWatchSeconds,
      recorded_at: row.recordedAt.toISOString(),
    },
    { status: 201 },
  );
}
