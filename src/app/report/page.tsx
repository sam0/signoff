import Link from "next/link";
import { Markdown } from "@/components/Markdown";
import { formatNumber, timeAgo } from "@/lib/format";
import { DAY, settledPosts, shortDate, shortTitle } from "@/lib/insights";
import { compactNumber, typeLabel } from "@/lib/labels";
import { activeAgent, latestReadout } from "@/lib/queries";
import { weeklyReport } from "@/lib/report";
import { requireSession } from "@/lib/session";
import { getStats, type Post } from "@/lib/stats";
import { PostBars } from "./PostBars";

export const dynamic = "force-dynamic";
export const metadata = { title: "Report · Signoff" };

export default async function ReportPage() {
  await requireSession();
  const [stats, readout, agent] = await Promise.all([getStats(null), latestReadout(), activeAgent()]);
  const now = new Date();
  const r = weeklyReport(stats, now);
  const who = agent?.name ?? "Your agent";

  return (
    <div className="home report">
      <header>
        <p className="report-week">
          {shortDate(new Date(now.getTime() - 7 * DAY), now)} to {shortDate(now, now)}
        </p>
        <h1 className={`report-head ${r.tone}`}>{r.headline}</h1>
        <p className="report-sub">{r.sub}</p>
      </header>

      <dl className="report-nums">
        <div>
          <dt>Posts</dt>
          <dd>{r.posts}</dd>
        </div>
        <div>
          <dt>Views</dt>
          <dd>{compactNumber(r.views)}</dd>
        </div>
        <div>
          <dt>New followers</dt>
          <dd>{r.followersGained === null ? "–" : `${r.followersGained > 0 ? "+" : ""}${formatNumber(r.followersGained)}`}</dd>
        </div>
      </dl>

      <PostBars posts={settledPosts(stats, now)} h={r.health} now={now} />

      {r.best && (
        <section aria-labelledby="worked">
          <h2 className="home-h2" id="worked">
            This week
          </h2>
          <ul className="card list">
            <PostRow label="Best" p={r.best} now={now} />
            {r.worst && <PostRow label="Weakest" p={r.worst} now={now} />}
          </ul>
        </section>
      )}

      {r.lessons.length > 0 && (
        <section aria-labelledby="learned">
          <h2 className="home-h2" id="learned">
            What we learned
          </h2>
          <ul className="card list lessons">
            {r.lessons.map((l) => (
              <li key={l.title}>
                <h3>
                  {l.title}
                  {l.small && <span className="early">Early sign</span>}
                </h3>
                <p>{l.text}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {r.next.length > 0 && (
        <section id="next" aria-labelledby="next-title">
          <h2 className="home-h2" id="next-title">
            Next time
          </h2>
          <ul className="card list lessons">
            {/* The agent gets the full list; four is plenty for a person. */}
            {r.next.slice(0, 4).map((x) => (
              <li key={x.id}>
                <h3>
                  {x.title}
                  <span className={`who who-${x.who}`}>{x.who === "you" ? "You" : who}</span>
                </h3>
                <p>{x.why}</p>
                <p className="lesson-goal">{x.who === "you" ? x.whyNow : x.forGoal}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {readout && (
        <details className="fold">
          <summary>
            {readout.agentName}&apos;s own take
            <span className="fold-hint">{timeAgo(readout.signal.createdAt, now.getTime())}</span>
          </summary>
          <div className="card readout">
            <Markdown>{readout.signal.body}</Markdown>
          </div>
        </details>
      )}

      <Link href="/stats" className="link report-all">
        See all the numbers
      </Link>
    </div>
  );
}

function PostRow({ label, p, now }: { label: string; p: Post; now: Date }) {
  return (
    <li>
      <Link href={`/proposals/${p.id}`} className="row">
        <div className="row-main">
          <div className="row-title">{shortTitle(p.title)}</div>
          <div className="row-sub">
            {label} · {typeLabel(p.format ?? p.actionType)} · {shortDate(p.postedAt, now)}
          </div>
        </div>
        <div className="row-side">
          <div className="row-num">{formatNumber(p.views!)}</div>
          <div className="muted small">views</div>
        </div>
      </Link>
    </li>
  );
}
