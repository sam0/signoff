import Link from "next/link";
import { num } from "@/lib/advice";
import { formatNumber } from "@/lib/format";
import { medianViews, shortDate, shortTitle, type Health } from "@/lib/insights";
import type { Post } from "@/lib/stats";

// Views for each recent post, oldest to newest. When views have changed level,
// the two stretches sit side by side with their typical value.
export function PostBars({ posts, h, now }: { posts: Post[]; h: Health; now: Date }) {
  if (posts.length < 4) return null;
  const old = (ps: Post[]) => [...ps].reverse();
  const shown = posts.slice(0, 24);
  const split = h.state === "dropped";
  const groups = split
    ? [
        { key: "before", label: "Typical before", typical: h.before!, posts: old(h.beforePosts) },
        { key: "now", label: `Typical since ${shortDate(h.since!, now)}`, typical: h.recent!, posts: old(h.recentPosts) },
      ]
    : [{ key: "now", label: `Typical, last ${shown.length} posts`, typical: medianViews(shown) ?? 0, posts: old(shown) }];
  const max = Math.max(...groups.flatMap((g) => g.posts.map((p) => p.views!)), 1);

  return (
    <figure className="card pb">
      <figcaption>Views per post</figcaption>
      <div className="pb-plot">
        {groups.map((g) => (
          <div key={g.key} className={`pb-group pb-${g.key}`} style={{ flex: g.posts.length }}>
            <p className="pb-label">
              {g.label}
              <b>{num(g.typical)}</b>
            </p>
            <div className="pb-bars">
              <span className="pb-line" style={{ bottom: `${(g.typical / max) * 100}%` }} aria-hidden />
              {g.posts.map((p) => (
                <Link key={p.id} href={`/proposals/${p.id}`} className="pb-col" aria-label={`${shortTitle(p.title)}: ${formatNumber(p.views!)} views`}>
                  <span className="pb-bar" style={{ height: `${Math.max((p.views! / max) * 100, 1)}%` }} />
                  <span className="pb-tip" aria-hidden>
                    <b>{formatNumber(p.views!)} views</b>
                    {shortTitle(p.title)}
                    <span>{shortDate(p.postedAt, now)}</span>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>
      <details className="pb-table">
        <summary>Show as table</summary>
        <table>
          <thead>
            <tr>
              <th>Post</th>
              <th>Date</th>
              <th className="r">Views</th>
            </tr>
          </thead>
          <tbody>
            {groups
              .flatMap((g) => g.posts)
              .reverse()
              .map((p) => (
                <tr key={p.id}>
                  <td>{shortTitle(p.title)}</td>
                  <td>{shortDate(p.postedAt, now)}</td>
                  <td className="r">{formatNumber(p.views!)}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
