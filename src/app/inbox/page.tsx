import Link from "next/link";
import { requireSession } from "@/lib/session";
import {
  expireStale,
  latestPulse,
  pendingProposals,
  recentDecisions,
} from "@/lib/queries";
import {
  excerpt,
  expiryLabel,
  formatNumber,
  isExpired,
  timeAgo,
} from "@/lib/format";
import { typeLabel } from "@/lib/labels";
import { deliverSoon } from "@/lib/webhooks";
import { PulseCard } from "@/components/PulseCard";
import { Sparkline } from "@/components/Sparkline";
import { getStats } from "@/lib/stats";
import { InboxList, type InboxGroup } from "./InboxList";

export const dynamic = "force-dynamic";

function doneMessage(q: Record<string, string | undefined>): string | null {
  if (q.done === "approved")
    return "Approved. The agent picks it up from here.";
  if (q.done === "rejected")
    return "Rejected. Your note goes back to the agent.";
  if (q.done === "batch") {
    const n = Number(q.approved ?? 0);
    const skipped = Number(q.skipped ?? 0);
    return `Approved ${n} ${n === 1 ? "item" : "items"}.${skipped ? ` ${skipped} skipped (already decided or expired).` : ""}`;
  }
  return null;
}

function greeting(): string {
  const h = Number(
    new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      hourCycle: "h23",
      timeZone: "America/Los_Angeles",
    }).format(new Date()),
  );
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export default async function InboxPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const session = await requireSession();
  deliverSoon();
  await expireStale();
  const [rows, recent, pulse, q, stats] = await Promise.all([
    pendingProposals(),
    recentDecisions(5),
    latestPulse(),
    searchParams,
    getStats(30),
  ]);
  const f = stats.followers;
  const now = Date.now();

  // Group by agent; rows are newest first, so groups follow their newest item.
  const groups = new Map<string, InboxGroup>();
  for (const { proposal: p, agentName } of rows) {
    const group = groups.get(agentName) ?? { agent: agentName, items: [] };
    group.items.push({
      id: p.id,
      title: p.title,
      type: typeLabel(p.actionType),
      excerpt: excerpt(p.body),
      whyNow: excerpt(p.whyNow, 150),
      age: timeAgo(p.createdAt, now),
      expiry: expiryLabel(p.expiresAt, now),
      expired: isExpired(p.expiresAt, now),
      target:
        p.predictionMetric && p.predictionValue !== null
          ? `${formatNumber(p.predictionValue)} ${p.predictionMetric}`
          : null,
    });
    groups.set(agentName, group);
  }

  const message = doneMessage(q);
  const count = rows.length;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>
            {greeting()}, {session.login}
          </h1>
          <p className="lede">
            {count === 0
              ? "You're all caught up."
              : `${count} ${count === 1 ? "decision is" : "decisions are"} waiting for you.`}
          </p>
        </div>
      </div>

      {message && <p className="notice notice-ok">{message}</p>}

      <div className="dash">
        <aside className="dash-side">
          <Link href="/stats" className="card summary">
            <div className="summary-head">
              <span className="label">
                Followers{f.agent ? ` · ${f.agent}` : ""}
              </span>
              {f.change7d !== null && (
                <span
                  className={`delta ${f.change7d >= 0 ? "delta-up" : "delta-down"}`}
                >
                  {f.change7d >= 0 ? "▲" : "▼"}{" "}
                  {formatNumber(Math.abs(f.change7d))} this week
                </span>
              )}
            </div>
            {f.latest !== null ? (
              <>
                <div className="summary-number">{formatNumber(f.latest)}</div>
                <Sparkline
                  values={f.series.map((p) => p.followers)}
                  label={`Followers over the last 30 days, now ${f.latest}`}
                />
                <div className="goal-track" aria-hidden>
                  <div
                    className="goal-fill"
                    style={{
                      width: `${Math.min(100, (f.latest / f.goal) * 100)}%`,
                    }}
                  />
                </div>
                <div className="summary-foot">
                  <span>
                    {Math.round(Math.min(1, f.latest / f.goal) * 100)}% of{" "}
                    {formatNumber(f.goal)} goal
                  </span>
                  <span className="link">View stats</span>
                </div>
              </>
            ) : (
              <p className="muted small">
                Follower counts show up once the agent sends them.
              </p>
            )}
          </Link>
          {pulse && (
            <PulseCard
              title={pulse.signal.title}
              body={pulse.signal.body}
              agent={pulse.agentName}
              at={pulse.signal.createdAt}
            />
          )}
        </aside>

        <div className="dash-main">
          {count === 0 ? (
            <div className="card empty">
              <strong>Inbox zero</strong>
              New ideas from your agents land here, each with its reasoning.
            </div>
          ) : (
            <InboxList groups={[...groups.values()]} />
          )}

          {recent.length > 0 && (
            <section>
              <h2 className="section-title">
                Recently decided <Link href="/history">See all</Link>
              </h2>
              <ul className="card list">
                {recent.map((r) => (
                  <li key={r.decision.id}>
                    <Link href={`/proposals/${r.proposalId}`} className="row">
                      <div className="row-main">
                        <div className="row-title">{r.title}</div>
                        <div className="row-sub">
                          {r.agentName} · {timeAgo(r.decision.decidedAt, now)}
                        </div>
                      </div>
                      <span className={`chip chip-${r.decision.decision}`}>
                        {r.decision.decision === "approved"
                          ? r.decision.editedBody
                            ? "Edited"
                            : "Approved"
                          : "Rejected"}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </>
  );
}
