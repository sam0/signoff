import { and, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { FullProposal } from "./proposals";

const { proposals, agents, decisions, outcomes, metrics } = schema;

export async function pendingProposals() {
  return getDb()
    .select({ proposal: proposals, agentName: agents.name })
    .from(proposals)
    .innerJoin(agents, eq(agents.id, proposals.agentId))
    .where(eq(proposals.status, "pending"))
    .orderBy(desc(proposals.createdAt))
    .limit(200);
}

export async function recentDecisions(limit = 5) {
  return getDb()
    .select({
      decision: decisions,
      title: proposals.title,
      proposalId: proposals.id,
      agentName: agents.name,
    })
    .from(decisions)
    .innerJoin(proposals, eq(proposals.id, decisions.proposalId))
    .innerJoin(agents, eq(agents.id, proposals.agentId))
    .orderBy(desc(decisions.decidedAt))
    .limit(limit);
}

// Everything about one proposal: the latest decision, outcome and metrics.
// Pass agentId to restrict to that agent's own proposals.
export async function proposalDetail(id: string, agentId?: string): Promise<FullProposal | null> {
  const db = getDb();
  const [row] = await db
    .select({ proposal: proposals, agentName: agents.name, agentCallbackUrl: agents.callbackUrl })
    .from(proposals)
    .innerJoin(agents, eq(agents.id, proposals.agentId))
    .where(agentId ? and(eq(proposals.id, id), eq(proposals.agentId, agentId)) : eq(proposals.id, id))
    .limit(1);
  if (!row) return null;
  const [[decision], [outcome], [latestMetrics]] = await Promise.all([
    db.select().from(decisions).where(eq(decisions.proposalId, id)).orderBy(desc(decisions.decidedAt)).limit(1),
    db.select().from(outcomes).where(eq(outcomes.proposalId, id)).orderBy(desc(outcomes.reportedAt)).limit(1),
    db.select().from(metrics).where(eq(metrics.proposalId, id)).orderBy(desc(metrics.recordedAt)).limit(1),
  ]);
  return {
    ...row,
    decision: decision ?? null,
    outcome: outcome ?? null,
    latestMetrics: latestMetrics ?? null,
  };
}
