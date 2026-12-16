import Link from "next/link";
import { requireSession } from "@/lib/session";
import { expireStale, latestPulse, pendingProposals } from "@/lib/queries";
import { excerpt, expiryLabel, formatNumber, isExpired, timeAgo } from "@/lib/format";
import { typeLabel } from "@/lib/labels";
import { deliverSoon } from "@/lib/webhooks";
import { getStats } from "@/lib/stats";
import { expectedFollows, learnings, pace, recommendations, shortDate } from "@/lib/advice";
import { PulseCard } from "@/components/PulseCard";
import { Sparkline } from "@/components/Sparkline";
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
  const learned = learnings(stats, nowDate);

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

  const live = items.filter((i) => !i.expired);
  const soon = live.filter((i) => i.expiringSoon).length;
  const totalGain = Math.round(live.reduce((sum, i) => sum + (i.gain ?? 0), 0));
  const name = (session.name ?? session.login).split(" ")[0];
  const message = doneMessage(q);
  const count = items.length;
  const progress = f.latest !== null ? Math.min(1, f.latest / f.goal) : 0;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>
            {greeting()}, {name}
          </h1>
          <p className="lede">
            {count === 0
              ? "Nothing to approve. Here's how the account is doing."
              : `${count} ${count === 1 ? "idea needs" : "ideas need"} your OK${totalGain >= 1 ? `, worth about +${totalGain} followers` : ""}.`}
          </p>
        </div>
      </div>

      {message && <p className="notice notice-ok">{message}</p>}

      {/* The goal, in one glance */}
      <Link href="/stats" className="card goal-card">
        {f.latest !== null ? (
          <>
            <div className="goal-left">
              <span className="label">Instagram followers{f.agent ? ` · ${f.agent}` : ""}</span>
              <div className="goal-number">
                <span className="num">{formatNumber(f.latest)}</span>
                {f.change7d !== null && (
                  <span className={`delta ${f.change7d >= 0 ? "delta-up" : "delta-down"}`}>
                    {f.change7d >= 0 ? "▲" : "▼"} {formatNumber(Math.abs(f.change7d))} this week
                  </span>
                )}
              </div>
              <div
                className="goal-track"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={f.goal}
                aria-valuenow={f.latest}
                aria-label="Progress to follower goal"
              >
                <div className="goal-fill" style={{ width: `${progress * 100}%` }} />
              </div>
              <div className="goal-pace">
                {p.reached ? (
                  <b>Goal reached. Time to set the next one.</b>
                ) : p.goalDate ? (
                  <>
                    <b>{formatNumber(f.goal - f.latest)} to go.</b> At {Math.round(p.perDay! * 7)} a week you hit{" "}
                    {formatNumber(f.goal)} around <b>{shortDate(p.goalDate)}</b>.
                  </>
                ) : p.perDay !== null ? (
                  <>
                    <b>Not growing right now.</b> {formatNumber(f.goal - f.latest)} to go to {formatNumber(f.goal)}.
                  </>
                ) : (
                  <>
                    {Math.round(progress * 100)}% of {formatNumber(f.goal)}. Pace shows after a few days of counts.
                  </>
                )}
              </div>
            </div>
            <div className="goal-right">
              <Sparkline
                values={f.series.filter((s) => now - s.at.getTime() <= 30 * 86_400_000).map((s) => s.followers)}
                label={`Followers over the last 30 days, now ${f.latest}`}
                dot={false}
              />
              <span className="muted small">Last 30 days</span>
            </div>
          </>
        ) : (
          <div className="goal-left">
            <span className="label">Instagram followers</span>
            <p className="muted">
              Follower counts show up once the agent sends them. Ask it to post to <code>/api/account-stats</code>{" "}
              daily.
            </p>
          </div>
        )}
        <div className="goal-foot">
          <span className="sync">
            <span className={`sync-dot${stats.syncedAt && now - stats.syncedAt.getTime() < 36 * 3_600_000 ? " fresh" : ""}`} aria-hidden />
            {stats.syncedAt ? `Instagram numbers updated ${timeAgo(stats.syncedAt, now)}` : "No Instagram numbers yet"}
          </span>
          <span className="link">See all stats</span>
        </div>
      </Link>

      <div className="home-grid">
        <div className="home-main">
          {recos.length > 0 && (
            <section aria-labelledby="next-title">
              <h2 className="section-title" id="next-title">
                Do this next
              </h2>
              <ol className="recos">
                {recos.map((r, i) => (
                  <li key={r.id} className="card reco">
                    <div className="reco-head">
                      <span className="reco-num" aria-hidden>
                        {i + 1}
                      </span>
                      <h3>{r.title}</h3>
                    </div>
                    <dl className="reco-body">
                      <div>
                        <dt>Why</dt>
                        <dd>{r.why}</dd>
                      </div>
                      <div>
                        <dt>Why now</dt>
                        <dd>{r.whyNow}</dd>
                      </div>
                      <div className="reco-goal">
                        <dt>For the goal</dt>
                        <dd>{r.forGoal}</dd>
                      </div>
                    </dl>
                  </li>
                ))}
              </ol>
            </section>
          )}

          <section id="decisions" aria-labelledby="ok-title">
            <h2 className="section-title" id="ok-title">
              <span>
                Needs your OK {count > 0 && <span className="count">{count}</span>}
              </span>
              <Link href="/history">History</Link>
            </h2>
            {soon > 0 && (
              <p className="section-note">
                <b>{soon === 1 ? "1 expires" : `${soon} expire`} within a day.</b> Unapproved ideas never get posted.
              </p>
            )}
            {count === 0 ? (
              <div className="card empty">
                <strong>All caught up</strong>
                New ideas from your agent land here, each with why, why now and what it should bring.
              </div>
            ) : (
              <InboxList items={items} />
            )}
          </section>

          {backlog.length > 0 && (
            <section id="backlog" aria-labelledby="backlog-title">
              <h2 className="section-title" id="backlog-title">
                <span>
                  Backlog <span className="count">{backlog.length}</span>
                </span>
              </h2>
              <p className="section-note">Ideas you saved for later. They still expire when the agent said they would.</p>
              <BacklogList items={backlog} />
            </section>
          )}
        </div>

        <aside className="home-side">
          {learned.length > 0 && (
            <section aria-labelledby="learned-title">
              <h2 className="section-title" id="learned-title">
                What&apos;s working <Link href="/stats">Stats</Link>
              </h2>
              <ul className="card list learned">
                {learned.map((l) => (
                  <li key={l.label}>
                    <Link href={l.href ?? "/stats"} className="row">
                      <div className="row-main">
                        <div className="row-sub">{l.label}</div>
                        <div className="row-title">{l.value}</div>
                        <div className="row-sub">{l.detail}</div>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {pulse && (
            <section>
              <h2 className="section-title">From the agent</h2>
              <PulseCard
                title={pulse.signal.title}
                body={pulse.signal.body}
                agent={pulse.agentName}
                at={pulse.signal.createdAt}
              />
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
