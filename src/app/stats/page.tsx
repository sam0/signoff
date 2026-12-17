import Link from "next/link";
import { requireSession } from "@/lib/session";
import { expireStale } from "@/lib/queries";
import { getStats, type GroupRow, type Range } from "@/lib/stats";
import {
  compactNumber,
  duration,
  fixed,
  humanize,
  pct,
  typeLabel,
} from "@/lib/labels";
import { formatNumber, timeAgo } from "@/lib/format";
import { FollowerChart } from "./FollowerChart";
import { recommendations } from "@/lib/advice";

export const dynamic = "force-dynamic";

const RANGE_LABELS: { key: string; label: string; days: Range }[] = [
  { key: "7", label: "7 days", days: 7 },
  { key: "30", label: "30 days", days: 30 },
  { key: "90", label: "90 days", days: 90 },
  { key: "all", label: "All time", days: null },
];

export default async function StatsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  await requireSession();
  await expireStale();
  const { range } = await searchParams;
  const current = RANGE_LABELS.find((r) => r.key === range) ?? RANGE_LABELS[1];
  const [s, all] = await Promise.all([
    getStats(current.days),
    current.days === null ? null : getStats(null),
  ]);
  // Tips always use the full history, whatever range is picked.
  const tips = recommendations(all ?? s);
  const f = s.followers;
  const progress = f.latest !== null ? Math.min(1, f.latest / f.goal) : 0;
  const t = s.totals;
  const pr = s.predictions;
  const span =
    current.days === null ? "all time" : `the last ${current.days} days`;

  const d = s.decisions;
  const top = [...s.posts]
    .sort((a, b) => (b.follows ?? -1) - (a.follows ?? -1) || (b.views ?? -1) - (a.views ?? -1))
    .slice(0, 5);

  return (
    <div className="stats">
      <div className="stats-head">
        <h1>Stats</h1>
        <nav className="segmented" aria-label="Date range">
          {RANGE_LABELS.map((r) => (
            <Link
              key={r.key}
              href={r.key === "30" ? "/stats" : `/stats?range=${r.key}`}
              className={r === current ? "on" : ""}
              aria-current={r === current ? "true" : undefined}
            >
              {r.label}
            </Link>
          ))}
        </nav>
      </div>

      {/* Followers */}
      <section className="card followers">
        {f.latest !== null ? (
          <div className="glance-top">
            <span>
              <span className="glance-num">{formatNumber(f.latest)}</span>
              <span className="glance-unit">followers</span>
            </span>
            <span className="followers-meta">
              {f.change7d !== null && (
                <span className={`glance-delta ${f.change7d >= 0 ? "up" : "down"}`}>
                  {f.change7d >= 0 ? "+" : "−"}
                  {formatNumber(Math.abs(f.change7d))} this week
                </span>
              )}
              <span className="muted small">
                {Math.round(progress * 100)}% of {formatNumber(f.goal)}
              </span>
            </span>
          </div>
        ) : (
          <p className="muted">
            No follower counts yet. The agent sends them with <code>POST /api/account-stats</code>, once a day.
          </p>
        )}
        {f.series.length > 1 && <FollowerChart points={f.series.map((x) => ({ t: x.at.getTime(), v: x.followers }))} />}
      </section>

      {/* Tips */}
      {tips.length > 0 && (
        <section id="tips" aria-labelledby="tips-title">
          <h2 className="home-h2" id="tips-title">
            Tips
          </h2>
          <ol className="card list tips">
            {tips.map((r) => (
              <li key={r.id} className="tip-row">
                <h3>{r.title}</h3>
                <p>
                  {r.why} {r.whyNow}
                </p>
                <p className="tip-impact">{r.forGoal}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Key numbers */}
      <section aria-labelledby="numbers-title">
        <h2 className="home-h2" id="numbers-title">
          Over {span}
        </h2>
        <div className="tiles">
          <Tile label="Posts" value={String(t.posts)} hint={`${s.missedDays.missed} of last ${s.missedDays.of} days missed`} />
          <Tile label="Avg views" value={compactNumber(t.avgViews === null ? null : Math.round(t.avgViews))} />
          <Tile label="Share rate" value={pct(t.shareRate, 1)} hint="Shares per view" />
          <Tile
            label="Predictions hit"
            value={pr.scored ? `${pr.hits}/${pr.scored}` : "–"}
            hint={pr.waiting ? `${pr.waiting} still settling` : undefined}
          />
        </div>
        <details className="fold more-numbers">
          <summary>More numbers</summary>
          <div className="tiles">
            <Tile label="Follows per 1K views" value={fixed(t.followsPer1k)} />
            <Tile label="Avg watch time" value={t.avgWatchSeconds === null ? "–" : `${t.avgWatchSeconds.toFixed(1)}s`} />
            <Tile label="Save rate" value={pct(t.saveRate, 1)} />
            <Tile label="No-comment posts" value={pct(t.zeroCommentRate)} hint="Lower is better" />
          </div>
        </details>
      </section>

      {/* What's working */}
      <section aria-labelledby="working-title">
        <h2 className="home-h2" id="working-title">
          What&apos;s working
        </h2>
        <GroupTable rows={s.byFormat} label={(k) => typeLabel(k)} empty="Formats show up once posts have results." />
        {s.bySignal.length > 0 && (
          <details className="fold">
            <summary>By topic</summary>
            <GroupTable rows={s.bySignal} label={(k) => `#${k}`} empty="" mono />
          </details>
        )}
      </section>

      {/* Top posts */}
      <section aria-labelledby="top-title">
        <h2 className="home-h2" id="top-title">
          Top posts
        </h2>
        {top.length === 0 ? (
          <p className="home-empty">Results appear here once the agent reports them.</p>
        ) : (
          <ul className="card list">
            {top.map((p, i) => (
              <li key={p.id}>
                <Link href={`/proposals/${p.id}`} className="row">
                  <span className="rank">{i + 1}</span>
                  <div className="row-main">
                    <div className="row-title">{p.title}</div>
                    <div className="row-sub">
                      {typeLabel(p.format ?? p.actionType)} · {timeAgo(p.postedAt)}
                    </div>
                  </div>
                  <div className="row-side">
                    <div className="row-num">{compactNumber(p.views)}</div>
                    <div className="muted small">{p.follows !== null ? `+${p.follows} follows` : "views"}</div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Decisions, in one line */}
      <p className="decisions-line">
        <b>Your decisions:</b> {d.approved} approved{d.edited ? ` (${d.edited} edited)` : ""}, {d.rejected} rejected,{" "}
        {d.expired} expired
        {d.medianMinutesToDecide !== null && <>, usually within {duration(d.medianMinutesToDecide)}</>}.
      </p>
    </div>
  );
}

function Tile({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="tile">
      <div className="tile-label">{label}</div>
      <div className="tile-value">{value}</div>
      {hint && <div className="tile-hint">{hint}</div>}
    </div>
  );
}

function GroupTable({
  rows,
  label,
  empty,
  mono,
}: {
  rows: GroupRow[];
  label: (k: string) => string;
  empty: string;
  mono?: boolean;
}) {
  if (rows.length === 0) return <div className="card empty">{empty}</div>;
  // Bars use follows per post when Instagram reports them, else views.
  const byFollows = rows.some((r) => r.avgFollows !== null);
  const val = (r: GroupRow) => (byFollows ? r.avgFollows : r.avgViews) ?? 0;
  const max = Math.max(...rows.map(val), 1);
  return (
    <div className="card table-card">
      <table className="perf">
        <thead>
          <tr>
            <th>{mono ? "Topic" : "Format"}</th>
            <th className="r">Posts</th>
            <th className="bar-cell">{byFollows ? "Follows per post" : "Views per post"}</th>
            <th className="r">Hit</th>
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, 8).map((r) => (
            <tr key={r.key}>
              <td className={mono ? "mono" : "strong"}>{label(r.key) || humanize(r.key)}</td>
              <td className="r">{r.posts}</td>
              <td className="bar-cell">
                <div className="bar">
                  <div className="bar-track">
                    <div className="bar-fill" style={{ width: `${(val(r) / max) * 100}%` }} />
                  </div>
                  <span className="bar-value">{byFollows ? fixed(r.avgFollows) : compactNumber(Math.round(val(r)))}</span>
                </div>
              </td>
              <td className="r">{r.hitRate === null ? "–" : pct(r.hitRate)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
