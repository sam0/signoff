import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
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

// Pending proposals past expires_at become expired. Cheap enough to run on
// every page load; there's no cron on Render's free plan.
export async function expireStale() {
  await getDb().execute(sql`
    UPDATE proposals SET status = 'expired'
    WHERE status = 'pending' AND expires_at IS NOT NULL AND expires_at <= now()`);
}

export async function pendingCount(): Promise<number> {
  const [row] = (await getDb().execute(
    sql`SELECT count(*)::int AS c FROM proposals WHERE status = 'pending' AND saved_at IS NULL`,
  )) as unknown as { c: number }[];
  return row?.c ?? 0;
}

export type HistoryFilter = "all" | "approved" | "rejected" | "expired";

export type HistoryRow = {
  id: string;
  title: string;
  agent: string;
  action_type: string;
  status: string;
  created_at: string;
  decided_at: string | null;
  decided_by: string | null;
  views: number | null;
  edited: boolean | null;
  note: string | null;
  outcome: string | null;
  result_url: string | null;
  prediction_metric: string | null;
  prediction_value: number | null;
  actual: number | null;
};

// Everything that isn't pending, newest first. `q` searches title, body,
// why now and the decision note.
export async function history(q: string, filter: HistoryFilter, limit = 100): Promise<HistoryRow[]> {
  const like = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const rows = await getDb().execute(sql`
    WITH d AS (
      SELECT DISTINCT ON (proposal_id) proposal_id, decided_at, decided_by, edited_body IS NOT NULL AS edited, note
      FROM decisions ORDER BY proposal_id, decided_at DESC
    ),
    o AS (
      SELECT DISTINCT ON (proposal_id) proposal_id, status, result_url
      FROM outcomes ORDER BY proposal_id, reported_at DESC
    ),
    m AS (
      SELECT DISTINCT ON (proposal_id) * FROM metrics ORDER BY proposal_id, recorded_at DESC
    )
    SELECT p.id, p.title, a.name AS agent, p.action_type, p.status, p.created_at,
           d.decided_at, d.decided_by, d.edited, d.note, m.views, o.status AS outcome, o.result_url,
           p.prediction_metric, p.prediction_value,
           CASE p.prediction_metric
             WHEN 'views' THEN m.views WHEN 'reach' THEN m.reach WHEN 'likes' THEN m.likes
             WHEN 'comments' THEN m.comments WHEN 'shares' THEN m.shares
             WHEN 'saves' THEN m.saves WHEN 'follows' THEN m.follows
           END AS actual
    FROM proposals p
    JOIN agents a ON a.id = p.agent_id
    LEFT JOIN d ON d.proposal_id = p.id
    LEFT JOIN o ON o.proposal_id = p.id
    LEFT JOIN m ON m.proposal_id = p.id
    WHERE p.status <> 'pending'
      ${filter === "all" ? sql`` : sql`AND p.status = ${filter}`}
      ${q ? sql`AND (p.title ILIKE ${like} OR p.body ILIKE ${like} OR p.why_now ILIKE ${like} OR d.note ILIKE ${like})` : sql``}
    ORDER BY coalesce(d.decided_at, p.expires_at, p.created_at) DESC
    LIMIT ${limit}
  `);
  return rows as unknown as HistoryRow[];
}

export async function signalsFeed(limit = 30) {
  return getDb()
    .select({ signal: schema.signals, agentName: agents.name })
    .from(schema.signals)
    .innerJoin(agents, eq(agents.id, schema.signals.agentId))
    .orderBy(desc(schema.signals.createdAt))
    .limit(limit);
}

// The latest pulse, if it's from the last 36 hours.
export async function latestPulse() {
  const [row] = await getDb()
    .select({ signal: schema.signals, agentName: agents.name })
    .from(schema.signals)
    .innerJoin(agents, eq(agents.id, schema.signals.agentId))
    .where(and(eq(schema.signals.kind, "pulse"), gt(schema.signals.createdAt, sql`now() - interval '36 hours'`)))
    .orderBy(desc(schema.signals.createdAt))
    .limit(1);
  return row ?? null;
}

// The Ask thread, oldest first.
export async function thread(limit = 60) {
  const rows = await getDb()
    .select({ message: schema.messages, agentName: agents.name })
    .from(schema.messages)
    .leftJoin(agents, eq(agents.id, schema.messages.agentId))
    .orderBy(desc(schema.messages.createdAt))
    .limit(limit);
  return rows.reverse();
}

// The agent that called most recently, for "last checked in".
export async function activeAgent() {
  const [row] = await getDb()
    .select({ name: agents.name, lastSeenAt: agents.lastSeenAt })
    .from(agents)
    .where(isNull(agents.revokedAt))
    .orderBy(sql`${agents.lastSeenAt} DESC NULLS LAST`, desc(agents.createdAt))
    .limit(1);
  return row ?? null;
}

export async function latestReadout() {
  const [row] = await getDb()
    .select({ signal: schema.signals, agentName: agents.name })
    .from(schema.signals)
    .innerJoin(agents, eq(agents.id, schema.signals.agentId))
    .where(eq(schema.signals.kind, "readout"))
    .orderBy(desc(schema.signals.createdAt))
    .limit(1);
  return row ?? null;
}
