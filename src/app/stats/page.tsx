import Link from "next/link";
import { requireSession } from "@/lib/session";
import { expireStale } from "@/lib/queries";
import { getStats, type GroupRow } from "@/lib/stats";
import { compactNumber, duration, fixed, humanize, pct, typeLabel } from "@/lib/labels";
import { formatNumber, timeAgo } from "@/lib/format";
import { FollowerChart } from "./FollowerChart";

export const dynamic = "force-dynamic";

export default async function StatsPage() {
  await requireSession();
  await expireStale();
  const s = await getStats();
  const f = s.followers;
  const progress = f.latest !== null ? Math.min(1, f.latest / f.goal) : 0;
  const t = s.totals;
  const pr = s.predictions;

  return (
    <>
      <div className="hello">
        <h1>Stats</h1>
        <p>What's working, from the last {s.window} days.</p>
      </div>

      <section className="hero">
        <div className="hero-label">Followers{f.agent ? ` · ${f.agent}` : ""}</div>
        {f.latest !== null ? (
          <>
            <div className="hero-number">{formatNumber(f.latest)}</div>
            <div className="hero-delta">
              {f.change7d === null ? (
                <span className="muted">Change shows after a week of data</span>
              ) : (
                <span className={f.change7d >= 0 ? "up" : "down"}>
                  {f.change7d >= 0 ? "▲" : "▼"} {formatNumber(Math.abs(f.change7d))} <span className="muted">this week</span>
                </span>
              )}
            </div>
            <div className="goal">
              <div className="goal-track" role="progressbar" aria-valuemin={0} aria-valuemax={f.goal} aria-valuenow={f.latest}>
                <div className="goal-fill" style={{ width: `${Math.max(progress * 100, 1.5)}%` }} />
              </div>
              <div className="goal-labels">
                <span>{Math.round(progress * 100)}% of goal</span>
                <span>
                  {f.latest >= f.goal ? "Goal reached 🎉" : `${formatNumber(f.goal - f.latest)} to go`} · goal {formatNumber(f.goal)}
                </span>
              </div>
            </div>
          </>
        ) : (
          <p className="muted" style={{ marginBottom: 0 }}>
            No follower counts yet. The agent sends them with <code>POST /api/account-stats</code>, once a day.
          </p>
        )}
      </section>

      {f.series.length > 1 && (
        <>
          <h2 className="section-title">Followers over time</h2>
          <div className="panel">
            <FollowerChart points={f.series.map((p) => ({ t: p.at.getTime(), v: p.followers }))} />
          </div>
        </>
      )}

      <h2 className="section-title">Last {s.window} days</h2>
      <div className="tiles">
        <Tile label="Posts" value={String(t.posts)} hint={`${s.missedDays.missed} of ${s.missedDays.of} days missed`} />
        <Tile label="Avg views" value={compactNumber(t.avgViews === null ? null : Math.round(t.avgViews))} />
        <Tile label="Follows per 1K views" value={fixed(t.followsPer1k)} hint="How well views turn into fans" />
        <Tile label="Share rate" value={pct(t.shareRate, 1)} hint="Shares ÷ views" />
        <Tile label="Save rate" value={pct(t.saveRate, 1)} hint="Saves ÷ views" />
        <Tile label="Zero-comment posts" value={pct(t.zeroCommentRate)} hint="Lower is better" />
        <Tile
          label="Predictions hit"
          value={pr.scored ? `${pr.hits}/${pr.scored}` : "–"}
          hint={pr.waiting ? `${pr.waiting} still settling (72h)` : pr.medianRatio !== null ? `Typical: ${Math.round(pr.medianRatio * 100)}% of target` : undefined}
        />
        <Tile
          label="Time to decide"
          value={duration(s.decisions.medianMinutesToDecide)}
          hint={`${s.decisions.approved} approved · ${s.decisions.rejected} rejected`}
        />
      </div>

      <h2 className="section-title">What's working: formats</h2>
      <GroupTable rows={s.byFormat} label={(k) => typeLabel(k)} empty="Formats show up once posts have results." />

      <h2 className="section-title">What's working: signals</h2>
      <GroupTable rows={s.bySignal} label={(k) => `#${k}`} empty="Signals show up once posts with signal tags have results." mono />

      <h2 className="section-title">Top posts</h2>
      {s.posts.length === 0 ? (
        <div className="empty">
          <strong>No posts yet</strong>
          Results appear here once the agent reports them.
        </div>
      ) : (
        <ul className="rows">
          {[...s.posts]
            .sort((a, b) => (b.follows ?? -1) - (a.follows ?? -1) || (b.views ?? -1) - (a.views ?? -1))
            .slice(0, 5)
            .map((p) => (
              <li key={p.id}>
                <Link href={`/proposals/${p.id}`} className="row">
                  <div className="row-main">
                    <div className="row-title">{p.title}</div>
                    <div className="row-sub">
                      <span>{typeLabel(p.actionType)}</span>
                      <span>{timeAgo(p.postedAt)}</span>
                      {p.prediction?.scored && (
                        <span className={p.prediction.hit ? "hit" : "miss"}>{p.prediction.hit ? "Hit" : "Missed"} prediction</span>
                      )}
                    </div>
                  </div>
                  <div className="row-side">
                    <div className="num" style={{ fontSize: 17, fontWeight: 700 }}>
                      {compactNumber(p.views)}
                    </div>
                    <div className="muted">{p.follows !== null ? `+${p.follows} follows` : "views"}</div>
                  </div>
                </Link>
              </li>
            ))}
        </ul>
      )}
    </>
  );
}

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="tile">
      <div className="tile-label">{label}</div>
      <div className="tile-value">{value}</div>
      {hint && <div className="tile-hint">{hint}</div>}
    </div>
  );
}

function GroupTable({ rows, label, empty, mono }: { rows: GroupRow[]; label: (k: string) => string; empty: string; mono?: boolean }) {
  if (rows.length === 0) return <div className="empty">{empty}</div>;
  const max = Math.max(...rows.map((r) => r.avgFollows ?? 0), 1);
  const showFollows = rows.some((r) => r.avgFollows !== null);
  return (
    <div className="panel" style={{ padding: "6px 14px" }}>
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
              <td style={mono ? { fontFamily: "ui-monospace, Menlo, monospace", fontSize: 13 } : { fontWeight: 650 }}>
                {mono ? label(r.key) : label(r.key) || humanize(r.key)}
              </td>
              <td className="r">{r.posts}</td>
              <td className="r">{compactNumber(r.avgViews === null ? null : Math.round(r.avgViews))}</td>
              {showFollows && (
                <td className="bar-cell">
                  <div className="bar" title={`${fixed(r.avgFollows)} follows per post`}>
                    <div className="bar-track">
                      <div className="bar-fill" style={{ width: `${((r.avgFollows ?? 0) / max) * 100}%` }} />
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
