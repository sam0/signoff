import { and, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";

const { proposals, agents, decisions } = schema;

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

export async function proposalDetail(id: string) {
  const db = getDb();
  const [row] = await db
    .select({ proposal: proposals, agentName: agents.name })
    .from(proposals)
    .innerJoin(agents, eq(agents.id, proposals.agentId))
    .where(and(eq(proposals.id, id)))
    .limit(1);
  if (!row) return null;
  const [decision] = await db
    .select()
    .from(decisions)
    .where(eq(decisions.proposalId, id))
    .orderBy(desc(decisions.decidedAt))
    .limit(1);
  return { ...row, decision: decision ?? null };
}
