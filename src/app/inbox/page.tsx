import Link from "next/link";
import { requireSession } from "@/lib/session";
import { pendingProposals, recentDecisions } from "@/lib/queries";
import { excerpt, expiryLabel, isExpired, timeAgo } from "@/lib/format";
import { InboxList, type InboxGroup } from "./InboxList";
import { deliverSoon } from "@/lib/webhooks";

export const dynamic = "force-dynamic";

function doneMessage(q: Record<string, string | undefined>): string | null {
  if (q.done === "approved") return "Approved. The agent can pick it up now.";
  if (q.done === "rejected") return "Rejected. Your note goes back to the agent.";
  if (q.done === "batch") {
    const n = Number(q.approved ?? 0);
    const skipped = Number(q.skipped ?? 0);
    return `Approved ${n} ${n === 1 ? "proposal" : "proposals"}.${
      skipped ? ` ${skipped} skipped (already decided or expired).` : ""
    }`;
  }
  return null;
}

export default async function InboxPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await requireSession();
  deliverSoon();
  const [rows, recent, q] = await Promise.all([
    pendingProposals(),
    recentDecisions(5),
    searchParams,
  ]);
  const now = Date.now();

  // Group by agent. Rows are newest first, so groups come out ordered by
  // their newest proposal.
  const groups = new Map<string, InboxGroup>();
  for (const { proposal: p, agentName } of rows) {
    const group = groups.get(agentName) ?? { agent: agentName, items: [] };
    group.items.push({
      id: p.id,
      title: p.title,
      actionType: p.actionType,
      excerpt: excerpt(p.body),
      whyNow: excerpt(p.whyNow, 140),
      age: timeAgo(p.createdAt, now),
      expiry: expiryLabel(p.expiresAt, now),
      expired: isExpired(p.expiresAt, now),
    });
    groups.set(agentName, group);
  }

  const message = doneMessage(q);

  return (
    <>
      {message && <p className="notice notice-ok">{message}</p>}
      <h1 className="page-title">
        Inbox <span className="count">{rows.length}</span>
      </h1>

      {rows.length === 0 ? (
        <p className="empty">Nothing waiting. The agents are quiet.</p>
      ) : (
        <InboxList groups={[...groups.values()]} />
      )}

      {recent.length > 0 && (
        <section className="recent">
          <h2>Recently decided</h2>
          <ul>
            {recent.map((r) => (
              <li key={r.decision.id}>
                <Link href={`/proposals/${r.proposalId}`}>
                  <span className={`tag tag-${r.decision.decision}`}>
                    {r.decision.decision === "approved"
                      ? r.decision.editedBody
                        ? "edited + approved"
                        : "approved"
                      : "rejected"}
                  </span>
                  <span className="recent-title">{r.title}</span>
                  <span className="muted">{timeAgo(r.decision.decidedAt, now)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
