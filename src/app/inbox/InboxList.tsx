import Link from "next/link";
import { QuickApprove } from "./QuickApprove";

export type InboxItem = {
  id: string;
  title: string;
  type: string;
  agent: string;
  excerpt: string;
  whyNow: string;
  age: string;
  expiry: string | null;
  expiringSoon: boolean;
  expired: boolean;
  gain: number | null; // expected new followers
};

// Each card: read it, then Approve right there (with a few seconds to undo),
// or open it to edit or reject.
export function InboxList({ items }: { items: InboxItem[] }) {
  return (
    <ul className="cards">
      {items.map((item) => (
        <li key={item.id} className="card idea">
          <Link href={`/proposals/${item.id}`} className="card-body">
            <div className="card-meta">
              <span className="chip chip-type">{item.type}</span>
              <span className="muted">
                {item.agent} · {item.age}
              </span>
              {item.expiry && (
                <span className={item.expired || item.expiringSoon ? "warn" : "muted"}>· {item.expiry}</span>
              )}
            </div>
            <div className="card-title">{item.title}</div>
            <div className="card-excerpt">{item.excerpt}</div>
            <div className="card-why">
              <b>Why now</b> {item.whyNow}
            </div>
          </Link>
          <div className="card-actions">
            {item.gain !== null && item.gain >= 1 ? (
              <span className="chip chip-gain" title="Estimated from the agent's prediction and your follows per view">
                ~{Math.round(item.gain)} new followers
              </span>
            ) : (
              <span />
            )}
            <div className="card-buttons">
              <Link href={`/proposals/${item.id}`} className="btn btn-text">
                Open
              </Link>
              {!item.expired && <QuickApprove id={item.id} />}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
