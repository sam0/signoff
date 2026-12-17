import Link from "next/link";
import { saveForLaterAction } from "@/app/actions";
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

function meta(item: InboxItem): string[] {
  const bits = [item.type];
  if (item.gain !== null && item.gain >= 1) bits.push(`~${Math.round(item.gain)} followers`);
  return bits;
}

// One idea: title and why now. Tap it to read more, edit or reject.
export function InboxList({ items }: { items: InboxItem[] }) {
  return (
    <ul className="ideas">
      {items.map((item) => (
        <li key={item.id} className="card idea">
          <Link href={`/proposals/${item.id}`} className="idea-main">
            <span className="idea-title">{item.title}</span>
            <span className="idea-why">{item.whyNow}</span>
          </Link>
          <div className="idea-foot">
            <span className="idea-meta">
              {meta(item).join(" · ")}
              {item.expiry && (item.expiringSoon || item.expired) && (
                <span className="warn"> · {item.expiry}</span>
              )}
            </span>
            {!item.expired && (
              <span className="idea-buttons">
                <form action={saveForLaterAction}>
                  <input type="hidden" name="id" value={item.id} />
                  <button type="submit" className="btn btn-text" title="Move to your backlog and decide later">
                    Later
                  </button>
                </form>
                <QuickApprove id={item.id} />
              </span>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

// Ideas you parked. Compact rows; open one to decide.
export function BacklogList({ items }: { items: InboxItem[] }) {
  return (
    <ul className="card list backlog">
      {items.map((item) => (
        <li key={item.id}>
          <Link href={`/proposals/${item.id}`} className="row">
            <div className="row-main">
              <div className="row-title">{item.title}</div>
              <div className="row-sub">
                {meta(item).join(" · ")}
                {item.expiry && <span className={item.expired || item.expiringSoon ? "warn" : undefined}> · {item.expiry}</span>}
              </div>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
