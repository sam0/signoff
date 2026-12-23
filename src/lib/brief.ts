import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { recommendations } from "@/lib/advice";
import { forecast, goalStatus, health } from "@/lib/insights";
import { lessons } from "@/lib/report";
import { getStats } from "@/lib/stats";

// What the agent reads before it pitches: the goal, what we learned, what you
// said no to, and what you asked. This is what closes the loop.

async function openMessages() {
  const { messages } = schema;
  const db = getDb();
  const rows = await db
    .select()
    .from(messages)
    .where(and(eq(messages.forAgent, true), isNull(messages.answeredAt)))
    .orderBy(asc(messages.createdAt))
    .limit(20);
  const unseen = rows.filter((m) => !m.seenAt).map((m) => m.id);
  if (unseen.length) await db.update(messages).set({ seenAt: new Date() }).where(inArray(messages.id, unseen));
  return rows;
}

async function recentDecisions(agentId: string) {
  const { decisions, proposals } = schema;
  return getDb()
    .select({
      title: proposals.title,
      decision: decisions.decision,
      note: decisions.note,
      edited: sql<boolean>`${decisions.editedBody} IS NOT NULL`,
      decidedAt: decisions.decidedAt,
    })
    .from(decisions)
    .innerJoin(proposals, eq(proposals.id, decisions.proposalId))
    // Only decisions that teach something: a no, a note, or an edit.
    .where(
      and(
        eq(proposals.agentId, agentId),
        sql`(${decisions.decision} = 'rejected' OR nullif(trim(${decisions.note}), '') IS NOT NULL OR ${decisions.editedBody} IS NOT NULL)`,
      ),
    )
    .orderBy(desc(decisions.decidedAt))
    .limit(15);
}

export async function brief(agentId: string, now = new Date()) {
  const [stats, asked, feedback] = await Promise.all([getStats(null, now), openMessages(), recentDecisions(agentId)]);
  const h = health(stats, now);
  const g = goalStatus(stats, now);
  const fc = forecast(null, stats, h, now);
  return {
    goal: {
      metric: stats.goal.metric,
      target: stats.goal.target,
      by: stats.goal.by?.toISOString() ?? null,
      focus: stats.goal.focus,
      current: g.current,
      per_day: g.perDay,
      need_per_day: g.needPerDay,
      status: g.line,
    },
    health: {
      state: h.state,
      typical_views: h.recent,
      typical_views_before: h.before,
      since: h.state === "dropped" ? (h.since?.toISOString() ?? null) : null,
      every_format_fell: h.broad,
    },
    // Predict from this, not from your best post.
    typical_range: fc ? { low: fc.low, mid: fc.mid, high: fc.high, metric: "views", basis: fc.basis } : null,
    do_next: recommendations(stats, now, h)
      .filter((r) => r.who === "agent")
      .map((r) => ({ id: r.id, title: r.title, why: `${r.why} ${r.whyNow}`, for_goal: r.forGoal })),
    learned: lessons(stats, h, now).map((l) => ({ title: l.title, text: l.text, small_sample: l.small })),
    feedback: feedback.map((f) => ({
      title: f.title,
      decision: f.decision,
      note: f.note,
      edited: f.edited,
      decided_at: f.decidedAt.toISOString(),
    })),
    messages: asked.map((m) => ({ id: m.id, body: m.body, asked_at: m.createdAt.toISOString() })),
  };
}
