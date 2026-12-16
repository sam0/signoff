import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { authenticateAgent } from "@/lib/api-auth";
import { apiError, readJson } from "@/lib/http";
import { IMPORTED_BY, importSchema } from "@/lib/proposals";

export const dynamic = "force-dynamic";

// POST /api/import: backfill posts made before the agent used Signoff, so
// History and Stats cover them. Each one is recorded as approved (by "import"),
// posted, with its metrics. Safe to resend: a post whose result_url is already
// on file for this agent is skipped.
export async function POST(req: Request) {
  const auth = await authenticateAgent(req);
  if (!auth.ok) return auth.response;

  const json = await readJson(req);
  if (!json.ok) return json.response;
  const parsed = importSchema.safeParse(json.data);
  if (!parsed.success) {
    return apiError(422, "invalid_import", "Import failed validation.", parsed.error.issues);
  }

  const db = getDb();
  let imported = 0;
  let skipped = 0;
  const ids: string[] = [];

  for (const post of parsed.data.posts) {
    if (post.result_url) {
      const [dupe] = await db
        .select({ id: schema.outcomes.id })
        .from(schema.outcomes)
        .innerJoin(schema.proposals, eq(schema.proposals.id, schema.outcomes.proposalId))
        .where(and(eq(schema.proposals.agentId, auth.agent.id), eq(schema.outcomes.resultUrl, post.result_url)))
        .limit(1);
      if (dupe) {
        skipped++;
        continue;
      }
    }

    const postedAt = new Date(post.posted_at);
    const id = await db.transaction(async (tx) => {
      const [p] = await tx
        .insert(schema.proposals)
        .values({
          agentId: auth.agent.id,
          title: post.title,
          body: post.body ?? "",
          actionType: post.action_type,
          payloadJson: { imported: true, ...(post.format ? { format: post.format } : {}) },
          whyNow: "Posted before this agent used Signoff.",
          evidence: "",
          predictionText: "",
          predictionMetric: post.prediction_metric ?? null,
          predictionValue: post.prediction_value ?? null,
          signalTags: post.signal_tags,
          status: "approved",
          createdAt: postedAt,
        })
        .returning({ id: schema.proposals.id });
      // delivered_at is set so no webhook goes out for a decision nobody made today.
      await tx.insert(schema.decisions).values({
        proposalId: p.id,
        decision: "approved",
        decidedBy: IMPORTED_BY,
        decidedAt: postedAt,
        deliveredAt: new Date(),
        nextDeliveryAt: null,
      });
      await tx.insert(schema.outcomes).values({
        proposalId: p.id,
        status: "done",
        resultUrl: post.result_url ?? null,
        reportedAt: postedAt,
      });
      if (post.metrics) {
        const m = post.metrics;
        await tx.insert(schema.metrics).values({
          proposalId: p.id,
          views: m.views ?? null,
          reach: m.reach ?? null,
          likes: m.likes ?? null,
          comments: m.comments ?? null,
          shares: m.shares ?? null,
          saves: m.saves ?? null,
          follows: m.follows ?? null,
          avgWatchSeconds: m.avg_watch_seconds ?? null,
          recordedAt: m.recorded_at ? new Date(m.recorded_at) : new Date(),
        });
      }
      return p.id;
    });
    ids.push(id);
    imported++;
  }

  return NextResponse.json({ imported, skipped, ids }, { status: 201 });
}
