import { requireSession } from "@/lib/session";
import { signalsFeed } from "@/lib/queries";
import { excerpt, timeAgo } from "@/lib/format";
import { Markdown } from "@/components/Markdown";

export const dynamic = "force-dynamic";

export default async function PulsePage() {
  await requireSession();
  const rows = await signalsFeed(30);
  const now = Date.now();

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Research</h1>
          <p className="lede">What your agent is seeing out there, newest first.</p>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="card empty">
          <strong>No research yet</strong>
          Your agent&apos;s daily scan lands here: what&apos;s happening, and why it matters for you.
        </div>
      ) : (
        <div className="feed">
          {rows.map(({ signal: s, agentName }, i) => (
            <details key={s.id} open={i === 0} className={`card feed-item ${s.kind}`}>
              <summary>
              <div className="feed-meta">
                <span className={`chip ${s.kind === "readout" ? "chip-readout" : "chip-type"}`}>
                  {s.kind === "readout" ? "Weekly readout" : "Daily pulse"}
                </span>
                <span className="muted">
                  {agentName} · {timeAgo(s.createdAt, now)}
                </span>
              </div>
              <h2 className="feed-title">{s.title ?? excerpt(s.body, 90)}</h2>
              </summary>
              <Markdown>{s.body}</Markdown>
            </details>
          ))}
        </div>
      )}
    </>
  );
}
