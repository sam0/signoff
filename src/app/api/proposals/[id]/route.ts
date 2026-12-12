import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { authenticateAgent } from "@/lib/api-auth";
import { apiError } from "@/lib/http";
import { proposalToApi } from "@/lib/proposals";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// GET /api/proposals/:id: the agent polls for a decision on its own proposal.
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await authenticateAgent(req);
  if (!auth.ok) return auth.response;
  const { agent } = auth;

  const { id } = await ctx.params;
  const notFound = () => apiError(404, "not_found", "No proposal with that id for this agent.");
  if (!UUID.test(id)) return notFound();

  const db = getDb();
  const [proposal] = await db
    .select()
    .from(schema.proposals)
    .where(and(eq(schema.proposals.id, id), eq(schema.proposals.agentId, agent.id)))
    .limit(1);
  if (!proposal) return notFound();

  const [decision] = await db
    .select()
    .from(schema.decisions)
    .where(eq(schema.decisions.proposalId, id))
    .orderBy(desc(schema.decisions.decidedAt))
    .limit(1);

  return NextResponse.json(proposalToApi(proposal, agent.name, decision ?? null));
}
