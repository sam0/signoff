import Link from "next/link";
import { requireSession } from "@/lib/session";
import { expireStale, latestPulse, pendingProposals, recentDecisions } from "@/lib/queries";
import { excerpt, expiryLabel, formatNumber, isExpired, timeAgo } from "@/lib/format";
import { typeLabel } from "@/lib/labels";
import { deliverSoon } from "@/lib/webhooks";
import { PulseCard } from "@/components/PulseCard";
import { InboxList, type InboxGroup } from "./InboxList";

export const dynamic = "force-dynamic";

function doneMessage(q: Record<string, string | undefined>): string | null {
  if (q.done === "approved") return "Approved. The agent picks it up from here.";
  if (q.done === "rejected") return "Rejected. Your note goes back to the agent.";
  if (q.done === "batch") {
    const n = Number(q.approved ?? 0);
    const skipped = Number(q.skipped ?? 0);
    return `Approved ${n} ${n === 1 ? "item" : "items"}.${skipped ? ` ${skipped} skipped (already decided or expired).` : ""}`;
  }
  return null;
}

function greeting(): string {
  const h = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: "America/Los_Angeles" }).format(new Date()));
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export default async function InboxPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const session = await requireSession();
  deliverSoon();
  await expireStale();
  const [rows, recent, pulse, q] = await Promise.all([pendingProposals(), recentDecisions(5), latestPulse(), searchParams]);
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
      <div className="hello">
        <h1>
          {greeting()}, {session.login}
        </h1>
        <p>
          {count === 0
            ? "You're all caught up."
            : `${count} ${count === 1 ? "thing needs" : "things need"} your OK.`}
        </p>
      </div>

      {message && <p className="notice notice-ok">✓ {message}</p>}

      {pulse && (
        <PulseCard title={pulse.signal.title} body={pulse.signal.body} agent={pulse.agentName} at={pulse.signal.createdAt} />
      )}

      {count === 0 ? (
        <div className="empty" style={{ marginTop: 16 }}>
          <div className="empty-icon" aria-hidden>
            ☕
          </div>
          <strong>Inbox zero</strong>
          New ideas from your agents land here, each with its reasoning.
        </div>
      ) : (
        <InboxList groups={[...groups.values()]} />
      )}

      {recent.length > 0 && (
        <>
          <h2 className="section-title">
            Recently decided <Link href="/history">See all</Link>
          </h2>
          <ul className="rows">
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
                    {r.decision.decision === "approved" ? (r.decision.editedBody ? "Edited ✓" : "Approved") : "Rejected"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
