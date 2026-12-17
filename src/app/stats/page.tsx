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

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Stats</h1>
          <p className="lede">What&apos;s working, over {span}.</p>
        </div>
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

      <section className="card followers">
        <div className="followers-head">
          <div>
            <div className="label">
              Followers{f.agent ? ` · ${f.agent}` : ""}
            </div>
            {f.latest !== null ? (
              <div className="followers-row">
                <span className="big-number">{formatNumber(f.latest)}</span>
                {f.change7d !== null && (
                  <span
                    className={`delta ${f.change7d >= 0 ? "delta-up" : "delta-down"}`}
                  >
                    {f.change7d >= 0 ? "▲" : "▼"}{" "}
                    {formatNumber(Math.abs(f.change7d))} this week
                  </span>
                )}
              </div>
            ) : (
              <p className="muted">
                No follower counts yet. The agent sends them with{" "}
                <code>POST /api/account-stats</code>, once a day.
              </p>
            )}
          </div>
          {f.latest !== null && (
            <div className="goal">
              <div className="goal-labels">
                <span>
                  <b>{Math.round(progress * 100)}%</b> of {formatNumber(f.goal)}{" "}
                  goal
                </span>
                <span>
                  {f.latest >= f.goal
                    ? "Goal reached"
                    : `${formatNumber(f.goal - f.latest)} to go`}
                </span>
              </div>
              <div
                className="goal-track"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={f.goal}
                aria-valuenow={f.latest}
              >
                <div
                  className="goal-fill"
                  style={{ width: `${Math.max(progress * 100, 1.5)}%` }}
                />
              </div>
            </div>
          )}
        </div>
        {f.series.length > 1 && (
          <FollowerChart
            points={f.series.map((p) => ({
              t: p.at.getTime(),
              v: p.followers,
            }))}
          />
        )}
      </section>

      {tips.length > 0 && (
        <section id="tips" aria-labelledby="tips-title">
          <h2 className="section-title" id="tips-title">
            Tips
          </h2>
          <ol className="recos">
            {tips.map((r, n) => (
              <li key={r.id} className="card reco">
                <div className="reco-head">
                  <span className="reco-num" aria-hidden>
                    {n + 1}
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

      <h2 className="section-title">Performance</h2>
      <div className="tiles">
        <Tile
          label="Posts"
          value={String(t.posts)}
          hint={`${s.missedDays.missed} of last ${s.missedDays.of} days missed`}
        />
        <Tile
          label="Avg views"
          value={compactNumber(
            t.avgViews === null ? null : Math.round(t.avgViews),
          )}
        />
        <Tile
          label="Follows per 1K views"
          value={fixed(t.followsPer1k)}
          hint="How well views turn into fans"
        />
        <Tile
          label="Avg watch time"
          value={
            t.avgWatchSeconds === null
              ? "–"
              : `${t.avgWatchSeconds.toFixed(1)}s`
          }
        />
        <Tile
          label="Share rate"
          value={pct(t.shareRate, 1)}
          hint="Shares ÷ views"
        />
        <Tile
          label="Save rate"
          value={pct(t.saveRate, 1)}
          hint="Saves ÷ views"
        />
        <Tile
          label="Zero-comment posts"
          value={pct(t.zeroCommentRate)}
          hint="Lower is better"
        />
        <Tile
          label="Predictions hit"
          value={pr.scored ? `${pr.hits}/${pr.scored}` : "–"}
          hint={
            pr.waiting
              ? `${pr.waiting} still settling (72h)`
              : pr.medianRatio !== null
                ? `Typical: ${Math.round(pr.medianRatio * 100)}% of target`
                : undefined
          }
        />
      </div>

      <div className="two-col">
        <section>
          <h2 className="section-title">What&apos;s working: formats</h2>
          <GroupTable
            rows={s.byFormat}
            label={(k) => typeLabel(k)}
            empty="Formats show up once posts have results."
          />
        </section>
        <section>
          <h2 className="section-title">What&apos;s working: signals</h2>
          <GroupTable
            rows={s.bySignal}
            label={(k) => `#${k}`}
            empty="Signals show up once posts with signal tags have results."
            mono
          />
        </section>
      </div>

      <div className="two-col">
        <section>
          <h2 className="section-title">Top posts</h2>
          {s.posts.length === 0 ? (
            <div className="card empty">
              <strong>No posts yet</strong>
              Results appear here once the agent reports them.
            </div>
          ) : (
            <ul className="card list">
              {[...s.posts]
                .sort(
                  (a, b) =>
                    (b.follows ?? -1) - (a.follows ?? -1) ||
                    (b.views ?? -1) - (a.views ?? -1),
                )
                .slice(0, 5)
                .map((p, i) => (
                  <li key={p.id}>
                    <Link href={`/proposals/${p.id}`} className="row">
                      <span className="rank">{i + 1}</span>
                      <div className="row-main">
                        <div className="row-title">{p.title}</div>
                        <div className="row-sub">
                          <span>{typeLabel(p.format ?? p.actionType)}</span>
                          <span>· {timeAgo(p.postedAt)}</span>
                          {p.prediction?.scored && (
                            <span className={p.prediction.hit ? "hit" : "miss"}>
                              · {p.prediction.hit ? "Hit" : "Missed"} prediction
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="row-side">
                        <div className="row-num">{compactNumber(p.views)}</div>
                        <div className="muted small">
                          {p.follows !== null
                            ? `+${p.follows} follows`
                            : "views"}
                        </div>
                      </div>
                    </Link>
                  </li>
                ))}
            </ul>
          )}
        </section>
        <section>
          <h2 className="section-title">Decisions</h2>
          <div className="tiles tiles-2">
            <Tile
              label="Time to decide"
              value={duration(s.decisions.medianMinutesToDecide)}
              hint="Median, proposal to decision"
            />
            <Tile
              label="Approved"
              value={String(s.decisions.approved)}
              hint={
                s.decisions.edited
                  ? `${s.decisions.edited} with edits`
                  : undefined
              }
            />
            <Tile label="Rejected" value={String(s.decisions.rejected)} />
            <Tile
              label="Expired"
              value={String(s.decisions.expired)}
              hint="Nobody decided in time"
            />
          </div>
        </section>
      </div>
    </>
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
  const max = Math.max(...rows.map((r) => r.avgFollows ?? 0), 1);
  const showFollows = rows.some((r) => r.avgFollows !== null);
  return (
    <div className="card table-card">
      <table className="perf">
        <thead>
          <tr>
            <th>{mono ? "Signal" : "Format"}</th>
            <th className="r">Posts</th>
            <th className="r">Avg views</th>
            {showFollows && <th className="bar-cell">Avg follows</th>}
            <th className="r">Hit</th>
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, 8).map((r) => (
            <tr key={r.key}>
              <td className={mono ? "mono" : "strong"}>
                {mono ? label(r.key) : label(r.key) || humanize(r.key)}
              </td>
              <td className="r">{r.posts}</td>
              <td className="r">
                {compactNumber(
                  r.avgViews === null ? null : Math.round(r.avgViews),
                )}
              </td>
              {showFollows && (
                <td className="bar-cell">
                  <div
                    className="bar"
                    title={`${fixed(r.avgFollows)} follows per post`}
                  >
                    <div className="bar-track">
                      <div
                        className="bar-fill"
                        style={{
                          width: `${((r.avgFollows ?? 0) / max) * 100}%`,
                        }}
                      />
                    </div>
                    <span className="bar-value">{fixed(r.avgFollows)}</span>
                  </div>
                </td>
              )}
              <td className="r">{r.hitRate === null ? "–" : pct(r.hitRate)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
