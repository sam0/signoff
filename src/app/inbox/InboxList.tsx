import Link from "next/link";
import { IdeaActions } from "./IdeaActions";

export type InboxItem = {
  id: string;
  title: string;
  type: string;
  whyNow: string;
  expiry: string | null;
  expiringSoon: boolean;
  expired: boolean;
  likely: string | null; // "190 to 390 views"
  agentSays: string | null; // "700", only when it's well above the likely range
};

function Meta({ item }: { item: InboxItem }) {
  const urgent = item.expiry && (item.expiringSoon || item.expired);
  return (
    <span className="idea-meta">
      {item.likely ? (
        <>
          Likely <b>{item.likely}</b>
          {item.agentSays && <> · agent hopes for {item.agentSays}</>}
        </>
      ) : (
        item.type
      )}
      {urgent && <span className="warn"> · {item.expiry}</span>}
    </span>
  );
}

// One idea: what, why now, and what it's likely to get. Tap it for the full case.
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
            <Meta item={item} />
            {!item.expired && <IdeaActions id={item.id} title={item.title} />}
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
                <Meta item={item} />
              </div>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
