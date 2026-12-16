import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { authenticateAgent } from "@/lib/api-auth";
import { apiError, readJson } from "@/lib/http";
import { createProposalSchema, proposalToApi } from "@/lib/proposals";
import { deliverSoon } from "@/lib/webhooks";

export const dynamic = "force-dynamic";

// POST /api/proposals: an agent asks for permission to do one specific thing.
export async function POST(req: Request) {
  const auth = await authenticateAgent(req);
  if (!auth.ok) return auth.response;
  const { agent } = auth;
  deliverSoon();

  const json = await readJson(req);
  if (!json.ok) return json.response;

  const parsed = createProposalSchema.safeParse(json.data);
  if (!parsed.success) {
    return apiError(422, "invalid_proposal", "Proposal failed validation.", parsed.error.issues);
  }
  const input = parsed.data;

  if (input.agent !== undefined && input.agent !== agent.name) {
    return apiError(
      403,
      "agent_mismatch",
      `This API key belongs to "${agent.name}", not "${input.agent}".`,
    );
  }

  const [proposal] = await getDb()
    .insert(schema.proposals)
    .values({
      agentId: agent.id,
      title: input.title,
      body: input.body,
      previewUrl: input.preview_url ?? null,
      actionType: input.action_type,
      payloadJson: input.payload,
      whyNow: input.why_now,
      evidence: input.evidence,
      predictionText: input.prediction.text,
      predictionMetric: input.prediction.metric ?? null,
      predictionValue: input.prediction.value ?? null,
      signalTags: input.signal_tags,
      expiresAt: input.expires_at ? new Date(input.expires_at) : null,
    })
    .returning();

  return NextResponse.json(proposalToApi({ proposal, agentName: agent.name, decision: null, outcome: null, latestMetrics: null }), {
    status: 201,
    headers: { Location: `/api/proposals/${proposal.id}` },
  });
}
