import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { loadOwnProposal } from "@/lib/agent-proposal";
import { apiError, readJson } from "@/lib/http";
import { outcomeSchema } from "@/lib/proposals";
import { deliverSoon } from "@/lib/webhooks";

export const dynamic = "force-dynamic";

// POST /api/proposals/:id/outcome: the agent reports what happened after it
// acted on an approval. Repeatable; the latest report wins (e.g. failed, then
// done after a retry).
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const loaded = await loadOwnProposal(req, id);
  if (!loaded.ok) return loaded.response;
  deliverSoon();

  if (loaded.proposal.status !== "approved") {
    return apiError(
      409,
      "not_approved",
      `This proposal is ${loaded.proposal.status}. Outcomes can only be reported for approved proposals.`,
    );
  }

  const json = await readJson(req);
  if (!json.ok) return json.response;
  const parsed = outcomeSchema.safeParse(json.data);
  if (!parsed.success) {
    return apiError(422, "invalid_outcome", "Outcome failed validation.", parsed.error.issues);
  }

  const [row] = await getDb()
    .insert(schema.outcomes)
    .values({
      proposalId: id,
      status: parsed.data.status,
      resultUrl: parsed.data.result_url ?? null,
      note: parsed.data.note ?? null,
    })
    .returning();

  return NextResponse.json(
    {
      proposal_id: id,
      status: row.status,
      result_url: row.resultUrl,
      note: row.note,
      reported_at: row.reportedAt.toISOString(),
    },
    { status: 201 },
  );
}
