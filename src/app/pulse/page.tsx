import { requireSession } from "@/lib/session";
import { signalsFeed } from "@/lib/queries";
import { timeAgo } from "@/lib/format";
import { Markdown } from "@/components/Markdown";

export const dynamic = "force-dynamic";

export default async function PulsePage() {
  await requireSession();
  const rows = await signalsFeed(30);
  const now = Date.now();

  return (
    <>
      <div className="hello">
        <h1>Pulse</h1>
        <p>What your agents are seeing, and what they've learned.</p>
      </div>

      {rows.length === 0 ? (
        <div className="empty">
          <div className="empty-icon" aria-hidden>
            📡
          </div>
          <strong>No pulse yet</strong>
          Agents send a daily pulse (what's happening and why it matters) and a weekly readout (what worked, what
          didn't, what to try next).
        </div>
      ) : (
        <div className="feed">
          {rows.map(({ signal: s, agentName }) => (
            <article key={s.id} className={`feed-item ${s.kind}`}>
              <div className="feed-meta">
                <span className={`chip ${s.kind === "readout" ? "chip-approved" : "chip-type"}`}>
                  {s.kind === "readout" ? "Weekly readout" : "Daily pulse"}
                </span>
                <span className="muted">
                  {agentName} · {timeAgo(s.createdAt, now)}
                </span>
              </div>
              {s.title && <h2 className="feed-title">{s.title}</h2>}
              <Markdown>{s.body}</Markdown>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
