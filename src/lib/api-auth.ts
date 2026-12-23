import { and, eq, isNull, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { Agent } from "@/db/schema";
import { hashApiKey, looksLikeApiKey } from "./keys";
import { apiError } from "./http";

type AuthResult = { ok: true; agent: Agent } | { ok: false; response: Response };

// Agents authenticate with `Authorization: Bearer so_...`.
export async function authenticateAgent(req: Request): Promise<AuthResult> {
  const header = req.headers.get("authorization") ?? "";
  const match = header.match(/^Bearer\s+(\S+)$/i);
  if (!match || !looksLikeApiKey(match[1])) {
    return {
      ok: false,
      response: apiError(401, "unauthorized", "Missing or malformed API key."),
    };
  }

  const db = getDb();
  const [agent] = await db
    .select()
    .from(schema.agents)
    .where(
      and(
        eq(schema.agents.apiKeyHash, hashApiKey(match[1])),
        isNull(schema.agents.revokedAt),
      ),
    )
    .limit(1);

  if (!agent) {
    return {
      ok: false,
      response: apiError(401, "unauthorized", "API key is invalid or revoked."),
    };
  }
  // Note the check-in, at most once a minute. Never fail a request over it.
  if (!agent.lastSeenAt || Date.now() - agent.lastSeenAt.getTime() > 60_000) {
    await db
      .update(schema.agents)
      .set({ lastSeenAt: sql`now()` })
      .where(eq(schema.agents.id, agent.id))
      .catch((e) => console.error("last_seen_at", e instanceof Error ? e.message : e));
  }
  return { ok: true, agent };
}
