import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { Agent, Proposal } from "@/db/schema";
import { authenticateAgent } from "./api-auth";
import { apiError } from "./http";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Result =
  | { ok: true; agent: Agent; proposal: Proposal }
  | { ok: false; response: Response };

// Authenticate the agent and load one of its own proposals. Any other id,
// including another agent's proposal, is a 404.
export async function loadOwnProposal(req: Request, id: string): Promise<Result> {
  const auth = await authenticateAgent(req);
  if (!auth.ok) return auth;
  const notFound = { ok: false, response: apiError(404, "not_found", "No proposal with that id for this agent.") } as const;
  if (!UUID.test(id)) return notFound;
  const [proposal] = await getDb()
    .select()
    .from(schema.proposals)
    .where(and(eq(schema.proposals.id, id), eq(schema.proposals.agentId, auth.agent.id)))
    .limit(1);
  if (!proposal) return notFound;
  return { ok: true, agent: auth.agent, proposal };
}
