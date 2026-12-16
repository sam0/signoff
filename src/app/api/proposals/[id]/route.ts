import { NextResponse } from "next/server";
import { loadOwnProposal } from "@/lib/agent-proposal";
import { apiError } from "@/lib/http";
import { proposalToApi } from "@/lib/proposals";
import { proposalDetail } from "@/lib/queries";
import { deliverSoon } from "@/lib/webhooks";

export const dynamic = "force-dynamic";

// GET /api/proposals/:id: the agent polls for a decision on its own proposal.
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const loaded = await loadOwnProposal(req, id);
  if (!loaded.ok) return loaded.response;
  deliverSoon();

  const full = await proposalDetail(id, loaded.agent.id);
  if (!full) return apiError(404, "not_found", "No proposal with that id for this agent.");
  return NextResponse.json(proposalToApi(full));
}
