import Link from "next/link";
import { askAction } from "@/app/actions";
import { GoalCard } from "@/components/GoalCard";
import { HistoryIcon, IdeaIcon, PlayIcon, SearchIcon } from "@/components/Icons";
import { SubmitButton } from "@/components/SubmitButton";
import { num, recommendations } from "@/lib/advice";
import { TOPICS } from "@/lib/answers";
import { excerpt, expiryLabel, isExpired, timeAgo } from "@/lib/format";
import { DAY, forecast, goalStatus, health, isContent, shortDate, type Health } from "@/lib/insights";
import { typeLabel } from "@/lib/labels";
import { expireStale, latestPulse, pendingProposals } from "@/lib/queries";
import { lessons } from "@/lib/report";
import { requireSession } from "@/lib/session";
import { getStats } from "@/lib/stats";
import { deliverSoon } from "@/lib/webhooks";
import { BacklogList, InboxList, type InboxItem } from "./InboxList";

export const dynamic = "force-dynamic";

const DONE: Record<string, { text: string; error?: boolean }> = {
  approved: { text: "Approved. The agent picks it up from here." },
  rejected: { text: "Got it. The agent will see why." },
  saved: { text: "Saved to your backlog, at the bottom of this page." },
  goal: { text: "Goal saved. Your agent sees it on its next check-in." },
  badgoal: { text: "That goal didn't save. Use a whole number and a date in the future.", error: true },
};

function greeting(now: Date): string {
  const h = Number(
    new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: "America/Los_Angeles" }).format(now),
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
  const now = new Date();
  const t = now.getTime();
  const h = health(stats, now);

  const all: (InboxItem & { saved: boolean })[] = rows.map(({ proposal: x }) => {
    const format = (x.payloadJson as Record<string, unknown> | null)?.format;
    const fc = isContent(x.actionType) ? forecast(typeof format === "string" ? format : null, stats, h, now) : null;
    const hopeful = fc && x.predictionMetric === "views" && x.predictionValue !== null && x.predictionValue > fc.high * 1.25;
    return {
      saved: x.savedAt !== null,
      id: x.id,
      title: x.title,
      type: typeLabel(x.actionType),
      whyNow: excerpt(x.whyNow, 150),
      expiry: expiryLabel(x.expiresAt, t),
      expiringSoon: !!x.expiresAt && x.expiresAt.getTime() - t < DAY,
      expired: isExpired(x.expiresAt, t),
      likely: fc ? `${num(fc.low)} to ${num(fc.high)} views` : null,
      agentSays: hopeful ? num(x.predictionValue!) : null,
    };
  });
  const items = all.filter((i) => !i.saved);
  const backlog = all.filter((i) => i.saved);
  // Expiring first, then newest.
  items.sort((a, b) => Number(b.expiringSoon && !b.expired) - Number(a.expiringSoon && !a.expired));

  const done = DONE[q.done ?? ""];
  const tip = recommendations(stats, now, h)[0] ?? null;
  const posted = stats.posts.filter((p) => t - p.postedAt.getTime() <= 7 * DAY).length;
  const learned = lessons(stats, h, now).length;

  return (
    <div className="home">
      <h1 className="home-title">
        {greeting(now)}, {(session.name ?? session.login).split(" ")[0]}
      </h1>

      {done && <p className={`notice ${done.error ? "notice-error" : "notice-ok"}`}>{done.text}</p>}

      <GoalCard goal={stats.goal} status={goalStatus(stats, now)} now={now} />

      {h.state === "dropped" && <Alert h={h} now={now} />}

      {/* The loop. Each step says where it stands and opens it. */}
      <nav className="loop" aria-label="The loop">
        <Step href="/pulse" Icon={SearchIcon} name="Research" value={pulse ? timeAgo(pulse.signal.createdAt, t) : "Quiet"} />
        <Step href="#ideas" Icon={IdeaIcon} name="Ideas" value={items.length ? `${items.length} to review` : "All done"} on={items.length > 0} />
        <Step href="/history?f=approved" Icon={PlayIcon} name="Posted" value={`${posted} this week`} />
        <Step href="/report" Icon={HistoryIcon} name="Learned" value={learned ? `${learned} thing${learned === 1 ? "" : "s"}` : "Not yet"} />
      </nav>

      <section id="ideas" aria-labelledby="ok-title">
        <h2 className="home-h2" id="ok-title">
          Needs your OK {items.length > 0 && <span className="count">{items.length}</span>}
        </h2>
        {items.length === 0 ? (
          <p className="home-empty">All caught up. New ideas from your agent land here.</p>
        ) : (
          <InboxList items={items} />
        )}
      </section>

      {/* One thing to change. The alert above already covers it when views drop. */}
      {tip && h.state !== "dropped" && (
        <section aria-labelledby="tip-title">
          <h2 className="home-h2" id="tip-title">
            Try this next
            <Link href="/report#next" className="home-more">
              See all
            </Link>
          </h2>
          <div className="card tip">
            <h3>{tip.title}</h3>
            <p>
              {tip.why} {tip.forGoal}
            </p>
          </div>
        </section>
      )}

      {backlog.length > 0 && (
        <details className="fold">
          <summary>
            Backlog <span className="count">{backlog.length}</span>
            <span className="fold-hint">Saved for later</span>
          </summary>
          <BacklogList items={backlog} />
        </details>
      )}
    </div>
  );
}

function Alert({ h, now }: { h: Health; now: Date }) {
  return (
    <section className="alert" aria-label="Views dropped">
      <div>
        <h2>Views dropped {Math.abs(h.pct!)}%</h2>
        <p>
          A typical reel went from {num(h.before!)} views to {num(h.recent!)} around {shortDate(h.since!, now)}.
        </p>
      </div>
      <form action={askAction}>
        <input type="hidden" name="q" value={TOPICS.why} />
        <SubmitButton className="btn btn-alert" pendingText="Looking…">
          Find out why
        </SubmitButton>
      </form>
    </section>
  );
}

function Step({
  href,
  Icon,
  name,
  value,
  on,
}: {
  href: string;
  Icon: (p: { className?: string }) => React.ReactNode;
  name: string;
  value: string;
  on?: boolean;
}) {
  return (
    <Link href={href} className={`loop-step${on ? " on" : ""}`}>
      <span className="loop-icon">
        <Icon />
      </span>
      <span className="loop-name">{name}</span>
      <span className="loop-value">{value}</span>
    </Link>
  );
}
