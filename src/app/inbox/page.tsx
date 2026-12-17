import Link from "next/link";
import { requireSession } from "@/lib/session";
import { expireStale, latestPulse, pendingProposals } from "@/lib/queries";
import { excerpt, expiryLabel, formatNumber, isExpired, timeAgo } from "@/lib/format";
import { typeLabel } from "@/lib/labels";
import { deliverSoon } from "@/lib/webhooks";
import { getStats } from "@/lib/stats";
import { expectedFollows, pace, recommendations, shortDate } from "@/lib/advice";
import { BacklogList, InboxList, type InboxItem } from "./InboxList";

export const dynamic = "force-dynamic";

function doneMessage(q: Record<string, string | undefined>): string | null {
  if (q.done === "approved") return "Approved. The agent picks it up from here.";
  if (q.done === "rejected") return "Rejected. Your note goes back to the agent.";
  if (q.done === "saved") return "Saved to your backlog. It's at the bottom of this page when you're ready.";
  return null;
}

function greeting(): string {
  const h = Number(
    new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: "America/Los_Angeles" }).format(
      new Date(),
    ),
  );
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const session = await requireSession();
  deliverSoon();
  await expireStale();
  // All time: imported history included, so formats and timing have enough posts.
  const [rows, pulse, q, stats] = await Promise.all([pendingProposals(), latestPulse(), searchParams, getStats(null)]);
  const nowDate = new Date();
  const now = nowDate.getTime();
  const f = stats.followers;
  const p = pace(stats, nowDate);

  const pendingLite = rows.map(({ proposal: x }) => ({
    format: typeof (x.payloadJson as Record<string, unknown> | null)?.format === "string"
      ? ((x.payloadJson as Record<string, string>).format)
      : null,
    expiresAt: x.expiresAt,
    predictionMetric: x.predictionMetric,
    predictionValue: x.predictionValue,
  }));
  const recos = recommendations(stats, nowDate);

  const all: (InboxItem & { saved: boolean })[] = rows.map(({ proposal: x, agentName }, i) => ({
    saved: x.savedAt !== null,
    id: x.id,
    title: x.title,
    type: typeLabel(x.actionType),
    agent: agentName,
    excerpt: excerpt(x.body, 140),
    whyNow: excerpt(x.whyNow, 150),
    age: timeAgo(x.savedAt ?? x.createdAt, now),
    expiry: expiryLabel(x.expiresAt, now),
    expiringSoon: !!x.expiresAt && x.expiresAt.getTime() - now < 86_400_000,
    expired: isExpired(x.expiresAt, now),
    gain: expectedFollows(pendingLite[i], stats),
  }));
  const items = all.filter((i) => !i.saved);
  const backlog = all.filter((i) => i.saved);
  // Expiring first, then newest.
  items.sort((a, b) => Number(b.expiringSoon && !b.expired) - Number(a.expiringSoon && !a.expired));

  const name = (session.name ?? session.login).split(" ")[0];
  const message = doneMessage(q);
  const count = items.length;
  const progress = f.latest !== null ? Math.min(1, f.latest / f.goal) : 0;

  const tip = recos[0] ?? null;
  const updated = stats.syncedAt ? timeAgo(stats.syncedAt, now) : null;

  return (
    <div className="home">
      <h1 className="home-title">
        {greeting()}, {name}
      </h1>

      {message && <p className="notice notice-ok">{message}</p>}

      {/* 1. Where you are */}
      <Link href="/stats" className="card glance" aria-label="Followers and goal. Open stats">
        {f.latest !== null ? (
          <>
            <div className="glance-top">
              <span>
                <span className="glance-num">{formatNumber(f.latest)}</span>
                <span className="glance-unit">followers</span>
              </span>
              {f.change7d !== null && (
                <span className={`glance-delta ${f.change7d >= 0 ? "up" : "down"}`}>
                  {f.change7d >= 0 ? "+" : "−"}
                  {formatNumber(Math.abs(f.change7d))} this week
                </span>
              )}
            </div>
            <div
              className="goal-track"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={f.goal}
              aria-valuenow={f.latest}
              aria-label={`${formatNumber(f.latest)} of ${formatNumber(f.goal)} followers`}
            >
              <div className="goal-fill" style={{ width: `${Math.max(progress * 100, 1)}%` }} />
            </div>
            <p className="glance-pace">
              {p.reached
                ? "Goal reached."
                : p.goalDate
                  ? `On pace for ${formatNumber(f.goal)} by ${shortDate(p.goalDate)}`
                  : `${formatNumber(f.goal - f.latest)} to go to ${formatNumber(f.goal)}`}
              {updated && <span className="glance-updated"> · updated {updated}</span>}
            </p>
          </>
        ) : (
          <p className="glance-pace">Follower counts show up here once the agent sends them.</p>
        )}
      </Link>

      {/* 2. What needs you */}
      <section aria-labelledby="ok-title">
        <h2 className="home-h2" id="ok-title">
          Needs your OK {count > 0 && <span className="count">{count}</span>}
        </h2>
        {count === 0 ? (
          <p className="home-empty">All caught up. New ideas from your agent land here.</p>
        ) : (
          <InboxList items={items} />
        )}
      </section>

      {/* 3. The one thing to change */}
      {tip && (
        <section aria-labelledby="tip-title">
          <h2 className="home-h2" id="tip-title">
            Top tip
            {recos.length > 1 && (
              <Link href="/stats#tips" className="home-more">
                {recos.length - 1} more
              </Link>
            )}
          </h2>
          <div className="card tip">
            <h3>{tip.title}</h3>
            <p>
              {tip.why} {tip.whyNow}
            </p>
            {tip.impact && <p className="tip-impact">About {tip.impact}</p>}
          </div>
        </section>
      )}

      {/* 4. Parked ideas, folded away */}
      {backlog.length > 0 && (
        <details className="fold">
          <summary>
            Backlog <span className="count">{backlog.length}</span>
            <span className="fold-hint">Ideas you saved for later</span>
          </summary>
          <BacklogList items={backlog} />
        </details>
      )}

      {pulse && (
        <Link href="/pulse" className="pulse-line">
          <span className="live-dot" aria-hidden />
          <span className="pulse-line-text">
            <b>Today&apos;s pulse</b> {pulse.signal.title ?? excerpt(pulse.signal.body, 80)}
          </span>
          <span className="pulse-line-go" aria-hidden>
            ›
          </span>
        </Link>
      )}
    </div>
  );
}
